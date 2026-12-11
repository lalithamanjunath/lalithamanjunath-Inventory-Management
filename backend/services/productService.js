import { Category, Product, StockMovement, Supplier } from '../models/index.js';
import { conflict, notFound } from '../utils/HttpError.js';
import { paginated } from '../utils/pagination.js';
import { inTransaction } from '../utils/transactions.js';

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function ensureReference(Model, id, businessId, field) {
  if (id == null) return;
  const exists = await Model.exists({ _id: id, businessId, status: 'active' });
  if (!exists) {
    const error = new Error(`${field} does not exist in this business or is inactive.`);
    error.statusCode = 400;
    error.code = 'INVALID_REFERENCE';
    throw error;
  }
}

async function ensureBusinessCurrency(businessId, currency) {
  const mixed = await Product.exists({ businessId, currency: { $ne: currency } });
  if (mixed) throw conflict('A business can use only one currency. Currency conversion is not supported.', 'CURRENCY_MISMATCH');
}

export async function listProducts(businessId, query) {
  const filter = { businessId, status: query.status === 'inactive' ? 'inactive' : 'active' };
  if (query.category) filter.category = query.category;
  if (query.supplier) filter.supplier = query.supplier;
  if (query.status === 'low_stock') filter.$expr = { $lte: ['$quantity', '$minimumStock'] };
  if (query.status === 'out_of_stock') filter.quantity = 0;
  if (query.q) {
    const regex = new RegExp(escapeRegExp(query.q), 'i');
    filter.$or = [{ name: regex }, { sku: regex }, { description: regex }];
  }
  return paginated(Product, filter, query, ['name', 'sku', 'quantity', 'purchasePrice', 'sellingPrice', 'createdAt', 'updatedAt']);
}

export async function getProduct(businessId, id) {
  const product = await Product.findOne({ _id: id, businessId, status: 'active' }).lean();
  if (!product) throw notFound('Product not found.');
  return product;
}

export async function createProduct(businessId, userId, input) {
  await ensureReference(Category, input.category, businessId, 'Category');
  await ensureReference(Supplier, input.supplier, businessId, 'Supplier');
  await ensureBusinessCurrency(businessId, input.currency);

  const quantity = input.quantity ?? 0;
  if (quantity === 0) return Product.create({ ...input, businessId });

  return inTransaction(async (session) => {
    const [product] = await Product.create([{ ...input, businessId }], { session });
    await StockMovement.create([{
      businessId,
      product: product._id,
      movementType: 'adjustment_in',
      quantity,
      previousStock: 0,
      newStock: quantity,
      reason: 'Initial product stock',
      createdBy: userId,
    }], { session });
    return product;
  });
}

export async function updateProduct(businessId, id, input, userId) {
  const { stockAdjustment, ...fields } = input;
  if (Object.hasOwn(input, 'category')) await ensureReference(Category, input.category, businessId, 'Category');
  if (Object.hasOwn(input, 'supplier')) await ensureReference(Supplier, input.supplier, businessId, 'Supplier');

  async function save(session) {
    const product = await Product.findOne({ _id: id, businessId, status: 'active' }).session(session ?? null);
    if (!product) throw notFound('Product not found.');
    Object.assign(product, fields);
    if (stockAdjustment) {
      const previousStock = product.quantity;
      const { quantity, expectedQuantity } = stockAdjustment;
      if (previousStock !== expectedQuantity) {
        throw conflict('Stock changed since you opened this product. Reload the catalog and try again.', 'STOCK_CHANGED');
      }
      product.quantity = quantity;
      if (quantity !== previousStock) {
        await StockMovement.create([{
          businessId, product: product._id, createdBy: userId,
          movementType: quantity > previousStock ? 'adjustment_in' : 'adjustment_out',
          quantity: Math.abs(quantity - previousStock), previousStock, newStock: quantity,
          reason: 'Stock updated in product catalog',
        }], { session });
      }
    }
    await product.save({ session });
    return product;
  }

  return stockAdjustment ? inTransaction(save) : save();
}

export async function deactivateProduct(businessId, id) {
  const product = await Product.findOne({ _id: id, businessId, status: 'active' });
  if (!product) throw notFound('Product not found.');
  product.status = 'inactive';
  await product.save();
  return { id: String(product._id), status: product.status };
}
