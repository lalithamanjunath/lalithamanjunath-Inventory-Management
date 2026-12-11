export class HttpError extends Error {
  constructor(statusCode, code, message, details = []) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function badRequest(message, details = []) {
  return new HttpError(400, 'VALIDATION_ERROR', message, details);
}

export function unauthorized(message = 'Authentication is required.') {
  return new HttpError(401, 'UNAUTHORIZED', message);
}

export function forbidden(message = 'You do not have permission to perform this action.') {
  return new HttpError(403, 'FORBIDDEN', message);
}

export function notFound(message = 'The requested resource was not found.') {
  return new HttpError(404, 'NOT_FOUND', message);
}

export function conflict(message, code = 'CONFLICT') {
  return new HttpError(409, code, message);
}

export function serviceUnavailable(message = 'Database access is not configured.') {
  return new HttpError(503, 'SERVICE_UNAVAILABLE', message);
}
