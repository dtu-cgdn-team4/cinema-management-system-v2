import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  extractStaffErrorMessage,
  fetchAdminReprintLogs,
  verifyAdminReprintLog,
} from '@/features/staff/api/staffBookingApi';
import {
  formatDateTimeFull,
  formatShowtimeLine,
  getAlertTypeLabel,
  getReprintReasonLabel,
} from '@/features/staff/utils/staffBookingFormat';

const PAGE_SIZE = 10;

function ReprintSkeletonRows() {
  return Array.from({ length: 4 }, (_, idx) => (
    <tr key={idx} className="border-b border-[#f1f5f9]">
      <td colSpan={6} className="px-5 py-4">
        <div className="grid grid-cols-6 items-center gap-4">
          <div className="h-4 w-32 animate-pulse rounded bg-slate-200" />
          <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
          <div className="h-4 w-36 animate-pulse rounded bg-slate-200" />
          <div className="h-6 w-28 animate-pulse rounded-full bg-slate-200" />
          <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
          <div className="ml-auto h-8 w-32 animate-pulse rounded-lg bg-slate-200" />
        </div>
      </td>
    </tr>
  ));
}

/** Bảng lịch sử in lại vé & xử lý cảnh báo bất thường cho Quản trị viên. */
export default function AdminReprintAlertsPanel({
  cinemas = [],
  alertCounts = { totalReprints: 0, unverifiedAlerts: 0, flaggedStaffToday: 0 },
  onlyAlerts = false,
  onOnlyAlertsChange,
  onCountsChange,
  onShowToast,
}) {
  const [keywordInput, setKeywordInput] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [cinemaId, setCinemaId] = useState('');
  const [verifiedFilter, setVerifiedFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [items, setItems] = useState([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [thresholds, setThresholds] = useState({ staffDaily: 3, bookingReprint: 2 });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [verifyingItem, setVerifyingItem] = useState(null);
  const [verifyNote, setVerifyNote] = useState('');
  const [verifyError, setVerifyError] = useState('');
  const [isSubmittingVerify, setIsSubmittingVerify] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedKeyword(keywordInput), 300);
    return () => window.clearTimeout(timer);
  }, [keywordInput]);

  useEffect(() => {
    if (!verifyingItem) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmittingVerify) {
        setVerifyingItem(null);
        setVerifyError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [verifyingItem, isSubmittingVerify]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      setLoadError('');
      try {
        const verifiedParam =
          verifiedFilter === 'VERIFIED'
            ? true
            : verifiedFilter === 'UNVERIFIED'
              ? false
              : undefined;
        const data = await fetchAdminReprintLogs({
          cinemaId,
          onlyAlerts,
          verified: verifiedParam,
          keyword: debouncedKeyword,
          page: Math.max(0, page - 1),
          size: PAGE_SIZE,
        });
        if (!active) return;
        const pageData = data?.reprints ?? {};
        setItems(Array.isArray(pageData.content) ? pageData.content : []);
        setTotalElements(pageData.totalElements ?? 0);
        setTotalPages(Math.max(1, pageData.totalPages ?? 1));
        setThresholds({
          staffDaily: data?.staffDailyThreshold ?? 3,
          bookingReprint: data?.bookingReprintThreshold ?? 2,
        });
        if (data?.counts) onCountsChange?.(data.counts);
      } catch (err) {
        if (!active) return;
        setItems([]);
        setLoadError(await extractStaffErrorMessage(err));
      } finally {
        if (active) setIsLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [cinemaId, onlyAlerts, verifiedFilter, debouncedKeyword, page, reloadNonce, onCountsChange]);

  const hasActiveFilters =
    Boolean(keywordInput.trim()) || Boolean(cinemaId) || onlyAlerts || verifiedFilter !== 'ALL';

  const resetFilters = () => {
    setKeywordInput('');
    setDebouncedKeyword('');
    setCinemaId('');
    setVerifiedFilter('ALL');
    onOnlyAlertsChange?.(false);
    setPage(1);
  };

  const handleConfirmVerify = useCallback(
    async (event) => {
      event.preventDefault();
      if (!verifyingItem || isSubmittingVerify) return;
      setIsSubmittingVerify(true);
      setVerifyError('');
      try {
        await verifyAdminReprintLog(verifyingItem.id, verifyNote);
        setVerifyingItem(null);
        setVerifyNote('');
        setReloadNonce((n) => n + 1);
        onShowToast?.('success', `Đã xác minh lượt in lại của đơn ${verifyingItem.bookingCode}.`);
      } catch (err) {
        setVerifyError(await extractStaffErrorMessage(err));
      } finally {
        setIsSubmittingVerify(false);
      }
    },
    [verifyingItem, verifyNote, isSubmittingVerify, onShowToast],
  );

  const openVerifyDialog = (item) => {
    setVerifyingItem(item);
    setVerifyNote('');
    setVerifyError('');
  };

  const startIdx = totalElements === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(page * PAGE_SIZE, totalElements);

  return (
    <>
      {/* 3 chỉ số giám sát nhanh giúp Admin hành động ngay thay vì đoán mò */}
      <div className="mt-4 grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={resetFilters}
          className="rounded-xl border border-[#e7e9ed] bg-white px-4 py-3.5 text-left transition hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626]"
        >
          <p className="text-[12px] font-medium text-[#475569]">Tổng lượt in lại</p>
          <p className="mt-1 text-[22px] font-bold text-[#202631] tabular-nums">
            {alertCounts.totalReprints ?? 0}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            onOnlyAlertsChange?.(true);
            setVerifiedFilter('UNVERIFIED');
            setPage(1);
          }}
          className={`rounded-xl border px-4 py-3.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626] ${
            (alertCounts.unverifiedAlerts ?? 0) > 0
              ? 'border-[#fca5a5] bg-[#fef2f2] hover:border-[#dc2626]'
              : 'border-[#e7e9ed] bg-white hover:border-slate-300'
          }`}
        >
          <p className="text-[12px] font-medium text-[#991b1b]">Cảnh báo chưa xác minh</p>
          <p className="mt-1 text-[22px] font-bold text-[#dc2626] tabular-nums">
            {alertCounts.unverifiedAlerts ?? 0}
          </p>
        </button>

        <div className="rounded-xl border border-[#e7e9ed] bg-white px-4 py-3.5">
          <p className="text-[12px] font-medium text-[#475569]">Nhân viên vượt ngưỡng hôm nay</p>
          <p className="mt-1 text-[22px] font-bold text-[#202631] tabular-nums">
            {alertCounts.flaggedStaffToday ?? 0}
          </p>
        </div>
      </div>

      <section className="mt-4 flex flex-col rounded-xl border border-[#e7e9ed] bg-white md:min-h-0 md:flex-1 md:overflow-hidden">
        {/* Thanh lọc tối ưu cả desktop lẫn di động */}
        <div className="flex shrink-0 flex-col gap-3 border-b border-[#e7e9ed] px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative w-full sm:min-w-[240px] sm:max-w-[340px] sm:flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#475569]" aria-hidden="true" />
              <input
                type="text"
                value={keywordInput}
                onChange={(e) => {
                  setKeywordInput(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm mã vé, nhân viên, tên/SĐT khách..."
                aria-label="Tìm kiếm lịch sử in lại vé"
                className="h-10 w-full rounded-lg border border-[#cbd5e1] bg-white pr-8 pl-9 text-[13px] text-[#202631] placeholder:text-[#6b7280] focus:border-[#dc2626] focus:outline-none"
              />
              {keywordInput && (
                <button
                  type="button"
                  onClick={() => {
                    setKeywordInput('');
                    setPage(1);
                  }}
                  aria-label="Xóa từ khóa"
                  className="absolute top-1/2 right-2.5 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-slate-100 text-[#475569] hover:bg-slate-200"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <label className="inline-flex h-10 w-full cursor-pointer items-center gap-2 rounded-lg border border-[#fca5a5] bg-[#fef2f2] px-3 text-[13px] font-semibold text-[#b91c1c] focus-within:ring-2 focus-within:ring-[#dc2626]/30 sm:w-auto">
              <input
                type="checkbox"
                checked={onlyAlerts}
                onChange={(e) => {
                  onOnlyAlertsChange?.(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 accent-[#dc2626]"
              />
              <span>Chỉ cảnh báo bất thường</span>
            </label>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-auto">
              <select
                aria-label="Lọc lịch sử in lại theo rạp"
                value={cinemaId}
                onChange={(e) => {
                  setCinemaId(e.target.value);
                  setPage(1);
                }}
                className="h-10 w-full cursor-pointer appearance-none rounded-lg border border-[#cbd5e1] bg-white pr-9 pl-3.5 text-[13px] font-medium text-[#334155] focus:border-[#dc2626] focus:outline-none sm:min-w-[180px]"
              >
                <option value="">Tất cả rạp</option>
                {cinemas.map((cinema) => (
                  <option key={cinema.id} value={String(cinema.id)}>
                    {cinema.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#475569]" aria-hidden="true" />
            </div>

            <div className="relative w-full sm:w-auto">
              <select
                aria-label="Lọc theo trạng thái xác minh"
                value={verifiedFilter}
                onChange={(e) => {
                  setVerifiedFilter(e.target.value);
                  setPage(1);
                }}
                className="h-10 w-full cursor-pointer appearance-none rounded-lg border border-[#cbd5e1] bg-white pr-9 pl-3.5 text-[13px] font-medium text-[#334155] focus:border-[#dc2626] focus:outline-none sm:min-w-[165px]"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="UNVERIFIED">Chưa xác minh</option>
                <option value="VERIFIED">Đã xác minh</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#475569]" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* Ghi chú ngưỡng cảnh báo */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#f1f5f9] bg-[#f8fafc] px-4 py-2.5 text-[12px] text-[#475569] sm:px-5">
          <span>
            Ngưỡng cảnh báo tự động: nhân viên in lại từ <strong>≥ {thresholds.staffDaily} lần/ngày</strong> hoặc một đơn in lại từ <strong>≥ {thresholds.bookingReprint} lần</strong>.
          </span>
          <span className="font-semibold text-[#202631]">{totalElements} lượt in lại</span>
        </div>

        {/* Nội dung: lỗi / trống / mobile cards / desktop table */}
        {loadError ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-semibold text-[#b91c1c]">{loadError}</p>
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="mt-3 h-10 rounded-lg bg-[#dc2626] px-4 text-xs font-semibold text-white hover:bg-red-700"
            >
              Thử tải lại
            </button>
          </div>
        ) : !isLoading && items.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#475569]">
              Chưa có lượt in lại vé nào khớp với bộ lọc hiện tại.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 h-10 rounded-lg bg-[#dc2626] px-4 text-xs font-semibold text-white transition hover:bg-red-700"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Bố cục thẻ dễ đọc trên điện thoại (< md) */}
            <div className="space-y-3 p-3 md:hidden">
              {isLoading ? (
                <div className="space-y-3">
                  {[1, 2].map((n) => (
                    <div key={n} className="h-36 animate-pulse rounded-xl border border-[#e7e9ed] bg-slate-100" />
                  ))}
                </div>
              ) : (
                items.map((item) => (
                  <article
                    key={item.id}
                    className={`rounded-xl border p-3.5 shadow-xs ${
                      item.abnormalAlert && !item.verified
                        ? 'border-[#fca5a5] bg-[#fef2f2]/40'
                        : 'border-[#e7e9ed] bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[14px] font-bold text-[#202631]">{item.bookingCode}</p>
                        <p className="text-[12px] font-medium text-[#334155]">{item.movieTitle || '--'}</p>
                      </div>
                      {item.abnormalAlert ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#fca5a5] bg-[#fef2f2] px-2.5 py-0.5 text-[11px] font-bold text-[#b91c1c]">
                          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{getAlertTypeLabel(item.alertType)}</span>
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full border border-[#cbd5e1] bg-[#f8fafc] px-2.5 py-0.5 text-[11px] font-medium text-[#475569]">
                          Bình thường
                        </span>
                      )}
                    </div>

                    <dl className="mt-3 grid grid-cols-2 gap-2.5 text-[12px]">
                      <div>
                        <dt className="text-[#475569]">Nhân viên</dt>
                        <dd className="font-semibold text-[#202631]">{item.staffFullName || item.staffUsername || '--'}</dd>
                      </div>
                      <div>
                        <dt className="text-[#475569]">Thời điểm</dt>
                        <dd className="text-[#334155] tabular-nums">{formatDateTimeFull(item.reprintedAt)}</dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-[#475569]">Lần in lại &amp; Lý do</dt>
                        <dd className="font-semibold text-[#202631]">
                          Lần {item.reprintNumber} — {getReprintReasonLabel(item.reasonCode)}
                        </dd>
                        {item.reasonDetail && (
                          <dd className="mt-0.5 text-[#475569]">“{item.reasonDetail}”</dd>
                        )}
                      </div>
                      <div className="col-span-2">
                        <dt className="text-[#475569]">Chủ vé đối chiếu</dt>
                        <dd className="font-semibold text-[#202631]">
                          {item.customerName || '--'} • {item.customerPhone || '--'}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-3 border-t border-[#e7e9ed] pt-3">
                      {item.verified ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#86efac] bg-[#dcfce7] px-2.5 py-0.5 font-semibold text-[#15803d]">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Đã xác minh
                          </span>
                          <span className="text-[#475569]">
                            {item.verifiedByName || 'Admin'} • {formatDateTimeFull(item.verifiedAt)}
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openVerifyDialog(item)}
                          className="h-10 w-full rounded-lg border border-[#dc2626] bg-white text-[13px] font-semibold text-[#dc2626] transition hover:bg-[#fef2f2]"
                        >
                          Đánh dấu đã xác minh
                        </button>
                      )}
                    </div>
                  </article>
                ))
              )}
            </div>

            {/* Bảng desktop (>= md) — chỉ cuộn bên trong khung danh sách */}
            <div className="hidden min-h-0 flex-1 overflow-auto md:block">
              <table className="w-full min-w-[960px] border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-[#f8fafc]">
                  <tr className="border-b border-[#e7e9ed] bg-[#f8fafc] text-[12px] font-semibold text-[#475569]">
                    <th className="py-3 pl-5 pr-3">Mã vé &amp; Suất chiếu</th>
                    <th className="px-3 py-3">Nhân viên &amp; Thời điểm</th>
                    <th className="px-3 py-3">Lần &amp; Lý do in lại</th>
                    <th className="px-3 py-3">Cảnh báo</th>
                    <th className="px-3 py-3">Chủ vé (đối chiếu)</th>
                    <th className="py-3 pl-3 pr-5 text-right">Xác minh</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <ReprintSkeletonRows />
                  ) : (
                    items.map((item) => (
                      <tr
                        key={item.id}
                        className={`border-b border-[#f1f5f9] align-top transition ${
                          item.abnormalAlert && !item.verified
                            ? 'bg-[#fef2f2]/40'
                            : 'bg-white hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="py-3.5 pl-5 pr-3">
                          <p className="text-[13px] font-bold text-[#202631]">{item.bookingCode}</p>
                          <p className="mt-0.5 text-[12px] font-medium text-[#334155]">
                            {item.movieTitle || '--'}
                          </p>
                          <p className="mt-0.5 text-[12px] text-[#475569]">
                            {formatShowtimeLine(item.showtimeStartsAt, item.roomName)}
                          </p>
                          <p className="mt-0.5 text-[12px] text-[#475569]">
                            {item.cinemaName} • Ghế:{' '}
                            <strong className="text-[#202631]">
                              {(item.seats ?? []).join(', ') || '--'}
                            </strong>
                          </p>
                        </td>

                        <td className="px-3 py-3.5 text-[12px]">
                          <p className="font-semibold text-[#202631]">
                            {item.staffFullName || item.staffUsername || '--'}
                          </p>
                          {item.staffUsername && (
                            <p className="text-[12px] text-[#475569]">@{item.staffUsername}</p>
                          )}
                          <p className="mt-1 text-[#334155] tabular-nums">
                            {formatDateTimeFull(item.reprintedAt)}
                          </p>
                        </td>

                        <td className="max-w-[240px] px-3 py-3.5 text-[12px]">
                          <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-[12px] font-bold text-[#334155]">
                            In lại lần {item.reprintNumber}
                          </span>
                          <p className="mt-1 font-semibold text-[#202631]">
                            {getReprintReasonLabel(item.reasonCode)}
                          </p>
                          {item.reasonDetail && (
                            <p className="mt-0.5 break-words text-[12px] text-[#475569]">
                              “{item.reasonDetail}”
                            </p>
                          )}
                        </td>

                        <td className="px-3 py-3.5">
                          {item.abnormalAlert ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#fca5a5] bg-[#fef2f2] px-2.5 py-1 text-[12px] font-bold text-[#b91c1c]">
                              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>{getAlertTypeLabel(item.alertType)}</span>
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full border border-[#cbd5e1] bg-[#f8fafc] px-2.5 py-1 text-[12px] font-medium text-[#475569]">
                              Bình thường
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-3.5 text-[12px]">
                          <p className="font-semibold text-[#202631]">{item.customerName || '--'}</p>
                          <p className="mt-0.5 text-[#334155] tabular-nums">{item.customerPhone || '--'}</p>
                          {item.customerEmail && (
                            <p className="mt-0.5 text-[12px] text-[#475569]">{item.customerEmail}</p>
                          )}
                        </td>

                        <td className="py-3.5 pl-3 pr-5 text-right">
                          {item.verified ? (
                            <div className="inline-flex flex-col items-end text-right">
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#86efac] bg-[#dcfce7] px-2.5 py-0.5 text-[12px] font-semibold text-[#15803d]">
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Đã xác minh</span>
                              </span>
                              <span className="mt-1 text-[12px] text-[#475569]">
                                {item.verifiedByName || 'Admin'} • {formatDateTimeFull(item.verifiedAt)}
                              </span>
                              {item.verifyNote && (
                                <span className="mt-0.5 max-w-[200px] break-words text-[12px] italic text-[#334155]">
                                  “{item.verifyNote}”
                                </span>
                              )}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openVerifyDialog(item)}
                              className="h-9 rounded-lg border border-[#dc2626] bg-white px-3 text-[12px] font-semibold text-[#dc2626] transition hover:bg-[#fef2f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626]"
                            >
                              Đánh dấu đã xác minh
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Chân bảng đồng bộ hiển thị số bản ghi & phân trang */}
        {!loadError && totalElements > 0 && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#e7e9ed] px-4 py-3 text-[12px] text-[#475569] sm:px-5">
            <span>
              Hiển thị <strong className="text-[#202631]">{startIdx}</strong> -{' '}
              <strong className="text-[#202631]">{endIdx}</strong> trên tổng số{' '}
              <strong className="text-[#202631]">{totalElements}</strong> lượt
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Trang trước"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#cbd5e1] bg-white hover:bg-slate-50 disabled:opacity-45"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-1 font-semibold text-[#202631]">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Trang sau"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#cbd5e1] bg-white hover:bg-slate-50 disabled:opacity-45"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Popup xác nhận đã đối chiếu với chủ vé */}
        {verifyingItem && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="verify-reprint-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[2px] sm:p-4"
            onClick={() => !isSubmittingVerify && setVerifyingItem(null)}
          >
            <form
              onSubmit={handleConfirmVerify}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[460px] overflow-hidden rounded-2xl border border-[#e7e9ed] bg-white shadow-2xl"
            >
              <div className="flex h-16 items-center justify-between border-b border-[#f1f5f9] px-5 sm:px-6">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-[#dc2626]" aria-hidden="true" />
                  <h3 id="verify-reprint-title" className="text-[16px] font-bold text-[#202631]">
                    Xác minh lượt in lại vé
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={isSubmittingVerify}
                  onClick={() => setVerifyingItem(null)}
                  aria-label="Đóng hộp thoại xác minh"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#f8fafc] text-[#475569] hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 px-5 py-4 text-[13px] sm:px-6">
                <p className="text-[#475569]">
                  Đơn <strong className="text-[#202631]">{verifyingItem.bookingCode}</strong> • Nhân viên{' '}
                  <strong className="text-[#202631]">
                    {verifyingItem.staffFullName || verifyingItem.staffUsername}
                  </strong>{' '}
                  • Chủ vé:{' '}
                  <strong className="text-[#202631]">
                    {verifyingItem.customerName} ({verifyingItem.customerPhone || '--'})
                  </strong>
                </p>
                <div>
                  <label htmlFor="verify-reprint-note" className="block text-[12px] font-semibold text-[#202631]">
                    Ghi chú đối chiếu (tùy chọn)
                  </label>
                  <textarea
                    id="verify-reprint-note"
                    rows={3}
                    maxLength={500}
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="VD: Đã gọi xác nhận với khách, máy in kẹt giấy thật..."
                    className="mt-1.5 w-full rounded-lg border border-[#cbd5e1] px-3 py-2 text-[13px] text-[#202631] placeholder:text-[#6b7280] focus:border-[#dc2626] focus:outline-none"
                  />
                </div>
                {verifyError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12px] font-semibold text-[#b91c1c]"
                  >
                    {verifyError}
                  </p>
                )}
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-[#f1f5f9] bg-[#f8fafc] px-5 py-3.5 sm:flex-row sm:justify-end sm:px-6">
                <button
                  type="button"
                  disabled={isSubmittingVerify}
                  onClick={() => setVerifyingItem(null)}
                  className="h-10 w-full rounded-lg border border-[#cbd5e1] bg-white px-4 text-[13px] font-semibold text-[#334155] hover:bg-slate-100 sm:w-auto"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingVerify}
                  className="h-10 w-full rounded-lg bg-[#16a34a] px-4 text-[13px] font-semibold text-white hover:bg-green-700 disabled:bg-slate-300 sm:w-auto"
                >
                  {isSubmittingVerify ? 'Đang lưu...' : 'Xác nhận đã kiểm tra'}
                </button>
              </div>
            </form>
          </div>
        )}
      </section>
    </>
  );
}
