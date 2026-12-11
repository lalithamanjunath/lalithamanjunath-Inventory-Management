const daysAgo = (days, hour = 12) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

const dailySales = Array.from({ length: 30 }, (_, index) => ({
  daysAgo: 29 - index,
  revenue: 520 + ((index * 137) % 680) + (index % 4) * 85,
  previous: 430 + ((index * 109 + 170) % 620) + (index % 3) * 70,
}));

const monthlySales = Array.from({ length: 12 }, (_, index) => {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() - (11 - index));
  return {
    label: date.toLocaleDateString('en-US', { month: 'short' }),
    revenue: 8300 + ((index * 1271) % 6900) + (index % 3) * 950,
    previous: 7200 + ((index * 1081 + 400) % 6100) + (index % 4) * 600,
  };
});

export const initialDemoData = {
  categories: [
    { id: 'cat-1', name: 'Home & Kitchen' },
    { id: 'cat-2', name: 'Office Supplies' },
    { id: 'cat-3', name: 'Personal Care' },
  ],
  products: [
    { id: 'prd-1', sku: 'HK-2041', name: 'Stoneware Mug Set', categoryId: 'cat-1', image: '/products/mug-set.jpg', unitPrice: 24.5, unitCost: 11.2, stockOnHand: 38, reorderLevel: 12 },
    { id: 'prd-2', sku: 'OS-1180', name: 'Linen Desk Planner', categoryId: 'cat-2', image: '/products/desk-planner.jpg', unitPrice: 18, unitCost: 7.5, stockOnHand: 9, reorderLevel: 10 },
    { id: 'prd-3', sku: 'PC-3077', name: 'Citrus Hand Wash', categoryId: 'cat-3', image: '/products/hand-soap.jpg', unitPrice: 12.75, unitCost: 4.1, stockOnHand: 64, reorderLevel: 16 },
    { id: 'prd-4', sku: 'HK-2265', name: 'Woven Storage Basket', categoryId: 'cat-1', image: '/products/woven-basket.webp', unitPrice: 32, unitCost: 15, stockOnHand: 6, reorderLevel: 8 },
  ],
  suppliers: [
    { id: 'sup-1', name: 'Northline Goods', email: 'orders@northline.example', phone: '+1 (555) 010-2041' },
    { id: 'sup-2', name: 'Cedar & Field Supply', email: 'hello@cedarfield.example', phone: '+1 (555) 010-1180' },
  ],
  sales: [
    { id: 'sale-1', reference: 'INV-1048', customer: 'Maple Corner Market', total: 147, createdAt: daysAgo(0, 10), status: 'Paid', items: [{ productId: 'prd-1', quantity: 4, unitPrice: 24.5 }, { productId: 'prd-3', quantity: 2, unitPrice: 24.5 }] },
    { id: 'sale-2', reference: 'INV-1047', customer: 'Studio North', total: 92, createdAt: daysAgo(1, 15), status: 'Paid', items: [{ productId: 'prd-2', quantity: 3, unitPrice: 18 }, { productId: 'prd-4', quantity: 1, unitPrice: 38 }] },
    { id: 'sale-3', reference: 'INV-1046', customer: 'Walk-in customer', total: 64, createdAt: daysAgo(3, 12), status: 'Paid', items: [{ productId: 'prd-3', quantity: 5, unitPrice: 12.8 }] },
    { id: 'sale-4', reference: 'INV-1045', customer: 'The Good Shelf', total: 128, createdAt: daysAgo(5, 16), status: 'Paid', items: [{ productId: 'prd-4', quantity: 4, unitPrice: 32 }] },
    { id: 'sale-5', reference: 'INV-1044', customer: 'Maple Corner Market', total: 196, createdAt: daysAgo(9, 11), status: 'Paid', items: [{ productId: 'prd-1', quantity: 8, unitPrice: 24.5 }] },
    { id: 'sale-6', reference: 'INV-1043', customer: 'Walk-in customer', total: 108, createdAt: daysAgo(17, 13), status: 'Paid', items: [{ productId: 'prd-2', quantity: 6, unitPrice: 18 }] },
  ],
  purchases: [
    { id: 'purchase-1', reference: 'PO-2308', supplier: 'Northline Goods', total: 560, createdAt: daysAgo(1, 9), status: 'Received' },
    { id: 'purchase-2', reference: 'PO-2307', supplier: 'Cedar & Field Supply', total: 384, createdAt: daysAgo(6, 14), status: 'In transit' },
  ],
  stockMovements: [],
  salesHistory: { daily: dailySales, monthly: monthlySales },
};
