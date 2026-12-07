import { useState } from 'react';
import { getInitials } from '../utils/employeePresentation';

export default function EmployeeAvatar({ name, src, size = 'table' }) {
  const [hasError, setHasError] = useState(false);
  const sizeClass = size === 'large' ? 'h-16 w-16 text-base' : size === 'modal' ? 'h-10 w-10 text-xs' : 'h-9 w-7 text-[9px]';

  if (src && !hasError) {
    return (
      <img
        src={src}
        alt={`Ảnh thẻ ${name || 'nhân viên'}`}
        onError={() => setHasError(true)}
        className={`${sizeClass} rounded-md border border-slate-200 object-cover`}
      />
    );
  }

  return (
    <div
      aria-label={`Ảnh thẻ ${name || 'nhân viên'}`}
      className={`${sizeClass} grid shrink-0 place-items-center rounded-md border border-slate-200 bg-slate-100 font-semibold text-slate-500`}
    >
      {getInitials(name)}
    </div>
  );
}
