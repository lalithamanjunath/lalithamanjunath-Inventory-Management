import { Search } from 'lucide-react';
import { useId } from 'react';

export default function SearchBar({ value, onChange, placeholder = 'Search...', label = 'Search', className = '' }) {
  const inputId = useId();

  return (
    <div className={`relative ${className}`}>
      <label className="sr-only" htmlFor={inputId}>{label}</label>
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input
        id={inputId}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-300 focus:outline-none focus:ring-4 focus:ring-blue-100"
      />
    </div>
  );
}
