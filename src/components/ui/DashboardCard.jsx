export default function DashboardCard({ title, value, note, icon: Icon, tone = 'blue' }) {
  const toneClasses = {
    blue: 'bg-blue-50 text-blue-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    navy: 'bg-slate-100 text-slate-700',
  };

  return (
    <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_24px_-24px_rgba(15,23,42,0.35)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">{title}</p>
          <p className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[#102a43]">{value}</p>
          {note && <p className="mt-2 text-[11px] leading-5 text-slate-500">{note}</p>}
        </div>
        {Icon && <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${toneClasses[tone] ?? toneClasses.blue}`}><Icon size={18} aria-hidden="true" /></span>}
      </div>
    </article>
  );
}
