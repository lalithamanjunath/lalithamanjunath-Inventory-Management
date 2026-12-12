export default function LoadingSpinner({ label = 'Loading', size = 'size-5' }) {
  return (
    <div role="status" aria-live="polite" className="inline-flex items-center gap-2 text-xs font-medium text-slate-500">
      <span className={`${size} animate-spin rounded-full border-2 border-slate-200 border-t-blue-600`} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
