import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getPaginationItems } from '../utils/employeePresentation';

export default function EmployeePagination({ page, pageSize, totalElements, totalPages, onPageChange, onPageSizeChange }) {
  const start = totalElements === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalElements);
  const items = getPaginationItems(page, Math.max(totalPages, 1));

  return (
    <div className="flex shrink-0 flex-col gap-3 border-t border-slate-200 px-4 py-3 text-[10px] text-slate-600 sm:flex-row sm:items-center sm:justify-between">
      <p>Hiển thị <strong className="text-slate-900">{start}–{end}</strong> trên tổng số <strong className="text-slate-900">{totalElements}</strong> nhân viên</p>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2">Số dòng / trang
          <select aria-label="Số dòng trên mỗi trang" value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))} className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 focus:border-[#E11D48] focus:outline-none">
            {[6, 10, 20, 50].map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
        <div className="flex items-center gap-1" aria-label="Phân trang">
          <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Trang trước" className="grid h-7 w-7 place-items-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="h-3.5 w-3.5" /></button>
          {items.map((item, index) => item === '...' ? <span key={`ellipsis-${index}`} className="px-1 text-slate-400">…</span> : <button key={item} type="button" aria-current={item === page ? 'page' : undefined} onClick={() => onPageChange(item)} className={`min-w-7 rounded-md px-2 py-1 text-xs font-semibold ${item === page ? 'border border-rose-200 bg-rose-50 text-[#E11D48]' : 'text-slate-700 hover:bg-slate-50'}`}>{item}</button>)}
          <button type="button" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} aria-label="Trang sau" className="grid h-7 w-7 place-items-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight className="h-3.5 w-3.5" /></button>
        </div>
      </div>
    </div>
  );
}
