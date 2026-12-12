import assert from 'node:assert/strict';
import { test } from 'node:test';
import { uploadProductImage, validateProductImage } from '../services/productImageService.js';

test('product image validation accepts PNG and rejects unsupported content', () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(validateProductImage({ size: png.length, buffer: png }).mime, 'image/png');
  assert.throws(
    () => validateProductImage({ size: 4, buffer: Buffer.from('text') }),
    (error) => error instanceof Error && error.statusCode === 400 && error.code === 'INVALID_IMAGE',
  );
});

test('product image validation enforces the 5 MB size limit', () => {
  const file = { size: 5 * 1024 * 1024 + 1, buffer: Buffer.alloc(8) };
  assert.throws(
    () => validateProductImage(file),
    (error) => error instanceof Error && error.statusCode === 400 && error.code === 'IMAGE_TOO_LARGE',
  );
});

test('product image upload requires configuration and writes a public blob', async () => {
  await assert.rejects(
    () => uploadProductImage({
      businessId: 'business-1',
      file: { size: 8, buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
      token: '',
    }),
    (error) => error.statusCode === 503,
  );

  const result = await uploadProductImage({
    businessId: 'business-1',
    file: { size: 8, buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
    token: 'test-token',
    putImage: async (pathname, _buffer, options) => {
      assert.match(pathname, /^product-images\/business-1\/.+\.png$/);
      assert.equal(options.access, 'public');
      assert.equal(options.contentType, 'image/png');
      return { url: 'https://example.public.blob.vercel-storage.com/product.png' };
    },
  });
  assert.equal(result.image, 'https://example.public.blob.vercel-storage.com/product.png');
});
