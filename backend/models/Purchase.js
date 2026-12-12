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

const purchaseItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true, trim: true, maxlength: 180 },
    sku: { type: String, required: true, trim: true, uppercase: true, maxlength: 80 },
    quantity: { type: Number, required: true, validate: positiveInteger },
    purchasePrice: { type: Schema.Types.Decimal128, required: true, validate: nonNegativeMoney },
    lineTotal: { type: Schema.Types.Decimal128, required: true, validate: nonNegativeMoney },
  },
  { _id: false },
);

const purchaseSchema = new Schema(
  {
    businessId: businessIdField,
    purchaseNumber: { type: String, required: true, trim: true, maxlength: 100 },
    supplier: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true },
    items: {
      type: [purchaseItemSchema],
      required: true,
      validate: { validator: (items) => Array.isArray(items) && items.length > 0, message: 'A purchase must contain at least one item.' },
    },
    subtotal: { type: Schema.Types.Decimal128, required: true, default: decimalZero, validate: nonNegativeMoney },
    totalAmount: { type: Schema.Types.Decimal128, required: true, default: decimalZero, validate: nonNegativeMoney },
    currency: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z]{3}$/, 'Currency must be a three-letter ISO 4217 code.'],
    },
    purchaseDate: { type: Date, required: true, default: Date.now },
    paymentStatus: { type: String, enum: ['pending', 'partial', 'paid', 'refunded'], default: 'pending', required: true },
    status: { type: String, enum: ['draft', 'ordered', 'received', 'cancelled'], default: 'draft', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

purchaseSchema.index({ businessId: 1, purchaseNumber: 1 }, { unique: true });
purchaseSchema.index({ businessId: 1, purchaseDate: -1 });
purchaseSchema.index({ businessId: 1, supplier: 1, purchaseDate: -1 });
addTenantValidation(purchaseSchema, (purchase) => [
  { model: 'Supplier', id: purchase.supplier, path: 'supplier' },
  { model: 'User', id: purchase.createdBy, path: 'createdBy' },
  ...purchase.items.map((item, index) => ({ model: 'Product', id: item.product, path: `items.${index}.product` })),
]);

const Purchase = mongoose.models.Purchase || mongoose.model('Purchase', purchaseSchema);
export { Purchase };
export default Purchase;
