import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { appRoutes, canOpenRoute } from '../../app/navigation.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function GlobalSearch() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuth();
  const matches = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return [];
    return appRoutes.filter((route) => canOpenRoute(route, user.role) && `${route.title} ${route.description}`.toLowerCase().includes(normalized)).slice(0, 5);
  }, [query, user.role]);

  function selectRoute(path) {
    navigate(path);
    setQuery('');
    setOpen(false);
  }

  return (
    <div className="relative hidden w-full max-w-[360px] sm:block">
      <label className="sr-only" htmlFor="global-page-search">Search pages</label>
      <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} aria-hidden="true" />
      <input
        id="global-page-search"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false);
          if (event.key === 'Enter' && matches[0]) selectRoute(matches[0].path);
        }}
        placeholder="Search pages..."
        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-100"
      />
      {open && query.trim() && (
        <>
          <button className="fixed inset-0 z-10 cursor-default" aria-label="Close page search" onClick={() => setOpen(false)} />
          <div className="absolute left-0 right-0 top-12 z-20 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10">
            {matches.length ? matches.map((route) => (
              <button key={route.path} type="button" onClick={() => selectRoute(route.path)} className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left hover:bg-slate-50">
                <span>
                  <span className="block text-xs font-semibold text-slate-800">{route.title}</span>
                  <span className="mt-0.5 block text-[11px] text-slate-500">{route.description}</span>
                </span>
                <span className="ml-3 text-[10px] font-medium text-slate-400">Open</span>
              </button>
            )) : <p className="px-3 py-4 text-xs text-slate-500">No pages match “{query}”.</p>}
          </div>
        </>
      )}
    </div>
  );
}
