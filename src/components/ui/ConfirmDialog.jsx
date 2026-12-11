import Modal from './Modal.jsx';

export default function ConfirmDialog({ open, title = 'Are you sure?', message, onCancel, onConfirm, confirmLabel = 'Confirm', destructive = false, busy = false, error }) {
  return (
    <Modal open={open} title={title} onClose={onCancel} width="max-w-md">
      <p className="text-sm leading-6 text-slate-600">{message}</p>
      {error && <p role="alert" className="mt-3 text-xs text-rose-700">{error}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" disabled={busy} onClick={onCancel} className="h-9 rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
        <button type="button" disabled={busy} onClick={onConfirm} className={`h-9 rounded-xl px-3.5 text-xs font-semibold text-white disabled:opacity-60 ${destructive ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#102a43] hover:bg-[#173a5d]'}`}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}
