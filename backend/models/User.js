import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address.'],
      unique: true,
      index: true,
    },
    password: {
      type: String,
      required: true,
      select: false,
      minlength: 8,
    },
    role: {
      type: String,
      enum: ['owner', 'manager', 'staff'],
      default: 'owner',
      required: true,
      index: true,
    },
    businessName: {
      type: String,
      trim: true,
      maxlength: 160,
      required: function businessNameRequired() {
        return this.role === 'owner';
      },
    },
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'disabled'],
      default: 'active',
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

userSchema.pre('validate', async function validateBusinessMembership() {
  if (this.role === 'owner') {
    // A business owner is the canonical tenant document.
    this.businessId = this._id;
    return;
  }
  if (this.businessId && mongoose.connection.readyState === 1) {
    const ownerExists = await mongoose.models.User.exists({
      _id: this.businessId,
      businessId: this.businessId,
      role: 'owner',
    });
    if (!ownerExists) {
      this.invalidate('businessId', 'businessId must reference an existing business owner.');
    }
  }
});

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.index({ businessId: 1, role: 1, status: 1 });

const User = mongoose.models.User || mongoose.model('User', userSchema);
export { User };
export default User;
