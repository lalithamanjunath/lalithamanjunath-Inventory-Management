import { Router } from 'express';
import { deleteSupplier, getSupplierById, getSuppliers, postSupplier, putSupplier } from '../controllers/supplierController.js';
import { authorize, requireAuth, requireDatabase, validateRequest } from '../middleware/security.js';
import { idParams } from '../validators/common.js';
import { supplierCreateSchema, supplierListSchema, supplierUpdateSchema } from '../validators/schemas.js';

const supplierRoutes = Router();
supplierRoutes.use(requireDatabase, requireAuth);
supplierRoutes.get('/', validateRequest({ query: supplierListSchema }), getSuppliers);
supplierRoutes.post('/', authorize('owner', 'manager'), validateRequest({ body: supplierCreateSchema }), postSupplier);
supplierRoutes.get('/:id', validateRequest({ params: idParams }), getSupplierById);
supplierRoutes.put('/:id', authorize('owner', 'manager'), validateRequest({ params: idParams, body: supplierUpdateSchema }), putSupplier);
supplierRoutes.delete('/:id', authorize('owner', 'manager'), validateRequest({ params: idParams }), deleteSupplier);
export default supplierRoutes;
