import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { login, logout, me, register } from '../controllers/authController.js';
import { requireAuth, requireDatabase, validateRequest } from '../middleware/security.js';
import { loginSchema, registerSchema } from '../validators/schemas.js';

const authRoutes = Router();
const credentialsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts. Try again later.' } },
});

authRoutes.post('/register', credentialsLimiter, requireDatabase, validateRequest({ body: registerSchema }), register);
authRoutes.post('/login', credentialsLimiter, requireDatabase, validateRequest({ body: loginSchema }), login);
authRoutes.post('/logout', logout);
authRoutes.get('/me', requireDatabase, requireAuth, me);

export default authRoutes;
