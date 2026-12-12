import { useEffect, useMemo, useState } from 'react';
import { Eye, Plus, Search, ShoppingCart, Trash2 } from 'lucide-react';
import Modal from '../../components/ui/Modal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import apiClient, { apiErrorMessage, listAll } from '../../services/apiClient.js';
import { formatAmount, toProduct } from '../products/productUtils.js';
import { calculateSaleTotal, normalizeSale, paymentMethodLabel } from './salesUtils.js';

const selectClass = 'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:border-blue-300 focus:outline-none focus:ring-4 focus:ring-blue-100';
const paymentOptions = [
  ['cash', 'Cash'],
  ['card', 'Card'],
  ['bank_transfer', 'Bank transfer'],
  ['mobile_money', 'Mobile money'],
  ['credit', 'Credit'],
  ['other', 'Other'],
];

function makeKey() {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function SaleForm({ products, error, busy, onCancel, onSubmit }) {
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [discount, setDiscount] = useState('0');
  const [taxPercent, setTaxPercent] = useState('0');
  const [items, setItems] = useState(() => [{ key: makeKey(), product: '', quantity: 1 }]);

  const currency = products[0]?.currency ?? null;
  const detailedItems = items.map((item) => {
    const product = products.find((candidate) => candidate.id === item.product);
    return { ...item, sellingPrice: product?.unitPrice ?? '0', name: product?.name, stockOnHand: product?.stockOnHand ?? 0 };
  });
  const totals = calculateSaleTotal(detailedItems, discount, taxPercent);
  const inStockProducts = products.filter((product) => product.stockOnHand > 0);

  function updateItem(key, field, value) {
    setItems((current) => current.map((item) => item.key === key ? { ...item, [field]: value } : item));
  }

  function addItem() {
    setItems((current) => [...current, { key: makeKey(), product: '', quantity: 1 }]);
  }

  function submit(event) {
    event.preventDefault();
    onSubmit({
      invoiceNumber: invoiceNumber.trim() || undefined,
      paymentMethod,
      discount,
      taxRateBps: Math.round((Number(taxPercent) || 0) * 100),
      items: items
        .filter((item) => item.product)
        .map((item) => ({ product: item.product, quantity: Number(item.quantity) })),
    });
  }

  return (
    <form onSubmit={submit}>
      <fieldset disabled={busy} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5">
            <span className="text-xs font-semibold text-slate-700">Invoice number <span className="font-normal text-slate-400">(optional)</span></span>
            <input value={invoiceNumber} onChange={(event) => setInvoiceNumber(event.target.value)} maxLength={64} placeholder="Generated automatically" className="h-10 rounded-xl border border-slate-200 px-3 text-sm focus:border-blue-300 focus:outline-none focus:ring-4 focus:ring-blue-100" />
          </label>
          <label className="grid gap-1.5">
            <span className="text-xs font-semibold text-slate-700">Payment method</span>
            <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} className={selectClass}>
              {paymentOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-700">Sale items</p>
            <button type="button" onClick={addItem} disabled={!inStockProducts.length} className="text-xs font-semibold text-blue-700 hover:text-blue-800 disabled:opacity-40">+ Add item</button>
          </div>
          <div className="space-y-2">
            {items.map((item) => {
              const selected = detailedItems.find((candidate) => candidate.key === item.key);
              const usedIds = new Set(items.filter((candidate) => candidate.key !== item.key).map((candidate) => candidate.product).filter(Boolean));
              return (
                <div key={item.key} className="grid items-end gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 sm:grid-cols-[minmax(0,1fr)_110px_110px_32px]">
                  <label className="grid gap-1.5">
                    <span className="text-[10px] font-semibold text-slate-500">Product</span>
                    <select required value={item.product} onChange={(event) => updateItem(item.key, 'product', event.target.value)} className={selectClass}>
                      <option value="">Select product</option>
                      {inStockProducts.map((product) => !usedIds.has(product.id) && <option key={product.id} value={product.id}>{product.name} — {formatAmount(product.unitPrice, product.currency)}</option>)}
                    </select>
                  </label>
                  <label className="grid gap-1.5">
                    <span className="text-[10px] font-semibold text-slate-500">Quantity</span>
                    <input type="number" required min="1" max={selected?.stockOnHand ?? 1} step="1" value={item.quantity} onChange={(event) => updateItem(item.key, 'quantity', event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs focus:border-blue-300 focus:outline-none focus:ring-4 focus:ring-blue-100" />
                  </label>
                  <div>
                    <span className="block text-[10px] font-semibold text-slate-500">Line total</span>
                    <p className="mt-2 text-xs font-semibold text-slate-800">{formatAmount((Number(selected?.sellingPrice) || 0) * (Number(item.quantity) || 0), currency)}</p>
                  </div>
                  <button type="button" aria-label="Remove item" onClick={() => setItems((current) => current.length === 1 ? current : current.filter((candidate) => candidate.key !== item.key))} disabled={items.length === 1} className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-30"><Trash2 size={15} aria-hidden="true" /></button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5">
            <span className="text-xs font-semibold text-slate-700">Discount</span>
            <input type="number" required min="0" max={totals.subtotal || 0} step="0.0001" value={discount} onChange={(event) => setDiscount(event.target.value)} className="h-10 rounded-xl border border-slate-200 px-3 text-sm focus:border-blue-300 focus:outline-none focus:ring-4 focus:ring-blue-100" />
          </label>
          <label className="grid gap-1.5">
            <span className="text-xs font-semibold text-slate-700">Tax (%)</span>
            <input type="number" required min="0" max="100" step="0.01" value={taxPercent} onChange={(event) => setTaxPercent(event.target.value)} className="h-10 rounded-xl border border-slate-200 px-3 text-sm focus:border-blue-300 focus:outline-none focus:ring-4 focus:ring-blue-100" />
          </label>
        </div>

        <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs">
          <dt className="text-slate-500">Subtotal</dt><dd className="text-right font-semibold text-slate-800">{formatAmount(totals.subtotal, currency)}</dd>
          <dt className="text-slate-500">Discount</dt><dd className="text-right font-semibold text-slate-800">-{formatAmount(totals.discount, currency)}</dd>
          <dt className="text-slate-500">Tax</dt><dd className="text-right font-semibold text-slate-800">{formatAmount(totals.tax, currency)}</dd>
          <dt className="text-slate-900">Total</dt><dd className="text-right text-sm font-bold text-slate-900">{formatAmount(totals.total, currency)}</dd>
        </dl>
        {!inStockProducts.length && <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">No in-stock products are available for sale.</p>}
        {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onCancel} className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
          <button type="submit" disabled={!inStockProducts.length} className="h-10 rounded-xl bg-[#102a43] px-4 text-xs font-semibold text-white hover:bg-[#173a5d] disabled:opacity-60">{busy ? 'Recording…' : 'Record sale'}</button>
        </div>
      </fieldset>
    </form>
  );
}

export default function SalesPage() {
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      listAll('/sales', { signal: controller.signal, params: { sortBy: 'saleDate', sortOrder: 'desc' } }),
      listAll('/products', { signal: controller.signal, params: { sortBy: 'name', sortOrder: 'asc' } }),
    ]).then(([sales, products]) => {
      if (!controller.signal.aborted) setCatalog({ sales: sales.map(normalizeSale), products: products.map(toProduct) });
    }).catch((requestError) => {
      if (!controller.signal.aborted) setError(apiErrorMessage(requestError, 'Could not load sales.'));
    });
    return () => controller.abort();
  }, [attempt]);

  if (error) return <div className="rounded-xl bg-white p-5"><p role="alert" className="text-sm text-slate-700">{error}</p><button type="button" onClick={() => { setError(''); setAttempt((value) => value + 1); }} className="mt-3 text-sm font-semibold text-blue-700">Try again</button></div>;
  if (!catalog) return <p role="status" className="text-sm text-slate-500">Loading sales…</p>;
  return <SalesWorkspace initialSales={catalog.sales} initialProducts={catalog.products} />;
}

function SalesWorkspace({ initialSales, initialProducts }) {
  const { user } = useAuth();
  const [sales, setSales] = useState(initialSales);
  const [products, setProducts] = useState(initialProducts);
  const [query, setQuery] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [viewSale, setViewSale] = useState(null);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const currency = sales[0]?.currency ?? products[0]?.currency ?? null;
  const filteredSales = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return sales.filter((sale) => {
      const matchesSearch = !normalized || sale.invoiceNumber?.toLowerCase().includes(normalized) || sale.items.some((item) => `${item.name} ${item.sku}`.toLowerCase().includes(normalized));
      return matchesSearch && (paymentFilter === 'all' || sale.paymentMethod === paymentFilter);
    });
  }, [paymentFilter, query, sales]);
  const totalRevenue = filteredSales.reduce((sum, sale) => sum + (Number(sale.totalAmount) || 0), 0);
  const canCreate = Boolean(user);

  async function createSale(values) {
    if (busy) return;
    if (!values.items.length) {
      setFormError('Add at least one product.');
      return;
    }
    for (const item of values.items) {
      const product = products.find((candidate) => candidate.id === item.product);
      if (!product || item.quantity > product.stockOnHand) {
        setFormError('One or more quantities exceed the available stock.');
        return;
      }
    }
    setBusy(true);
    setFormError('');
    setNotice('');
    const idempotencyKey = makeKey();
    try {
      const { data } = await apiClient.post('/sales', values, { headers: { 'Idempotency-Key': idempotencyKey } });
      const sale = normalizeSale(data.data);
      setSales((current) => [sale, ...current]);
      setProducts((current) => current.map((product) => {
        const sold = values.items.find((item) => item.product === product.id);
        return sold ? { ...product, stockOnHand: product.stockOnHand - sold.quantity } : product;
      }));
      setCreateOpen(false);
      setNotice(`Sale ${sale.invoiceNumber} recorded.`);
    } catch (requestError) {
      setFormError(apiErrorMessage(requestError, 'Could not record the sale.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="sales-title" className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700">Workspace / Operations</p>
          <h2 id="sales-title" className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-[#102a43] sm:text-[28px]">Sales</h2>
          <p className="mt-1.5 text-sm text-slate-500">Record transactions and review invoice history.</p>
        </div>
        {canCreate && <button type="button" onClick={() => { setFormError(''); setCreateOpen(true); }} className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl bg-[#102a43] px-4 text-xs font-semibold text-white hover:bg-[#173a5d] sm:self-auto"><Plus size={16} aria-hidden="true" /> Create sale</button>}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-200/80 bg-white p-4"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Transactions</p><p className="mt-2 text-xl font-semibold text-[#102a43]">{sales.length}</p></article>
        <article className="rounded-2xl border border-slate-200/80 bg-white p-4"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Filtered revenue</p><p className="mt-2 text-xl font-semibold text-[#102a43]">{formatAmount(totalRevenue, currency)}</p></article>
        <article className="rounded-2xl border border-slate-200/80 bg-white p-4"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Items sold</p><p className="mt-2 text-xl font-semibold text-[#102a43]">{sales.reduce((sum, sale) => sum + sale.items.reduce((itemSum, item) => itemSum + Number(item.quantity), 0), 0)}</p></article>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h3 className="text-sm font-semibold text-slate-900">Sales history</h3><p className="mt-1 text-[11px] text-slate-500">{filteredSales.length} of {sales.length} transactions</p></div>
          <div className="grid gap-2 sm:grid-cols-[220px_170px]">
            <label className="relative">
              <span className="sr-only">Search sales</span>
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search invoice or product" className="h-10 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-xs focus:border-blue-300 focus:outline-none focus:ring-4 focus:ring-blue-100" />
            </label>
            <select value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value)} className={selectClass} aria-label="Filter by payment method">
              <option value="all">All payment methods</option>
              {paymentOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
        </div>
        {notice && <p role="status" className="mx-4 mt-4 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 sm:mx-5">{notice}</p>}
        {filteredSales.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-[850px] w-full text-left text-xs">
              <thead className="bg-slate-50 text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                <tr><th scope="col" className="px-5 py-3.5">Invoice</th><th scope="col" className="px-4 py-3.5">Date</th><th scope="col" className="px-4 py-3.5">Items</th><th scope="col" className="px-4 py-3.5">Payment</th><th scope="col" className="px-4 py-3.5">Total</th><th scope="col" className="px-4 py-3.5">Status</th><th scope="col" className="px-5 py-3.5 text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5"><p className="font-semibold text-slate-900">{sale.invoiceNumber}</p><p className="mt-1 text-[10px] text-slate-400">{sale.items.length} product{sale.items.length === 1 ? '' : 's'}</p></td>
                    <td className="px-4 py-3.5">{formatDate(sale.saleDate)}</td>
                    <td className="px-4 py-3.5">{sale.items.reduce((sum, item) => sum + Number(item.quantity), 0)} units</td>
                    <td className="px-4 py-3.5">{paymentMethodLabel(sale.paymentMethod)}</td>
                    <td className="px-4 py-3.5 font-semibold tabular-nums text-slate-900">{formatAmount(sale.totalAmount, sale.currency)}</td>
                    <td className="px-4 py-3.5"><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold capitalize text-emerald-700">{sale.status ?? 'completed'}</span></td>
                    <td className="px-5 py-3.5 text-right"><button type="button" onClick={() => setViewSale(sale)} className="inline-grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800" title="View sale" aria-label={`View sale ${sale.invoiceNumber}`}><Eye size={15} aria-hidden="true" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid min-h-52 place-items-center p-8 text-center"><div><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-500"><ShoppingCart size={22} aria-hidden="true" /></span><h3 className="mt-4 text-sm font-semibold text-slate-900">No sales found</h3><p className="mt-1 text-xs text-slate-500">Adjust your filters or record a new sale.</p></div></div>
        )}
      </div>

      <Modal open={createOpen} title="Create sale" width="max-w-2xl" onClose={() => { if (!busy) setCreateOpen(false); }}>
        <SaleForm products={products} error={formError} busy={busy} onCancel={() => setCreateOpen(false)} onSubmit={createSale} />
      </Modal>

      <Modal open={Boolean(viewSale)} title={viewSale ? `Sale ${viewSale.invoiceNumber}` : 'Sale details'} width="max-w-xl" onClose={() => setViewSale(null)}>
        {viewSale && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-500">Date</p><p className="mt-1 font-semibold text-slate-800">{formatDate(viewSale.saleDate)}</p></div>
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-500">Payment</p><p className="mt-1 font-semibold text-slate-800">{paymentMethodLabel(viewSale.paymentMethod)}</p></div>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-100">
              <table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[9px] uppercase tracking-[0.12em] text-slate-500"><tr><th className="px-3 py-2.5">Product</th><th className="px-3 py-2.5">Qty</th><th className="px-3 py-2.5 text-right">Line total</th></tr></thead><tbody className="divide-y divide-slate-100">{viewSale.items.map((item) => <tr key={`${item.product}-${item.sku}`}><td className="px-3 py-3"><p className="font-semibold text-slate-800">{item.name}</p><p className="mt-1 text-[10px] text-slate-400">{item.sku}</p></td><td className="px-3 py-3">{item.quantity}</td><td className="px-3 py-3 text-right font-semibold">{formatAmount(item.lineTotal, viewSale.currency)}</td></tr>)}</tbody></table>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-xs"><dt className="text-slate-500">Subtotal</dt><dd className="text-right font-semibold">{formatAmount(viewSale.subtotal, viewSale.currency)}</dd><dt className="text-slate-500">Discount</dt><dd className="text-right font-semibold">-{formatAmount(viewSale.discount, viewSale.currency)}</dd><dt className="text-slate-500">Tax</dt><dd className="text-right font-semibold">{formatAmount(viewSale.tax, viewSale.currency)}</dd><dt className="text-slate-900">Total</dt><dd className="text-right text-sm font-bold">{formatAmount(viewSale.totalAmount, viewSale.currency)}</dd></dl>
          </div>
        )}
      </Modal>
    </section>
  );
}
