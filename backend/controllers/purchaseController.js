import { createPurchase, getPurchase, listPurchases } from '../services/purchaseService.js';
import { sendData, sendList } from '../utils/response.js';

export async function getPurchases(request, response) {
  const result = await listPurchases(request.auth.businessId, request.validatedQuery);
  sendList(response, result.data, result.pagination);
}

export async function getPurchaseById(request, response) {
  sendData(response, await getPurchase(request.auth.businessId, request.validatedParams.id));
}

export async function postPurchase(request, response) {
  const purchase = await createPurchase(request.auth.businessId, request.auth.userId, request.validatedBody);
  sendData(response, purchase, 201);
}
