import { Product, StockMovement } from '../models/index.js';
import { conflict, notFound } from '../utils/HttpError.js';
import { paginated, parseDateRange } from '../utils/pagination.js';
import { inTransaction } from '../utils/transactions.js';

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listInventory(businessId, query) {
  const filter = { businessId, status: 'active' };
  if (query.category) filter.category = query.category;
  if (query.status === 'low_stock') filter.$expr = { $lte: ['$quantity', '$minimumStock'] };
  if (query.status === 'out_of_stock') filter.quantity = 0;
  if (query.q) {
    const regex = new RegExp(escapeRegExp(query.q), 'i');
    filter.$or = [{ name: regex }, { sku: regex }];
  }
  const result = await paginated(Product, filter, query, ['name', 'sku', 'quantity', 'minimumStock', 'createdAt', 'updatedAt']);
  result.data = result.data.map((product) => ({
    ...product,
    stockStatus: product.quantity === 0 ? 'out_of_stock' : product.quantity <= product.minimumStock ? 'low_stock' : 'in_stock',
  }));
  return result;
}

export async function adjustStock(businessId, userId, input, direction) {
  return inTransaction(async (session) => {
    const product = await Product.findOne({ _id: input.product, businessId, status: 'active' }).session(session);
    if (!product) throw notFound('Product not found.');

    const increment = direction === 'in' ? input.quantity : -input.quantity;
    const changed = await Product.findOneAndUpdate(
      {
        _id: product._id,
        businessId,
        status: 'active',
        ...(direction === 'out' ? { quantity: { $gte: input.quantity } } : {}),
      },
      { $inc: { quantity: increment } },
      { new: true, runValidators: true, session },
    );
    if (!changed) throw conflict('Insufficient stock for this adjustment.', 'INSUFFICIENT_STOCK');

    const movementType = direction === 'in' ? 'adjustment_in' : 'adjustment_out';
    const [movement] = await StockMovement.create([{
      businessId,
      product: product._id,
      movementType,
      quantity: input.quantity,
      previousStock: product.quantity,
      newStock: changed.quantity,
      reference: input.reference ? { number: input.reference } : undefined,
      reason: input.reason,
      createdBy: userId,
    }], { session });

    return { product: changed, movement };
  });
}

export async function listStockMovements(businessId, query) {
  const filter = { businessId };
  if (query.product) filter.product = query.product;
  if (query.movementType) filter.movementType = query.movementType;
  const dateRange = parseDateRange(query);
  if (Object.keys(dateRange).length) filter.createdAt = dateRange;
  return paginated(StockMovement, filter, query, ['createdAt', 'movementType', 'quantity']);
}
