import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createServer as createViteServer } from 'vite';
import { salesComparison, salesPeriods } from '../../src/features/dashboard/salesComparison.js';
import { toProduct } from '../../src/features/products/productUtils.js';
import { disconnectDatabase } from '../config/database.js';
import { getEnv } from '../config/env.js';
import { User } from '../models/index.js';
import { createServerlessApp } from '../serverless.js';

test('monthly sales comparison aligns current and previous periods across a year boundary', () => {
  const { dates, params } = salesPeriods('monthly', 2, new Date('2026-01-30T10:00:00Z'));
  assert.equal(params.startDate, '2025-10-01T00:00:00.000Z');
  const rows = salesComparison([
    { period: '2025-10-01T00:00:00Z', totalSales: '30.50' },
    { period: '2026-01-01T00:00:00Z', totalSales: '14.25' },
  ], dates, 'monthly');
  assert.deepEqual(rows.map(({ revenue, previous }) => [revenue, previous]), [[0, 30.5], [14.25, 0]]);
});

test('the connected workspace persists catalog, stock, purchases, sales, reports and settings', {
  skip: process.env.RUN_MONGODB_INTEGRATION !== '1' && 'Set RUN_MONGODB_INTEGRATION=1 to launch a temporary replica set.',
  timeout: 120_000,
}, async () => {
  const replica = new MongoMemoryReplSet({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  let api;
  let frontend;

  try {
    await replica.start();
    const mongoUri = replica.getUri('invtrack_connected_app');
    const jwtSecret = randomBytes(48).toString('base64');
    api = createServer(createServerlessApp(getEnv({ NODE_ENV: 'production', MONGODB_URI: mongoUri, JWT_SECRET: jwtSecret })));
    api.listen(0, '127.0.0.1');
    await once(api, 'listening');
    frontend = await createViteServer({
      root: fileURLToPath(new URL('../../', import.meta.url)),
      optimizeDeps: { noDiscovery: true, include: [] },
      server: { host: '127.0.0.1', port: 0, hmr: false, ws: false, watch: null, proxy: { '/api': `http://127.0.0.1:${api.address().port}` } },
    });
    await frontend.listen();
    const origin = `http://127.0.0.1:${frontend.httpServer.address().port}`;
    const request = (route, { method = 'GET', body, cookie, key } = {}) => fetch(`${origin}/api${route}`, {
      method,
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }), ...(key && { 'Idempotency-Key': key }) },
      body: body && JSON.stringify(body),
    });
    async function read(route, options, status = 200) {
      const response = await request(route, options);
      assert.equal(response.status, status, await response.clone().text());
      return (await response.json()).data;
    }

    const productsPage = await fetch(`${origin}/products`);
    assert.equal(productsPage.status, 200);
    assert.match(await productsPage.text(), /Stockroom/);
    const ready = await request('/ready');
    assert.equal(ready.status, 200);
    assert.equal((await request('/auth/me')).status, 401);
    const password = randomBytes(16).toString('hex');
    const registration = { name: 'Test Owner', businessName: 'Test Catalog', email: 'owner@example.invalid', password };
    const signUp = await request('/auth/register', { method: 'POST', body: registration });
    assert.equal(signUp.status, 201, await signUp.clone().text());
    const sessionHeader = signUp.headers.get('set-cookie');
    assert.match(sessionHeader, /HttpOnly/i);
    assert.match(sessionHeader, /Secure/i);
    const cookie = sessionHeader.split(';')[0];
    const account = await request('/auth/me', { cookie });
    assert.equal(account.headers.get('cache-control'), 'no-store');
    assert.equal((await account.json()).data.user.businessName, registration.businessName);

    const invitationEmail = 'invited.manager@example.invalid';
    const invitationResponse = await request('/auth/invitations', {
      method: 'POST', cookie,
      body: { email: invitationEmail, role: 'manager' },
    });
    assert.equal(invitationResponse.status, 201, await invitationResponse.clone().text());
    const invitationPayload = (await invitationResponse.json()).data;
    assert.equal(invitationPayload.email, invitationEmail);
    assert.equal(invitationPayload.role, 'manager');
    const invitationToken = new URL(invitationPayload.inviteUrl).pathname.split('/').pop();
    const invitePreview = await request(`/auth/invitations/accept/${invitationToken}`);
    assert.equal(invitePreview.status, 200);
    assert.equal((await invitePreview.json()).data.email, invitationEmail);
    const duplicateInvitation = await request('/auth/invitations', {
      method: 'POST', cookie,
      body: { email: invitationEmail, role: 'staff' },
    });
    assert.equal(duplicateInvitation.status, 409);
    const acceptInvitation = await request('/auth/invitations/accept', {
      method: 'POST',
      body: { token: invitationToken, name: 'Invited Manager', password },
    });
    assert.equal(acceptInvitation.status, 201, await acceptInvitation.clone().text());
    const invitationList = await read('/auth/invitations', { cookie });
    assert.equal(invitationList.find((item) => item.email === invitationEmail)?.status, 'accepted');
    const invitedLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: invitationEmail, password },
    });
    assert.equal(invitedLogin.status, 200);

    const category = await request('/categories', { method: 'POST', cookie, body: { name: 'Stationery' } });
    assert.equal(category.status, 201);
    const categoryId = (await category.json()).data.id;
    const added = await request('/products', {
      method: 'POST', cookie,
      body: { name: 'Notebook', sku: 'NB-01', category: categoryId, description: 'Hard cover', unit: 'box', purchasePrice: '2.1250', sellingPrice: '4.50', currency: 'INR', quantity: 3, minimumStock: 2 },
    });
    assert.equal(added.status, 201, await added.clone().text());
    const product = toProduct((await added.json()).data);
    assert.match(product.id, /^[a-f0-9]{24}$/);
    assert.equal(product.categoryId, categoryId);
    assert.equal(product.unitCost, '2.1250');

    const changed = await request(`/products/${product.id}`, {
      method: 'PUT', cookie,
      body: { name: 'Large notebook', stockAdjustment: { quantity: 1, expectedQuantity: 3 } },
    });
    assert.equal(changed.status, 200, await changed.clone().text());
    const record = (await changed.json()).data;
    assert.equal(record.quantity, 1);
    assert.equal(record.minimumStock, 2);
    assert.equal(record.description, 'Hard cover');
    assert.equal(record.unit, 'box');
    const stale = await request(`/products/${product.id}`, {
      method: 'PUT', cookie,
      body: { name: 'Stale update', stockAdjustment: { quantity: 2, expectedQuantity: 3 } },
    });
    assert.equal(stale.status, 409);
    const movements = (await (await request('/inventory/movements', { cookie })).json()).data;
    assert.equal(movements.length, 2);
    assert.equal(movements[0].movementType, 'adjustment_out');
    assert.equal(movements[0].newStock, 1);

    const list = (await (await request('/products?limit=100&page=1', { cookie })).json()).data;
    assert.equal(list[0].name, 'Large notebook');
    const dashboard = (await (await request('/reports/dashboard', { cookie })).json()).data;
    assert.equal(dashboard.totalProducts, 1);
    assert.equal(dashboard.totalStockQuantity, 1);
    assert.equal(dashboard.lowStockCount, 1);
    assert.equal(dashboard.currency, 'INR');
    const inventory = (await (await request('/reports/inventory', { cookie })).json()).data;
    assert.equal(inventory.byCategory[0].category, 'Stationery');

    const secondWorkspace = await request('/auth/register', { method: 'POST', body: { ...registration, email: 'other@example.invalid' } });
    assert.equal(secondWorkspace.status, 201);
    const otherCookie = secondWorkspace.headers.get('set-cookie').split(';')[0];
    assert.equal((await request(`/products/${product.id}`, { cookie: otherCookie })).status, 404);

    const supplier = await read('/suppliers', {
      method: 'POST', cookie, body: { name: 'Paper Company', email: 'paper@example.invalid', phone: '555-0182', address: 'First Street' },
    }, 201);
    const renamedSupplier = await read(`/suppliers/${supplier.id}`, { method: 'PUT', cookie, body: { name: 'Paper & Pens' } });
    assert.equal(renamedSupplier.email, 'paper@example.invalid');
    assert.equal(renamedSupplier.phone, '555-0182');
    const clearedSupplier = await read(`/suppliers/${supplier.id}`, { method: 'PUT', cookie, body: { email: '', address: '' } });
    assert.equal(clearedSupplier.email, undefined);
    assert.equal(clearedSupplier.address?.street, undefined);
    assert.equal((await request(`/categories/${categoryId}`, { method: 'DELETE', cookie })).status, 409);

    const adjustment = { product: product.id, quantity: 1, reason: 'Cycle count' };
    const adjustmentOptions = { method: 'POST', cookie, body: adjustment, key: 'test-adjustment-1' };
    const adjustments = await Promise.all([
      request('/inventory/stock-in', adjustmentOptions),
      request('/inventory/stock-in', adjustmentOptions),
    ]);
    assert.deepEqual(adjustments.map(({ status }) => status).sort(), [200, 201]);
    for (const response of adjustments) assert.equal((await response.json()).data.product.quantity, 2);
    assert.equal((await request('/inventory/stock-out', adjustmentOptions)).status, 409);
    const purchaseBody = { supplier: supplier.id, purchaseNumber: 'PUR-042', items: [{ product: product.id, quantity: 3, purchasePrice: '2.50' }], paymentStatus: 'paid' };
    const purchase = await read('/purchases', { method: 'POST', cookie, body: purchaseBody }, 201);
    assert.equal(purchase.totalAmount, '7.5');
    assert.equal((await request('/purchases', { method: 'POST', cookie, body: purchaseBody })).status, 409);
    assert.equal((await read(`/purchases?supplier=${supplier.id}`, { cookie }))[0].id, purchase.id);
    assert.deepEqual(await read('/purchases', { cookie: otherCookie }), []);

    const saleBody = { items: [{ product: product.id, quantity: 4 }], paymentMethod: 'card' };
    const sale = await read('/sales', { method: 'POST', cookie, body: saleBody, key: 'test-sale-1' }, 201);
    assert.equal(sale.totalAmount, '18');
    const replay = await read('/sales', { method: 'POST', cookie, body: saleBody, key: 'test-sale-1' });
    assert.equal(replay.id, sale.id);
    assert.equal((await request('/sales', { method: 'POST', cookie, body: saleBody })).status, 409);
    const history = await read(`/inventory/movements?product=${product.id}`, { cookie });
    assert.equal(history.length, 5);
    assert.equal(history[0].newStock, 1);
    assert.equal(history[0].productName, 'Large notebook');
    assert.equal(history[0].actorName, registration.name);
    assert.equal((await read('/inventory?status=low_stock', { cookie }))[0].id, product.id);
    assert.equal((await read('/reports/sales?interval=month', { cookie }))[0].transactions, 1);
    assert.equal((await read('/reports/top-products', { cookie }))[0].quantitySold, 4);
    assert.deepEqual(await read('/reports/purchases', { cookie }), [
      { paymentStatus: 'paid', currency: 'INR', purchases: 1, totalAmount: '7.5' },
    ]);
    assert.deepEqual(await read('/reports/purchases?endDate=2000-01-01T00:00:00Z', { cookie }), []);

    const staffEmail = 'staff@example.invalid';
    const owner = await User.findOne({ email: registration.email });
    await User.create({ name: 'Staff member', email: staffEmail, password, role: 'staff', businessId: owner._id });
    const staffLogin = await request('/auth/login', { method: 'POST', body: { email: staffEmail, password } });
    assert.equal(staffLogin.status, 200);
    const staffCookie = staffLogin.headers.get('set-cookie').split(';')[0];
    assert.equal((await request('/reports/purchases', { cookie: staffCookie })).status, 403);
    assert.equal((await request('/auth/me', { method: 'PATCH', cookie: staffCookie, body: { businessName: 'Invalid edit' } })).status, 403);
    assert.equal((await read('/auth/me', { method: 'PATCH', cookie: staffCookie, body: { name: 'Updated staff' } })).user.name, 'Updated staff');
    const updated = await read('/auth/me', { method: 'PATCH', cookie, body: { name: 'Updated owner', businessName: 'Updated workspace' } });
    assert.equal(updated.user.businessName, 'Updated workspace');
    assert.equal((await read('/auth/me', { cookie })).user.name, 'Updated owner');

    const reLogin = await request('/auth/login', { method: 'POST', body: { email: registration.email, password } });
    assert.equal(reLogin.status, 200);
    const newCookie = reLogin.headers.get('set-cookie').split(';')[0];
    assert.equal((await request(`/products/${product.id}`, { method: 'DELETE', cookie: newCookie })).status, 200);
    assert.deepEqual((await (await request('/products', { cookie: newCookie })).json()).data, []);
    assert.equal((await read(`/categories/${categoryId}`, { method: 'DELETE', cookie })).status, 'inactive');
    assert.equal((await read(`/suppliers/${supplier.id}`, { method: 'DELETE', cookie })).status, 'inactive');
    const logout = await request('/auth/logout', { method: 'POST', cookie: newCookie });
    assert.equal(logout.status, 204);
    assert.match(logout.headers.get('set-cookie'), /invtrack_session=;/);
  } finally {
    await frontend?.close();
    if (api?.listening) await new Promise((resolve) => api.close(resolve));
    try {
      await disconnectDatabase();
    } finally {
      await replica.stop();
    }
  }
});
