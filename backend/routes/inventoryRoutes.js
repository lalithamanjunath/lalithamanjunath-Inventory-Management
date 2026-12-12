import { Router } from 'express';
import { getInventory, getStockMovements, postStockIn, postStockOut } from '../controllers/inventoryController.js';
import { readIdempotencyKey } from '../middleware/idempotency.js';
import { authorize, requireAuth, requireDatabase, validateRequest } from '../middleware/security.js';
import { inventoryListSchema, movementListSchema, stockInSchema, stockOutSchema } from '../validators/schemas.js';

const inventoryRoutes = Router();
inventoryRoutes.use(requireDatabase, requireAuth);
inventoryRoutes.get('/', validateRequest({ query: inventoryListSchema }), getInventory);
inventoryRoutes.get('/movements', validateRequest({ query: movementListSchema }), getStockMovements);
inventoryRoutes.post('/stock-in', authorize('owner', 'manager'), readIdempotencyKey, validateRequest({ body: stockInSchema }), postStockIn);
inventoryRoutes.post('/stock-out', authorize('owner', 'manager'), readIdempotencyKey, validateRequest({ body: stockOutSchema }), postStockOut);
export default inventoryRoutes;
