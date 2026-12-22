import { Eye, LockKeyhole, Pencil, RotateCcw, UnlockKeyhole } from 'lucide-react';
import MemberStatusBadge from './MemberStatusBadge';

function RowActions({ member, onView, onEdit, onLock, onUnlock, onReset }) {
  const adminLocked = member.accountStatus === 2;
  return (
    <div className="flex items-center gap-1.5 whitespace-nowrap">
      <button type="button" onClick={() => onView(member)} aria-label={`Xem ${member.fullName}`} className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-[10px] font-semibold text-blue-700 hover:bg-blue-50"><Eye className="h-3.5 w-3.5" /><span>Xem</span></button>
      <button type="button" onClick={() => onEdit(member)} aria-label={`Sửa ${member.fullName}`} className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-50"><Pencil className="h-3 w-3" /><span>Sửa</span></button>
      {member.temporarilyLocked ? (
        <button type="button" onClick={() => onReset(member)} aria-label={`Đặt lại mật khẩu cho ${member.fullName}`} className="inline-flex h-8 items-center gap-1 rounded-md border border-amber-200 px-2 text-[10px] font-semibold text-amber-800 hover:bg-amber-50"><RotateCcw className="h-3 w-3" /><span>Reset MK</span></button>
      ) : adminLocked ? (
        <button type="button" onClick={() => onUnlock(member)} aria-label={`Mở khóa ${member.fullName}`} className="inline-flex h-8 items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 text-[10px] font-semibold text-blue-700 hover:bg-blue-100"><UnlockKeyhole className="h-3 w-3" /><span>Mở khóa</span></button>
      ) : (
        <button type="button" onClick={() => onLock(member)} aria-label={`Khóa ${member.fullName}`} className="inline-flex h-8 items-center gap-1 rounded-md border border-red-200 bg-white px-2 text-[10px] font-semibold text-[#C91E24] hover:bg-red-50"><LockKeyhole className="h-3 w-3" /><span>Khóa</span></button>
      )}
    </div>
  );
}

function TableSkeleton() {
  return Array.from({ length: 6 }, (_, index) => (
    <tr key={`member-skeleton-${index}`} className="animate-pulse border-b border-slate-100">
      {Array.from({ length: 8 }, (_, cell) => <td key={cell} className="px-3 py-4"><span className="block h-3 w-4/5 rounded bg-slate-200" /></td>)}
    </tr>
  ));
}

export default function MemberTable({ members, isLoading, error, onRetry, onView, onEdit, onLock, onUnlock, onReset }) {
  const orderedMembers = [...members].sort((left, right) => {
    const statusRank = (member) => {
      if (member.accountStatus === 2) return 2;
      if (member.temporarilyLocked) return 1;
      return 0;
    };
    return statusRank(left) - statusRank(right) || right.id - left.id;
  });

  return (
    <div className="no-scrollbar min-h-0 flex-1 overflow-auto overscroll-contain">
      <table className="w-full min-w-[940px] table-fixed border-collapse text-left">
        <colgroup><col className="w-[7%]" /><col className="w-[13%]" /><col className="w-[12%]" /><col className="w-[17%]" /><col className="w-[12%]" /><col className="w-[16%]" /><col className="w-[12%]" /><col className="w-[21%]" /></colgroup>
        <thead className="sticky top-0 z-10 bg-slate-50"><tr className="h-10 text-[10px] font-semibold text-slate-500">{['Mã TV', 'Họ tên', 'CMND/CCCD', 'Email', 'SĐT', 'Địa chỉ', 'Trạng thái', 'Thao tác'].map((label) => <th key={label} className="px-2 first:pl-4 last:pr-4">{label}</th>)}</tr></thead>
        <tbody className="text-[10px]">
          {isLoading ? <TableSkeleton /> : error ? (
            <tr><td colSpan={8} className="px-4 py-14 text-center"><p className="font-semibold text-slate-800">Không tải được danh sách thành viên</p><p className="mt-1 text-xs text-slate-500">{error}</p><button type="button" onClick={onRetry} className="mt-3 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Thử lại</button></td></tr>
          ) : members.length === 0 ? (
            <tr><td colSpan={8} className="px-4 py-14 text-center"><p className="font-semibold text-slate-800">Chưa có thành viên phù hợp</p><p className="mt-1 text-xs text-slate-500">Thử từ khóa khác hoặc chọn trạng thái khác.</p></td></tr>
          ) : orderedMembers.map((member) => (
            <tr key={member.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/80">
              <td className="px-3 py-3.5 pl-4 font-semibold text-blue-700">{member.memberCode}</td>
              <td className="truncate px-2 py-3.5 font-semibold text-slate-800" title={member.fullName}>{member.fullName || '—'}</td>
              <td className="whitespace-nowrap px-2 py-3.5 text-slate-500">{member.maskedCitizenId || '—'}</td>
              <td className="truncate px-2 py-3.5 text-slate-600" title={member.email}>{member.email || '—'}</td>
              <td className="whitespace-nowrap px-2 py-3.5 text-slate-600">{member.phoneNumber || '—'}</td>
              <td className="truncate px-2 py-3.5 text-slate-600" title={member.address}>{member.address || '—'}</td>
              <td className="px-2 py-3.5"><MemberStatusBadge member={member} /></td>
              <td className="px-2 py-3.5 pr-4"><RowActions member={member} onView={onView} onEdit={onEdit} onLock={onLock} onUnlock={onUnlock} onReset={onReset} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
