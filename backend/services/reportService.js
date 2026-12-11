import mongoose from 'mongoose';
import { Product, Purchase, Sale, StockMovement } from '../models/index.js';
import { parseDateRange } from '../utils/pagination.js';

function ensureDateRange(query) {
  const range = parseDateRange(query);
  if (query.startDate && query.endDate && range.$gte > range.$lte) {
    const error = new Error('startDate must be earlier than or equal to endDate.');
    error.statusCode = 400;
    error.code = 'VALIDATION_ERROR';
    throw error;
  }
  return range;
}

export async function getDashboardReport(businessId) {
  const [productStats, salesStats, lowStockCount, [recentSales, recentPurchases, recentMovements]] = await Promise.all([
    Product.aggregate([
      { $match: { businessId: new mongoose.Types.ObjectId(String(businessId)), status: 'active' } },
      { $group: {
        _id: null,
        totalProducts: { $sum: 1 },
        totalStockQuantity: { $sum: '$quantity' },
        inventoryValue: { $sum: { $multiply: ['$purchasePrice', { $toDecimal: '$quantity' }] } },
        currency: { $first: '$currency' },
      } },
    ]),
    Sale.aggregate([
      { $match: { businessId: new mongoose.Types.ObjectId(String(businessId)), status: 'completed' } },
      { $group: { _id: null, totalSales: { $sum: '$totalAmount' }, salesCount: { $sum: 1 }, currency: { $first: '$currency' } } },
    ]),
    Product.countDocuments({ businessId, status: 'active', $expr: { $lte: ['$quantity', '$minimumStock'] } }),
    Promise.all([
      Sale.find({ businessId, status: 'completed' }).sort({ saleDate: -1 }).limit(5).select('invoiceNumber totalAmount currency saleDate').lean(),
      Purchase.find({ businessId }).sort({ purchaseDate: -1 }).limit(5).select('purchaseNumber totalAmount currency purchaseDate status').lean(),
      StockMovement.find({ businessId }).sort({ createdAt: -1 }).limit(5).select('movementType quantity product reason createdAt').lean(),
    ]),
  ]);

  const recentOrders = [
    ...recentSales.map((item) => ({ type: 'sale', id: String(item._id), reference: item.invoiceNumber, amount: item.totalAmount, currency: item.currency, date: item.saleDate })),
    ...recentPurchases.map((item) => ({ type: 'purchase', id: String(item._id), reference: item.purchaseNumber, amount: item.totalAmount, currency: item.currency, date: item.purchaseDate, status: item.status })),
  ].sort((left, right) => new Date(right.date) - new Date(left.date));
  const recentTransactions = [
    ...recentOrders,
    ...recentMovements.map((item) => ({ type: 'stock_movement', id: String(item._id), movementType: item.movementType, quantity: item.quantity, product: String(item.product), reason: item.reason, date: item.createdAt })),
  ].sort((left, right) => new Date(right.date) - new Date(left.date)).slice(0, 10);

  return {
    totalProducts: productStats[0]?.totalProducts ?? 0,
    totalStockQuantity: productStats[0]?.totalStockQuantity ?? 0,
    inventoryValue: productStats[0]?.inventoryValue ?? '0',
    totalSales: salesStats[0]?.totalSales ?? '0',
    salesCount: salesStats[0]?.salesCount ?? 0,
    currency: productStats[0]?.currency ?? salesStats[0]?.currency ?? null,
    lowStockCount,
    recentOrders: recentOrders.slice(0, 6),
    recentTransactions,
  };
}

export async function getSalesReport(businessId, query) {
  const dateRange = ensureDateRange(query);
  const match = { businessId: Sale.db.base.Types.ObjectId.createFromHexString(String(businessId)), status: 'completed' };
  if (Object.keys(dateRange).length) match.saleDate = dateRange;
  return Sale.aggregate([
    { $match: match },
    { $group: {
      _id: { $dateTrunc: { date: '$saleDate', unit: query.interval ?? 'day', timezone: 'UTC' } },
      totalSales: { $sum: '$totalAmount' },
      transactions: { $sum: 1 },
    } },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, period: '$_id', totalSales: 1, transactions: 1 } },
  ]);
}

export async function getInventoryReport(businessId) {
  const tenant = new mongoose.Types.ObjectId(String(businessId));
  const [totals] = await Product.aggregate([
    { $match: { businessId: tenant, status: 'active' } },
    { $group: {
      _id: null,
      totalProducts: { $sum: 1 },
      totalStockQuantity: { $sum: '$quantity' },
      inventoryValue: { $sum: { $multiply: ['$purchasePrice', { $toDecimal: '$quantity' }] } },
      lowStockCount: { $sum: { $cond: [{ $lte: ['$quantity', '$minimumStock'] }, 1, 0] } },
      outOfStockCount: { $sum: { $cond: [{ $eq: ['$quantity', 0] }, 1, 0] } },
    } },
  ]);
  const byCategory = await Product.aggregate([
    { $match: { businessId: tenant, status: 'active' } },
    { $group: {
      _id: '$category',
      productCount: { $sum: 1 },
      quantity: { $sum: '$quantity' },
      inventoryValue: { $sum: { $multiply: ['$purchasePrice', { $toDecimal: '$quantity' }] } },
    } },
    { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'categoryInfo' } },
    { $unwind: { path: '$categoryInfo', preserveNullAndEmptyArrays: true } },
    { $project: { _id: 0, category: { $ifNull: ['$categoryInfo.name', 'Uncategorized'] }, productCount: 1, quantity: 1, inventoryValue: 1 } },
    { $sort: { category: 1 } },
  ]);
  return { ...(totals ?? { totalProducts: 0, totalStockQuantity: 0, inventoryValue: '0', lowStockCount: 0, outOfStockCount: 0 }), byCategory };
}

export async function getTopProductsReport(businessId, query) {
  const match = { businessId: new mongoose.Types.ObjectId(String(businessId)), status: 'completed' };
  const dateRange = ensureDateRange(query);
  if (Object.keys(dateRange).length) match.saleDate = dateRange;
  const limit = Math.min(query.limit ?? 10, 100);
  return Sale.aggregate([
    { $match: match },
    { $unwind: '$items' },
    { $group: {
      _id: '$items.product',
      name: { $first: '$items.name' },
      sku: { $first: '$items.sku' },
      quantitySold: { $sum: '$items.quantity' },
      revenue: { $sum: '$items.lineTotal' },
    } },
    { $sort: { quantitySold: -1, revenue: -1, _id: 1 } },
    { $limit: limit },
    { $project: { _id: 0, productId: '$_id', name: 1, sku: 1, quantitySold: 1, revenue: 1 } },
  ]);
}
