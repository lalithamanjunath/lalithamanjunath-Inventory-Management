import { createProduct, deactivateProduct, getProduct, listProducts, updateProduct } from '../services/productService.js';
import { uploadProductImage } from '../services/productImageService.js';
import { sendData, sendList } from '../utils/response.js';

export async function getProducts(request, response) {
  const result = await listProducts(request.auth.businessId, request.validatedQuery);
  sendList(response, result.data, result.pagination);
}

export async function getProductById(request, response) {
  const product = await getProduct(request.auth.businessId, request.validatedParams.id);
  sendData(response, product);
}

export async function postProduct(request, response) {
  const product = await createProduct(request.auth.businessId, request.auth.userId, request.validatedBody);
  sendData(response, product, 201);
}

export async function putProduct(request, response) {
  const product = await updateProduct(request.auth.businessId, request.validatedParams.id, request.validatedBody, request.auth.userId);
  sendData(response, product);
}

export async function deleteProduct(request, response) {
  sendData(response, await deactivateProduct(request.auth.businessId, request.validatedParams.id));
}

export async function postProductImage(request, response) {
  const result = await uploadProductImage({
    businessId: request.auth.businessId,
    file: request.file,
    token: request.app.locals.config.blobReadWriteToken,
  });
  sendData(response, result, 201);
}
