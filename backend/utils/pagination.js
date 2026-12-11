export async function paginated(Model, filter, query, allowedSortFields, projection) {
  const { page, limit } = query;
  const skip = (page - 1) * limit;
  const sortBy = allowedSortFields.includes(query.sortBy) ? query.sortBy : 'createdAt';
  const direction = query.sortOrder === 'asc' ? 1 : -1;
  const [items, total] = await Promise.all([
    Model.find(filter, projection).sort({ [sortBy]: direction, _id: direction }).skip(skip).limit(limit).lean(),
    Model.countDocuments(filter),
  ]);
  return {
    data: items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export function parseDateRange(query) {
  const filter = {};
  if (query.startDate || query.endDate) {
    filter.$gte = query.startDate ? new Date(query.startDate) : new Date('1970-01-01T00:00:00.000Z');
    filter.$lte = query.endDate ? new Date(query.endDate) : new Date();
    if (query.startDate && query.endDate && filter.$gte > filter.$lte) {
      const error = new Error('startDate must be earlier than or equal to endDate.');
      error.statusCode = 400;
      error.code = 'VALIDATION_ERROR';
      throw error;
    }
  }
  return filter;
}
