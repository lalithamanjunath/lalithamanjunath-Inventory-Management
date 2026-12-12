import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase, getDatabaseReadiness } from '../config/database.js';
import { Product, StockMovement, User } from '../models/index.js';
import { adjustStock } from '../services/inventoryService.js';
import { listProducts } from '../services/productService.js';
import { productListSchema } from '../validators/schemas.js';

test('MongoDB replica set paginates records, rolls back stock changes, and preserves committed data across restart', {
  skip: process.env.RUN_MONGODB_INTEGRATION !== '1' && 'Set RUN_MONGODB_INTEGRATION=1 to launch a temporary replica set.',
  timeout: 120_000,
}, async () => {
  const replica = new MongoMemoryReplSet({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  const options = { nodeEnv: 'test' };

  try {
    await replica.start();
    await connectDatabase(replica.getUri('invtrack_test'), options);
    assert.deepEqual(await getDatabaseReadiness(true), {
      database: 'connected', transactions: 'supported',
    });
    await Promise.all([User.init(), Product.init(), StockMovement.init()]);
    const owner = await User.create({
      name: 'Test Owner',
      email: 'owner@example.invalid',
      password: randomBytes(24).toString('hex'),
      businessName: 'Test Store',
    });
    const businessId = String(owner._id);
    const [product] = await Product.create(['A', 'B', 'C'].map((sku) => ({
      businessId, name: `Test Product ${sku}`, sku, quantity: 4,
      currency: 'USD', purchasePrice: '1.25', sellingPrice: '2.00',
    })));

    const readPage = (page) => listProducts(businessId, productListSchema.parse({
      page, limit: '2', sortBy: 'sku', sortOrder: 'asc',
    }));
    const first = await readPage('1');
    const second = await readPage('2');
    assert.deepEqual(first.data.map(({ sku }) => sku), ['A', 'B']);
    assert.deepEqual(second.data.map(({ sku }) => sku), ['C']);
    assert.deepEqual(second.pagination, { page: 2, limit: 2, total: 3, totalPages: 2 });

    const adjustment = { product: String(product._id), quantity: 3, reason: 'Integration test' };
    const committed = await adjustStock(businessId, businessId, adjustment, 'in');
    assert.equal(committed.product.quantity, 7);
    assert.equal(committed.movement.previousStock, 4);
    assert.equal(committed.movement.newStock, 7);

    const missingActor = String(new mongoose.Types.ObjectId());
    await assert.rejects(adjustStock(businessId, missingActor, adjustment, 'in'), {
      name: 'ValidationError',
      message: /createdBy must belong to this business/,
    });
    assert.equal((await Product.findById(product._id)).quantity, 7);
    assert.equal(await StockMovement.countDocuments({ businessId, product: product._id }), 1);

    await disconnectDatabase();
    assert.deepEqual(await getDatabaseReadiness(true), {
      database: 'disconnected', transactions: 'unavailable',
    });
    assert.equal(await replica.stop({ doCleanup: false, force: false }), true);
    await replica.start();
    await connectDatabase(replica.getUri('invtrack_test'), options);
    assert.deepEqual(await getDatabaseReadiness(true), {
      database: 'connected', transactions: 'supported',
    });
    assert.equal((await Product.findById(product._id)).quantity, 7);
    const movements = await StockMovement.find({ businessId, product: product._id });
    assert.equal(movements.length, 1);
    assert.equal(movements[0].id, committed.movement.id);
  } finally {
    try {
      await disconnectDatabase();
    } finally {
      await replica.stop();
    }
  }
});
