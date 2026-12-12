import { Router } from 'express';
import { getSaleById, getSales, postSale } from '../controllers/saleController.js';
import { readIdempotencyKey } from '../middleware/idempotency.js';
import { authorize, requireAuth, requireDatabase, validateRequest } from '../middleware/security.js';
import { idParams } from '../validators/common.js';
import { saleCreateSchema, saleListSchema } from '../validators/schemas.js';

const saleRoutes = Router();
saleRoutes.use(requireDatabase, requireAuth);
saleRoutes.get('/', validateRequest({ query: saleListSchema }), getSales);
saleRoutes.post('/', authorize('owner', 'manager', 'staff'), readIdempotencyKey, validateRequest({ body: saleCreateSchema }), postSale);
saleRoutes.get('/:id', validateRequest({ params: idParams }), getSaleById);
export default saleRoutes;
