import { AlertTriangle, Info, KeyRound, LockKeyhole, LoaderCircle, Save, UnlockKeyhole } from 'lucide-react';

const ACTIONS = {
  reset: {
    title: 'Xác nhận đặt lại mật khẩu?',
    confirmLabel: 'Xác nhận & Gửi email',
    icon: KeyRound,
    tone: 'red',
  },
  lock: { title: 'Xác nhận khóa tài khoản?', confirmLabel: 'Khóa tài khoản', icon: LockKeyhole, tone: 'red' },
  unlock: { title: 'Xác nhận mở khóa tài khoản?', confirmLabel: 'Mở khóa tài khoản', icon: UnlockKeyhole, tone: 'green' },
  save: { title: 'Xác nhận lưu thay đổi?', confirmLabel: 'Lưu thay đổi', icon: Save, tone: 'red' },
  cancel: { title: 'Xác nhận hủy thay đổi?', confirmLabel: 'Hủy thay đổi', icon: AlertTriangle, tone: 'red' },
};

function getDescription(type, member) {
  const name = member?.fullName || 'thành viên';
  const code = member?.memberCode ? ` (${member.memberCode})` : '';
  if (type === 'reset') return <>Bạn chắc chắn muốn đặt lại mật khẩu cho <strong>{name}{code}</strong>? Mật khẩu tạm sẽ gửi tới <strong>{member?.email}</strong> và thu hồi phiên đăng nhập cũ.</>;
  if (type === 'lock') return <>Bạn chắc chắn muốn khóa tài khoản <strong>{name}{code}</strong>? Thành viên sẽ không thể đăng nhập.</>;
  if (type === 'unlock') return <>Bạn chắc chắn muốn mở khóa tài khoản <strong>{name}{code}</strong> để thành viên có thể đăng nhập lại?</>;
  if (type === 'save') return 'Bạn chắc chắn muốn lưu những thay đổi thông tin thành viên này?';
  return 'Những thông tin đã chỉnh sửa nhưng chưa lưu sẽ bị mất. Bạn có muốn hủy và rời khỏi trang này không?';
}

export default function MemberActionConfirmDialog({ type, member, busy, onClose, onConfirm }) {
  if (!type) return null;
  const config = ACTIONS[type];
  const Icon = config.icon;
  const green = config.tone === 'green';
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section role="alertdialog" aria-modal="true" aria-labelledby="member-action-confirm-title" className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="px-5 py-5">
          <span className={`grid h-10 w-10 place-items-center rounded-lg ${green ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-[#E5252A]'}`}><Icon className="h-4 w-4" /></span>
          <h2 id="member-action-confirm-title" className="mt-3 text-base font-bold text-slate-900">{config.title}</h2>
          <p className="mt-2 text-xs leading-5 text-slate-600">{getDescription(type, member)}</p>
          {type === 'reset' && <p className="mt-3 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] leading-4 text-amber-800"><Info className="h-4 w-4 shrink-0" />Lưu ý: Không gỡ trạng thái khóa nếu do Admin khóa.</p>}
        </div>
        <footer className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button type="button" disabled={busy} onClick={onClose} className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-[11px] font-semibold text-slate-700">{type === 'cancel' ? 'Tiếp tục chỉnh sửa' : 'Hủy bỏ'}</button>
          <button type="button" disabled={busy} onClick={onConfirm} className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-[11px] font-semibold text-white disabled:opacity-60 ${green ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-[#E5252A] hover:bg-red-700'}`}>{busy && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}{config.confirmLabel}</button>
        </footer>
      </section>
    </div>
  );
}
