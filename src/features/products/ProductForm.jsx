import { useEffect, useState } from 'react';
import FormInput from '../../components/ui/FormInput.jsx';

export default function ProductForm({ product, categories, suppliers, catalogCurrency, error, busy, onCancel, onSubmit }) {
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(imageFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);
  const [form, setForm] = useState(() => ({
    name: product?.name ?? '',
    sku: product?.sku ?? '',
    categoryId: product ? (product.categoryId ?? '') : (categories[0]?.id ?? ''),
    supplierId: product?.supplierId ?? '',
    unit: product?.unit ?? 'unit',
    description: product?.description ?? '',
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
      unit: form.unit.trim(),
      description: form.description.trim(),
      unitCost: form.unitCost.trim(),
      unitPrice: form.unitPrice.trim(),
      stockOnHand: Number(form.stockOnHand),
      reorderLevel: Number(form.reorderLevel),
      image: form.image.trim(),
      imageFile,
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      <fieldset disabled={busy} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput label="Product name" required maxLength={120} value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="e.g. Ceramic storage jar" />
        <FormInput label="SKU" required maxLength={64} value={form.sku} onChange={(event) => update('sku', event.target.value)} placeholder="e.g. HK-2042" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput as="select" label="Category" value={form.categoryId} onChange={(event) => update('categoryId', event.target.value)}>
          <option value="">Uncategorized</option>
          {form.categoryId && !categories.some(({ id }) => id === form.categoryId) && <option value={form.categoryId}>Inactive category</option>}
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </FormInput>
        <FormInput as="select" label="Supplier" value={form.supplierId} onChange={(event) => update('supplierId', event.target.value)}>
          <option value="">No supplier assigned</option>
          {form.supplierId && !suppliers.some(({ id }) => id === form.supplierId) && <option value={form.supplierId}>Inactive supplier</option>}
          {suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
        </FormInput>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput label="Stock unit" required maxLength={40} value={form.unit} onChange={(event) => update('unit', event.target.value)} />
        <FormInput label="Product image URL" type="text" inputMode="url" maxLength={2048} value={form.image} onChange={(event) => update('image', event.target.value)} placeholder="Optional URL or local path" />
      </div>
      <div className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-[minmax(0,1fr)_160px]">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="product-image-upload">Upload product image</label>
          <input
            id="product-image-upload"
            name="imageFile"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
            className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700"
          />
          <p className="mt-1 text-xs text-slate-500">JPEG, PNG, or WebP. Maximum 5 MB.</p>
        </div>
        {(previewUrl || form.image) && (
          <div className="h-24 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
            <img
              src={previewUrl || form.image}
              alt="Product preview"
              className="h-full w-full object-contain"
            />
          </div>
        )}
      </div>
      <FormInput as="textarea" label="Description" rows={2} className="h-auto py-2" maxLength={2000} value={form.description} onChange={(event) => update('description', event.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput label="Purchase price" type="number" required min="0" step="0.0001" value={form.unitCost} onChange={(event) => update('unitCost', event.target.value)} />
        <FormInput label="Selling price" type="number" required min="0" step="0.0001" value={form.unitPrice} onChange={(event) => update('unitPrice', event.target.value)} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput label="Available stock" type="number" required min="0" max={Math.max(2_000_000_000, product?.stockOnHand ?? 0)} step="1" value={form.stockOnHand} onChange={(event) => update('stockOnHand', event.target.value)} />
        <FormInput label="Low-stock threshold" type="number" required min="0" max="2000000000" step="1" value={form.reorderLevel} onChange={(event) => update('reorderLevel', event.target.value)} />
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
