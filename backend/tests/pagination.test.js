import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paginated } from '../utils/pagination.js';
import { paginationSchema } from '../validators/common.js';

test('pagination returns distinct slices with stable sorting and the existing metadata', async () => {
  const records = [1, 2, 3, 4, 5].map((id) => ({ _id: id, name: 'Same name' }));
  const filter = { status: 'active' };
  const projection = { name: 1 };
  const model = {
    find(queryFilter, queryProjection) {
      assert.deepEqual(queryFilter, filter);
      assert.deepEqual(queryProjection, projection);
      let offset;
      let size;
      return {
        sort(fields) {
          assert.deepEqual(fields, { name: 1, _id: 1 });
          return this;
        },
        skip(value) { offset = value; return this; },
        limit(value) { size = value; return this; },
        async lean() {
          assert.ok(Number.isInteger(offset));
          return records.slice(offset, offset + size);
        },
      };
    },
    async countDocuments(queryFilter) {
      assert.deepEqual(queryFilter, filter);
      return records.length;
    },
  };

  const readPage = (page) => paginated(model, filter, paginationSchema.parse({
    page, limit: '2', sortBy: 'name', sortOrder: 'asc',
  }), ['name'], projection);

  assert.deepEqual(await readPage('1'), {
    data: records.slice(0, 2),
    pagination: { page: 1, limit: 2, total: 5, totalPages: 3 },
  });
  assert.deepEqual(await readPage('2'), {
    data: records.slice(2, 4),
    pagination: { page: 2, limit: 2, total: 5, totalPages: 3 },
  });
  assert.deepEqual(await readPage('3'), {
    data: records.slice(4),
    pagination: { page: 3, limit: 2, total: 5, totalPages: 3 },
  });
  assert.deepEqual(await readPage('4'), {
    data: [],
    pagination: { page: 4, limit: 2, total: 5, totalPages: 3 },
  });
});
