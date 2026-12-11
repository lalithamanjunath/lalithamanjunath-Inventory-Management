import { createSale, getSale, listSales } from '../services/saleService.js';
import { sendData, sendList } from '../utils/response.js';

export async function getSales(request, response) {
  const result = await listSales(request.auth.businessId, request.validatedQuery);
  sendList(response, result.data, result.pagination);
}

export async function getSaleById(request, response) {
  sendData(response, await getSale(request.auth.businessId, request.validatedParams.id));
}

export async function postSale(request, response) {
  const result = await createSale(request.auth.businessId, request.auth.userId, request.validatedBody, request.idempotencyKey);
  response.setHeader('Idempotent-Replayed', result.replayed ? 'true' : 'false');
  sendData(response, result.sale, result.replayed ? 200 : 201);
}
