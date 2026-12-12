import { Router } from 'express';
import { deleteCategory, getCategories, postCategory, putCategory } from '../controllers/categoryController.js';
import { authorize, requireAuth, requireDatabase, validateRequest } from '../middleware/security.js';
import { idParams } from '../validators/common.js';
import { categoryCreateSchema, categoryListSchema, categoryUpdateSchema } from '../validators/schemas.js';

const categoryRoutes = Router();
categoryRoutes.use(requireDatabase, requireAuth);
categoryRoutes.get('/', validateRequest({ query: categoryListSchema }), getCategories);
categoryRoutes.post('/', authorize('owner', 'manager'), validateRequest({ body: categoryCreateSchema }), postCategory);
categoryRoutes.put('/:id', authorize('owner', 'manager'), validateRequest({ params: idParams, body: categoryUpdateSchema }), putCategory);
categoryRoutes.delete('/:id', authorize('owner', 'manager'), validateRequest({ params: idParams }), deleteCategory);
export default categoryRoutes;
