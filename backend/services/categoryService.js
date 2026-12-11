import { Category, Product } from '../models/index.js';
import { conflict, notFound } from '../utils/HttpError.js';
import { paginated } from '../utils/pagination.js';

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listCategories(businessId, query) {
  const filter = { businessId, status: query.status === 'inactive' ? 'inactive' : 'active' };
  if (query.q) filter.name = new RegExp(escapeRegExp(query.q), 'i');
  const result = await paginated(Category, filter, query, ['name', 'createdAt', 'updatedAt']);
  const categoryIds = result.data.map((item) => item._id);
  if (categoryIds.length) {
    const counts = await Product.aggregate([
      { $match: { businessId: result.data[0].businessId, status: 'active', category: { $in: categoryIds } } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((item) => [String(item._id), item.count]));
    result.data = result.data.map((item) => ({ ...item, productCount: countMap.get(String(item._id)) ?? 0 }));
  }
  return result;
}

export async function createCategory(businessId, input) {
  const category = await Category.create({ ...input, businessId, normalizedName: input.name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-US') });
  return category;
}

export async function updateCategory(businessId, id, input) {
  const category = await Category.findOne({ _id: id, businessId, status: 'active' });
  if (!category) throw notFound('Category not found.');
  Object.assign(category, input);
  if (input.name) category.normalizedName = input.name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-US');
  await category.save();
  return category;
}

export async function deactivateCategory(businessId, id) {
  const category = await Category.findOne({ _id: id, businessId, status: 'active' });
  if (!category) throw notFound('Category not found.');
  const linked = await Product.exists({ businessId, category: category._id, status: 'active' });
  if (linked) throw conflict('Move or deactivate products in this category before deleting it.', 'CATEGORY_IN_USE');
  category.status = 'inactive';
  await category.save();
  return { id: String(category._id), status: category.status };
}
