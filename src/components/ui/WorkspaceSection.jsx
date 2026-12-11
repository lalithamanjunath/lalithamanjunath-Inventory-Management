import DataTable from './DataTable.jsx';
import LoadingSpinner from './LoadingSpinner.jsx';

export const primaryButton = 'rounded-xl bg-[#102a43] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#173a5d] disabled:opacity-60';
export const secondaryButton = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50';
export const textButton = 'text-xs font-semibold text-blue-700 hover:underline';

export default function WorkspaceSection({ title, actions, children }) {
  return (
    <section className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-[#102a43]">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function RequestState({ request }) {
  if (!request.error) return <LoadingSpinner />;
  return (
    <div className="space-y-2 text-sm">
      <p role="alert" className="text-rose-700">{request.error}</p>
      <button type="button" className={textButton} onClick={request.reload}>Try again</button>
    </div>
  );
}

export function PagedTable({ request, ...props }) {
  if (!request.data) return <RequestState request={request} />;
  const { page, totalPages, total } = request.data.pagination;
  return (
    <>
      <DataTable getRowKey={(row) => row.id} rows={request.data.data} {...props} />
      {(totalPages > 1 || page > 1) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>{total} records · Page {page} of {Math.max(totalPages, 1)}</span>
          <div className="flex gap-2">
            <button type="button" className={secondaryButton} disabled={page === 1} onClick={() => request.setPage(page - 1)}>Previous</button>
            <button type="button" className={secondaryButton} disabled={page >= totalPages} onClick={() => request.setPage(page + 1)}>Next</button>
          </div>
        </div>
      )}
    </>
  );
}

export function FormActions({ busy, error, onCancel, label }) {
  return (
    <>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={secondaryButton} onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className={primaryButton} disabled={busy}>{busy ? 'Saving…' : label}</button>
      </div>
    </>
  );
}
