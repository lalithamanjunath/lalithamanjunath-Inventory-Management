import { Boxes } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import FormInput from '../../components/ui/FormInput.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiErrorMessage } from '../../services/apiClient.js';

export default function AuthPage({ mode }) {
  const { authenticate } = useAuth();
  const location = useLocation();
  const isRegistration = mode === 'register';
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setError('');
    setPending(true);
    const credentials = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await authenticate(mode, credentials);
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'The request could not be completed. Try again.'));
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f4f7fb] p-5">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8" aria-labelledby="auth-title">
        <div className="mb-6 flex items-center gap-3 font-bold text-[#102a43]">
          <span className="grid size-10 place-items-center rounded-xl bg-[#102a43] text-white"><Boxes size={21} aria-hidden="true" /></span>
          Stockroom
        </div>
        <h1 id="auth-title" className="mb-5 text-2xl font-semibold text-[#102a43]">{isRegistration ? 'Create your workspace' : 'Sign in'}</h1>
        <form className="grid gap-4" onSubmit={submit}>
          <fieldset disabled={pending} className="grid gap-4">
            {isRegistration && <>
              <FormInput label="Full name" name="name" autoComplete="name" required maxLength={100} />
              <FormInput label="Business name" name="businessName" autoComplete="organization" required maxLength={120} />
            </>}
            <FormInput label="Email" name="email" type="email" autoComplete="username" required maxLength={254} />
            <FormInput label="Password" name="password" type="password" autoComplete={isRegistration ? 'new-password' : 'current-password'} required minLength={isRegistration ? 12 : undefined} maxLength={128} hint={isRegistration ? 'Use at least 12 characters.' : undefined} />
            {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
            <button className="h-10 rounded-xl bg-[#102a43] text-sm font-semibold text-white hover:bg-[#173a5d] disabled:opacity-60" type="submit">
              {pending ? 'Please wait…' : isRegistration ? 'Create workspace' : 'Sign in'}
            </button>
          </fieldset>
        </form>
        <p className="mt-5 text-sm text-slate-600">
          {isRegistration ? 'Already have an account? ' : 'New to Stockroom? '}
          <Link to={isRegistration ? '/login' : '/register'} state={location.state} className="font-semibold text-blue-700 hover:underline">{isRegistration ? 'Sign in' : 'Create a workspace'}</Link>
        </p>
      </section>
    </main>
  );
}
