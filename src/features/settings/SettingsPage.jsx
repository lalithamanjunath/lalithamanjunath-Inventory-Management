import { useState } from 'react';
import FormInput from '../../components/ui/FormInput.jsx';
import WorkspaceSection, { primaryButton } from '../../components/ui/WorkspaceSection.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiErrorMessage } from '../../services/apiClient.js';

export default function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user.name);
  const [businessName, setBusinessName] = useState(user.businessName ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const owner = user.role === 'owner';
  const dirty = name.trim() !== user.name || (owner && businessName.trim() !== user.businessName);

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
    </div>
  );
}
