import { useId } from 'react';

export default function FormInput({ as: Control = 'input', label, error, hint, id, className = '', ...inputProps }) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;

  return (
    <div className="grid gap-1.5">
      <label htmlFor={inputId} className="text-xs font-semibold text-slate-700">
        {label}{inputProps.required && <span className="ml-1 text-rose-600" aria-hidden="true">*</span>}
      </label>
      <Control
        id={inputId}
        className={`h-10 w-full rounded-xl border bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-400 focus:outline-none focus:ring-4 focus:ring-blue-100 ${error ? 'border-rose-300' : 'border-slate-200'} ${className}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? messageId : undefined}
        {...inputProps}
      />
      {(error || hint) && <p id={messageId} className={`text-[11px] leading-4 ${error ? 'text-rose-600' : 'text-slate-500'}`}>{error ?? hint}</p>}
    </div>
  );
}
