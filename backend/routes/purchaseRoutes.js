import { Router } from 'express';
import { getPurchaseById, getPurchases, postPurchase } from '../controllers/purchaseController.js';
import { authorize, requireAuth, requireDatabase, validateRequest } from '../middleware/security.js';
import { idParams } from '../validators/common.js';
import { purchaseCreateSchema, purchaseListSchema } from '../validators/schemas.js';

const purchaseRoutes = Router();
purchaseRoutes.use(requireDatabase, requireAuth);
purchaseRoutes.get('/', validateRequest({ query: purchaseListSchema }), getPurchases);
purchaseRoutes.post('/', authorize('owner', 'manager'), validateRequest({ body: purchaseCreateSchema }), postPurchase);
purchaseRoutes.get('/:id', validateRequest({ params: idParams }), getPurchaseById);
export default purchaseRoutes;
