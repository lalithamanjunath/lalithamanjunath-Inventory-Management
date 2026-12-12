import { createHash } from 'node:crypto';
import { Product, StockMovement, User } from '../models/index.js';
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

export async function adjustStock(businessId, userId, input, direction, idempotencyKey) {
  const requestHash = idempotencyKey && createHash('sha256').update(
    JSON.stringify([userId, direction, input.product, input.quantity, input.reason, input.reference ?? '']),
  ).digest('hex');

  async function findReplay() {
    const movement = await StockMovement.findOne({ businessId, idempotencyKey }).select('+requestHash').lean();
    if (!movement) return null;
    if (movement.requestHash !== requestHash) {
      throw conflict('This Idempotency-Key was already used with a different adjustment.', 'IDEMPOTENCY_KEY_REUSED');
    }
    const product = await Product.findOne({ _id: movement.product, businessId }).lean();
    return { product, movement, replayed: true };
  }

  if (idempotencyKey) {
    const replay = await findReplay();
    if (replay) return replay;
  }

  try {
    return await recordAdjustment(businessId, userId, input, direction, { idempotencyKey, requestHash });
  } catch (error) {
    if (idempotencyKey) {
      // A concurrent retry can commit before this transaction's next attempt.
      const replay = await findReplay();
      if (replay) return replay;
    }
    throw error;
  }
}

function recordAdjustment(businessId, userId, input, direction, submission) {
  return inTransaction(async (session) => {
    const product = await Product.findOne({ _id: input.product, businessId, status: 'active' }).session(session);
    if (!product) throw notFound('Product not found.');

    const increment = direction === 'in' ? input.quantity : -input.quantity;
    const changed = await Product.findOneAndUpdate(
      {
        _id: product._id,
        businessId,
        status: 'active',
        quantity: direction === 'out' ? { $gte: input.quantity } : { $lte: 2_000_000_000 - input.quantity },
      },
      { $inc: { quantity: increment } },
      { returnDocument: 'after', runValidators: true, session },
    );
    if (!changed) {
      if (direction === 'in') throw conflict('This adjustment would exceed the maximum stock quantity.', 'STOCK_LIMIT');
      throw conflict('Insufficient stock for this adjustment.', 'INSUFFICIENT_STOCK');
    }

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
      ...submission,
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
  const result = await paginated(StockMovement, filter, query, ['createdAt', 'movementType', 'quantity']);
  if (!result.data.length) return result;
  const [products, users] = await Promise.all([
    Product.find({ businessId, _id: { $in: result.data.map(({ product }) => product) } }).select('name sku').lean(),
    User.find({ businessId, _id: { $in: result.data.map(({ createdBy }) => createdBy) } }).select('name').lean(),
  ]);
  const productById = new Map(products.map((product) => [String(product._id), product]));
  const userById = new Map(users.map((user) => [String(user._id), user.name]));
  result.data = result.data.map((movement) => {
    const product = productById.get(String(movement.product));
    return { ...movement, productName: product?.name, sku: product?.sku, actorName: userById.get(String(movement.createdBy)) };
  });
  return result;
}
