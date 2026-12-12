import { Boxes } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import FormInput from '../../components/ui/FormInput.jsx';
import apiClient, { apiErrorMessage } from '../../services/apiClient.js';

export default function InvitationAcceptPage() {
  const { token } = useParams();
  const [invitation, setInvitation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient.get(`/auth/invitations/accept/${token}`)
      .then(({ data }) => { if (active) setInvitation(data.data); })
      .catch((requestError) => { if (active) setError(apiErrorMessage(requestError, 'This invitation could not be loaded.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setPending(true);
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await apiClient.post('/auth/invitations/accept', { token, name: fields.name, password: fields.password });
      setAccepted(true);
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'Could not accept this invitation.'));
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f4f7fb] p-5">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3 font-bold text-[#102a43]">
          <span className="grid size-10 place-items-center rounded-xl bg-[#102a43] text-white"><Boxes size={21} aria-hidden="true" /></span>
          Stockroom
        </div>
        {loading ? <p className="text-sm text-slate-600">Checking invitation…</p> : accepted ? (
          <>
            <h1 className="text-2xl font-semibold text-[#102a43]">Workspace joined</h1>
            <p className="mt-3 text-sm text-slate-600">Your account is ready. Sign in to continue.</p>
            <Link to="/login" className="mt-5 inline-block rounded-xl bg-[#102a43] px-4 py-2.5 text-sm font-semibold text-white">Sign in</Link>
          </>
        ) : error && !invitation ? (
          <>
            <h1 className="text-2xl font-semibold text-[#102a43]">Invitation unavailable</h1>
            <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-semibold text-[#102a43]">Join {invitation.businessName || 'the workspace'}</h1>
            <p className="mt-2 text-sm text-slate-600">Accept this {invitation.role} invitation for {invitation.email}.</p>
            <form className="mt-5 grid gap-4" onSubmit={submit}>
              <fieldset disabled={pending} className="grid gap-4">
                <FormInput label="Full name" name="name" autoComplete="name" required maxLength={100} />
                <FormInput label="Password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} hint="Use at least 12 characters." />
                {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
                <button type="submit" className="h-10 rounded-xl bg-[#102a43] text-sm font-semibold text-white disabled:opacity-60">{pending ? 'Joining…' : 'Accept invitation'}</button>
              </fieldset>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
