import mongoose from 'mongoose';
import { addTenantValidation, businessIdField } from './tenant.js';

const { Schema } = mongoose;

const categorySchema = new Schema(
  {
    businessId: businessIdField,
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 120 },
    normalizedName: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2000 },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', required: true },
  },
  { timestamps: true },
);

categorySchema.pre('validate', function normalizeCategoryName() {
  if (this.name) {
    this.name = this.name.trim().replace(/\s+/g, ' ');
    this.normalizedName = this.name.normalize('NFKC').toLocaleLowerCase('en-US');
  }
});

categorySchema.index({ businessId: 1, normalizedName: 1 }, { unique: true });
categorySchema.index({ businessId: 1, status: 1 });
addTenantValidation(categorySchema);

const Category = mongoose.models.Category || mongoose.model('Category', categorySchema);
export { Category };
export default Category;
