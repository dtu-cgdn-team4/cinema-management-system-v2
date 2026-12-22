const TABS = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'ACTIVE', label: 'Đang hoạt động' },
  { key: 'TEMP_LOCKED', label: 'Tạm khóa' },
  { key: 'LOCKED', label: 'Bị khóa' },
];

export default function MemberStatusTabs({ value, counts, onChange }) {
  return (
    <div className="no-scrollbar flex shrink-0 overflow-x-auto overflow-y-hidden border-b border-slate-200 px-2 sm:px-4" role="tablist" aria-label="Lọc trạng thái thành viên">
      {TABS.map((tab) => {
        const active = value === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.key)}
            className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-xs transition sm:px-4 ${
              active ? 'border-[#E5252A] font-semibold text-[#E5252A]' : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
            <span className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold ${active ? 'bg-red-50 text-[#E5252A]' : 'bg-slate-100 text-slate-600'}`}>
              {counts?.[tab.key] ?? '—'}
            </span>
          </button>
        );
      })}
    </div>
  );
}
