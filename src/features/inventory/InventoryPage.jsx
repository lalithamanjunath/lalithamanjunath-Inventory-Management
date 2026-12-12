import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import FormInput from '../../components/ui/FormInput.jsx';
import Modal from '../../components/ui/Modal.jsx';
import WorkspaceSection, { FormActions, PagedTable, RequestState, primaryButton, secondaryButton, textButton } from '../../components/ui/WorkspaceSection.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { usePage, useRequest } from '../../hooks/useRequest.js';
import apiClient, { apiErrorMessage, listAll } from '../../services/apiClient.js';
import { useIdempotencyKey } from '../../services/submission.js';
import { getStockStatus, toProduct } from '../products/productUtils.js';

const movementLabels = {
  stock_in: 'Stock in', stock_out: 'Stock out', adjustment_in: 'Stock in',
  adjustment_out: 'Stock out', purchase: 'Purchase', sale: 'Sale',
};
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function InventoryPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [movementType, setMovementType] = useState('');
  const [shownProduct, setShownProduct] = useState(null);
  const [adjustment, setAdjustment] = useState(null);
  const [notice, setNotice] = useState('');
  const status = params.get('status') ?? '';
  const inventory = usePage('/inventory', { q: query.trim(), status: status || 'all', sortBy: 'name', sortOrder: 'asc' });
  const movements = usePage('/inventory/movements', {
    ...(shownProduct && { product: shownProduct.id }),
    ...(movementType && { movementType }),
  });
  const canAdjust = user.role !== 'staff';

  const stockColumns = [
    { key: 'name', header: 'Product' },
    { key: 'sku', header: 'SKU' },
    { key: 'quantity', header: 'On hand' },
    { key: 'minimumStock', header: 'Minimum stock' },
    { key: 'stockStatus', header: 'Status', render: (_, row) => {
      const stock = getStockStatus(toProduct(row));
      return <span className={`rounded-full px-2 py-1 font-semibold ${stock.className}`}>{stock.label}</span>;
    } },
    { key: 'history', header: 'History', render: (_, row) => (
      <button type="button" className={textButton} onClick={() => setShownProduct(row)}>View history</button>
    ) },
  ];
  const movementColumns = [
    { key: 'createdAt', header: 'Date', render: (value) => dateTime.format(new Date(value)) },
    { key: 'productName', header: 'Product', render: (value, row) => value || row.product },
    { key: 'movementType', header: 'Movement', render: (value) => movementLabels[value] ?? value },
    { key: 'quantity', header: 'Change', render: (value, row) => `${row.newStock > row.previousStock ? '+' : '−'}${value}` },
    { key: 'previousStock', header: 'Before' },
    { key: 'newStock', header: 'After' },
    { key: 'reason', header: 'Reason', render: (value) => <span className="block max-w-60 whitespace-normal">{value || '—'}</span> },
    { key: 'reference', header: 'Reference', render: (value) => value?.number || '—' },
    { key: 'actorName', header: 'Recorded by' },
  ];

  return (
    <div className="space-y-6">
      <WorkspaceSection title="Current stock" actions={canAdjust && (
        <div className="flex gap-2">
          <button type="button" className={secondaryButton} onClick={() => setAdjustment('out')}>Stock out</button>
          <button type="button" className={primaryButton} onClick={() => setAdjustment('in')}>Stock in</button>
        </div>
      )}>
        <div className="grid gap-3 sm:grid-cols-[minmax(180px,280px)_180px]">
          <FormInput label="Search products" type="search" maxLength={100} value={query} onChange={(event) => setQuery(event.target.value)} />
          <FormInput as="select" label="Stock status" value={status} onChange={(event) => setParams(event.target.value ? { status: event.target.value } : {})}>
            <option value="">All stock</option>
            <option value="low_stock">At or below minimum</option>
            <option value="out_of_stock">Out of stock</option>
          </FormInput>
        </div>
        {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
        <PagedTable request={inventory} columns={stockColumns} emptyTitle="No products found" emptyDescription="Products matching your stock filters will appear here." />
      </WorkspaceSection>
      <WorkspaceSection title={shownProduct ? `Stock history · ${shownProduct.name}` : 'Stock history'} actions={shownProduct && (
        <button type="button" className={textButton} onClick={() => setShownProduct(null)}>Show all products</button>
      )}>
        <div className="max-w-52">
          <FormInput as="select" label="Movement type" value={movementType} onChange={(event) => setMovementType(event.target.value)}>
            <option value="">All movements</option>
            <option value="adjustment_in">Stock-in adjustments</option>
            <option value="adjustment_out">Stock-out adjustments</option>
            <option value="purchase">Purchases</option>
            <option value="sale">Sales</option>
          </FormInput>
        </div>
        <PagedTable request={movements} columns={movementColumns} emptyTitle="No stock movements found" emptyDescription="Stock changes matching your filters will appear here." />
      </WorkspaceSection>
      {adjustment && <AdjustmentForm direction={adjustment} onClose={() => setAdjustment(null)} onSaved={(product) => {
        setAdjustment(null);
        setNotice(`${product.name} now has ${product.quantity} units on hand.`);
        inventory.reload();
        movements.reload();
      }} />}
    </div>
  );
}

function AdjustmentForm({ direction, onClose, onSaved }) {
  const load = useCallback((signal) => listAll('/products', { signal, params: { sortBy: 'name', sortOrder: 'asc' } }), []);
  const products = useRequest(load, 'Could not load products.');
  const idempotencyKey = useIdempotencyKey();
  const [productId, setProductId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const product = products.data?.find(({ id }) => id === productId);
  const close = () => { if (!busy) onClose(); };

  async function submit(event) {
    event.preventDefault();
    if (busy || !product) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const payload = {
        product: productId, quantity: Number(fields.get('quantity')), reason: fields.get('reason').trim(), reference: fields.get('reference').trim(),
      };
      const { data } = await apiClient.post(`/inventory/stock-${direction}`, payload, {
        headers: { 'Idempotency-Key': idempotencyKey(payload) },
      });
      onSaved(data.data.product);
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'Could not record the stock adjustment.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open title={direction === 'in' ? 'Record stock in' : 'Record stock out'} onClose={close}>
      {!products.data ? <RequestState request={products} /> : products.data.length === 0 ? (
        <p className="text-sm text-slate-600">Add an active product before recording stock.</p>
      ) : (
        <form className="grid gap-4" onSubmit={submit}>
          <FormInput as="select" label="Product" name="product" value={productId} onChange={(event) => setProductId(event.target.value)} required>
            <option value="">Select a product</option>
            {products.data.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.sku} ({item.quantity} on hand)</option>)}
          </FormInput>
          <FormInput label="Quantity" name="quantity" type="number" min="1" max={direction === 'out' ? product?.quantity : 2_000_000_000} required />
          <FormInput label="Reason" name="reason" minLength={3} maxLength={500} required />
          <FormInput label="Reference" name="reference" maxLength={100} />
          <FormActions busy={busy} error={error} onCancel={close} label="Record adjustment" />
        </form>
      )}
    </Modal>
  );
}
