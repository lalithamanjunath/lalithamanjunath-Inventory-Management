import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { Product } from '../models/index.js';
import { serialize } from '../utils/money.js';
import { sendData, sendList } from '../utils/response.js';

test('serialization preserves JSON primitives', () => {
  for (const value of ['Stockroom', 'x', '', 0, 42.5, true, false, null, undefined]) {
    assert.equal(serialize(value), value);
  }
});

test('serialization copies nested values, converts BSON types, and omits private fields', () => {
  const id = new mongoose.Types.ObjectId();
  const price = mongoose.Types.Decimal128.fromString('12.3400');
  const createdAt = new Date('2026-01-02T03:04:05.000Z');
  const nested = Object.freeze({ text: 'Notebook', active: false, count: 3, password: 'private' });
  const items = Object.freeze([nested, id, price, null]);
  const source = Object.freeze({
    _id: id,
    businessId: id,
    createdAt,
    items,
    __v: 1,
    idempotencyKey: 'private',
    requestHash: 'private',
    missing: undefined,
  });

  const result = serialize(source);
  assert.deepEqual(result, {
    id: id.toHexString(),
    createdAt: '2026-01-02T03:04:05.000Z',
    items: [{ text: 'Notebook', active: false, count: 3 }, id.toHexString(), '12.3400', null],
  });
  assert.notStrictEqual(result.items, source.items);
  assert.notStrictEqual(result.items[0], nested);
  assert.equal(source._id, id);
  assert.equal(source.createdAt, createdAt);
  assert.equal(source.items[0].password, 'private');
});

test('API response helpers serialize a Mongoose document and preserve response envelopes', () => {
  const product = new Product({
    businessId: new mongoose.Types.ObjectId(),
    name: 'Notebook',
    sku: 'NOTE-1',
    purchasePrice: '12.3400',
    sellingPrice: '15.00',
    currency: 'USD',
    quantity: 4,
  });
  const original = product.toObject();
  const response = {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = JSON.parse(JSON.stringify(body)); },
  };

  sendData(response, product, 201);
  assert.equal(response.statusCode, 201);
  const { data } = response.body;
  assert.equal(data.id, String(product._id));
  assert.equal(data.name, 'Notebook');
  assert.equal(data.quantity, 4);
  assert.equal(data.purchasePrice, '12.3400');
  assert.equal(data.sellingPrice, '15.00');
  assert.equal(data.category, null);
  assert.ok(!Object.hasOwn(data, 'businessId'));

  const pagination = { page: 1, limit: 25, total: 1, totalPages: 1 };
  sendList(response, [product], pagination);
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, { data: [data], pagination });
  assert.deepEqual(product.toObject(), original);
});
