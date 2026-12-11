import { Image as ImageIcon } from 'lucide-react';
import { useState } from 'react';

const sizes = {
  sm: 'size-10 rounded-lg',
  md: 'size-12 rounded-xl',
  lg: 'size-20 rounded-2xl',
};

export default function ProductThumbnail({ product, size = 'sm' }) {
  const [failed, setFailed] = useState(false);
  const className = sizes[size] ?? sizes.sm;

  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden border border-slate-200 bg-slate-50 ${className}`}>
      {product?.image && !failed ? (
        <img className="h-full w-full object-cover" src={product.image} alt={`${product.name} product`} loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <ImageIcon className="text-slate-400" size={size === 'lg' ? 25 : 18} aria-hidden="true" />
      )}
    </span>
  );
}
