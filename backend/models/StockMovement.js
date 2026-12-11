import mongoose from 'mongoose';
import { addTenantValidation, businessIdField } from './tenant.js';

const { Schema } = mongoose;

const nonNegativeInteger = {
  validator: (value) => Number.isInteger(value) && value >= 0,
  message: 'Stock values must be nonnegative integers.',
};
const positiveInteger = {
  validator: (value) => Number.isInteger(value) && value > 0,
  message: 'Movement quantity must be a positive integer.',
};

const stockReferenceSchema = new Schema(
  {
    model: { type: String, enum: ['Purchase', 'Sale'] },
    documentId: { type: Schema.Types.ObjectId, refPath: 'reference.model' },
    number: { type: String, trim: true, maxlength: 100 },
  },
  { _id: false },
);

const stockMovementSchema = new Schema(
  {
    businessId: businessIdField,
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    movementType: {
      type: String,
      enum: ['stock_in', 'stock_out', 'adjustment_in', 'adjustment_out', 'purchase', 'sale'],
      required: true,
    },
    quantity: { type: Number, required: true, validate: positiveInteger },
    previousStock: { type: Number, required: true, validate: nonNegativeInteger },
    newStock: { type: Number, required: true, validate: nonNegativeInteger },
    reference: { type: stockReferenceSchema, default: undefined },
    reason: { type: String, trim: true, maxlength: 1000 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    idempotencyKey: { type: String, maxlength: 200, select: false },
    requestHash: { type: String, maxlength: 64, select: false },
  },
  { timestamps: true },
);

stockMovementSchema.pre('validate', function validateStockTransition() {
  if (this.movementType === 'stock_in' || this.movementType === 'adjustment_in' || this.movementType === 'purchase') {
    if (Number.isInteger(this.quantity) && Number.isInteger(this.previousStock) && this.newStock !== this.previousStock + this.quantity) {
      this.invalidate('newStock', 'newStock must equal previousStock plus quantity for an inbound movement.');
    }
  }
  if (this.movementType === 'stock_out' || this.movementType === 'adjustment_out' || this.movementType === 'sale') {
    if (Number.isInteger(this.quantity) && Number.isInteger(this.previousStock) && this.previousStock >= this.quantity && this.newStock !== this.previousStock - this.quantity) {
      this.invalidate('newStock', 'newStock must equal previousStock minus quantity for an outbound movement.');
    }
    if (Number.isInteger(this.quantity) && Number.isInteger(this.previousStock) && this.previousStock < this.quantity) {
      this.invalidate('quantity', 'Outbound movement cannot exceed previous stock.');
    }
  }
});

stockMovementSchema.index({ businessId: 1, product: 1, createdAt: -1 });
stockMovementSchema.index({ businessId: 1, movementType: 1, createdAt: -1 });
stockMovementSchema.index(
  { businessId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);
addTenantValidation(stockMovementSchema, (movement) => {
  const references = [
    { model: 'Product', id: movement.product, path: 'product' },
    { model: 'User', id: movement.createdBy, path: 'createdBy' },
  ];
  if (movement.reference?.model && movement.reference?.documentId) {
    references.push({
      model: movement.reference.model,
      id: movement.reference.documentId,
      path: 'reference.documentId',
    });
  }
  return references;
});

const StockMovement = mongoose.models.StockMovement || mongoose.model('StockMovement', stockMovementSchema);
export { StockMovement };
export default StockMovement;
