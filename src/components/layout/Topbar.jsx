import { Bell, ChevronDown, LogOut, Menu, Settings } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { appRoutes } from '../../app/navigation.js';
import { useAuth } from '../../context/AuthContext.jsx';
import GlobalSearch from './GlobalSearch.jsx';

function currentTitle(pathname) {
  return appRoutes.find((route) => route.path === pathname)?.title ?? 'Workspace';
}

export default function Topbar({ onMenuClick }) {
  const location = useLocation();
  const { user, signOut } = useAuth();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((name) => name[0]).join('').toUpperCase();

  async function logout() {
    setSigningOut(true);
    setSignOutError('');
    try {
      await signOut();
    } catch {
      setSignOutError('Could not sign out. Try again.');
      setSigningOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-20 flex min-h-[76px] items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur md:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden" onClick={onMenuClick} aria-label="Open navigation">
          <Menu size={20} aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Stockroom / Workspace</p>
          <h1 className="mt-0.5 truncate text-lg font-semibold tracking-[-0.03em] text-[#102a43]">{currentTitle(location.pathname)}</h1>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <GlobalSearch />
        <div className="relative">
          <button
            type="button"
            className={`relative grid size-10 place-items-center rounded-xl border transition-colors ${notificationsOpen ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-transparent text-slate-500 hover:bg-slate-100'}`}
            onClick={() => { setNotificationsOpen((value) => !value); setProfileOpen(false); }}
            aria-label="Notifications"
            aria-expanded={notificationsOpen}
          >
            <Bell size={18} aria-hidden="true" />
            <span className="absolute right-[9px] top-[8px] size-1.5 rounded-full bg-blue-600" aria-hidden="true" />
          </button>
          {notificationsOpen && (
            <div className="absolute right-0 top-12 z-30 w-[min(320px,calc(100vw-32px))] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/10">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Notifications</h2>
                <span className="rounded-full bg-blue-50 px-2 py-1 text-[10px] font-semibold text-blue-700">Preview</span>
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">Low-stock alerts and activity notifications will appear here when that module is implemented.</p>
              <Link to="/inventory" onClick={() => setNotificationsOpen(false)} className="mt-3 inline-flex text-xs font-semibold text-blue-700 hover:text-blue-800">Go to inventory</Link>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => { setProfileOpen((value) => !value); setNotificationsOpen(false); }}
            className="flex h-10 items-center gap-2 rounded-xl border border-transparent px-1.5 text-left hover:bg-slate-50 sm:gap-2.5 sm:px-2"
            aria-expanded={profileOpen}
            aria-label="Open profile menu"
          >
            <span className="grid size-8 place-items-center rounded-full bg-blue-100 text-xs font-bold text-blue-800">{initials}</span>
            <span className="hidden sm:block">
              <span className="block text-xs font-semibold text-slate-800">{user.name}</span>
              <span className="block text-[10px] capitalize text-slate-400">{user.role}</span>
            </span>
            <ChevronDown size={14} className="hidden text-slate-400 sm:block" aria-hidden="true" />
          </button>
          {profileOpen && (
            <div className="absolute right-0 top-12 z-30 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10">
              <Link to="/settings" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <Settings size={15} aria-hidden="true" /> Settings
              </Link>
              <button type="button" onClick={logout} disabled={signingOut} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                <LogOut size={15} aria-hidden="true" /> {signingOut ? 'Signing out…' : 'Sign out'}
              </button>
              {signOutError && <p role="alert" className="px-3 py-2 text-xs text-rose-700">{signOutError}</p>}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
