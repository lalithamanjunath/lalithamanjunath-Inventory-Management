import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
import { conflict, unauthorized } from '../utils/HttpError.js';

export async function registerOwner(input, config) {
  const exists = await User.exists({ email: input.email });
  if (exists) throw conflict('An account with this email already exists.', 'EMAIL_IN_USE');
  const user = new User({
    name: input.name,
    email: input.email,
    password: input.password,
    role: 'owner',
    businessName: input.businessName,
  });
  await user.save();
  const token = issueToken(user, config);
  return { user, token };
}

export async function loginUser(input, config) {
  const user = await User.findOne({ email: input.email }).select('+password');
  if (!user || user.status !== 'active' || !(await user.comparePassword(input.password))) {
    throw unauthorized('Email or password is incorrect.');
  }
  return { user, token: issueToken(user, config) };
}

function issueToken(user, config) {
  if (!config.jwtSecret || Buffer.byteLength(config.jwtSecret, 'utf8') < 32) {
    const error = new Error('Authentication is not configured. Set a JWT_SECRET of at least 32 bytes.');
    error.statusCode = 503;
    error.code = 'AUTH_NOT_CONFIGURED';
    throw error;
  }
  return jwt.sign(
    { businessId: String(user.businessId), role: user.role },
    config.jwtSecret,
    { algorithm: 'HS256', subject: String(user._id), expiresIn: config.jwtExpiresIn },
  );
}
