import mongoose from 'mongoose';
import { addTenantValidation, businessIdField } from './tenant.js';

const { Schema } = mongoose;

const nonNegativeMoney = {
  validator: (value) => value == null || !value.toString().startsWith('-'),
  message: 'Money amounts must be zero or greater.',
};
const positiveInteger = {
  validator: (value) => Number.isInteger(value) && value > 0,
  message: 'Item quantity must be a positive integer.',
};
const decimalZero = () => mongoose.Types.Decimal128.fromString('0');

const saleItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true, trim: true, maxlength: 180 },
    sku: { type: String, required: true, trim: true, uppercase: true, maxlength: 80 },
    quantity: { type: Number, required: true, validate: positiveInteger },
    sellingPrice: { type: Schema.Types.Decimal128, required: true, validate: nonNegativeMoney },
    purchasePrice: { type: Schema.Types.Decimal128, required: true, validate: nonNegativeMoney },
    lineTotal: { type: Schema.Types.Decimal128, required: true, validate: nonNegativeMoney },
  },
  { _id: false },
);

const saleSchema = new Schema(
  {
    businessId: businessIdField,
    invoiceNumber: { type: String, required: true, trim: true, maxlength: 100 },
    items: {
      type: [saleItemSchema],
      required: true,
      validate: { validator: (items) => Array.isArray(items) && items.length > 0, message: 'A sale must contain at least one item.' },
    },
    subtotal: { type: Schema.Types.Decimal128, required: true, default: decimalZero, validate: nonNegativeMoney },
    discount: { type: Schema.Types.Decimal128, required: true, default: decimalZero, validate: nonNegativeMoney },
    tax: { type: Schema.Types.Decimal128, required: true, default: decimalZero, validate: nonNegativeMoney },
    totalAmount: { type: Schema.Types.Decimal128, required: true, default: decimalZero, validate: nonNegativeMoney },
    currency: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z]{3}$/, 'Currency must be a three-letter ISO 4217 code.'],
    },
    paymentMethod: { type: String, enum: ['cash', 'card', 'bank_transfer', 'mobile_money', 'credit', 'other'], required: true },
    saleDate: { type: Date, required: true, default: Date.now },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    idempotencyKey: { type: String, trim: true, maxlength: 200 },
    requestHash: { type: String, trim: true, maxlength: 64, select: false },
    status: { type: String, enum: ['draft', 'completed', 'void', 'refunded'], default: 'completed', required: true },
  },
  { timestamps: true },
);

saleSchema.index({ businessId: 1, invoiceNumber: 1 }, { unique: true });
saleSchema.index({ businessId: 1, saleDate: -1 });
saleSchema.index(
  { businessId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);
addTenantValidation(saleSchema, (sale) => [
  { model: 'User', id: sale.createdBy, path: 'createdBy' },
  ...sale.items.map((item, index) => ({ model: 'Product', id: item.product, path: `items.${index}.product` })),
]);

const Sale = mongoose.models.Sale || mongoose.model('Sale', saleSchema);
export { Sale };
export default Sale;
