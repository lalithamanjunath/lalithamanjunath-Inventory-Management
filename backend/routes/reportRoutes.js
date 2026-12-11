import { Router } from 'express';
import { getDashboard, getInventoryReportController, getSalesReportController, getTopProducts } from '../controllers/reportController.js';
import { authorize, requireAuth, requireDatabase, validateRequest } from '../middleware/security.js';
import { reportQuerySchema } from '../validators/schemas.js';

const reportRoutes = Router();
reportRoutes.use(requireDatabase, requireAuth, authorize('owner', 'manager'));
reportRoutes.get('/dashboard', getDashboard);
reportRoutes.get('/sales', validateRequest({ query: reportQuerySchema }), getSalesReportController);
reportRoutes.get('/inventory', getInventoryReportController);
reportRoutes.get('/top-products', validateRequest({ query: reportQuerySchema }), getTopProducts);
export default reportRoutes;
