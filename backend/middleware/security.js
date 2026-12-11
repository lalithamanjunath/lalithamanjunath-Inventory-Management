import jwt from 'jsonwebtoken';
import { getDatabaseState } from '../config/database.js';
import { User } from '../models/index.js';
import { forbidden, serviceUnavailable, unauthorized } from '../utils/HttpError.js';

export function requireDatabase(request, _response, next) {
  if (getDatabaseState(Boolean(request.app.locals.config?.mongodbUri)) !== 'connected') {
    return next(serviceUnavailable('MongoDB is not connected. Configure MONGODB_URI and retry.'));
  }
  next();
}

export async function requireAuth(request, _response, next) {
  try {
    const env = request.app.locals.config;
    if (!env.jwtSecret || Buffer.byteLength(env.jwtSecret, 'utf8') < 32) {
      return next(serviceUnavailable('Authentication is not configured. Set a JWT_SECRET of at least 32 bytes.'));
    }
    const token = request.cookies?.[env.cookieName];
    if (!token) return next(unauthorized());
    const payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    const user = await User.findById(payload.sub).select('_id businessId role status name email businessName').lean();
    if (!user || user.status !== 'active') return next(unauthorized('The user account is unavailable.'));
    request.currentUser = user;
    request.auth = {
      userId: String(user._id),
      businessId: String(user.businessId ?? user._id),
      role: user.role,
    };
    next();
  } catch (error) {
    next(error);
  }
}

export function authorize(...roles) {
  return (request, _response, next) => {
    if (!request.auth) return next(unauthorized());
    if (!roles.includes(request.auth.role)) return next(forbidden());
    next();
  };
}

export function validateRequest(schemas) {
  return (request, _response, next) => {
    try {
      if (schemas.params) request.validatedParams = schemas.params.parse(request.params);
      if (schemas.query) request.validatedQuery = schemas.query.parse(request.query);
      if (schemas.body) request.validatedBody = schemas.body.parse(request.body);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function getPagination(query) {
  const page = query.page;
  const limit = query.limit;
  return { page, limit, skip: (page - 1) * limit };
}

export function safeUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    businessName: user.businessName,
  };
}
