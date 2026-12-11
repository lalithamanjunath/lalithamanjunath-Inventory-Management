import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
import { conflict, forbidden, unauthorized } from '../utils/HttpError.js';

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
  const token = issueToken(user, config, user._id);
  await user.save();
  return { user, token };
}

export async function loginUser(input, config) {
  const user = await User.findOne({ email: input.email }).select('+password');
  if (!user || user.status !== 'active' || !(await user.comparePassword(input.password))) {
    throw unauthorized('Email or password is incorrect.');
  }
  return { user, token: issueToken(user, config) };
}

export async function updateUserProfile(auth, input) {
  if (input.businessName && auth.role !== 'owner') throw forbidden('Only the owner can change the workspace name.');
  const user = await User.findOneAndUpdate(
    { _id: auth.userId, businessId: auth.businessId, role: auth.role, status: 'active' },
    { $set: input },
    { returnDocument: 'after', runValidators: true },
  );
  if (!user) throw unauthorized('The user account is unavailable.');
  return user;
}

function issueToken(user, config, businessId = user.businessId) {
  if (!config.jwtSecret || Buffer.byteLength(config.jwtSecret, 'utf8') < 32) {
    const error = new Error('Authentication is not configured. Set a JWT_SECRET of at least 32 bytes.');
    error.statusCode = 503;
    error.code = 'AUTH_NOT_CONFIGURED';
    throw error;
  }
  return jwt.sign(
    { businessId: String(businessId), role: user.role },
    config.jwtSecret,
    { algorithm: 'HS256', subject: String(user._id), expiresIn: config.jwtExpiresIn },
  );
}
