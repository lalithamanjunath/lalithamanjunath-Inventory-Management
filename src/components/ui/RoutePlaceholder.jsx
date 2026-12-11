import { ArrowUpRight, Boxes } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

export default function RoutePlaceholder({ title, description }) {
  const { pathname } = useLocation();
  const isAccountRoute = pathname === '/login' || pathname === '/register';

  return (
    <section className="mx-auto max-w-5xl" aria-labelledby="page-title">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-700">{isAccountRoute ? 'Account preview' : 'Workspace'}</p>
          <h2 id="page-title" className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-[#102a43] sm:text-[28px]">{title}</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>
        </div>
        <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-500">UI foundation</span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_10px_30px_-24px_rgba(15,23,42,0.35)]">
        <div className="flex flex-col items-start gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-blue-50 text-blue-700">
            <Boxes size={26} strokeWidth={1.7} aria-hidden="true" />
          </span>
          <div className="max-w-xl">
            <p className="text-sm font-semibold text-slate-900">This screen is still in development.</p>
          </div>
          {!isAccountRoute && (
            <Link to="/dashboard" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#102a43] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#173a5d] focus-visible:outline-offset-4 sm:ml-auto">
              Back to overview <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
