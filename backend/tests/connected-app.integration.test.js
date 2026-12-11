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

test('frontend proxy and serverless API share authenticated catalog data and record stock edits', {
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
    const request = (route, { method = 'GET', body, cookie } = {}) => fetch(`${origin}/api${route}`, {
      method,
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }) },
      body: body && JSON.stringify(body),
    });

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

    const category = await request('/categories', { method: 'POST', cookie, body: { name: 'Stationery' } });
    assert.equal(category.status, 201);
    const categoryId = (await category.json()).data.id;
    const added = await request('/products', {
      method: 'POST', cookie,
      body: { name: 'Notebook', sku: 'NB-01', category: categoryId, description: 'Hard cover', purchasePrice: '2.1250', sellingPrice: '4.50', currency: 'INR', quantity: 3, minimumStock: 2 },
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
    const reLogin = await request('/auth/login', { method: 'POST', body: { email: registration.email, password } });
    assert.equal(reLogin.status, 200);
    const newCookie = reLogin.headers.get('set-cookie').split(';')[0];
    assert.equal((await request(`/products/${product.id}`, { method: 'DELETE', cookie: newCookie })).status, 200);
    assert.deepEqual((await (await request('/products', { cookie: newCookie })).json()).data, []);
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
