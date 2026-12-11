import { badRequest } from '../utils/HttpError.js';

export function readIdempotencyKey(request, _response, next) {
  const value = request.get('Idempotency-Key');
  if (value === undefined) return next();
  if (typeof value !== 'string' || value.length < 8 || value.length > 200 || /[\r\n]/.test(value)) {
    return next(badRequest('Idempotency-Key must contain 8 to 200 printable characters.'));
  }
  request.idempotencyKey = value;
  next();
}
