import { X } from 'lucide-react';
import { useEffect } from 'react';

export default function Modal({ open, title, onClose, children, width = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose?.(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="dialog-title" className={`my-auto w-full ${width} rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20`}>
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 id="dialog-title" className="text-sm font-semibold text-slate-900">{title}</h2>
          <button type="button" aria-label="Close dialog" onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"><X size={16} aria-hidden="true" /></button>
        </header>
        <div className="p-5">{children}</div>
      </section>
    </div>
  );
}
