export function getStockStatus(product) {
  if (Number(product.stockOnHand) <= 0) return { label: 'Out of stock', className: 'bg-rose-50 text-rose-700 ring-rose-600/10' };
  if (Number(product.stockOnHand) <= Number(product.reorderLevel)) return { label: 'Low stock', className: 'bg-amber-50 text-amber-800 ring-amber-600/15' };
  return { label: 'In stock', className: 'bg-emerald-50 text-emerald-700 ring-emerald-600/10' };
}

export function formatAmount(value, currency) {
  const options = currency ? { style: 'currency', currency, currencyDisplay: 'code' } : {};
  return new Intl.NumberFormat(undefined, { ...options, minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(Number(value) || 0);
}

export function toProduct(record) {
  return {
    id: record.id,
    name: record.name,
    sku: record.sku,
    categoryId: record.category,
    supplierId: record.supplier,
    description: record.description ?? '',
    unit: record.unit || 'unit',
    image: record.image,
    currency: record.currency,
    unitCost: record.purchasePrice,
    unitPrice: record.sellingPrice,
    stockOnHand: record.quantity,
    reorderLevel: record.minimumStock,
  };
}
