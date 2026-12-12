import { adjustStock, listInventory, listStockMovements } from '../services/inventoryService.js';
import { sendData, sendList } from '../utils/response.js';

export async function getInventory(request, response) {
  const result = await listInventory(request.auth.businessId, request.validatedQuery);
  sendList(response, result.data, result.pagination);
}

export async function postStockIn(request, response) {
  const { replayed, ...result } = await adjustStock(request.auth.businessId, request.auth.userId, request.validatedBody, 'in', request.idempotencyKey);
  sendData(response, result, replayed ? 200 : 201);
}

export async function postStockOut(request, response) {
  const { replayed, ...result } = await adjustStock(request.auth.businessId, request.auth.userId, request.validatedBody, 'out', request.idempotencyKey);
  sendData(response, result, replayed ? 200 : 201);
}

export async function getStockMovements(request, response) {
  const result = await listStockMovements(request.auth.businessId, request.validatedQuery);
  sendList(response, result.data, result.pagination);
}
