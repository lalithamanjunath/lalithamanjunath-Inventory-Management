import { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import DataTable from '../../components/ui/DataTable.jsx';
import FormInput from '../../components/ui/FormInput.jsx';
import Modal from '../../components/ui/Modal.jsx';
import WorkspaceSection, { PagedTable, RequestState, primaryButton, textButton } from '../../components/ui/WorkspaceSection.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { usePage, useRequest } from '../../hooks/useRequest.js';
import { listAll } from '../../services/apiClient.js';
import { formatAmount } from '../products/productUtils.js';
import OrderForm from './OrderForm.jsx';
import { dateRangeParams, dateTime, paymentMethods, paymentStatuses } from './orderFields.js';

export default function OrdersPage({ purchasing = false }) {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [payment, setPayment] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState('');
  const supplier = purchasing ? params.get('supplier') || '' : '';
  const path = purchasing ? '/purchases' : '/sales';
  const numberField = purchasing ? 'purchaseNumber' : 'invoiceNumber';
  const dateField = purchasing ? 'purchaseDate' : 'saleDate';
  const paymentField = purchasing ? 'paymentStatus' : 'paymentMethod';
  const paymentOptions = purchasing ? paymentStatuses : paymentMethods;
  const records = usePage(path, {
    q: query.trim(), sortBy: dateField, ...dateRangeParams(start, end),
    ...(payment && { [paymentField]: payment }),
    ...(supplier && { supplier }),
  });
  const loadSuppliers = useCallback(async (signal) => {
    const groups = await Promise.all(['active', 'inactive'].map((status) => listAll('/suppliers', { signal, params: { status, sortBy: 'name', sortOrder: 'asc' } })));
    return groups.flat();
  }, []);
  const supplierList = useRequest(purchasing ? loadSuppliers : null, 'Could not load suppliers.');
  const supplierNames = new Map(supplierList.data?.map(({ id, name }) => [id, name]));

  const columns = [
    { key: numberField, header: purchasing ? 'Purchase number' : 'Invoice number', render: (value, row) => <button type="button" className={textButton} onClick={() => setSelected(row)}>{value}</button> },
    ...(purchasing ? [{ key: 'supplier', header: 'Supplier', render: (value) => supplierNames.get(value) ?? '—' }] : []),
    { key: dateField, header: 'Date', render: (value) => dateTime.format(new Date(value)) },
    { key: 'status', header: 'Status', render: (value) => <span className="capitalize">{value}</span> },
    { key: paymentField, header: purchasing ? 'Payment status' : 'Payment method', render: (value) => paymentOptions[value] },
    { key: 'totalAmount', header: 'Total', render: (value, row) => formatAmount(value, row.currency) },
  ];

  return (
    <WorkspaceSection title={purchasing ? 'Purchases' : 'Sales'} actions={(!purchasing || user.role !== 'staff') && (
      <button type="button" className={primaryButton} onClick={() => setCreating(true)}>{purchasing ? 'Receive purchase' : 'Create sale'}</button>
    )}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <FormInput label={purchasing ? 'Purchase number' : 'Invoice number'} type="search" maxLength={100} value={query} onChange={(event) => setQuery(event.target.value)} />
        {purchasing && (
          <FormInput as="select" label="Supplier" value={supplier} onChange={(event) => setParams(event.target.value ? { supplier: event.target.value } : {})}>
            <option value="">All suppliers</option>
            {supplier && !supplierNames.has(supplier) && <option value={supplier}>Selected supplier</option>}
            {supplierList.data?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </FormInput>
        )}
        <FormInput as="select" label={purchasing ? 'Payment status' : 'Payment method'} value={payment} onChange={(event) => setPayment(event.target.value)}>
          <option value="">All payments</option>
          {Object.entries(paymentOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </FormInput>
        <FormInput label="From (UTC)" type="date" value={start} max={end || undefined} onChange={(event) => setStart(event.target.value)} />
        <FormInput label="Through (UTC)" type="date" value={end} min={start || undefined} onChange={(event) => setEnd(event.target.value)} />
      </div>
      {supplierList.error && <RequestState request={supplierList} />}
      {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
      {start && end && start > end ? <p role="alert" className="text-sm text-rose-700">Choose an end date on or after the start date.</p> : (
        <PagedTable request={records} columns={columns} emptyTitle={purchasing ? 'No purchases found' : 'No sales found'} emptyDescription="Records matching your filters will appear here." />
      )}
      {creating && <OrderForm purchasing={purchasing} supplierId={supplier} onClose={() => setCreating(false)} onSaved={(record) => {
        setCreating(false);
        setSelected(record);
        setNotice(purchasing ? 'Purchase received and stock updated.' : 'Sale recorded and stock updated.');
        records.reload();
      }} />}
      {selected && (
        <Modal open title={`${purchasing ? 'Purchase' : 'Invoice'} ${selected[numberField]}`} onClose={() => setSelected(null)} width="max-w-3xl">
          <OrderDetails record={selected} purchasing={purchasing} supplier={supplierNames.get(selected.supplier)} businessName={user.businessName} />
          {!purchasing && (
            <>
              <button type="button" className={`mt-4 ${primaryButton}`} onClick={() => window.print()}>Print receipt</button>
              {createPortal(
                <div className="stockroom-print-receipt hidden print:block">
                  <h1 className="mb-3 text-xl font-semibold">Invoice {selected.invoiceNumber}</h1>
                  <OrderDetails record={selected} businessName={user.businessName} />
                </div>,
                document.body,
              )}
            </>
          )}
        </Modal>
      )}
    </WorkspaceSection>
  );
}

function OrderDetails({ record, purchasing = false, supplier, businessName }) {
  const columns = [
    { key: 'name', header: 'Product' }, { key: 'sku', header: 'SKU' }, { key: 'quantity', header: 'Quantity' },
    { key: purchasing ? 'purchasePrice' : 'sellingPrice', header: 'Unit price', render: (value) => formatAmount(value, record.currency) },
    { key: 'lineTotal', header: 'Line total', render: (value) => formatAmount(value, record.currency) },
  ];
  const items = record.items.map((item, index) => ({ ...item, id: index }));
  return (
    <div className="space-y-3">
      <div className="text-sm text-slate-600">
        {businessName && <p className="font-semibold text-slate-800">{businessName}</p>}
        <p>{dateTime.format(new Date(purchasing ? record.purchaseDate : record.saleDate))}</p>
        <p>{purchasing ? [supplier, paymentStatuses[record.paymentStatus]].filter(Boolean).join(' · ') : paymentMethods[record.paymentMethod]}</p>
      </div>
      <DataTable columns={columns} rows={items} />
      <dl className="ml-auto grid max-w-64 grid-cols-2 gap-2 text-right text-sm tabular-nums text-slate-700">
        <dt>Subtotal</dt><dd>{formatAmount(record.subtotal, record.currency)}</dd>
        {!purchasing && Number(record.discount) > 0 && <><dt>Discount</dt><dd>{formatAmount(record.discount, record.currency)}</dd></>}
        {!purchasing && Number(record.tax) > 0 && <><dt>Tax</dt><dd>{formatAmount(record.tax, record.currency)}</dd></>}
        <dt className="font-semibold">Total</dt><dd className="font-semibold">{formatAmount(record.totalAmount, record.currency)}</dd>
      </dl>
    </div>
  );
}
