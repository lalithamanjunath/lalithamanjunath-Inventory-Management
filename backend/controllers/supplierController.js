import { createSupplier, deactivateSupplier, getSupplier, listSuppliers, updateSupplier } from '../services/supplierService.js';
import { sendData, sendList } from '../utils/response.js';

export async function getSuppliers(request, response) {
  const result = await listSuppliers(request.auth.businessId, request.validatedQuery);
  sendList(response, result.data, result.pagination);
}

export async function getSupplierById(request, response) {
  sendData(response, await getSupplier(request.auth.businessId, request.validatedParams.id));
}

export async function postSupplier(request, response) {
  sendData(response, await createSupplier(request.auth.businessId, request.validatedBody), 201);
}

export async function putSupplier(request, response) {
  sendData(response, await updateSupplier(request.auth.businessId, request.validatedParams.id, request.validatedBody));
}

export async function deleteSupplier(request, response) {
  sendData(response, await deactivateSupplier(request.auth.businessId, request.validatedParams.id));
}
