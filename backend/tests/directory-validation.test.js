import assert from 'node:assert/strict';
import { test } from 'node:test';
import { categoryUpdateSchema, supplierUpdateSchema } from '../validators/schemas.js';

test('partial directory updates preserve omitted fields and accept intentional clears', () => {
  assert.deepEqual(categoryUpdateSchema.parse({ name: 'Updated' }), { name: 'Updated' });
  assert.deepEqual(supplierUpdateSchema.parse({ name: 'Updated' }), { name: 'Updated' });
  assert.deepEqual(supplierUpdateSchema.parse({ email: '', address: '' }), { email: '', address: '' });
  assert.equal(categoryUpdateSchema.safeParse({}).success, false);
  assert.equal(supplierUpdateSchema.safeParse({}).success, false);
});
