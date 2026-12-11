import { createHash, randomUUID } from 'node:crypto';
import { Product, Sale, StockMovement } from '../models/index.js';
import { badRequest, conflict, notFound } from '../utils/HttpError.js';
import { decimal128FromInput, decimal128FromUnits, decimalToUnits, divideRoundHalfUp, multiplyMoneyByQuantity, toMoneyUnits } from '../utils/money.js';
import { paginated, parseDateRange } from '../utils/pagination.js';
import { inTransaction } from '../utils/transactions.js';

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function payloadHash(input) {
  return createHash('sha256').update(stableStringify(input)).digest('hex');
}

function verifyIdempotentReplay(sale, expectedHash) {
  if (sale.requestHash !== expectedHash) {
    throw conflict('This Idempotency-Key was already used with a different request.', 'IDEMPOTENCY_KEY_REUSED');
  }
  return { sale, replayed: true };
}

export async function listSales(businessId, query) {
  const filter = { businessId };
  if (query.paymentMethod) filter.paymentMethod = query.paymentMethod;
  if (query.q) filter.invoiceNumber = new RegExp(escapeRegExp(query.q), 'i');
  const dateRange = parseDateRange(query);
  if (Object.keys(dateRange).length) filter.saleDate = dateRange;
  return paginated(Sale, filter, query, ['saleDate', 'invoiceNumber', 'totalAmount', 'createdAt']);
}

export async function getSale(businessId, id) {
  const sale = await Sale.findOne({ _id: id, businessId }).lean();
  if (!sale) throw notFound('Sale not found.');
  return sale;
}

export async function createSale(businessId, userId, input, idempotencyKey) {
  const requestHash = idempotencyKey ? payloadHash(input) : undefined;
  if (idempotencyKey) {
    const existing = await Sale.findOne({ businessId, idempotencyKey }).select('+requestHash').lean();
    if (existing) return verifyIdempotentReplay(existing, requestHash);
  }

  try {
    const sale = await inTransaction(async (session) => {
      const productIds = [...new Set(input.items.map((item) => String(item.product)))];
      const products = await Product.find({ _id: { $in: productIds }, businessId, status: 'active' }).session(session);
      const productMap = new Map(products.map((product) => [String(product._id), product]));
      if (productMap.size !== productIds.length) throw badRequest('One or more products do not exist in this business or are inactive.');

      const currencies = new Set(products.map((product) => product.currency));
      if (currencies.size !== 1) throw badRequest('All products in one sale must use the same currency.');
      const currency = products[0].currency;
      const requestedByProduct = new Map();
      for (const item of input.items) {
        const id = String(item.product);
        requestedByProduct.set(id, (requestedByProduct.get(id) ?? 0) + item.quantity);
      }
      for (const [id, quantity] of requestedByProduct) {
        if (productMap.get(id).quantity < quantity) throw conflict('Insufficient stock for one or more products.', 'INSUFFICIENT_STOCK');
      }

      let subtotalUnits = 0n;
      const itemSnapshots = input.items.map((item) => {
        const product = productMap.get(String(item.product));
        const sellingPriceUnits = decimalToUnits(product.sellingPrice);
        const lineUnits = multiplyMoneyByQuantity(sellingPriceUnits, item.quantity);
        subtotalUnits += lineUnits;
        return {
          product: product._id,
          name: product.name,
          sku: product.sku,
          quantity: item.quantity,
          sellingPrice: decimal128FromUnits(sellingPriceUnits),
          purchasePrice: decimal128FromInput(product.purchasePrice.toString()),
          lineTotal: decimal128FromUnits(lineUnits),
        };
      });

      const discountUnits = toMoneyUnits(input.discount ?? '0');
      if (discountUnits > subtotalUnits) throw badRequest('Discount cannot exceed the sale subtotal.');
      const taxableUnits = subtotalUnits - discountUnits;
      const taxUnits = divideRoundHalfUp(taxableUnits * BigInt(input.taxRateBps ?? 0), 10_000n);
      const totalUnits = taxableUnits + taxUnits;
      const invoiceNumber = input.invoiceNumber ?? `INV-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${randomUUID().slice(0, 8).toUpperCase()}`;
      const saleRecord = new Sale({
        businessId,
        invoiceNumber,
        items: itemSnapshots,
        subtotal: decimal128FromUnits(subtotalUnits),
        discount: decimal128FromUnits(discountUnits),
        tax: decimal128FromUnits(taxUnits),
        totalAmount: decimal128FromUnits(totalUnits),
        currency,
        paymentMethod: input.paymentMethod,
        saleDate: input.saleDate ? new Date(input.saleDate) : new Date(),
        createdBy: userId,
        idempotencyKey,
        requestHash,
        status: 'completed',
      });
      await saleRecord.save({ session });

      for (const [id, quantity] of requestedByProduct) {
        const product = productMap.get(id);
        const previousStock = product.quantity;
        const updated = await Product.findOneAndUpdate(
          { _id: product._id, businessId, status: 'active', quantity: { $gte: quantity } },
          { $inc: { quantity: -quantity } },
          { returnDocument: 'after', runValidators: true, session },
        );
        if (!updated) throw conflict('Insufficient stock for one or more products.', 'INSUFFICIENT_STOCK');
        await StockMovement.create([{
          businessId,
          product: product._id,
          movementType: 'sale',
          quantity,
          previousStock,
          newStock: updated.quantity,
          reference: { model: 'Sale', documentId: saleRecord._id, number: invoiceNumber },
          reason: 'Sale completed',
          createdBy: userId,
        }], { session });
      }
      return saleRecord;
    });
    return { sale, replayed: false };
  } catch (error) {
    if (idempotencyKey && error?.code === 11000) {
      const existing = await Sale.findOne({ businessId, idempotencyKey }).select('+requestHash').lean();
      if (existing) return verifyIdempotentReplay(existing, requestHash);
    }
    throw error;
  }
}
