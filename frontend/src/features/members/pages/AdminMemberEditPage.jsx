import { useEffect, useState } from 'react';
import { CalendarDays, Check, KeyRound, LoaderCircle, LockKeyhole, Shield, UserRound } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import AdminLayout from '@/layouts/AdminLayout';
import MemberActionConfirmDialog from '../components/MemberActionConfirmDialog';
import MemberStatusBadge from '../components/MemberStatusBadge';
import {
  fetchMemberDetail,
  getMemberErrorMessage,
  lockMember,
  resetMemberPassword,
  unlockMember,
  updateMember,
} from '../api/memberApi';

const INPUT_CLASS = 'mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none transition focus:border-[#E5252A] focus:ring-2 focus:ring-red-100 disabled:bg-slate-50';

function FormField({ label, required = false, children }) {
  return <label className="block text-[11px] font-semibold text-slate-700">{label}{required && <span className="ml-0.5 text-red-600">*</span>}{children}</label>;
}

function SectionHeading({ icon: Icon, title, description, tone = 'slate' }) {
  const iconClass = tone === 'red' ? 'bg-red-50 text-[#E5252A]' : 'bg-slate-100 text-slate-600';
  return (
    <header className="flex items-center gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${iconClass}`}><Icon className="h-4 w-4" /></span>
      <div><h2 className="text-sm font-bold text-slate-900">{title}</h2><p className="mt-0.5 text-[10px] text-slate-500">{description}</p></div>
    </header>
  );
}

function MemberAccountInfo({ member }) {
  return (
    <section className="shrink-0 rounded-xl border border-slate-200 bg-white px-4 py-4 shadow-sm sm:px-5">
      <h2 className="text-sm font-bold text-slate-900">Thông tin tài khoản</h2>
      <p className="mt-1 text-xs text-slate-500">Username cố định sau khi tạo; mật khẩu không hiển thị thô — cấp lại ở khối Đặt lại mật khẩu bên dưới.</p>
      <label className="mt-4 block text-[11px] font-semibold text-slate-700">Username
        <span className="relative block"><input value={member.username || ''} readOnly aria-readonly="true" className={`${INPUT_CLASS} bg-slate-50 pr-9 text-slate-600`} /><LockKeyhole className="absolute right-3 top-[17px] h-3.5 w-3.5 text-slate-500" /></span>
      </label>
      <p className="mt-1.5 text-[10px] text-slate-500">Không thể thay đổi username</p>
    </section>
  );
}

function MemberProfileForm({ member, saving, error, onCancel, onSave }) {
  const [values, setValues] = useState({
    fullName: member.fullName || '',
    dateOfBirth: member.dateOfBirth || '',
    gender: member.gender || 'OTHER',
    email: member.email || '',
    phoneNumber: member.phoneNumber || '',
    address: member.address || '',
  });
  const update = (field, value) => setValues((current) => ({ ...current, [field]: value }));

  return (
    <section className="shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <SectionHeading icon={UserRound} title="Thông tin hồ sơ" description="Cập nhật thông tin cá nhân và email của thành viên." />
      <form onSubmit={(event) => { event.preventDefault(); onSave(values); }}>
        <div className="grid gap-x-4 gap-y-3 px-4 py-4 sm:grid-cols-2 sm:px-5">
          <FormField label="CMND/CCCD"><span className="relative block"><input value={member.citizenId || ''} readOnly className={`${INPUT_CLASS} bg-slate-50 pr-9 text-slate-500`} /><LockKeyhole className="absolute right-3 top-[17px] h-3.5 w-3.5 text-slate-400" /></span></FormField>
          <FormField label="Họ tên" required><input required maxLength={100} value={values.fullName} onChange={(event) => update('fullName', event.target.value)} disabled={saving} className={INPUT_CLASS} /></FormField>
          <FormField label="Ngày sinh" required><span className="relative block"><input required type="date" value={values.dateOfBirth} onChange={(event) => update('dateOfBirth', event.target.value)} disabled={saving} className={`${INPUT_CLASS} pr-9`} /><CalendarDays className="pointer-events-none absolute right-3 top-[17px] h-3.5 w-3.5 text-slate-500" /></span></FormField>
          <FormField label="Giới tính"><span className="mt-2.5 flex items-center gap-4 text-[11px] font-normal text-slate-700">{[['MALE', 'Nam'], ['FEMALE', 'Nữ'], ['OTHER', 'Khác']].map(([value, label]) => <span key={value} className="inline-flex items-center gap-1.5"><input type="radio" name="member-gender" value={value} checked={values.gender === value} onChange={() => update('gender', value)} disabled={saving} className="accent-[#E5252A]" />{label}</span>)}</span></FormField>
          <FormField label="SĐT" required><input required type="tel" maxLength={20} value={values.phoneNumber} onChange={(event) => update('phoneNumber', event.target.value)} disabled={saving} className={INPUT_CLASS} /></FormField>
          <FormField label="Email" required><input required type="email" maxLength={120} value={values.email} onChange={(event) => update('email', event.target.value)} disabled={saving} className={INPUT_CLASS} /></FormField>
          <FormField label="Địa chỉ"><input maxLength={255} value={values.address} onChange={(event) => update('address', event.target.value)} disabled={saving} className={INPUT_CLASS} /></FormField>
          {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 sm:col-span-2">{error}</p>}
        </div>
        <footer className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 sm:px-5">
          <p className="text-[10px] text-slate-500"><span className="font-bold text-red-600">*</span> Trường bắt buộc</p>
          <div className="flex gap-2"><button type="button" disabled={saving} onClick={onCancel} className="rounded-md border border-slate-200 bg-white px-3.5 py-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-50">Hủy</button><button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-md bg-[#E5252A] px-3.5 py-2 text-[10px] font-semibold text-white hover:bg-red-700 disabled:opacity-60">{saving && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}Lưu thay đổi</button></div>
        </footer>
      </form>
    </section>
  );
}

function SecurityRow({ icon: Icon, title, description, note, action, tone = 'default' }) {
  const iconClass = tone === 'red' ? 'bg-red-50 text-[#E5252A]' : 'bg-slate-100 text-slate-600';
  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="flex min-w-0 items-center gap-3"><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${iconClass}`}><Icon className="h-3.5 w-3.5" /></span><div><h3 className="text-[11px] font-semibold text-slate-800">{title}</h3><p className="mt-0.5 text-[10px] text-slate-500">{description}</p>{note && <p className="mt-0.5 text-[9px] text-amber-700">{note}</p>}</div></div>
      <div className="w-full pl-11 sm:w-40 sm:pl-0">{action}</div>
    </div>
  );
}

export default function AdminMemberEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [member, setMember] = useState(null);
  const [loadedId, setLoadedId] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    let active = true;
    fetchMemberDetail(id).then((data) => {
      if (active) { setMember(data); setLoadedId(id); setLoadError(''); }
    }).catch(async (error) => {
      if (active) { setLoadError(await getMemberErrorMessage(error)); setLoadedId(id); }
    });
    return () => { active = false; };
  }, [id]);

  const requestCancel = () => setConfirmAction({ type: 'cancel' });
  const requestSave = (payload) => setConfirmAction({ type: 'save', payload });
  const requestLockStatusChange = () => setConfirmAction({ type: member.accountStatus === 2 ? 'unlock' : 'lock' });
  const performAction = async () => {
    if (confirmAction?.type === 'cancel') {
      setConfirmAction(null);
      navigate('/admin/members');
      return;
    }
    setBusy(true);
    setFormError('');
    try {
      if (confirmAction.type === 'save') {
        const updated = await updateMember(id, confirmAction.payload);
        setMember(updated);
        setToast('Đã cập nhật thông tin thành viên.');
      } else if (confirmAction.type === 'reset') {
        await resetMemberPassword(id);
        const updated = await fetchMemberDetail(id);
        setMember(updated);
        setToast(`Đã gửi mật khẩu tạm đến ${updated.email}.`);
      } else {
        const updated = confirmAction.type === 'lock' ? await lockMember(id) : await unlockMember(id);
        setMember(updated);
        setToast(updated.accountStatus === 2 ? 'Đã khóa tài khoản thành viên.' : 'Đã mở khóa tài khoản thành viên.');
      }
      setConfirmAction(null);
      window.setTimeout(() => setToast(''), 3500);
    } catch (error) {
      setFormError(await getMemberErrorMessage(error));
      setConfirmAction(null);
    } finally {
      setBusy(false);
    }
  };

  const loading = loadedId !== id;

  return (
    <AdminLayout activeNavKey="members" breadcrumbs={[{ label: 'Quản lý thành viên', to: '/admin/members' }, { label: member ? `Sửa thành viên (${member.memberCode})` : 'Sửa thành viên' }]}>
      <main className="no-scrollbar flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
        <header className="shrink-0">
          <div><div className="flex flex-wrap items-center gap-3"><h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Sửa tài khoản thành viên</h1>{member && <MemberStatusBadge member={member} />}</div><p className="mt-1 text-xs text-slate-500">Cập nhật hồ sơ và quản lý bảo mật cho thành viên {member?.memberCode || ''}.</p></div>
        </header>
        {loading ? <div className="grid min-h-56 flex-1 place-items-center rounded-xl border border-slate-200 bg-white text-xs text-slate-500"><LoaderCircle className="mr-2 inline h-4 w-4 animate-spin" />Đang tải hồ sơ...</div> : loadError || !member ? <div role="alert" className="rounded-xl border border-red-200 bg-white p-6 text-sm text-red-700">{loadError || 'Không tìm thấy thành viên.'}</div> : (
          <>
            <MemberAccountInfo member={member} />
            <MemberProfileForm key={member.id} member={member} saving={busy} error={formError} onCancel={requestCancel} onSave={requestSave} />
            <section className="shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <SectionHeading icon={Shield} title="Bảo mật & Trạng thái" description="Quản lý quyền truy cập và trạng thái đăng nhập của thành viên." />
              <SecurityRow icon={KeyRound} title="Mật khẩu" description="Đặt lại mật khẩu cho tài khoản thành viên." note="Lưu ý: Không gỡ trạng thái khóa nếu tài khoản bị quản trị viên khóa." action={<button type="button" disabled={busy} onClick={() => setConfirmAction({ type: 'reset' })} className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Đặt lại mật khẩu</button>} />
              <SecurityRow icon={LockKeyhole} title="Trạng thái tài khoản" description={member.accountStatus === 2 ? 'Tài khoản bị quản trị viên khóa và thành viên không thể đăng nhập.' : 'Thành viên sẽ không thể đăng nhập sau khi tài khoản bị khóa.'} tone={member.accountStatus === 2 ? 'red' : 'slate'} action={<button type="button" disabled={busy} onClick={requestLockStatusChange} className={`h-10 w-full rounded-md px-3 text-[10px] font-semibold text-white disabled:opacity-50 ${member.accountStatus === 2 ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-[#E5252A] hover:bg-red-700'}`}>{member.accountStatus === 2 ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}</button>} />
            </section>
          </>
        )}
      </main>
      {toast && <div role="status" className="fixed right-4 top-20 z-[80] rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 shadow-lg"><Check className="mr-2 inline h-4 w-4" />{toast}</div>}
      <MemberActionConfirmDialog type={confirmAction?.type} member={member} busy={busy} onClose={() => setConfirmAction(null)} onConfirm={performAction} />
    </AdminLayout>
  );
}
