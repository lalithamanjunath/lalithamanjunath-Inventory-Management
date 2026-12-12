import { createHash, randomBytes } from 'node:crypto';
import { Invitation, User } from '../models/index.js';
import { conflict, forbidden, notFound } from '../utils/HttpError.js';

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

export function safeInvitation(invitation) {
  return {
    id: String(invitation._id),
    email: invitation.email,
    role: invitation.role,
    status: invitation.status,
    expiresAt: invitation.expiresAt,
    createdAt: invitation.createdAt,
  };
}

export async function createInvitation(auth, input) {
  if (auth.role !== 'owner') throw forbidden('Only the owner can invite users.');
  if (await User.exists({ email: input.email })) {
    throw conflict('An account with this email already exists.', 'EMAIL_IN_USE');
  }
  if (await Invitation.exists({ businessId: auth.businessId, email: input.email, status: 'pending' })) {
    throw conflict('A pending invitation already exists for this email.', 'INVITATION_EXISTS');
  }

  const token = randomBytes(32).toString('hex');
  const invitation = await Invitation.create({
    businessId: auth.businessId,
    email: input.email,
    role: input.role,
    tokenHash: tokenHash(token),
    invitedBy: auth.userId,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  return { invitation: safeInvitation(invitation), token };
}

export async function listInvitations(auth) {
  if (auth.role !== 'owner') throw forbidden('Only the owner can view invitations.');
  const invitations = await Invitation.find({ businessId: auth.businessId })
    .sort({ createdAt: -1 })
    .limit(100);
  return invitations.map(safeInvitation);
}

export async function revokeInvitation(auth, id) {
  if (auth.role !== 'owner') throw forbidden('Only the owner can revoke invitations.');
  const invitation = await Invitation.findOneAndUpdate(
    { _id: id, businessId: auth.businessId, status: 'pending' },
    { $set: { status: 'revoked' } },
    { returnDocument: 'after' },
  );
  if (!invitation) throw notFound('The pending invitation was not found.');
  return safeInvitation(invitation);
}

export async function getInvitationForAcceptance(token) {
  const invitation = await Invitation.findOne({ tokenHash: tokenHash(token), status: 'pending' })
    .populate('businessId', 'businessName');
  if (!invitation) throw notFound('This invitation is invalid or no longer pending.');
  if (invitation.expiresAt <= new Date()) {
    invitation.status = 'expired';
    await invitation.save();
    throw notFound('This invitation has expired.');
  }
  return {
    email: invitation.email,
    role: invitation.role,
    businessName: invitation.businessId?.businessName ?? '',
  };
}

export async function acceptInvitation(input) {
  const invitation = await Invitation.findOne({ tokenHash: tokenHash(input.token), status: 'pending' });
  if (!invitation) throw notFound('This invitation is invalid or no longer pending.');
  if (invitation.expiresAt <= new Date()) {
    invitation.status = 'expired';
    await invitation.save();
    throw notFound('This invitation has expired.');
  }
  if (await User.exists({ email: invitation.email })) {
    throw conflict('An account with this email already exists.', 'EMAIL_IN_USE');
  }

  const user = await User.create({
    name: input.name,
    email: invitation.email,
    password: input.password,
    role: invitation.role,
    businessId: invitation.businessId,
  });
  invitation.status = 'accepted';
  invitation.acceptedAt = new Date();
  await invitation.save();
  return user;
}
