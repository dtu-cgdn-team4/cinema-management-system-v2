import { EMPLOYEE_STATUS, getEmployeeDisplayStatus } from '../utils/employeePresentation';

export default function EmployeeStatusBadge({ employee }) {
  const status = EMPLOYEE_STATUS[getEmployeeDisplayStatus(employee)];
  return (
    <span className={`inline-flex whitespace-nowrap rounded px-2 py-1 text-[10px] font-semibold ${status.className}`}>
      {status.label}
    </span>
  );
}
