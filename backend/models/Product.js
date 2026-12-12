import mongoose from 'mongoose';
import { addTenantValidation, businessIdField } from './tenant.js';

const { Schema } = mongoose;

const nonNegativeMoney = {
  validator: (value) => value == null || !value.toString().startsWith('-'),
  message: 'Money amounts must be zero or greater.',
};
const nonNegativeInteger = {
  validator: Number.isInteger,
  message: 'Quantity must be a nonnegative integer.',
};

const productSchema = new Schema(
  {
    businessId: businessIdField,
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 180 },
    sku: { type: String, required: true, trim: true, uppercase: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 4000 },
    category: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    supplier: { type: Schema.Types.ObjectId, ref: 'Supplier', default: null },
    image: { type: String, trim: true, maxlength: 2048, default: '' },
    unit: { type: String, trim: true, maxlength: 40, default: 'unit' },
    purchasePrice: { type: Schema.Types.Decimal128, required: true, validate: nonNegativeMoney },
    sellingPrice: { type: Schema.Types.Decimal128, required: true, validate: nonNegativeMoney },
    currency: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z]{3}$/, 'Currency must be a three-letter ISO 4217 code.'],
    },
    quantity: { type: Number, required: true, default: 0, min: 0, validate: nonNegativeInteger },
    minimumStock: { type: Number, required: true, default: 0, min: 0, validate: nonNegativeInteger },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', required: true },
  },
  { timestamps: true },
);

productSchema.index({ businessId: 1, sku: 1 }, { unique: true });
productSchema.index({ businessId: 1, name: 1 });
productSchema.index({ businessId: 1, category: 1 });

addTenantValidation(productSchema, (product) => [
  { model: 'Category', id: product.category, path: 'category' },
  { model: 'Supplier', id: product.supplier, path: 'supplier' },
]);

const Product = mongoose.models.Product || mongoose.model('Product', productSchema);
export { Product };
export default Product;
