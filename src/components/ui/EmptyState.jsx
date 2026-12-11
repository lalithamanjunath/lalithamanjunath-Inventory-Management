import { Inbox } from 'lucide-react';

export default function EmptyState({ title = 'Nothing to show yet', description = 'Items will appear here when they are available.', icon: Icon = Inbox, action }) {
  return (
    <div className="grid min-h-40 place-items-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center">
      <div>
        <span className="mx-auto grid size-10 place-items-center rounded-xl bg-white text-slate-400 shadow-sm"><Icon size={18} aria-hidden="true" /></span>
        <h3 className="mt-3 text-sm font-semibold text-slate-800">{title}</h3>
        <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">{description}</p>
        {action && <div className="mt-4">{action}</div>}
      </div>
    </div>
  );
}
