import { Router } from 'express';
import { deleteProduct, getProductById, getProducts, postProduct, putProduct } from '../controllers/productController.js';
import { authorize, requireAuth, requireDatabase, validateRequest } from '../middleware/security.js';
import { idParams } from '../validators/common.js';
import { productCreateSchema, productListSchema, productUpdateSchema } from '../validators/schemas.js';

const productRoutes = Router();
productRoutes.use(requireDatabase, requireAuth);
productRoutes.get('/', validateRequest({ query: productListSchema }), getProducts);
productRoutes.post('/', authorize('owner', 'manager'), validateRequest({ body: productCreateSchema }), postProduct);
productRoutes.get('/:id', validateRequest({ params: idParams }), getProductById);
productRoutes.put('/:id', authorize('owner', 'manager'), validateRequest({ params: idParams, body: productUpdateSchema }), putProduct);
productRoutes.delete('/:id', authorize('owner', 'manager'), validateRequest({ params: idParams }), deleteProduct);
export default productRoutes;
