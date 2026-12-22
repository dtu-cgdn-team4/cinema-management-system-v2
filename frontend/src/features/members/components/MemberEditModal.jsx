import { useState } from 'react';
import { LoaderCircle, RotateCcw, X } from 'lucide-react';

function initialValues(member) {
  return {
    fullName: member?.fullName || '',
    dateOfBirth: member?.dateOfBirth || '',
    gender: member?.gender || 'OTHER',
    email: member?.email || '',
    phoneNumber: member?.phoneNumber || '',
    address: member?.address || '',
  };
}

export default function MemberEditModal({ member, saving, error, onClose, onSave, onReset }) {
  const [values, setValues] = useState(() => initialValues(member));
  if (!member) return null;
  const field = (name, value) => setValues((current) => ({ ...current, [name]: value }));
  const inputClass = 'mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-800 outline-none focus:border-[#E5252A] focus:ring-2 focus:ring-red-100 disabled:bg-slate-50';

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-slate-950/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="member-edit-title" className="my-auto w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h2 id="member-edit-title" className="text-base font-bold text-slate-900">Chỉnh sửa thành viên</h2><p className="mt-1 text-xs text-slate-500">Tài khoản và CMND/CCCD chỉ xem.</p></div><button type="button" onClick={onClose} disabled={saving} aria-label="Đóng" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button></header>
        <form onSubmit={(event) => { event.preventDefault(); onSave(values); }}>
          <div className="grid gap-4 px-5 py-5 sm:grid-cols-2 sm:px-6">
            <label className="text-xs font-semibold text-slate-700">Tài khoản<input value={member.username || ''} readOnly className={`${inputClass} bg-slate-50 text-slate-500`} /></label>
            <label className="text-xs font-semibold text-slate-700">CMND/CCCD<input value={member.citizenId || ''} readOnly className={`${inputClass} bg-slate-50 text-slate-500`} /></label>
            <label className="text-xs font-semibold text-slate-700">Họ tên<input required value={values.fullName} onChange={(event) => field('fullName', event.target.value)} disabled={saving} className={inputClass} /></label>
            <label className="text-xs font-semibold text-slate-700">Ngày sinh<input required type="date" value={values.dateOfBirth} onChange={(event) => field('dateOfBirth', event.target.value)} disabled={saving} className={inputClass} /></label>
            <label className="text-xs font-semibold text-slate-700">Giới tính<select value={values.gender} onChange={(event) => field('gender', event.target.value)} disabled={saving} className={inputClass}><option value="MALE">Nam</option><option value="FEMALE">Nữ</option><option value="OTHER">Khác</option></select></label>
            <label className="text-xs font-semibold text-slate-700">Số điện thoại<input required value={values.phoneNumber} onChange={(event) => field('phoneNumber', event.target.value)} disabled={saving} className={inputClass} /></label>
            <label className="text-xs font-semibold text-slate-700 sm:col-span-2">Email<input required type="email" value={values.email} onChange={(event) => field('email', event.target.value)} disabled={saving} className={inputClass} /></label>
            <label className="text-xs font-semibold text-slate-700 sm:col-span-2">Địa chỉ<input value={values.address} onChange={(event) => field('address', event.target.value)} disabled={saving} className={inputClass} /></label>
            {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 sm:col-span-2">{error}</p>}
          </div>
          <section className="border-t border-slate-200 px-5 py-4 sm:px-6">
            <h3 className="text-sm font-bold text-slate-800">Bảo mật &amp; trạng thái</h3>
            <p className="mt-1 text-xs text-slate-500">Đặt mật khẩu tạm mới sẽ gửi email đến {member.email || 'email thành viên'}.</p>
            <button type="button" disabled={saving} onClick={() => onReset(member)} className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-60"><RotateCcw className="h-3.5 w-3.5" />Đặt lại mật khẩu</button>
          </section>
          <footer className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3"><button type="button" onClick={onClose} disabled={saving} className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700">Hủy</button><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#E5252A] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-60">{saving && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}Lưu thay đổi</button></footer>
        </form>
      </section>
    </div>
  );
}
