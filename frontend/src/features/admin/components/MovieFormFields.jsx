import { AlertCircle } from 'lucide-react';

export function FieldLabel({ htmlFor, label, required = false }) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-700"
    >
      <span>{label}</span>
      {required && <span className="text-[#E11D48]">*</span>}
    </label>
  );
}

export function FieldError({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1 flex items-center gap-1 text-[11px] font-medium text-rose-600">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}
