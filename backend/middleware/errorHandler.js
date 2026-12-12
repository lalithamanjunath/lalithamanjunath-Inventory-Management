import { randomUUID } from 'node:crypto';

export function requestContext(request, response, next) {
  request.requestId = randomUUID();
  response.setHeader('X-Request-Id', request.requestId);
  next();
}

function normalizeError(error) {
  if (error?.type === 'entity.parse.failed') {
    return { statusCode: 400, code: 'REQUEST_ERROR', message: 'Request body contains invalid JSON.', details: [] };
  }
  if (error?.type === 'entity.too.large') {
    return { statusCode: 413, code: 'REQUEST_TOO_LARGE', message: 'Request body exceeds the 1 MB limit.', details: [] };
  }
  if (error?.code === 'LIMIT_FILE_SIZE') {
    return { statusCode: 400, code: 'IMAGE_TOO_LARGE', message: 'Product images must be 5 MB or smaller.', details: [] };
  }
  if (error?.code === 'LIMIT_UNEXPECTED_FILE') {
    return { statusCode: 400, code: 'INVALID_IMAGE', message: 'Send the product image as the file field.', details: [] };
  }
  if (error?.name === 'ZodError') {
    return {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed.',
      details: error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    };
  }
  if (error?.code === 11000) {
    return { statusCode: 409, code: 'DUPLICATE_RESOURCE', message: 'A record with one of these values already exists.', details: [] };
  }
  if (error?.name === 'ValidationError') {
    return {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'The record did not pass validation.',
      details: Object.values(error.errors ?? {}).map((item) => ({ path: item.path, message: item.message })),
    };
  }
  if (error?.name === 'CastError') {
    return { statusCode: 400, code: 'INVALID_IDENTIFIER', message: 'A supplied identifier is invalid.', details: [] };
  }
  if (error?.name === 'JsonWebTokenError' || error?.name === 'TokenExpiredError' || error?.name === 'NotBeforeError') {
    return { statusCode: 401, code: 'UNAUTHORIZED', message: 'Authentication is required.', details: [] };
  }
  return {
    statusCode: Number.isInteger(error?.statusCode) ? error.statusCode : Number.isInteger(error?.status) ? error.status : 500,
    code: error?.code ?? 'INTERNAL_SERVER_ERROR',
    message: error?.message ?? 'An unexpected server error occurred.',
    details: Array.isArray(error?.details) ? error.details : [],
  };
}

export function errorHandler(error, request, response, next) {
  if (response.headersSent) return next(error);

  const normalized = normalizeError(error);
  const isServerError = normalized.statusCode >= 500;
  if (isServerError) {
    console.error(`Request ${request.requestId ?? 'unknown'} failed (${error?.name ?? 'Error'}).`);
  }

  response.status(normalized.statusCode).json({
    error: {
      code: isServerError ? 'INTERNAL_SERVER_ERROR' : normalized.code,
      message: isServerError ? 'An unexpected server error occurred.' : normalized.message,
      details: isServerError ? [] : normalized.details,
      requestId: request.requestId ?? randomUUID(),
    },
  });
}
