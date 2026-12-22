import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Info, XCircle } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import MemberDetailModal from '../components/MemberDetailModal';
import MemberEditModal from '../components/MemberEditModal';
import MemberFilters from '../components/MemberFilters';
import MemberPagination from '../components/MemberPagination';
import MemberPromoteModal from '../components/MemberPromoteModal';
import MemberStatusTabs from '../components/MemberStatusTabs';
import MemberTable from '../components/MemberTable';
import {
  fetchMemberDetail,
  fetchMembers,
  getMemberErrorMessage,
  lockMember,
  resetMemberPassword,
  promoteMemberToStaff,
  unlockMember,
  updateMember,
} from '../api/memberApi';

const TABS = ['ALL', 'ACTIVE', 'TEMP_LOCKED', 'LOCKED'];

function Toast({ toast }) {
  if (!toast) return null;
  const Icon = toast.type === 'error' ? XCircle : toast.type === 'success' ? CheckCircle2 : Info;
  const style = toast.type === 'error' ? 'border-rose-200 bg-rose-50 text-rose-800' : toast.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-sky-200 bg-sky-50 text-sky-800';
  return <div role="status" className={`fixed right-4 top-20 z-[80] flex max-w-sm items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-semibold shadow-lg ${style}`}><Icon className="h-4 w-4 shrink-0" />{toast.message}</div>;
}

function ConfirmActionModal({ state, busy, onClose, onConfirm }) {
  if (!state) return null;
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section role="alertdialog" aria-modal="true" className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-2xl">
        <h2 className="font-semibold text-slate-900">{state.title}</h2>
        <p className="mt-2 text-sm leading-5 text-slate-600">{state.message}</p>
        <div className="mt-5 flex justify-end gap-2"><button type="button" disabled={busy} onClick={onClose} className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700">Hủy</button><button type="button" disabled={busy} onClick={onConfirm} className="rounded-lg bg-[#E5252A] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-60">{busy ? 'Đang xử lý...' : state.confirmLabel}</button></div>
      </section>
    </div>
  );
}

export default function AdminMemberListPage() {
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [tab, setTab] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [refreshKey, setRefreshKey] = useState(0);
  const [result, setResult] = useState(null);
  const [counts, setCounts] = useState({ ALL: 0, ACTIVE: 0, TEMP_LOCKED: 0, LOCKED: 0 });
  const [loadedQuery, setLoadedQuery] = useState('');
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [editing, setEditing] = useState(null);
  const [promoting, setPromoting] = useState(null);
  const [promoteBusy, setPromoteBusy] = useState(false);
  const [promoteError, setPromoteError] = useState('');
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState('');
  const [confirmAction, setConfirmAction] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const requestId = useRef(0);
  const toastTimer = useRef(null);
  const queryKey = `${page}|${pageSize}|${debouncedKeyword}|${tab}|${refreshKey}`;
  const loading = loadedQuery !== queryKey;

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedKeyword(keyword.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [keyword]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);
  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    const currentId = requestId.current + 1;
    requestId.current = currentId;
    let active = true;
    Promise.all([
      fetchMembers({ page: page - 1, size: pageSize, keyword: debouncedKeyword, tab }),
      ...TABS.map((status) => fetchMembers({ page: 0, size: 1, tab: status })),
    ]).then(([pageResult, ...countResults]) => {
      if (!active || requestId.current !== currentId) return;
      setResult(pageResult);
      setError('');
      setCounts(Object.fromEntries(TABS.map((status, index) => [status, countResults[index]?.totalElements ?? 0])));
    }).catch(async (requestError) => {
      const message = await getMemberErrorMessage(requestError);
      if (active && requestId.current === currentId) setError(message);
    }).finally(() => {
      if (active && requestId.current === currentId) setLoadedQuery(queryKey);
    });
    return () => { active = false; };
  }, [page, pageSize, debouncedKeyword, tab, refreshKey, queryKey]);

  const openDetail = async (member) => {
    setDetail({ ...member });
    setDetailLoading(true);
    setDetailError('');
    try {
      setDetail(await fetchMemberDetail(member.id));
    } catch (requestError) {
      setDetailError(await getMemberErrorMessage(requestError));
    } finally {
      setDetailLoading(false);
    }
  };

  const openEdit = async (member) => {
    setDetail(null);
    setEditError('');
    try {
      setEditing(await fetchMemberDetail(member.id));
    } catch (requestError) {
      showToast('error', await getMemberErrorMessage(requestError));
    }
  };

  const requestAction = (type, member) => {
    const messages = {
      lock: { title: 'Khóa tài khoản thành viên?', message: `${member.fullName} sẽ không thể đăng nhập cho đến khi Admin mở khóa.`, confirmLabel: 'Khóa tài khoản' },
      unlock: { title: 'Mở khóa tài khoản?', message: `Cho phép ${member.fullName} đăng nhập lại?`, confirmLabel: 'Mở khóa' },
      reset: { title: 'Đặt lại mật khẩu?', message: `Mật khẩu tạm sẽ được gửi đến ${member.email}.`, confirmLabel: 'Gửi mật khẩu tạm' },
    };
    setConfirmAction({ ...messages[type], type, member });
  };

  const confirm = async () => {
    if (!confirmAction) return;
    setActionBusy(true);
    try {
      if (confirmAction.type === 'lock') await lockMember(confirmAction.member.id);
      if (confirmAction.type === 'unlock') await unlockMember(confirmAction.member.id);
      if (confirmAction.type === 'reset') await resetMemberPassword(confirmAction.member.id);
      const success = { lock: 'Đã khóa tài khoản thành viên.', unlock: 'Đã mở khóa tài khoản thành viên.', reset: 'Đã gửi mật khẩu tạm đến email thành viên.' };
      showToast('success', success[confirmAction.type]);
      setConfirmAction(null);
      setDetail(null);
      if (confirmAction.type === 'reset') setEditing(null);
      refresh();
    } catch (requestError) {
      showToast('error', await getMemberErrorMessage(requestError));
    } finally {
      setActionBusy(false);
    }
  };

  const saveMember = async (payload) => {
    setSaving(true);
    setEditError('');
    try {
      await updateMember(editing.id, payload);
      setEditing(null);
      showToast('success', 'Đã cập nhật thông tin thành viên.');
      refresh();
    } catch (requestError) {
      setEditError(await getMemberErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const confirmPromote = async (cinemaId) => {
    setPromoteBusy(true);
    setPromoteError('');
    try {
      await promoteMemberToStaff(promoting.id, cinemaId);
      setPromoting(null);
      showToast('success', 'Đã chuyển thành viên thành nhân viên.');
      refresh();
    } catch (requestError) {
      setPromoteError(await getMemberErrorMessage(requestError));
    } finally {
      setPromoteBusy(false);
    }
  };

  return (
    <AdminLayout activeNavKey="members" breadcrumbs={[{ label: 'Thành viên' }, { label: 'Danh sách thành viên' }]}>
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
        <div className="mb-4 shrink-0">
          <div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-bold tracking-tight text-slate-900">Quản lý thành viên</h1><span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{counts.ALL} thành viên</span></div>
          <p className="mt-1 text-sm text-slate-500">Tra cứu hồ sơ và quản lý trạng thái tài khoản thành viên Galaxy Cinema.</p>
        </div>
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <MemberStatusTabs value={tab} counts={counts} onChange={(next) => { setTab(next); setPage(1); }} />
          <MemberFilters keyword={keyword} tab={tab} onKeywordChange={(value) => { setKeyword(value); setPage(1); }} onTabChange={(next) => { setTab(next); setPage(1); }} onRefresh={refresh} isLoading={loading} />
          <MemberTable members={result?.content ?? []} isLoading={loading} error={error} onRetry={refresh} onView={openDetail} onEdit={openEdit} onLock={(member) => requestAction('lock', member)} onUnlock={(member) => requestAction('unlock', member)} onReset={(member) => requestAction('reset', member)} />
          <MemberPagination page={page} pageSize={pageSize} totalElements={result?.totalElements ?? 0} totalPages={result?.totalPages ?? 1} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
          <div className="flex items-start gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-[10px] leading-4 text-slate-500"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />Lưu ý: Số CMND/CCCD được che một phần để bảo mật thông tin thành viên.</div>
        </section>
      </main>
      <Toast toast={toast} />
      <MemberDetailModal member={detail} loading={detailLoading} error={detailError} onClose={() => setDetail(null)} onEdit={openEdit} onReset={(member) => requestAction('reset', member)} onPromote={(member) => { setDetail(null); setPromoteError(''); setPromoting(member); }} />
      <MemberEditModal key={editing?.id ?? 'member-edit-closed'} member={editing} saving={saving} error={editError} onClose={() => setEditing(null)} onSave={saveMember} onReset={(member) => requestAction('reset', member)} />
      <MemberPromoteModal member={promoting} submitting={promoteBusy} error={promoteError} onClose={() => setPromoting(null)} onConfirm={confirmPromote} />
      <ConfirmActionModal state={confirmAction} busy={actionBusy} onClose={() => setConfirmAction(null)} onConfirm={confirm} />
    </AdminLayout>
  );
}
