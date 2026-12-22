import { useEffect } from 'react';
import { LoaderCircle, Pencil, UserRoundCog } from 'lucide-react';
import EmployeeAvatar from '@/features/employees/components/EmployeeAvatar';
import EmployeeModalFrame from '@/features/employees/components/EmployeeModalFrame';
import MemberStatusBadge from './MemberStatusBadge';

function Field({ label, value }) {
  return <div><dt className="text-[11px] text-slate-500">{label}</dt><dd className="mt-1 break-words text-xs font-medium text-slate-800">{value || '—'}</dd></div>;
}

export default function MemberDetailModal({ member, loading, error, onClose, onEdit, onPromote }) {
  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!member) return null;
  return (
    <EmployeeModalFrame title="Thông tin thành viên" onClose={onClose} size="max-w-2xl">
      <div className="max-h-[72vh] overflow-y-auto px-5 py-5 sm:px-6">
        <div className="flex items-center gap-4">
          <EmployeeAvatar name={member.fullName} src={member.avatarUrl} size="large" />
          <div className="min-w-0"><h3 className="text-lg font-bold text-slate-900">{member.fullName || 'Thành viên'}</h3><p className="mt-1 text-xs text-slate-500">{member.memberCode} · {member.username}</p><div className="mt-2"><MemberStatusBadge member={member} /></div></div>
        </div>
        {loading ? <div className="flex items-center gap-2 py-8 text-xs text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" />Đang tải hồ sơ...</div> : error ? <p role="alert" className="mt-5 rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</p> : (
          <dl className="mt-6 grid grid-cols-1 gap-x-6 gap-y-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
            <Field label="Email" value={member.email} /><Field label="Số điện thoại" value={member.phoneNumber} />
            <Field label="Ngày sinh" value={member.dateOfBirth} /><Field label="Giới tính" value={member.gender} />
            <Field label="CMND/CCCD" value={member.citizenId} /><Field label="Trạng thái tài khoản" value={member.accountStatus === 2 ? 'Bị khóa bởi Admin' : member.temporarilyLocked ? 'Tạm khóa do đăng nhập sai' : 'Đang hoạt động'} />
            <Field label="Vai trò hiện tại" value={member.role === 'KHACH_HANG' ? 'Khách hàng' : member.role} /><div className="sm:col-span-2"><Field label="Địa chỉ" value={member.address} /></div>
          </dl>
        )}
      </div>
      <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
        <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700">Đóng</button>
        <button type="button" onClick={() => onEdit(member)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700"><Pencil className="h-3.5 w-3.5" />Chỉnh sửa</button>
        <button type="button" onClick={() => onPromote(member)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5252A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"><UserRoundCog className="h-3.5 w-3.5" />Chuyển sang nhân viên</button>
      </footer>
    </EmployeeModalFrame>
  );
}
