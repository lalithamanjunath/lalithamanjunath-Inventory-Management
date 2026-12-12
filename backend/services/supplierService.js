import { Supplier } from '../models/index.js';
import { notFound } from '../utils/HttpError.js';
import { paginated } from '../utils/pagination.js';

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeSupplier(input) {
  const value = { ...input };
  if (typeof value.address === 'string') value.address = value.address ? { street: value.address } : undefined;
  if (value.email === '') value.email = undefined;
  return value;
}

export async function listSuppliers(businessId, query) {
  const filter = { businessId, status: query.status === 'inactive' ? 'inactive' : 'active' };
  if (query.q) {
    const regex = new RegExp(escapeRegExp(query.q), 'i');
    filter.$or = [{ name: regex }, { contactPerson: regex }, { email: regex }, { phone: regex }];
  }
  return paginated(Supplier, filter, query, ['name', 'email', 'createdAt', 'updatedAt']);
}

export async function getSupplier(businessId, id) {
  const supplier = await Supplier.findOne({ _id: id, businessId }).lean();
  if (!supplier) throw notFound('Supplier not found.');
  return supplier;
}

export async function createSupplier(businessId, input) {
  return Supplier.create({ ...normalizeSupplier(input), businessId });
}

export async function updateSupplier(businessId, id, input) {
  const supplier = await Supplier.findOne({ _id: id, businessId, status: 'active' });
  if (!supplier) throw notFound('Supplier not found.');
  const { address, ...fields } = normalizeSupplier(input);
  Object.assign(supplier, fields);
  if (Object.hasOwn(input, 'address')) supplier.set('address.street', address?.street);
  await supplier.save();
  return supplier;
}

export async function deactivateSupplier(businessId, id) {
  const supplier = await Supplier.findOne({ _id: id, businessId, status: 'active' });
  if (!supplier) throw notFound('Supplier not found.');
  supplier.status = 'inactive';
  await supplier.save();
  return { id: String(supplier._id), status: supplier.status };
}
