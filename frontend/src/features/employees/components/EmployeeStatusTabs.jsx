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
            className={`-mb-px shrink-0 border-b-2 px-3 py-3 text-left text-[11px] transition sm:px-4 ${
              active
                ? 'border-[#E11D48] font-semibold text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}<span className="ml-1.5 text-slate-400">{counts?.[tab.countKey] ?? 0}</span>
          </button>
        );
      })}
    </div>
  );
}
