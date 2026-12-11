import mongoose from 'mongoose';
import { addTenantValidation, businessIdField } from './tenant.js';

const { Schema } = mongoose;

const supplierSchema = new Schema(
  {
    businessId: businessIdField,
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 180 },
    contactPerson: { type: String, trim: true, maxlength: 120 },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address.'],
    },
    phone: { type: String, trim: true, maxlength: 40 },
    address: {
      street: { type: String, trim: true, maxlength: 200 },
      city: { type: String, trim: true, maxlength: 100 },
      state: { type: String, trim: true, maxlength: 100 },
      postalCode: { type: String, trim: true, maxlength: 30 },
      country: { type: String, trim: true, maxlength: 100 },
    },
    notes: { type: String, trim: true, maxlength: 4000 },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', required: true },
  },
  { timestamps: true },
);

supplierSchema.index({ businessId: 1, name: 1 });
supplierSchema.index({ businessId: 1, email: 1 }, { sparse: true });
addTenantValidation(supplierSchema);

const Supplier = mongoose.models.Supplier || mongoose.model('Supplier', supplierSchema);
export { Supplier };
export default Supplier;
