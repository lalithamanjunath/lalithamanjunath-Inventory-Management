export function normalizeSale(record) {
  return {
    id: record.id,
    invoiceNumber: record.invoiceNumber,
    paymentMethod: record.paymentMethod,
    saleDate: record.saleDate,
    subtotal: record.subtotal,
    discount: record.discount,
    tax: record.tax,
    totalAmount: record.totalAmount,
    currency: record.currency,
    status: record.status,
    items: (record.items ?? []).map((item) => ({
      product: item.product,
      name: item.name,
      sku: item.sku,
      quantity: item.quantity,
      sellingPrice: item.sellingPrice,
      lineTotal: item.lineTotal,
    })),
  };
}

export function calculateSaleTotal(items, discount = '0', taxPercent = '0') {
  const subtotal = items.reduce((sum, item) => {
    const price = Number(item.sellingPrice) || 0;
    const quantity = Number(item.quantity) || 0;
    return sum + price * quantity;
  }, 0);
  const discountAmount = Math.min(Math.max(Number(discount) || 0, 0), subtotal);
  const taxable = subtotal - discountAmount;
  const taxRate = Math.min(Math.max(Number(taxPercent) || 0, 0), 100);
  const tax = taxable * taxRate / 100;
  return {
    subtotal,
    discount: discountAmount,
    tax,
    total: taxable + tax,
  };
}

export function paymentMethodLabel(method) {
  const labels = {
    cash: 'Cash',
    card: 'Card',
    bank_transfer: 'Bank transfer',
    mobile_money: 'Mobile money',
    credit: 'Credit',
    other: 'Other',
  };
  return labels[method] ?? 'Other';
}
