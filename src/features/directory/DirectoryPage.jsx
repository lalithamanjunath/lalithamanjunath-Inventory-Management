import { useState } from 'react';
import { Link } from 'react-router-dom';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import FormInput from '../../components/ui/FormInput.jsx';
import Modal from '../../components/ui/Modal.jsx';
import WorkspaceSection, { FormActions, PagedTable, primaryButton, textButton } from '../../components/ui/WorkspaceSection.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { usePage } from '../../hooks/useRequest.js';
import apiClient, { apiErrorMessage } from '../../services/apiClient.js';

const categoryFields = [
  { name: 'name', label: 'Name', maxLength: 100, required: true },
  { name: 'description', label: 'Description', maxLength: 1000, as: 'textarea', rows: 3, className: 'h-auto py-2' },
];
const supplierFields = [
  { name: 'name', label: 'Name', maxLength: 160, required: true },
  { name: 'contactPerson', label: 'Contact person', maxLength: 120 },
  { name: 'email', label: 'Email', type: 'email', maxLength: 254 },
  { name: 'phone', label: 'Phone', type: 'tel', maxLength: 50 },
  { name: 'address', label: 'Street address', maxLength: 500 },
];

export default function DirectoryPage({ kind }) {
  const suppliers = kind === 'supplier';
  const title = suppliers ? 'Suppliers' : 'Categories';
  const path = suppliers ? '/suppliers' : '/categories';
  const fields = suppliers ? supplierFields : categoryFields;
  const { user } = useAuth();
  const canEdit = user.role !== 'staff';
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('active');
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const records = usePage(path, { q: query.trim(), status, sortBy: 'name', sortOrder: 'asc' });

  function open(mode, record) {
    setError('');
    setNotice('');
    setDialog({ mode, record });
  }

  function close() {
    if (!busy) setDialog(null);
  }

  async function save(event) {
    event?.preventDefault();
    if (busy) return;
    const { mode, record } = dialog;
    const values = event ? Object.fromEntries(new FormData(event.currentTarget)) : {};
    const payload = Object.fromEntries(fields.flatMap(({ name }) => {
      const value = values[name]?.trim();
      return value !== undefined && (mode !== 'edit' || value !== fieldValue(record, name)) ? [[name, value]] : [];
    }));
    if (event && !Object.keys(payload).length) {
      setDialog(null);
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (mode === 'add') await apiClient.post(path, payload);
      if (mode === 'edit') await apiClient.put(`${path}/${record.id}`, payload);
      if (mode === 'deactivate') await apiClient.delete(`${path}/${record.id}`);
      if (mode === 'add') {
        setStatus('active');
        setQuery('');
        records.setPage(1);
      }
      if (mode === 'deactivate' && records.data?.data.length === 1 && records.page > 1) records.setPage(records.page - 1);
      records.reload();
      setNotice(mode === 'deactivate' ? 'Record deactivated.' : 'Record saved.');
      setDialog(null);
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'Could not save this record.'));
    } finally {
      setBusy(false);
    }
  }

  const columns = [
    { key: 'name', header: 'Name' },
    ...(suppliers ? [
      { key: 'contactPerson', header: 'Contact person' },
      { key: 'email', header: 'Email' },
      { key: 'phone', header: 'Phone' },
      { key: 'address', header: 'Address', render: (address) => address && Object.values(address).filter(Boolean).join(', ') || '—' },
      { key: 'purchases', header: 'Purchases', render: (_, row) => <Link to={`/purchases?supplier=${row.id}`} className={textButton}>View purchases</Link> },
    ] : [
      { key: 'description', header: 'Description', render: (value) => <span className="block max-w-sm whitespace-normal">{value || '—'}</span> },
      { key: 'productCount', header: 'Active products' },
    ]),
    ...(canEdit && status === 'active' ? [{
      key: 'actions', header: 'Actions', render: (_, row) => (
        <div className="flex gap-3">
          <button type="button" className={textButton} onClick={() => open('edit', row)}>Edit</button>
          <button type="button" className="text-xs font-semibold text-rose-700 hover:underline" onClick={() => open('deactivate', row)}>Deactivate</button>
        </div>
      ),
    }] : []),
  ];

  return (
    <WorkspaceSection title={title} actions={canEdit && <button type="button" className={primaryButton} onClick={() => open('add')}>Add {kind}</button>}>
      <div className="grid gap-3 sm:grid-cols-[minmax(180px,280px)_150px]">
        <FormInput label={`Search ${title.toLowerCase()}`} type="search" maxLength={100} value={query} onChange={(event) => setQuery(event.target.value)} />
        <FormInput as="select" label="Status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </FormInput>
      </div>
      {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
      <PagedTable request={records} columns={columns} emptyTitle={`No ${title.toLowerCase()} found`} emptyDescription="Records matching your filters will appear here." />
      {dialog && dialog.mode !== 'deactivate' && (
        <Modal open title={dialog.mode === 'add' ? `Add ${kind}` : `Edit ${kind}`} onClose={close}>
          <form className="grid gap-4" onSubmit={save}>
            {fields.map(({ name, ...props }) => <FormInput key={name} {...props} name={name} defaultValue={fieldValue(dialog.record, name)} />)}
            <FormActions busy={busy} error={error} onCancel={close} label={`Save ${kind}`} />
          </form>
        </Modal>
      )}
      <ConfirmDialog
        open={dialog?.mode === 'deactivate'} title={`Deactivate ${kind}?`}
        message={`Deactivate ${dialog?.record?.name} so it can no longer be selected for new records.`}
        onCancel={close} onConfirm={() => save()} confirmLabel="Deactivate" destructive busy={busy} error={error}
      />
    </WorkspaceSection>
  );
}

function fieldValue(record, name) {
  if (name === 'address') return record?.address?.street ?? '';
  return record?.[name] ?? '';
}
