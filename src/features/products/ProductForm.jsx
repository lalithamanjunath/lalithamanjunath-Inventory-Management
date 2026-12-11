import { useState } from 'react';
import FormInput from '../../components/ui/FormInput.jsx';

const selectClass = 'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-blue-400 focus:outline-none focus:ring-4 focus:ring-blue-100';

export default function ProductForm({ product, categories, catalogCurrency, error, busy, onCancel, onSubmit }) {
  const [form, setForm] = useState(() => ({
    name: product?.name ?? '',
    sku: product?.sku ?? '',
    categoryId: product?.categoryId ?? categories[0]?.id ?? '',
    unitCost: product?.unitCost ?? '',
    unitPrice: product?.unitPrice ?? '',
    stockOnHand: product?.stockOnHand ?? 0,
    reorderLevel: product?.reorderLevel ?? 0,
    image: product?.image ?? '',
    currency: product?.currency ?? catalogCurrency ?? '',
  }));

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit({
      ...form,
      name: form.name.trim(),
      sku: form.sku.trim(),
      unitCost: form.unitCost.trim(),
      unitPrice: form.unitPrice.trim(),
      stockOnHand: Number(form.stockOnHand),
      reorderLevel: Number(form.reorderLevel),
      image: form.image.trim(),
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      <fieldset disabled={busy} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput label="Product name" required maxLength={80} value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="e.g. Ceramic storage jar" />
        <FormInput label="SKU" required maxLength={32} value={form.sku} onChange={(event) => update('sku', event.target.value)} placeholder="e.g. HK-2042" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <label htmlFor="product-category" className="text-xs font-semibold text-slate-700">Category</label>
          <select id="product-category" className={selectClass} value={form.categoryId} onChange={(event) => update('categoryId', event.target.value)}>
            <option value="">Uncategorized</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </div>
        <FormInput label="Product image URL" type="text" inputMode="url" value={form.image} onChange={(event) => update('image', event.target.value)} placeholder="Optional image URL or local path" hint="You may use an absolute URL or a local path such as /products/mug-set.jpg." />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput label="Purchase price" type="number" required min="0" step="0.0001" value={form.unitCost} onChange={(event) => update('unitCost', event.target.value)} />
        <FormInput label="Selling price" type="number" required min="0" step="0.0001" value={form.unitPrice} onChange={(event) => update('unitPrice', event.target.value)} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput label="Available stock" type="number" required min="0" step="1" value={form.stockOnHand} onChange={(event) => update('stockOnHand', event.target.value)} />
        <FormInput label="Low-stock threshold" type="number" required min="0" step="1" value={form.reorderLevel} onChange={(event) => update('reorderLevel', event.target.value)} />
      </div>
      <FormInput label="Currency code" required pattern="[A-Za-z]{3}" maxLength={3} value={form.currency} readOnly={Boolean(product || catalogCurrency)} onChange={(event) => update('currency', event.target.value.toUpperCase())} placeholder="e.g. INR" />
      {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
      <div className="mt-1 flex justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" onClick={onCancel} className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
        <button type="submit" className="h-10 rounded-xl bg-[#102a43] px-4 text-xs font-semibold text-white hover:bg-[#173a5d] disabled:opacity-60">{busy ? 'Saving…' : product ? 'Save changes' : 'Add product'}</button>
      </div>
      </fieldset>
    </form>
  );
}
