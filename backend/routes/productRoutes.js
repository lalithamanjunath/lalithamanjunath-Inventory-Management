import { Router } from 'express';
import multer from 'multer';
import { deleteProduct, getProductById, getProducts, postProduct, postProductImage, putProduct } from '../controllers/productController.js';
import { authorize, requireAuth, requireDatabase, validateRequest } from '../middleware/security.js';
import { idParams } from '../validators/common.js';
import { productCreateSchema, productListSchema, productUpdateSchema } from '../validators/schemas.js';

const productRoutes = Router();
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});
productRoutes.use(requireDatabase, requireAuth);
productRoutes.get('/', validateRequest({ query: productListSchema }), getProducts);
productRoutes.post('/', authorize('owner', 'manager'), validateRequest({ body: productCreateSchema }), postProduct);
productRoutes.post('/upload', authorize('owner', 'manager'), imageUpload.single('file'), postProductImage);
productRoutes.get('/:id', validateRequest({ params: idParams }), getProductById);
productRoutes.put('/:id', authorize('owner', 'manager'), validateRequest({ params: idParams, body: productUpdateSchema }), putProduct);
productRoutes.delete('/:id', authorize('owner', 'manager'), validateRequest({ params: idParams }), deleteProduct);
export default productRoutes;
