import mongoose from 'mongoose';

export const businessIdField = {
  type: mongoose.Schema.Types.ObjectId,
  ref: 'User',
  required: true,
};

/**
 * Adds best-effort save-time tenant reference checks. Compound indexes and
 * businessId-scoped queries remain the primary tenant isolation boundary.
 * Database checks are skipped while disconnected so document validation stays
 * usable without a running MongoDB instance.
 */
export function addTenantValidation(schema, collectReferences = () => []) {
  schema.pre('validate', async function validateTenantReferences() {
    if (!this.businessId || mongoose.connection.readyState !== 1 || !mongoose.models.User) {
      return;
    }

    const User = mongoose.model('User');
    const owner = await User.exists({
      _id: this.businessId,
      businessId: this.businessId,
      role: 'owner',
    }).session(this.$session());

    if (!owner) {
      this.invalidate('businessId', 'businessId must identify an existing business owner.');
      return;
    }

    for (const reference of collectReferences(this)) {
      if (!reference?.id) continue;
      const Model = mongoose.models[reference.model];
      if (!Model) continue;
      const matchesTenant = await Model.exists({
        _id: reference.id,
        businessId: this.businessId,
      }).session(this.$session());
      if (!matchesTenant) {
        this.invalidate(reference.path, `${reference.path} must belong to this business.`);
      }
    }
  });
}
