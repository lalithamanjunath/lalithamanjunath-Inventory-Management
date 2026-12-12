import { randomUUID } from 'node:crypto';
import { put } from '@vercel/blob';
import { HttpError, serviceUnavailable } from '../utils/HttpError.js';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const signatures = [
  { mime: 'image/jpeg', matches: (bytes) => bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff, extension: 'jpg' },
  { mime: 'image/png', matches: (bytes) => bytes.length >= 8 && bytes[0] === 0x89 && Buffer.from('PNG').equals(bytes.subarray(1, 4)) && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a, extension: 'png' },
  { mime: 'image/webp', matches: (bytes) => bytes.length >= 12 && Buffer.from('RIFF').equals(bytes.subarray(0, 4)) && Buffer.from('WEBP').equals(bytes.subarray(8, 12)), extension: 'webp' },
];

export function validateProductImage(file) {
  if (!file) throw new HttpError(400, 'IMAGE_REQUIRED', 'Choose an image file.');
  if (file.size > MAX_IMAGE_BYTES) throw new HttpError(400, 'IMAGE_TOO_LARGE', 'Product images must be 5 MB or smaller.');

  const signature = signatures.find(({ matches }) => matches(file.buffer));
  if (!signature) throw new HttpError(400, 'INVALID_IMAGE', 'Only JPEG, PNG, and WebP images are supported.');
  return signature;
}

export async function uploadProductImage({ businessId, file, token = process.env.BLOB_READ_WRITE_TOKEN, putImage = put }) {
  if (!token) throw serviceUnavailable('Product image uploads are not configured.');

  const signature = validateProductImage(file);
  const pathname = `product-images/${businessId}/${randomUUID()}.${signature.extension}`;
  const blob = await putImage(pathname, file.buffer, {
    access: 'public',
    token,
    contentType: signature.mime,
  });
  return { image: blob.url, url: blob.url };
}
