import { RefreshCw, Search } from 'lucide-react';

export default function MemberFilters({ keyword, tab, onKeywordChange, onTabChange, onRefresh, isLoading }) {
  return (
    <div className="flex shrink-0 flex-col gap-2.5 border-b border-slate-200 px-3 py-3 sm:flex-row sm:items-center sm:px-4">
      <label className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={keyword}
          onChange={(event) => onKeywordChange(event.target.value)}
          placeholder="Tìm theo mã TV, họ tên, email hoặc SĐT..."
          aria-label="Tìm thành viên theo mã, họ tên, email hoặc số điện thoại"
          className="h-9 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#E5252A] focus:ring-2 focus:ring-red-100"
        />
      </label>
      <select
        value={tab}
        onChange={(event) => onTabChange(event.target.value)}
        aria-label="Lọc trạng thái thành viên"
        className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:border-[#E5252A] sm:min-w-40"
      >
        <option value="ALL">Tất cả trạng thái</option>
        <option value="ACTIVE">Đang hoạt động</option>
        <option value="TEMP_LOCKED">Tạm khóa</option>
        <option value="LOCKED">Bị khóa</option>
      </select>
      <button
        type="button"
        onClick={onRefresh}
        disabled={isLoading}
        className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 sm:min-w-28"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
        Làm mới
      </button>
    </div>
  );
}
