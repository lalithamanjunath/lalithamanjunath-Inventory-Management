import { useCallback, useRef, useState } from 'react';
import FormInput from '../../components/ui/FormInput.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { FormActions, RequestState, secondaryButton, textButton } from '../../components/ui/WorkspaceSection.jsx';
import { useRequest } from '../../hooks/useRequest.js';
import apiClient, { apiErrorMessage, listAll } from '../../services/apiClient.js';
import { useIdempotencyKey } from '../../services/submission.js';
import { formatAmount } from '../products/productUtils.js';
import { paymentMethods, paymentStatuses } from './orderFields.js';

const emptyLine = (key) => ({ key, product: '', quantity: '1', purchasePrice: '' });
const byName = { sortBy: 'name', sortOrder: 'asc' };

export default function OrderForm({ purchasing, supplierId, onClose, onSaved }) {
  const path = purchasing ? '/purchases' : '/sales';
  const load = useCallback(async (signal) => {
    const [products, suppliers] = await Promise.all([
      listAll('/products', { signal, params: byName }),
      purchasing ? listAll('/suppliers', { signal, params: byName }) : [],
    ]);
    return { products, suppliers };
  }, [purchasing]);
  const catalog = useRequest(load, 'Could not load the order form.');
  const nextLine = useRef(1);
  const idempotencyKey = useIdempotencyKey();
  const [lines, setLines] = useState(() => [emptyLine(0)]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const productById = new Map(catalog.data?.products.map((product) => [product.id, product]));
  const total = lines.reduce((sum, line) => {
    const product = productById.get(line.product);
    const price = purchasing ? line.purchasePrice || product?.purchasePrice : product?.sellingPrice;
    return sum + (Number(price) || 0) * Number(line.quantity);
  }, 0);
  const currency = lines.map((line) => productById.get(line.product)?.currency).find(Boolean);
  const close = () => { if (!busy) onClose(); };

  function updateLine(key, changes) {
    setLines((current) => current.map((line) => line.key === key ? { ...line, ...changes } : line));
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const reference = fields.get('reference').trim();
    const items = lines.map((line) => ({
      product: line.product,
      quantity: Number(line.quantity),
      ...(purchasing && line.purchasePrice && { purchasePrice: line.purchasePrice.trim() }),
    }));
    const payload = purchasing ? {
      purchaseNumber: reference, supplier: fields.get('supplier'), paymentStatus: fields.get('payment'), items,
    } : {
      ...(reference && { invoiceNumber: reference }), paymentMethod: fields.get('payment'), items,
    };
    const orderDate = fields.get('date');
    if (orderDate) payload[purchasing ? 'purchaseDate' : 'saleDate'] = new Date(orderDate).toISOString();
    setBusy(true);
    setError('');
    try {
      const options = purchasing ? undefined : { headers: { 'Idempotency-Key': idempotencyKey(payload) } };
      const { data } = await apiClient.post(path, payload, options);
      onSaved(data.data);
    } catch (requestError) {
      setError(apiErrorMessage(requestError, purchasing ? 'Could not receive this purchase.' : 'Could not record this sale.'));
    } finally {
      setBusy(false);
    }
  }

  const payments = purchasing ? Object.entries(paymentStatuses).filter(([value]) => value !== 'refunded') : Object.entries(paymentMethods);
  const products = catalog.data?.products ?? [];
  const suppliers = catalog.data?.suppliers ?? [];
  return (
    <Modal open title={purchasing ? 'Receive purchase' : 'Create sale'} onClose={close} width="max-w-3xl">
      {!catalog.data ? <RequestState request={catalog} /> : !products.length || (purchasing && !suppliers.length) ? (
        <p className="text-sm text-slate-600">{purchasing ? 'Add an active supplier and product before receiving a purchase.' : 'Add an active product before creating a sale.'}</p>
      ) : (
        <form className="grid gap-4" onSubmit={submit}>
          <fieldset disabled={busy} className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormInput label={purchasing ? 'Purchase number' : 'Invoice number'} name="reference" maxLength={64} required={purchasing} hint={purchasing ? undefined : 'Leave blank to generate a number.'} />
              {purchasing && (
                <FormInput as="select" label="Supplier" name="supplier" defaultValue={suppliers.some(({ id }) => id === supplierId) ? supplierId : ''} required>
                  <option value="">Select a supplier</option>
                  {suppliers.map((supplier) => <option value={supplier.id} key={supplier.id}>{supplier.name}</option>)}
                </FormInput>
              )}
              <FormInput as="select" label={purchasing ? 'Payment status' : 'Payment method'} name="payment">
                {payments.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </FormInput>
              <FormInput type="datetime-local" label={purchasing ? 'Purchase date and time' : 'Sale date and time'} name="date" hint="Leave blank to use the current time." />
            </div>
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-800">Items</h3>
              {lines.map((line, index) => {
                const product = productById.get(line.product);
                return (
                  <div key={line.key} className="space-y-2 rounded-xl border border-slate-200 p-3">
                    <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(80px,1fr)_minmax(100px,1fr)]">
                      <FormInput label={`Product ${index + 1}`} as="select" value={line.product} required onChange={(event) => updateLine(line.key, { product: event.target.value, purchasePrice: '' })}>
                        <option value="">Select a product</option>
                        {products.map((item) => (
                          <option key={item.id} value={item.id} disabled={lines.some((other) => other.key !== line.key && other.product === item.id)}>
                            {item.name} · {item.sku}{!purchasing && ` (${item.quantity} on hand)`}
                          </option>
                        ))}
                      </FormInput>
                      <FormInput label="Quantity" type="number" value={line.quantity} required min="1" max={purchasing ? 2_000_000_000 : product?.quantity} onChange={(event) => updateLine(line.key, { quantity: event.target.value })} />
                      {purchasing ? (
                        <FormInput label="Unit cost" type="text" inputMode="decimal" pattern={'(?:0|[1-9][0-9]*)(?:[.][0-9]{1,4})?'} value={line.purchasePrice}
                          placeholder={product?.purchasePrice} onChange={(event) => updateLine(line.key, { purchasePrice: event.target.value })} />
                      ) : (
                        <div><p className="text-xs font-semibold text-slate-700">Unit price</p><p className="mt-3 text-sm">{product ? formatAmount(product.sellingPrice, product.currency) : '—'}</p></div>
                      )}
                    </div>
                    {lines.length > 1 && <button type="button" className={textButton} onClick={() => setLines((current) => current.filter(({ key }) => key !== line.key))}>Remove item {index + 1}</button>}
                  </div>
                );
              })}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button type="button" className={secondaryButton} disabled={lines.length >= Math.min(products.length, 100)} onClick={() => {
                  const line = emptyLine(nextLine.current++);
                  setLines((current) => [...current, line]);
                }}>Add item</button>
                <p className="text-sm font-semibold text-[#102a43]">Estimated total <output>{formatAmount(total, currency)}</output></p>
              </div>
            </div>
          </fieldset>
          <FormActions busy={busy} error={error} onCancel={close} label={purchasing ? 'Receive purchase' : 'Record sale'} />
        </form>
      )}
    </Modal>
  );
}
