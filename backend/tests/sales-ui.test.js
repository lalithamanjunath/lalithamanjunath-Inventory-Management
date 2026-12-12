import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateSaleTotal, normalizeSale, paymentMethodLabel } from '../../src/features/sales/salesUtils.js';

test('sale totals apply discount before tax', () => {
  const totals = calculateSaleTotal([
    { sellingPrice: '12.50', quantity: 2 },
    { sellingPrice: '5.25', quantity: 1 },
  ], '2.50', '10');
  assert.equal(totals.subtotal, 30.25);
  assert.equal(totals.discount, 2.5);
  assert.equal(totals.tax, 2.775);
  assert.equal(totals.total, 30.525);
});

test('sale totals clamp invalid discount and tax values', () => {
  const totals = calculateSaleTotal([{ sellingPrice: '10', quantity: 1 }], '20', '125');
  assert.equal(totals.discount, 10);
  assert.equal(totals.tax, 0);
  assert.equal(totals.total, 0);
});

test('sales normalize API records and format payment methods', () => {
  const sale = normalizeSale({
    id: 'sale-1',
    invoiceNumber: 'INV-1',
    paymentMethod: 'bank_transfer',
    items: [{ product: 'p1', name: 'Notebook', sku: 'NB-1', quantity: 2, sellingPrice: '4.50', lineTotal: '9.00' }],
  });
  assert.equal(sale.invoiceNumber, 'INV-1');
  assert.equal(sale.items[0].quantity, 2);
  assert.equal(paymentMethodLabel(sale.paymentMethod), 'Bank transfer');
});
