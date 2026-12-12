import { useEffect, useState } from 'react';
import FormInput from '../../components/ui/FormInput.jsx';
import WorkspaceSection, { primaryButton } from '../../components/ui/WorkspaceSection.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import apiClient, { apiErrorMessage } from '../../services/apiClient.js';

export default function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user.name);
  const [businessName, setBusinessName] = useState(user.businessName ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('staff');
  const [invitations, setInvitations] = useState([]);
  const [invitationBusy, setInvitationBusy] = useState(false);
  const [invitationError, setInvitationError] = useState('');
  const [inviteUrl, setInviteUrl] = useState('');
  const owner = user.role === 'owner';
  const dirty = name.trim() !== user.name || (owner && businessName.trim() !== user.businessName);

  useEffect(() => {
    if (!owner) return undefined;
    let active = true;
    apiClient.get('/auth/invitations')
      .then(({ data }) => { if (active) setInvitations(data.data); })
      .catch((requestError) => { if (active) setInvitationError(apiErrorMessage(requestError, 'Could not load invitations.')); });
    return () => { active = false; };
  }, [owner]);

  async function createInvitation(event) {
    event.preventDefault();
    if (invitationBusy) return;
    setInvitationBusy(true);
    setInvitationError('');
    setInviteUrl('');
    try {
      const { data } = await apiClient.post('/auth/invitations', { email: inviteEmail.trim(), role: inviteRole });
      setInvitations((current) => [data.data, ...current]);
      setInviteUrl(data.data.inviteUrl);
      setInviteEmail('');
    } catch (requestError) {
      setInvitationError(apiErrorMessage(requestError, 'Could not create the invitation.'));
    } finally {
      setInvitationBusy(false);
    }
  }

  async function revokeInvitation(invitation) {
    setInvitationBusy(true);
    setInvitationError('');
    try {
      const { data } = await apiClient.delete(`/auth/invitations/${invitation.id}`);
      setInvitations((current) => current.map((item) => item.id === invitation.id ? data.data : item));
    } catch (requestError) {
      setInvitationError(apiErrorMessage(requestError, 'Could not revoke the invitation.'));
    } finally {
      setInvitationBusy(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    if (busy || !dirty) return;
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const fields = {};
      if (name.trim() !== user.name) fields.name = name.trim();
      if (owner && businessName.trim() !== user.businessName) fields.businessName = businessName.trim();
      const profile = await updateProfile(fields);
      setName(profile.name);
      setBusinessName(profile.businessName ?? '');
      setSaved(true);
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'Could not save your settings.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl">
      <WorkspaceSection title="Profile and workspace">
        <form className="grid gap-4" onSubmit={save}>
          <FormInput label="Display name" value={name} onChange={(event) => { setName(event.target.value); setSaved(false); }} disabled={busy} maxLength={100} required />
          <FormInput label="Email" type="email" value={user.email} readOnly />
          <FormInput label="Role" value={user.role} readOnly className="capitalize" />
          {(owner || businessName) && (
            <FormInput label="Workspace name" value={businessName} onChange={(event) => { setBusinessName(event.target.value); setSaved(false); }}
              readOnly={!owner} disabled={busy} maxLength={120} required={owner} />
          )}
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          {saved && <p role="status" className="text-sm text-emerald-800">Settings saved.</p>}
          <button type="submit" className={`justify-self-start ${primaryButton}`} disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save settings'}</button>
        </form>
      </WorkspaceSection>
      {owner && (
        <WorkspaceSection title="Team invitations">
          <form className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_140px_auto] sm:items-end" onSubmit={createInvitation}>
            <FormInput label="Email address" type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} maxLength={254} required disabled={invitationBusy} />
            <label className="grid gap-1 text-xs font-semibold text-slate-700">
              Role
              <select value={inviteRole} onChange={(event) => setInviteRole(event.target.value)} disabled={invitationBusy} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800">
                <option value="staff">Staff</option>
                <option value="manager">Manager</option>
              </select>
            </label>
            <button type="submit" className={primaryButton} disabled={invitationBusy || !inviteEmail.trim()}>{invitationBusy ? 'Inviting…' : 'Send invitation'}</button>
          </form>
          {inviteUrl && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <p className="text-xs font-semibold text-emerald-900">Invitation created. Copy this link and send it to the user:</p>
              <input readOnly value={inviteUrl} onFocus={(event) => event.currentTarget.select()} className="mt-2 h-9 w-full rounded-lg border border-emerald-200 bg-white px-3 text-xs text-slate-700" />
            </div>
          )}
          {invitationError && <p role="alert" className="text-sm text-rose-700">{invitationError}</p>}
          {invitations.length > 0 && (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {invitations.map((invitation) => (
                <div key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{invitation.email}</p>
                    <p className="mt-0.5 text-xs capitalize text-slate-500">{invitation.role} · {invitation.status}</p>
                  </div>
                  {invitation.status === 'pending' && (
                    <button type="button" className="text-xs font-semibold text-rose-700 hover:underline" disabled={invitationBusy} onClick={() => revokeInvitation(invitation)}>Revoke</button>
                  )}
                </div>
              ))}
            </div>
          )}
        </WorkspaceSection>
      )}
    </div>
  );
}
