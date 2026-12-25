import { Eye, UserX } from 'lucide-react';
import EmployeeAvatar from './EmployeeAvatar';
import EmployeeStatusBadge from './EmployeeStatusBadge';
import { getEmployeeDisplayStatus } from '../utils/employeePresentation';
import './EmployeeTable.css';

const columns = ['Ảnh thẻ', 'Mã nhân viên', 'Họ và tên', 'Tên tài khoản', 'Email', 'Số điện thoại', 'Trạng thái', 'Thao tác'];

function EmployeeRowActions({ employee, onView, onEdit, onRequestDisable }) {
  const canManage = getEmployeeDisplayStatus(employee) === 'WORKING';
  return (
    <div className="flex items-center gap-2.5 whitespace-nowrap text-[10px] font-medium">
      <button type="button" onClick={() => onView(employee)} aria-label={`Xem ${employee.hoTen}`} className="text-blue-700 hover:underline">
        <span className="sm:hidden"><Eye className="h-4 w-4" /></span><span className="hidden sm:inline">Xem</span>
      </button>
      {canManage && (
        <>
          <button
            type="button"
            onClick={() => onEdit?.(employee)}
            aria-label={`Chỉnh sửa ${employee.hoTen}`}
            className="text-blue-700 hover:underline"
          >
            Chỉnh sửa
          </button>
          <button type="button" onClick={() => onRequestDisable?.(employee)} aria-label={`Vô hiệu hóa ${employee.hoTen}`} className="text-rose-600 hover:underline">
            <span className="sm:hidden"><UserX className="h-4 w-4" /></span><span className="hidden sm:inline">Vô hiệu hóa</span>
          </button>
        </>
      )}
    </div>
  );
}

function EmployeeTableRow({ employee, onView, onEdit, onRequestDisable, highlightedEmployeeId }) {
  const isHighlighted = highlightedEmployeeId != null && String(employee.id) === String(highlightedEmployeeId);
  return (
    <tr className={`border-b border-slate-100 transition last:border-0 ${isHighlighted ? 'bg-[#f0fdf5] hover:bg-[#ecfdf3]' : 'hover:bg-slate-50/80'}`}>
      <td className="py-2.5 pl-4 pr-2"><EmployeeAvatar name={employee.hoTen} src={employee.anhThe} /></td>
      <td className="truncate whitespace-nowrap px-2 py-2.5 font-medium text-blue-700" title={employee.maNhanVien}>{employee.maNhanVien || `NV${String(employee.id).padStart(6, '0')}`}</td>
      <td className="truncate whitespace-nowrap px-2 py-2.5 font-medium text-slate-800" title={employee.hoTen}>{employee.hoTen || '—'}</td>
      <td className="truncate whitespace-nowrap px-2 py-2.5 text-slate-600" title={employee.tenTaiKhoan}>{employee.tenTaiKhoan || '—'}</td>
      <td className="truncate whitespace-nowrap px-2 py-2.5 text-slate-600" title={employee.email}>{employee.email || '—'}</td>
      <td className="truncate whitespace-nowrap px-2 py-2.5 text-slate-600" title={employee.soDienThoai}>{employee.soDienThoai || '—'}</td>
      <td className="px-2 py-2.5"><EmployeeStatusBadge employee={employee} /></td>
      <td className="py-2.5 pl-2 pr-4"><EmployeeRowActions employee={employee} onView={onView} onEdit={onEdit} onRequestDisable={onRequestDisable} /></td>
    </tr>
  );
}

function EmployeeTableSkeleton() {
  return Array.from({ length: 6 }, (_, index) => (
    <tr key={`employee-skeleton-${index}`} className="animate-pulse border-b border-slate-100">
      <td className="py-3 pl-4"><div className="h-9 w-7 rounded bg-slate-200" /></td>
      {columns.slice(1).map((column) => <td key={column} className="px-2 py-3"><div className="h-3 w-20 rounded bg-slate-200" /></td>)}
    </tr>
  ));
}

export default function EmployeeTable({ employees, isLoading, error, onView, onEdit, onReset, onRequestDisable, highlightedEmployeeId = null }) {
  return (
    <div className="employee-table-scroll min-h-0 flex-1 overflow-auto overscroll-contain">
      <table className="w-full min-w-[1120px] table-fixed border-collapse text-left">
        <colgroup>
          <col className="w-[5%]" />
          <col className="w-[9%]" />
          <col className="w-[13%]" />
          <col className="w-[14%]" />
          <col className="w-[21%]" />
          <col className="w-[13%]" />
          <col className="w-[11%]" />
          <col className="w-[14%]" />
        </colgroup>
        <thead className="sticky top-0 z-10 bg-slate-50"><tr className="h-9 text-[9px] font-semibold text-slate-500">{columns.map((column) => <th key={column} className="px-2 first:pl-4 last:pr-4">{column}</th>)}</tr></thead>
        <tbody className="text-[11px]">
          {isLoading ? <EmployeeTableSkeleton /> : error ? (
            <tr><td colSpan={8} className="px-4 py-12 text-center"><p className="font-semibold text-slate-800">Không tải được danh sách nhân viên</p><p className="mt-1 text-xs text-slate-500">{error}</p><button type="button" onClick={onReset} className="mt-3 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Thử lại</button></td></tr>
          ) : employees.length === 0 ? (
            <tr><td colSpan={8} className="px-4 py-14 text-center"><p className="font-semibold text-slate-800">Không tìm thấy nhân viên phù hợp</p><p className="mt-1 text-xs text-slate-500">Thử từ khóa khác hoặc chọn tab trạng thái khác.</p></td></tr>
          ) : employees.map((employee) => <EmployeeTableRow key={employee.id} employee={employee} onView={onView} onEdit={onEdit} onRequestDisable={onRequestDisable} highlightedEmployeeId={highlightedEmployeeId} />)}
        </tbody>
      </table>
    </div>
  );
}
