import { useEffect, useMemo, useState } from 'react';
import { Eye, FilterX, MoreHorizontal, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import Modal from '../../components/ui/Modal.jsx';
import ProductThumbnail from '../../components/ui/ProductThumbnail.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import apiClient, { apiErrorMessage, listAll } from '../../services/apiClient.js';
import ProductForm from './ProductForm.jsx';
import { formatAmount, getStockStatus, toProduct } from './productUtils.js';

const selectClass = 'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:border-blue-300 focus:outline-none focus:ring-4 focus:ring-blue-100';
const actionClass = 'grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-offset-2';

function ProductActions({ product, onView, onEdit, onDelete, canEdit }) {
  return (
    <div className="flex items-center justify-end gap-1">
      <button type="button" className={actionClass} title={`View ${product.name}`} aria-label={`View ${product.name}`} onClick={() => onView(product)}><Eye size={15} aria-hidden="true" /></button>
      {canEdit && <>
        <button type="button" className={actionClass} title={`Edit ${product.name}`} aria-label={`Edit ${product.name}`} onClick={() => onEdit(product)}><Pencil size={15} aria-hidden="true" /></button>
        <button type="button" className={`${actionClass} hover:bg-rose-50 hover:text-rose-700`} title={`Archive ${product.name}`} aria-label={`Archive ${product.name}`} onClick={() => onDelete(product)}><Trash2 size={15} aria-hidden="true" /></button>
      </>}
    </div>
  );
}

function StatusBadge({ product }) {
  const status = getStockStatus(product);
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${status.className}`}>{status.label}</span>;
}

function ProductDetails({ product, categoryName, supplierName }) {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4 rounded-2xl bg-slate-50 p-4">
        <ProductThumbnail product={product} size="lg" />
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-slate-900">{product.name}</h3>
          <p className="mt-1 text-xs text-slate-500">SKU {product.sku}</p>
          <div className="mt-2"><StatusBadge product={product} /></div>
        </div>
      </div>
      {product.description && <p className="whitespace-pre-wrap text-sm text-slate-600">{product.description}</p>}
      <dl className="grid grid-cols-2 gap-4">
        {[
          ['Category', categoryName],
          ['Supplier', supplierName],
          ['Stock unit', product.unit],
          ['Available stock', product.stockOnHand],
          ['Purchase price', formatAmount(product.unitCost, product.currency)],
          ['Selling price', formatAmount(product.unitPrice, product.currency)],
          ['Low-stock threshold', product.reorderLevel],
          ['Stock value at cost', formatAmount(Number(product.unitCost) * Number(product.stockOnHand), product.currency)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-100 p-3">
            <dt className="text-[10px] font-medium text-slate-500">{label}</dt>
            <dd className="mt-1.5 text-xs font-semibold text-slate-800">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function ProductsPage() {
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      listAll('/products', { signal: controller.signal, params: { sortBy: 'createdAt' } }),
      listAll('/categories', { signal: controller.signal, params: { sortBy: 'name', sortOrder: 'asc' } }),
      listAll('/suppliers', { signal: controller.signal, params: { sortBy: 'name', sortOrder: 'asc' } }),
    ]).then(async ([products, categories, suppliers]) => {
      let currency = products[0]?.currency;
      if (!currency) {
        const { data } = await apiClient.get('/products', { signal: controller.signal, params: { status: 'inactive', limit: 1 } });
        currency = data.data[0]?.currency;
      }
      if (!controller.signal.aborted) setCatalog({ products: products.map(toProduct), categories, suppliers, currency });
    }).catch((requestError) => {
      if (!controller.signal.aborted) setError(apiErrorMessage(requestError, 'Could not load the product catalog.'));
    });
    return () => controller.abort();
  }, [attempt]);

  if (error) return <div className="rounded-xl bg-white p-5"><p role="alert" className="text-sm text-slate-700">{error}</p><button type="button" onClick={() => { setError(''); setAttempt((current) => current + 1); }} className="mt-3 text-sm font-semibold text-blue-700">Try again</button></div>;
  if (!catalog) return <p role="status" className="text-sm text-slate-500">Loading products…</p>;
  return <ProductCatalog initialProducts={catalog.products} categories={catalog.categories} suppliers={catalog.suppliers} initialCurrency={catalog.currency} />;
}

function ProductCatalog({ initialProducts, categories, suppliers, initialCurrency }) {
  const { user } = useAuth();
  const canEdit = user.role === 'owner' || user.role === 'manager';
  const [products, setProducts] = useState(initialProducts);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [dialog, setDialog] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [catalogCurrency, setCatalogCurrency] = useState(initialCurrency);

  const categoryNames = useMemo(() => new Map(categories.map((category) => [category.id, category.name])), [categories]);
  const filteredProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return products.filter((product) => {
      const matchesQuery = !normalizedQuery || `${product.name} ${product.sku} ${categoryNames.get(product.categoryId) ?? ''}`.toLowerCase().includes(normalizedQuery);
      const matchesCategory = categoryFilter === 'all' || product.categoryId === categoryFilter;
      return matchesQuery && matchesCategory;
    });
  }, [categoryFilter, categoryNames, products, query]);

  const lowStockCount = products.filter((product) => product.stockOnHand <= product.reorderLevel).length;
  const inventoryValue = products.reduce((sum, product) => sum + Number(product.unitCost) * product.stockOnHand, 0);
  const hasFilters = Boolean(query.trim()) || categoryFilter !== 'all';

  function openAdd() {
    setFormError('');
    setDialog({ type: 'form', product: null });
  }

  function openEdit(product) {
    setFormError('');
    setDialog({ type: 'form', product });
  }

  async function saveProduct(values) {
    if (busy) return;
    const existing = dialog.product;
    let uploadedImage = values.image;
    const fields = {
      name: values.name, sku: values.sku, unit: values.unit, description: values.description,
      purchasePrice: values.unitCost, sellingPrice: values.unitPrice,
      minimumStock: values.reorderLevel, image: values.image,
    };
    if (!existing || values.categoryId !== (existing.categoryId ?? '')) fields.category = values.categoryId || null;
    if (!existing || values.supplierId !== (existing.supplierId ?? '')) fields.supplier = values.supplierId || null;
    if (existing && values.stockOnHand !== existing.stockOnHand) {
      fields.stockAdjustment = { quantity: values.stockOnHand, expectedQuantity: existing.stockOnHand };
    }
    setFormError('');
    setNotice('');
    setBusy(true);
    try {
      if (values.imageFile) {
        const formData = new FormData();
        formData.append('file', values.imageFile);
        const { data: upload } = await apiClient.post('/products/upload', formData);
        uploadedImage = upload.data.image;
      }
      fields.image = uploadedImage;
      const { data } = existing
        ? await apiClient.put(`/products/${existing.id}`, fields)
        : await apiClient.post('/products', { ...fields, currency: values.currency, quantity: values.stockOnHand });
      const saved = toProduct(data.data);
      setCatalogCurrency(saved.currency);
      setProducts((current) => existing ? current.map((item) => item.id === saved.id ? saved : item) : [saved, ...current]);
      setDialog(null);
      setNotice(existing ? 'Product updated.' : 'Product added.');
    } catch (error) {
      setFormError(apiErrorMessage(error, 'Could not save the product.'));
    } finally {
      setBusy(false);
    }
  }

  async function deleteProduct() {
    if (!pendingDelete || busy) return;
    setBusy(true);
    setFormError('');
    setNotice('');
    try {
      await apiClient.delete(`/products/${pendingDelete.id}`);
      setProducts((current) => current.filter((product) => product.id !== pendingDelete.id));
      setNotice(`${pendingDelete.name} was archived.`);
      setPendingDelete(null);
    } catch (error) {
      setFormError(apiErrorMessage(error, 'Could not archive the product.'));
    } finally {
      setBusy(false);
    }
  }

  function closeDialog() {
    if (busy) return;
    setDialog(null);
    setPendingDelete(null);
    setFormError('');
  }

  function clearFilters() {
    setQuery('');
    setCategoryFilter('all');
  }

  const actionHandlers = {
    onView: (product) => setDialog({ type: 'view', product }),
    onEdit: openEdit,
    onDelete: (product) => { setFormError(''); setPendingDelete(product); },
    canEdit,
  };

  return (
    <section aria-labelledby="products-title" className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700">Workspace / Catalog</p>
          </div>
          <h2 id="products-title" className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-[#102a43] sm:text-[28px]">Products</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">Keep product names, pricing, and on-hand quantities organized in one place.</p>
        </div>
        {canEdit && <button type="button" onClick={openAdd} className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl bg-[#102a43] px-4 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#173a5d] focus-visible:outline-offset-4 lg:self-auto">
          <Plus size={16} aria-hidden="true" /> Add product
        </button>}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-200/80 bg-white px-4 py-4 shadow-[0_8px_24px_-24px_rgba(15,23,42,0.35)]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Catalog products</p>
          <p className="mt-2 text-xl font-semibold tabular-nums text-[#102a43]">{products.length}</p>
        </article>
        <article className="rounded-2xl border border-slate-200/80 bg-white px-4 py-4 shadow-[0_8px_24px_-24px_rgba(15,23,42,0.35)]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Low-stock items</p>
          <p className="mt-2 text-xl font-semibold tabular-nums text-amber-700">{lowStockCount}</p>
        </article>
        <article className="rounded-2xl border border-slate-200/80 bg-white px-4 py-4 shadow-[0_8px_24px_-24px_rgba(15,23,42,0.35)]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Inventory value at cost</p>
          <p className="mt-2 text-xl font-semibold tabular-nums text-[#102a43]">{formatAmount(inventoryValue, catalogCurrency)}</p>
        </article>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_24px_-24px_rgba(15,23,42,0.35)]">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Product catalog</h3>
            <p className="mt-1 text-[11px] text-slate-500">{filteredProducts.length} of {products.length} products</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-[minmax(220px,1fr)_190px_auto] lg:w-[min(100%,660px)]">
            <label className="relative block">
              <span className="sr-only">Search products by name, SKU, or category</span>
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products..." className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-300 focus:outline-none focus:ring-4 focus:ring-blue-100" />
            </label>
            <label>
              <span className="sr-only">Filter by category</span>
              <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className={selectClass}>
                <option value="all">All categories</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <button type="button" onClick={clearFilters} disabled={!hasFilters} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">
              <FilterX size={14} aria-hidden="true" /> Clear
            </button>
          </div>
        </div>

        {notice && <p role="status" aria-live="polite" className="mx-4 mt-4 rounded-xl border border-emerald-100 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 sm:mx-5">{notice}</p>}

        {filteredProducts.length ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-[1050px] w-full text-left text-xs">
                <thead className="bg-slate-50 text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th scope="col" className="px-5 py-3.5">Product</th>
                    <th scope="col" className="px-4 py-3.5">Category</th>
                    <th scope="col" className="px-4 py-3.5">Purchase price</th>
                    <th scope="col" className="px-4 py-3.5">Selling price</th>
                    <th scope="col" className="px-4 py-3.5">Available stock</th>
                    <th scope="col" className="px-4 py-3.5">Status</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredProducts.map((product) => (
                    <tr key={product.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <ProductThumbnail product={product} />
                          <div className="min-w-0">
                            <p className="max-w-[220px] truncate text-xs font-semibold text-slate-800">{product.name}</p>
                            <p className="mt-1 text-[10px] text-slate-400">SKU {product.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{categoryNames.get(product.categoryId) ?? 'Uncategorized'}</td>
                      <td className="px-4 py-3.5 tabular-nums text-slate-700">{formatAmount(product.unitCost, product.currency)}</td>
                      <td className="px-4 py-3.5 font-semibold tabular-nums text-slate-800">{formatAmount(product.unitPrice, product.currency)}</td>
                      <td className="px-4 py-3.5"><span className="font-semibold tabular-nums text-slate-800">{product.stockOnHand}</span><span className="ml-1 text-[10px] text-slate-400">/ {product.reorderLevel} threshold</span></td>
                      <td className="px-4 py-3.5"><StatusBadge product={product} /></td>
                      <td className="px-4 py-3.5"><ProductActions product={product} {...actionHandlers} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-slate-100 md:hidden">
              {filteredProducts.map((product) => (
                <article key={product.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <ProductThumbnail product={product} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="truncate text-xs font-semibold text-slate-900">{product.name}</h4>
                          <p className="mt-1 text-[10px] text-slate-400">SKU {product.sku}</p>
                        </div>
                        <ProductActions product={product} {...actionHandlers} />
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-slate-500">
                        <span>{categoryNames.get(product.categoryId) ?? 'Uncategorized'}</span>
                        <span>{product.stockOnHand} in stock</span>
                        <StatusBadge product={product} />
                      </div>
                      <div className="mt-3 flex gap-5 text-[10px] text-slate-500">
                        <span>Purchase <b className="ml-1 font-semibold text-slate-700">{formatAmount(product.unitCost, product.currency)}</b></span>
                        <span>Selling <b className="ml-1 font-semibold text-slate-700">{formatAmount(product.unitPrice, product.currency)}</b></span>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        ) : (
          <div className="px-5 py-14 text-center">
            <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-slate-100 text-slate-500"><MoreHorizontal size={20} aria-hidden="true" /></span>
            <h4 className="mt-3 text-sm font-semibold text-slate-800">{products.length ? 'No products match these filters' : 'Your product catalog is empty'}</h4>
            {products.length > 0 && hasFilters ? <button type="button" onClick={clearFilters} className="mt-4 text-xs font-semibold text-blue-700 hover:text-blue-900">Clear filters</button> : null}
          </div>
        )}
      </div>

      <Modal open={dialog?.type === 'form'} title={dialog?.product ? 'Edit product' : 'Add product'} onClose={closeDialog} width="max-w-2xl">
        <ProductForm key={dialog?.product?.id ?? 'new-product'} product={dialog?.product} categories={categories} suppliers={suppliers} catalogCurrency={catalogCurrency} error={formError} busy={busy} onCancel={closeDialog} onSubmit={saveProduct} />
      </Modal>

      <Modal open={dialog?.type === 'view'} title="Product details" onClose={() => setDialog(null)} width="max-w-lg">
        {dialog?.product && <ProductDetails product={dialog.product} categoryName={categoryNames.get(dialog.product.categoryId) ?? 'Uncategorized'}
          supplierName={suppliers.find(({ id }) => id === dialog.product.supplierId)?.name ?? (dialog.product.supplierId ? 'Inactive supplier' : '—')} />}
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Archive product?"
        message={pendingDelete ? `Archive ${pendingDelete.name} and hide it from the active catalog?` : ''}
        confirmLabel={busy ? 'Archiving…' : 'Archive product'}
        destructive
        busy={busy}
        error={formError}
        onCancel={closeDialog}
        onConfirm={deleteProduct}
      />
    </section>
  );
}
