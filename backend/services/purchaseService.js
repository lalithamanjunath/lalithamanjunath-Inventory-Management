import { Purchase, Product, StockMovement, Supplier } from '../models/index.js';
import { badRequest, conflict, notFound } from '../utils/HttpError.js';
import { decimal128FromInput, decimal128FromUnits, multiplyMoneyByQuantity, toMoneyUnits } from '../utils/money.js';
import { paginated, parseDateRange } from '../utils/pagination.js';
import { inTransaction } from '../utils/transactions.js';

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listPurchases(businessId, query) {
  const filter = { businessId };
  if (query.supplier) filter.supplier = query.supplier;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.q) filter.purchaseNumber = new RegExp(escapeRegExp(query.q), 'i');
  const dateRange = parseDateRange(query);
  if (Object.keys(dateRange).length) filter.purchaseDate = dateRange;
  return paginated(Purchase, filter, query, ['purchaseDate', 'purchaseNumber', 'totalAmount', 'createdAt']);
}

export async function getPurchase(businessId, id) {
  const purchase = await Purchase.findOne({ _id: id, businessId }).lean();
  if (!purchase) throw notFound('Purchase not found.');
  return purchase;
}

export async function createPurchase(businessId, userId, input) {
  return inTransaction(async (session) => {
    const supplier = await Supplier.findOne({ _id: input.supplier, businessId, status: 'active' }).session(session);
    if (!supplier) throw badRequest('Supplier does not exist in this business or is inactive.');

    const productIds = [...new Set(input.items.map((item) => String(item.product)))];
    const products = await Product.find({ _id: { $in: productIds }, businessId, status: 'active' }).session(session);
    const productMap = new Map(products.map((product) => [String(product._id), product]));
    if (productMap.size !== productIds.length) throw badRequest('One or more products do not exist in this business or are inactive.');

    const currencies = new Set(products.map((product) => product.currency));
    if (currencies.size !== 1) throw badRequest('All products in one purchase must use the same currency.');
    const currency = products[0].currency;
    let subtotalUnits = 0n;
    const itemSnapshots = input.items.map((item) => {
      const product = productMap.get(String(item.product));
      const price = item.purchasePrice ?? product.purchasePrice.toString();
      const priceUnits = toMoneyUnits(price);
      const lineUnits = multiplyMoneyByQuantity(priceUnits, item.quantity);
      subtotalUnits += lineUnits;
      return {
        product: product._id,
        name: product.name,
        sku: product.sku,
        quantity: item.quantity,
        purchasePrice: decimal128FromInput(price),
        lineTotal: decimal128FromUnits(lineUnits),
        _price: price,
      };
    });

    const purchase = new Purchase({
      businessId,
      purchaseNumber: input.purchaseNumber,
      supplier: supplier._id,
      items: itemSnapshots.map(({ _price, ...item }) => item),
      subtotal: decimal128FromUnits(subtotalUnits),
      totalAmount: decimal128FromUnits(subtotalUnits),
      currency,
      purchaseDate: input.purchaseDate ? new Date(input.purchaseDate) : new Date(),
      paymentStatus: input.paymentStatus,
      status: 'received',
      createdBy: userId,
    });
    await purchase.save({ session });

    for (const item of itemSnapshots) {
      const product = productMap.get(String(item.product));
      const previousStock = product.quantity;
      const updated = await Product.findOneAndUpdate(
        { _id: product._id, businessId, status: 'active', quantity: { $lte: 2_000_000_000 - item.quantity } },
        { $inc: { quantity: item.quantity }, $set: { purchasePrice: decimal128FromInput(item._price) } },
        { returnDocument: 'after', runValidators: true, session },
      );
      if (!updated) throw conflict(`Receiving this purchase would exceed the maximum stock quantity for ${product.name}.`, 'STOCK_LIMIT');
      product.quantity = updated.quantity;

      await StockMovement.create([{
        businessId,
        product: product._id,
        movementType: 'purchase',
        quantity: item.quantity,
        previousStock,
        newStock: updated.quantity,
        reference: { model: 'Purchase', documentId: purchase._id, number: purchase.purchaseNumber },
        reason: 'Purchase received',
        createdBy: userId,
      }], { session });
    }

    return purchase;
  });
}
