import mongoose from 'mongoose';

export const MONEY_SCALE = 10_000n;

export function toMoneyUnits(value) {
  const text = typeof value === 'number' ? String(value) : String(value ?? '');
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,4}))?$/.exec(text);
  if (!match) throw new TypeError('Money values must be non-negative decimal strings with up to four fractional digits.');
  const whole = BigInt(match[1]);
  const fraction = BigInt((match[2] ?? '').padEnd(4, '0'));
  return whole * MONEY_SCALE + fraction;
}

export function unitsToDecimalString(units) {
  const value = BigInt(units);
  if (value < 0n) throw new RangeError('Money values cannot be negative.');
  const whole = value / MONEY_SCALE;
  const fractional = String(value % MONEY_SCALE).padStart(4, '0').replace(/0+$/, '');
  return fractional ? `${whole}.${fractional}` : String(whole);
}

export function decimal128FromUnits(units) {
  return mongoose.Types.Decimal128.fromString(unitsToDecimalString(units));
}

export function decimal128FromInput(value) {
  return mongoose.Types.Decimal128.fromString(unitsToDecimalString(toMoneyUnits(value)));
}

export function decimalToUnits(value) {
  if (value === null || value === undefined) return 0n;
  return toMoneyUnits(typeof value === 'object' && typeof value.toString === 'function' ? value.toString() : value);
}

export function multiplyMoneyByQuantity(amountUnits, quantity) {
  return BigInt(amountUnits) * BigInt(quantity);
}

export function divideRoundHalfUp(numerator, denominator) {
  const top = BigInt(numerator);
  const bottom = BigInt(denominator);
  if (bottom <= 0n) throw new RangeError('Denominator must be positive.');
  return (top + bottom / 2n) / bottom;
}

export function serialize(value) {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return value.toISOString();
  if (value._bsontype === 'Decimal128' || value._bsontype === 'ObjectId') return value.toString();
  if (Array.isArray(value)) return value.map(serialize);

  const source = typeof value.toObject === 'function'
    ? value.toObject({ depopulate: true, virtuals: false })
    : value;
  const result = {};
  for (const [key, item] of Object.entries(source)) {
    if (['__v', 'businessId', 'password', 'idempotencyKey', 'requestHash'].includes(key)) continue;
    if (key === '_id') result.id = serialize(item);
    else if (item !== undefined) result[key] = serialize(item);
  }
  return result;
}
