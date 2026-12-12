import mongoose from 'mongoose';
import { addTenantValidation, businessIdField } from './tenant.js';

const { Schema } = mongoose;

const invitationSchema = new Schema(
  {
    businessId: businessIdField,
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address.'],
    },
    role: { type: String, enum: ['manager', 'staff'], required: true },
    tokenHash: { type: String, required: true, select: false },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['pending', 'accepted', 'revoked', 'expired'], default: 'pending', required: true },
    expiresAt: { type: Date, required: true },
    acceptedAt: { type: Date },
  },
  { timestamps: true },
);

addTenantValidation(invitationSchema, (invitation) => [{ model: 'User', id: invitation.invitedBy, path: 'invitedBy' }]);
invitationSchema.index({ businessId: 1, status: 1, createdAt: -1 });
invitationSchema.index({ businessId: 1, email: 1, status: 1 });

const Invitation = mongoose.models.Invitation || mongoose.model('Invitation', invitationSchema);
export { Invitation };
export default Invitation;
