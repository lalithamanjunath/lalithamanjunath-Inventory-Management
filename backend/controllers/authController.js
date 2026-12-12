import { getEnv } from '../config/env.js';
import { loginUser, registerOwner, updateUserProfile } from '../services/authService.js';
import { safeUser } from '../middleware/security.js';

function cookieOptions(config, maxAge) {
  return {
    httpOnly: true,
    secure: config.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge,
  };
}

function setSession(response, config, token) {
  const match = /^([1-9]\d*)(s|m|h|d)$/.exec(config.jwtExpiresIn);
  const units = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  const maxAge = Number(match[1]) * units[match[2]];
  response.cookie(config.cookieName, token, cookieOptions(config, maxAge));
}

export async function register(request, response) {
  const config = request.app.locals.config;
  const { user, token } = await registerOwner(request.validatedBody, config);
  setSession(response, config, token);
  response.status(201).json({ data: { user: safeUser(user) } });
}

export async function login(request, response) {
  const config = request.app.locals.config;
  const { user, token } = await loginUser(request.validatedBody, config);
  setSession(response, config, token);
  response.status(200).json({ data: { user: safeUser(user) } });
}

export function logout(request, response) {
  const config = request.app.locals.config ?? getEnv();
  response.clearCookie(config.cookieName, cookieOptions(config));
  response.status(204).end();
}

export function me(request, response) {
  response.status(200).json({ data: { user: safeUser(request.currentUser) } });
}

export async function updateMe(request, response) {
  const user = await updateUserProfile(request.auth, request.validatedBody);
  response.status(200).json({ data: { user: safeUser(user) } });
}
