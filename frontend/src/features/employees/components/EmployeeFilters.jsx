import { RefreshCw, Search } from 'lucide-react';

export default function EmployeeFilters({ keyword, onKeywordChange, onRefresh, isLoading }) {
  return (
    <div className="flex shrink-0 flex-col gap-2.5 border-b border-slate-200 px-3 py-3 sm:flex-row sm:items-center sm:px-4">
      <label className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={keyword}
          onChange={(event) => onKeywordChange(event.target.value)}
          placeholder="Tìm mã nhân viên, họ tên, tài khoản, email..."
          aria-label="Tìm nhân viên theo mã, họ tên, tài khoản hoặc email"
          className="h-9 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#E11D48] focus:ring-2 focus:ring-rose-100"
        />
      </label>
      <button
        type="button"
        onClick={onRefresh}
        disabled={isLoading}
        className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:min-w-28"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
        Làm mới
      </button>
    </div>
  );
}
