import { createCategory, deactivateCategory, listCategories, updateCategory } from '../services/categoryService.js';
import { sendData, sendList } from '../utils/response.js';

export async function getCategories(request, response) {
  const result = await listCategories(request.auth.businessId, request.validatedQuery);
  sendList(response, result.data, result.pagination);
}

export async function postCategory(request, response) {
  const category = await createCategory(request.auth.businessId, request.validatedBody);
  sendData(response, category, 201);
}

export async function putCategory(request, response) {
  const category = await updateCategory(request.auth.businessId, request.validatedParams.id, request.validatedBody);
  sendData(response, category);
}

export async function deleteCategory(request, response) {
  sendData(response, await deactivateCategory(request.auth.businessId, request.validatedParams.id));
}
