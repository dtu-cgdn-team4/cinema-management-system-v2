import { EMPLOYEE_TABS } from '../utils/employeePresentation';

export default function EmployeeStatusTabs({ value, counts, onChange }) {
  return (
    <div className="employee-tabs-scroll flex shrink-0 overflow-x-auto overflow-y-hidden border-b border-slate-200 px-3 sm:px-4" role="tablist" aria-label="Lọc trạng thái nhân viên">
      {EMPLOYEE_TABS.map((tab) => {
        const active = value === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.key)}
            className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-left text-xs transition sm:px-4 ${
              active
                ? 'border-[#E11D48] font-semibold text-[#E11D48]'
                : 'border-transparent text-slate-600 hover:text-[#E11D48]'
            }`}
          >
            {tab.label}
            <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-2 text-[11px] font-semibold ${
              active ? 'bg-rose-50 text-[#E11D48]' : 'bg-slate-100 text-slate-600'
            }`}>
              {counts?.[tab.countKey] ?? 0}
            </span>
          </button>
        );
      })}
    </div>
  );
}
