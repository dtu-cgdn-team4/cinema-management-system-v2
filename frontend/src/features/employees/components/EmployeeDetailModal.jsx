import { useCallback } from 'react';
import { LoaderCircle, Pencil, UserRoundCog } from 'lucide-react';
import EmployeeAvatar from './EmployeeAvatar';
import EmployeeModalFrame from './EmployeeModalFrame';
import EmployeeStatusBadge from './EmployeeStatusBadge';
import { getEmployeeDisplayStatus } from '../utils/employeePresentation';
import { formatIsoDateToDisplay } from '../utils/employeeFormValidation';

function DetailField({ label, value }) {
  return <div><dt className="text-[10px] text-slate-500">{label}</dt><dd className="mt-1 break-words text-xs font-medium text-slate-800">{value || '—'}</dd></div>;
}

export default function EmployeeDetailModal({ employee, isLoading, error, onClose, onEdit, onRequestTransition }) {
  const close = useCallback(() => onClose(), [onClose]);
  if (!employee) return null;
  const canTransition = getEmployeeDisplayStatus(employee) === 'WORKING';

  return (
    <EmployeeModalFrame title="Thông tin nhân viên" onClose={close}>
      <div className="max-h-[75vh] overflow-y-auto px-5 py-5">
        <div className="flex items-center gap-4">
          <EmployeeAvatar name={employee.hoTen} src={employee.anhThe} size="large" />
          <div className="min-w-0"><h3 className="text-lg font-bold text-slate-900">{employee.hoTen || 'Nhân viên'}</h3><p className="mt-1 text-xs text-slate-500">{employee.maNhanVien} · {employee.tenTaiKhoan}</p><div className="mt-2"><EmployeeStatusBadge employee={employee} /></div></div>
        </div>
        {isLoading ? <div className="flex items-center gap-2 py-8 text-xs text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" />Đang tải hồ sơ...</div> : error ? <p role="alert" className="mt-5 rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</p> : (
          <dl className="mt-6 grid grid-cols-1 gap-x-6 gap-y-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
            <DetailField label="Email" value={employee.email} /><DetailField label="Số điện thoại" value={employee.soDienThoai} />
            <DetailField label="Ngày sinh" value={formatIsoDateToDisplay(employee.ngaySinh) || employee.ngaySinh} /><DetailField label="Giới tính" value={employee.gioiTinh} />
            <DetailField label="CCCD" value={employee.cccd} /><DetailField label="Rạp làm việc" value={employee.tenRap} />
            <DetailField label="Trạng thái tài khoản" value={employee.trangThaiTaiKhoan?.nhan} />
            <DetailField label="Vai trò hiện tại" value={employee.vaiTro} />
            <div className="sm:col-span-2"><DetailField label="Địa chỉ" value={employee.diaChi} /></div>
          </dl>
        )}
      </div>
      <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
        <button type="button" onClick={close} className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Đóng</button>
        {canTransition && onEdit && (
          <button
            type="button"
            onClick={() => onEdit(employee)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            Chỉnh sửa
          </button>
        )}
        {canTransition && <button type="button" onClick={() => onRequestTransition?.(employee)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#E11D48] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-300 focus:ring-offset-1"><UserRoundCog className="h-3.5 w-3.5" />Chuyển sang khách hàng</button>}
      </footer>
    </EmployeeModalFrame>
  );
}
