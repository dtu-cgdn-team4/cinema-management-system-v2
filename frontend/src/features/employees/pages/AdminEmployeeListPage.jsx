import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, CheckCircle2, Info, XCircle } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import EmployeeAdminShell from '../components/EmployeeAdminShell';
import EmployeeCreateMenu from '../components/EmployeeCreateMenu';
import EmployeeCustomerTransitionModal from '../components/EmployeeCustomerTransitionModal';
import EmployeeDisableModal from '../components/EmployeeDisableModal';
import EmployeeDetailModal from '../components/EmployeeDetailModal';
import EmployeeFilters from '../components/EmployeeFilters';
import EmployeePagination from '../components/EmployeePagination';
import EmployeeStatusTabs from '../components/EmployeeStatusTabs';
import EmployeeTable from '../components/EmployeeTable';
import useEmployeeDirectory from '../hooks/useEmployeeDirectory';
import {
  fetchEmployeeDetail,
  getEmployeeErrorMessage,
  disableEmployee,
  resignEmployee,
} from '../api/adminEmployeeApi';

function normalizeUpdatedEmployee(employee) {
  return {
    id: employee.id,
    maNhanVien: employee.employeeCode,
    hoTen: employee.fullName,
    tenTaiKhoan: employee.username,
    anhThe: employee.avatarUrl,
    email: employee.email,
    soDienThoai: employee.phoneNumber,
    trangThaiLamViec: employee.status === 2 ? 'DISABLED' : 'WORKING',
    trangThaiTaiKhoan: { trangThai: employee.status },
  };
}

function Toast({ toast }) {
  if (!toast) return null;
  const Icon = toast.type === 'error' ? XCircle : toast.type === 'success' ? CheckCircle2 : Info;
  const color = toast.type === 'error' ? 'border-rose-200 bg-rose-50 text-rose-800' : toast.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-sky-200 bg-sky-50 text-sky-800';
  return <div role="status" className={`fixed right-4 top-20 z-40 flex max-w-sm items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-semibold shadow-lg ${color}`}><Icon className="h-4 w-4 shrink-0" />{toast.message}</div>;
}

export default function AdminEmployeeListPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [keywordInput, setKeywordInput] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [tab, setTab] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [refreshKey, setRefreshKey] = useState(0);
  const [detailEmployee, setDetailEmployee] = useState(null);
  const [employeeToTransition, setEmployeeToTransition] = useState(null);
  const [employeeToDisable, setEmployeeToDisable] = useState(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [isTransitionSubmitting, setIsTransitionSubmitting] = useState(false);
  const [isDisableSubmitting, setIsDisableSubmitting] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [transitionError, setTransitionError] = useState('');
  const [disableError, setDisableError] = useState('');
  const [toast, setToast] = useState(null);
  const [successBanner, setSuccessBanner] = useState('');
  const [promotedEmployee, setPromotedEmployee] = useState(null);
  const [updatedEmployee, setUpdatedEmployee] = useState(null);
  const toastTimer = useRef(null);
  const detailRequestId = useRef(0);
  const { employees, totalElements, totalPages, counts, isLoading, error } = useEmployeeDirectory({
    page, pageSize, keyword: debouncedKeyword, tab, refreshKey,
  });

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedKeyword(keywordInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [keywordInput]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  useEffect(() => {
    const incomingState = location.state;
    const incomingSuccess = incomingState?.successMessage;
    const incomingPromoted = incomingState?.promotedEmployee ?? null;
    const incomingUpdated = incomingState?.updatedEmployee ?? null;
    if (!incomingSuccess && !incomingPromoted && !incomingUpdated) return;

    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setSuccessBanner(incomingSuccess || '');
      setPromotedEmployee(incomingPromoted);
      setUpdatedEmployee(incomingUpdated);
      setRefreshKey((current) => current + 1);
      navigate(location.pathname, { replace: true, state: null });
    });

    return () => {
      cancelled = true;
    };
  }, [location.pathname, location.state, navigate]);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  const refresh = useCallback(() => setRefreshKey((current) => current + 1), []);

  const handleKeywordChange = (value) => {
    setKeywordInput(value);
    setPage(1);
  };

  const handleTabChange = (value) => {
    setTab(value);
    setPage(1);
  };

  const handleView = async (employee) => {
    const requestId = detailRequestId.current + 1;
    detailRequestId.current = requestId;
    setDetailEmployee(employee);
    setDetailError('');
    setIsDetailLoading(true);
    try {
      const detail = await fetchEmployeeDetail(employee.id);
      if (detailRequestId.current === requestId) setDetailEmployee(detail);
    } catch (requestError) {
      if (detailRequestId.current === requestId) {
        setDetailError(await getEmployeeErrorMessage(requestError));
      }
    } finally {
      if (detailRequestId.current === requestId) setIsDetailLoading(false);
    }
  };

  const handleEdit = (employee) => {
    setDetailEmployee(null);
    navigate(`/admin/employees/${employee.id}/edit`);
  };

  const handleRequestTransition = (employee) => {
    detailRequestId.current += 1;
    setDetailEmployee(null);
    setIsDetailLoading(false);
    setTransitionError('');
    setEmployeeToTransition(employee);
  };

  const handleConfirmTransition = async (employee) => {
    setIsTransitionSubmitting(true);
    setTransitionError('');
    try {
      await resignEmployee(employee.id);
      setEmployeeToTransition(null);
      showToast('success', `Chuyển thành công nhân viên ${employee.hoTen || ''} sang tài khoản khách hàng.`);
      refresh();
    } catch (requestError) {
      setTransitionError(await getEmployeeErrorMessage(requestError));
    } finally {
      setIsTransitionSubmitting(false);
    }
  };

  const handleRequestDisable = (employee) => {
    setDisableError('');
    setEmployeeToDisable(employee);
  };

  const handleConfirmDisable = async (employee) => {
    setIsDisableSubmitting(true);
    setDisableError('');
    try {
      await disableEmployee(employee.id);
      setEmployeeToDisable(null);
      showToast('success', `Đã vô hiệu hóa tài khoản nhân viên ${employee.hoTen || ''}.`);
      refresh();
    } catch (requestError) {
      setDisableError(await getEmployeeErrorMessage(requestError));
    } finally {
      setIsDisableSubmitting(false);
    }
  };

  return (
    <EmployeeAdminShell keyword={keywordInput} onKeywordChange={handleKeywordChange} onToast={(type, message) => showToast(type, message)}>
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
        {successBanner && (
          <div className="mb-4 flex justify-center">
            <div
              role="status"
              className="inline-flex items-center gap-2 rounded-[10px] border border-[#86efac] bg-[#ecfdf3] px-[18px] py-[11px] text-[13px] font-medium text-[#065f46]"
            >
              <Check className="h-4 w-4 shrink-0 text-[#065f46]" />
              <span>{successBanner}</span>
            </div>
          </div>
        )}
        <div className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">Quản lý nhân viên</h1>
              <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{counts.all} nhân viên</span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {updatedEmployee
                ? 'Thông tin nhân viên đã được lưu. Bạn có thể tiếp tục cập nhật hoặc quay lại danh sách.'
                : 'Quản lý hồ sơ nhân viên và quyền truy cập hệ thống'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {promotedEmployee && (
              <button
                type="button"
                onClick={() => handleView(promotedEmployee)}
                className="rounded-lg border border-[#d9d9d9] bg-white px-4 py-2.5 text-sm font-medium text-[#111827] transition hover:bg-slate-50"
              >
                Xem / Sửa hồ sơ vừa chuyển
              </button>
            )}
            {updatedEmployee && (
              <button
                type="button"
                onClick={() => handleView(normalizeUpdatedEmployee(updatedEmployee))}
                className="rounded-lg border border-[#d9d9d9] bg-white px-4 py-2.5 text-sm font-medium text-[#111827] transition hover:bg-slate-50"
              >
                Xem lại hồ sơ
              </button>
            )}
            <EmployeeCreateMenu onToast={showToast} />
          </div>
        </div>

        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <EmployeeStatusTabs value={tab} counts={counts} onChange={handleTabChange} />
          <EmployeeFilters keyword={keywordInput} onKeywordChange={handleKeywordChange} onRefresh={refresh} isLoading={isLoading} />
          <EmployeeTable
            employees={employees}
            isLoading={isLoading}
            error={error}
            onView={handleView}
            onEdit={handleEdit}
            onReset={refresh}
            onRequestDisable={handleRequestDisable}
            highlightedEmployeeId={updatedEmployee?.id ?? null}
          />
          <EmployeePagination page={page} pageSize={pageSize} totalElements={totalElements} totalPages={totalPages} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
        </section>
      </main>

      <Toast toast={toast} />
      <EmployeeDetailModal
        employee={detailEmployee}
        isLoading={isDetailLoading}
        error={detailError}
        onClose={() => setDetailEmployee(null)}
        onEdit={handleEdit}
        onRequestTransition={handleRequestTransition}
      />
      <EmployeeCustomerTransitionModal
        employee={employeeToTransition}
        isSubmitting={isTransitionSubmitting}
        error={transitionError}
        onClose={() => setEmployeeToTransition(null)}
        onConfirm={handleConfirmTransition}
      />
      <EmployeeDisableModal
        employee={employeeToDisable}
        isSubmitting={isDisableSubmitting}
        error={disableError}
        onClose={() => setEmployeeToDisable(null)}
        onConfirm={handleConfirmDisable}
      />
    </EmployeeAdminShell>
  );
}
