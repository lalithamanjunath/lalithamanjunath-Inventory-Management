import {
  acceptInvitation,
  createInvitation,
  getInvitationForAcceptance,
  listInvitations,
  revokeInvitation,
} from '../services/invitationService.js';

export async function postInvitation(request, response) {
  const { invitation, token } = await createInvitation(request.auth, request.validatedBody);
  const baseUrl = request.app.locals.config.clientUrl;
  response.status(201).json({
    data: {
      ...invitation,
      inviteUrl: `${baseUrl}/invite/${token}`,
    },
  });
}

export async function getInvitations(request, response) {
  response.status(200).json({ data: await listInvitations(request.auth) });
}

export async function deleteInvitation(request, response) {
  response.status(200).json({ data: await revokeInvitation(request.auth, request.validatedParams.id) });
}

export async function getInvitation(request, response) {
  response.status(200).json({ data: await getInvitationForAcceptance(request.validatedParams.token) });
}

export async function acceptInvite(request, response) {
  const user = await acceptInvitation(request.validatedBody);
  response.status(201).json({ data: { id: String(user._id), email: user.email, role: user.role } });
}
