import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { login, logout, me, register, updateMe } from '../controllers/authController.js';
import { acceptInvite, deleteInvitation, getInvitation, getInvitations, postInvitation } from '../controllers/invitationController.js';
import { authorize, requireAuth, requireDatabase, validateRequest } from '../middleware/security.js';
import { idParams } from '../validators/common.js';
import { invitationAcceptSchema, invitationCreateSchema, invitationTokenParams, loginSchema, profileUpdateSchema, registerSchema } from '../validators/schemas.js';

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
authRoutes.get('/invitations/accept/:token', requireDatabase, validateRequest({ params: invitationTokenParams }), getInvitation);
authRoutes.post('/invitations/accept', credentialsLimiter, requireDatabase, validateRequest({ body: invitationAcceptSchema }), acceptInvite);
authRoutes.get('/invitations', requireDatabase, requireAuth, authorize('owner'), getInvitations);
authRoutes.post('/invitations', requireDatabase, requireAuth, authorize('owner'), validateRequest({ body: invitationCreateSchema }), postInvitation);
authRoutes.delete('/invitations/:id', requireDatabase, requireAuth, authorize('owner'), validateRequest({ params: idParams }), deleteInvitation);
authRoutes.get('/me', requireDatabase, requireAuth, me);
authRoutes.patch('/me', requireDatabase, requireAuth, validateRequest({ body: profileUpdateSchema }), updateMe);

export default authRoutes;
