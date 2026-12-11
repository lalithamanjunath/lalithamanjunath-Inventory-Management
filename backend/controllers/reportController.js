import { getDashboardReport, getInventoryReport, getPurchaseReport, getSalesReport, getTopProductsReport } from '../services/reportService.js';
import { sendData, sendList } from '../utils/response.js';

export async function getDashboard(request, response) {
  sendData(response, await getDashboardReport(request.auth.businessId));
}

export async function getSalesReportController(request, response) {
  sendList(response, await getSalesReport(request.auth.businessId, request.validatedQuery));
}

export async function getInventoryReportController(request, response) {
  sendData(response, await getInventoryReport(request.auth.businessId));
}

export async function getTopProducts(request, response) {
  sendList(response, await getTopProductsReport(request.auth.businessId, request.validatedQuery));
}

export async function getPurchaseReportController(request, response) {
  sendData(response, await getPurchaseReport(request.auth.businessId, request.validatedQuery));
}
