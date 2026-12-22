import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Tag,
  Trash2,
} from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import { errorMessage } from '@/services/apiClient';
import { handleMovieImageError } from '@/utils/imageFallback';
import { adminPromotionApi } from '../api/adminPromotionApi';
import PromotionStopModal from '../components/PromotionStopModal';
import {
  formatDateTimeDisplay,
  formatDaysShort,
  formatDiscountValue,
  PROMOTION_STATUS,
  PROMOTION_STATUS_META,
  PROMOTION_TABS,
} from '../utils/adminPromotionUtils';

function getPaginationItems(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const result = [];
  for (let i = 0; i < sorted.length; i += 1) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) result.push('...');
    result.push(sorted[i]);
  }
  return result;
}

/**
 * Trang danh sách Quản lý Khuyến mãi & Mã giảm giá dành cho Admin (Task 6.15).
 */
export default function AdminPromotionListPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const searchInputRef = useRef(null);
  const toastTimerRef = useRef(null);
  const copyTimerRef = useRef(null);

  const [keywordInput, setKeywordInput] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [selectedDiscountType, setSelectedDiscountType] = useState('ALL');
  const [selectedApplyMode, setSelectedApplyMode] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const [promotions, setPromotions] = useState([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [summaryCounts, setSummaryCounts] = useState({
    ALL: 0,
    [PROMOTION_STATUS.DANG_DIEN_RA]: 0,
    [PROMOTION_STATUS.SAP_DIEN_RA]: 0,
    [PROMOTION_STATUS.DA_KET_THUC]: 0,
    [PROMOTION_STATUS.DA_NGUNG]: 0,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [promotionToStop, setPromotionToStop] = useState(null);
  const [isStopping, setIsStopping] = useState(false);
  const [restoringId, setRestoringId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = useCallback((type, title) => {
    setToastMessage({ type, title });
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 4000);
  }, []);

  useEffect(() => () => {
    window.clearTimeout(toastTimerRef.current);
    window.clearTimeout(copyTimerRef.current);
  }, []);

  useEffect(() => {
    if (location.state?.toast?.title) {
      const { type = 'success', title } = location.state.toast;
      window.setTimeout(() => showToast(type, title), 0);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate, showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedKeyword(keywordInput), 300);
    return () => window.clearTimeout(timer);
  }, [keywordInput]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const loadPromotions = useCallback(async (signal) => {
    setIsLoading(true);
    setLoadError('');
    try {
      const autoAppliedParam =
        selectedApplyMode === 'AUTO' ? true : selectedApplyMode === 'CODE' ? false : null;
      const res = await adminPromotionApi.getPromotions(
        {
          keyword: debouncedKeyword,
          status: selectedStatus,
          discountType: selectedDiscountType,
          autoApplied: autoAppliedParam,
          page: page - 1,
          size: pageSize,
        },
        signal,
      );
      setPromotions(Array.isArray(res?.content) ? res.content : []);
      setTotalElements(res?.totalElements ?? 0);
      setTotalPages(Math.max(1, res?.totalPages ?? 1));
      if (res?.summaryCounts) {
        setSummaryCounts((prev) => ({ ...prev, ...res.summaryCounts }));
      }
      if (typeof res?.page === 'number' && res.page + 1 !== page) {
        setPage(res.page + 1);
      }
    } catch (err) {
      if (signal?.aborted) return;
      const msg = errorMessage(err);
      setLoadError(msg);
      showToast('error', msg);
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, [debouncedKeyword, selectedStatus, selectedDiscountType, selectedApplyMode, page, pageSize, showToast]);

  useEffect(() => {
    const controller = new AbortController();
    loadPromotions(controller.signal);
    return () => controller.abort();
  }, [loadPromotions]);

  const handleCopyCode = async (promo) => {
    if (!promo.code) return;
    try {
      await navigator.clipboard.writeText(promo.code);
      setCopiedId(promo.id);
      showToast('info', `Đã sao chép mã ${promo.code}`);
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      showToast('error', 'Không thể sao chép mã vào clipboard.');
    }
  };

  const handleConfirmStop = async (id) => {
    setIsStopping(true);
    try {
      const target = promotionToStop;
      await adminPromotionApi.deactivatePromotion(id);
      setPromotionToStop(null);
      await loadPromotions();
      showToast('success', `Đã ngừng áp dụng "${target?.title ?? 'chương trình'}"`);
    } catch (err) {
      showToast('error', errorMessage(err));
    } finally {
      setIsStopping(false);
    }
  };

  const handleRestore = async (promo) => {
    setRestoringId(promo.id);
    try {
      await adminPromotionApi.restorePromotion(promo.id);
      await loadPromotions();
      showToast('success', `Đã kích hoạt lại "${promo.title}"`);
    } catch (err) {
      showToast('error', errorMessage(err));
    } finally {
      setRestoringId(null);
    }
  };

  const handleResetFilters = () => {
    setKeywordInput('');
    setDebouncedKeyword('');
    setSelectedStatus('ALL');
    setSelectedDiscountType('ALL');
    setSelectedApplyMode('ALL');
    setPage(1);
  };

  const paginationItems = useMemo(() => getPaginationItems(page, totalPages), [page, totalPages]);
  const startItemIndex = totalElements === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItemIndex = Math.min(page * pageSize, totalElements);

  return (
    <AdminLayout
      activeNavKey="promotions"
      breadcrumbs={[
        { label: 'Khuyến mãi' },
        { label: 'Danh sách khuyến mãi' },
      ]}
      onNotificationClick={() => showToast('info', 'Hiện chưa có thông báo hệ thống mới.')}
    >
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden px-6 py-5 lg:px-8">
        {/* Tiêu đề trang + nút Thêm khuyến mãi */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Quản lý khuyến mãi
              </h1>
              <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                {summaryCounts.ALL ?? 0} chương trình
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Tạo và quản lý chương trình ưu đãi, mã giảm giá hiển thị trên trang Ưu đãi và áp dụng khi đặt vé.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {toastMessage && (
              <div
                role="status"
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-xs ${
                  toastMessage.type === 'success'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : toastMessage.type === 'error'
                      ? 'border-rose-300 bg-rose-50 text-rose-800'
                      : 'border-sky-300 bg-sky-50 text-sky-800'
                }`}
              >
                <span>{toastMessage.title}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => navigate('/admin/promotions/new')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E11D48] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm khuyến mãi</span>
            </button>
          </div>
        </div>

        {/* Thẻ bảng dữ liệu */}
        <section className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          {/* 5 tab trạng thái */}
          <div className="flex shrink-0 flex-wrap items-center gap-6 border-b border-slate-200 px-6 pt-3">
            {PROMOTION_TABS.map((tab) => {
              const isSelected = selectedStatus === tab.key;
              const count = summaryCounts[tab.key] ?? 0;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setSelectedStatus(tab.key);
                    setPage(1);
                  }}
                  className={`relative flex items-center gap-2 pb-3 text-xs font-semibold transition ${
                    isSelected
                      ? 'border-b-2 border-[#E11D48] text-[#E11D48]'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                      isSelected
                        ? 'bg-rose-50 font-bold text-[#E11D48]'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Thanh tìm kiếm & lọc */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-3.5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={keywordInput}
                  onChange={(e) => {
                    setKeywordInput(e.target.value);
                    setPage(1);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setDebouncedKeyword(keywordInput);
                      setPage(1);
                    }
                  }}
                  placeholder="Tìm tiêu đề hoặc mã giảm giá..."
                  aria-label="Tìm kiếm khuyến mãi"
                  className="w-64 rounded-lg border border-slate-200 bg-white py-2 pr-8 pl-9 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#E11D48] focus:outline-none"
                />
                {keywordInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setKeywordInput('');
                      setDebouncedKeyword('');
                      setPage(1);
                    }}
                    aria-label="Xóa từ khóa"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600"
                  >
                    ×
                  </button>
                )}
              </div>

              <select
                aria-label="Lọc hình thức áp dụng"
                value={selectedApplyMode}
                onChange={(e) => {
                  setSelectedApplyMode(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#E11D48] focus:outline-none"
              >
                <option value="ALL">Tất cả hình thức</option>
                <option value="CODE">Nhập mã giảm giá</option>
                <option value="AUTO">Tự động áp dụng</option>
              </select>

              <select
                aria-label="Lọc loại giảm giá"
                value={selectedDiscountType}
                onChange={(e) => {
                  setSelectedDiscountType(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#E11D48] focus:outline-none"
              >
                <option value="ALL">Tất cả loại giảm</option>
                <option value="SO_TIEN">Giảm tiền cố định</option>
                <option value="PHAN_TRAM">Giảm theo %</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => loadPromotions()}
              disabled={isLoading}
              title="Làm mới danh sách"
              aria-label="Làm mới danh sách khuyến mãi"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-2xs transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Bảng dữ liệu */}
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-slate-50">
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500">
                  <th className="py-3 pr-2 pl-6">Banner</th>
                  <th className="px-3 py-3">Chương trình</th>
                  <th className="px-3 py-3">Mã / Hình thức</th>
                  <th className="px-3 py-3">Mức giảm</th>
                  <th className="px-3 py-3">Thời gian áp dụng</th>
                  <th className="px-3 py-3">Ngày áp dụng</th>
                  <th className="px-3 py-3 text-center">Lượt dùng</th>
                  <th className="px-3 py-3">Trạng thái</th>
                  <th className="py-3 pr-6 pl-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, index) => (
                    <tr key={`promo-skel-${index}`} className="animate-pulse">
                      <td className="py-3.5 pr-2 pl-6"><div className="h-11 w-20 rounded-md bg-slate-200" /></td>
                      <td className="px-3 py-3.5">
                        <div className="h-4 w-48 rounded bg-slate-200" />
                        <div className="mt-1.5 h-3 w-32 rounded bg-slate-100" />
                      </td>
                      <td className="px-3 py-3.5"><div className="h-5 w-24 rounded bg-slate-200" /></td>
                      <td className="px-3 py-3.5"><div className="h-4 w-16 rounded bg-slate-200" /></td>
                      <td className="px-3 py-3.5"><div className="h-3 w-28 rounded bg-slate-200" /></td>
                      <td className="px-3 py-3.5"><div className="h-3 w-20 rounded bg-slate-200" /></td>
                      <td className="px-3 py-3.5"><div className="mx-auto h-3 w-8 rounded bg-slate-200" /></td>
                      <td className="px-3 py-3.5"><div className="h-5 w-20 rounded-full bg-slate-200" /></td>
                      <td className="py-3.5 pr-6 pl-3 text-right"><div className="ml-auto h-7 w-16 rounded bg-slate-200" /></td>
                    </tr>
                  ))
                ) : loadError ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center">
                      <p className="text-sm font-semibold text-rose-700">{loadError}</p>
                      <button
                        type="button"
                        onClick={() => loadPromotions()}
                        className="mt-3 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Thử lại
                      </button>
                    </td>
                  </tr>
                ) : promotions.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                        <Tag className="h-5 w-5" />
                      </div>
                      <p className="mt-3 text-sm font-semibold text-slate-800">
                        Không tìm thấy chương trình khuyến mãi phù hợp
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Thử từ khóa khác, đặt lại bộ lọc hoặc tạo mới chương trình khuyến mãi.
                      </p>
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        Xóa bộ lọc
                      </button>
                    </td>
                  </tr>
                ) : (
                  promotions.map((promo) => {
                    const statusMeta =
                      PROMOTION_STATUS_META[promo.displayStatus] ?? PROMOTION_STATUS_META.DA_NGUNG;
                    const isStopped = promo.status !== 1;

                    return (
                      <tr key={promo.id} className="group transition hover:bg-slate-50/80">
                        <td className="py-3.5 pr-2 pl-6">
                          {promo.imageUrl ? (
                            <img
                              src={promo.imageUrl}
                              alt={`Banner ${promo.title}`}
                              onError={handleMovieImageError}
                              className="h-11 w-20 rounded-md border border-slate-200 object-cover shadow-2xs"
                              loading="lazy"
                            />
                          ) : (
                            <div className="flex h-11 w-20 items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-slate-400">
                              <Tag className="h-4 w-4" />
                            </div>
                          )}
                        </td>

                        <td className="max-w-xs px-3 py-3.5">
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/promotions/${promo.id}/edit`)}
                            className="line-clamp-1 text-left font-bold text-slate-900 transition group-hover:text-[#E11D48]"
                          >
                            {promo.title}
                          </button>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                            {promo.content}
                          </p>
                        </td>

                        <td className="px-3 py-3.5">
                          {promo.autoApplied ? (
                            <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                              Tự động áp dụng
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleCopyCode(promo)}
                              title="Bấm để sao chép mã"
                              className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-[#E11D48] transition hover:bg-rose-100"
                            >
                              <span>{promo.code}</span>
                              {copiedId === promo.id ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3 opacity-70" />
                              )}
                            </button>
                          )}
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <span className="font-bold text-slate-900">
                            {formatDiscountValue(promo.discountType, promo.discountValue)}
                          </span>
                          <p className="mt-0.5 text-[10px] text-slate-500">
                            {promo.discountType === 'PHAN_TRAM' ? 'Theo % tổng vé' : 'Giảm / đơn'}
                          </p>
                        </td>

                        <td className="px-3 py-3.5 text-[11px] whitespace-nowrap text-slate-600">
                          <div>{formatDateTimeDisplay(promo.startTime)}</div>
                          <div className="text-slate-400">→ {formatDateTimeDisplay(promo.endTime)}</div>
                        </td>

                        <td className="px-3 py-3.5 text-[11px] text-slate-600">
                          {formatDaysShort(promo.daysOfWeek)}
                        </td>

                        <td className="px-3 py-3.5 text-center font-bold text-slate-800">
                          {promo.usageCount ?? 0}
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        </td>

                        <td className="py-3.5 pr-6 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => navigate(`/admin/promotions/${promo.id}/edit`)}
                              title="Chỉnh sửa khuyến mãi"
                              aria-label={`Chỉnh sửa ${promo.title}`}
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>

                            {isStopped ? (
                              <button
                                type="button"
                                disabled={restoringId === promo.id}
                                onClick={() => handleRestore(promo)}
                                title="Kích hoạt lại"
                                aria-label={`Kích hoạt lại ${promo.title}`}
                                className="rounded-full p-1.5 text-emerald-600 transition hover:bg-emerald-50 disabled:opacity-50"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setPromotionToStop(promo)}
                                title="Ngừng áp dụng"
                                aria-label={`Ngừng áp dụng ${promo.title}`}
                                className="rounded-full p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-[#E11D48]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Phân trang */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-t border-slate-200 bg-white px-6 py-3.5 text-xs text-slate-600">
            <p>
              Hiển thị <span className="font-semibold text-slate-900">{startItemIndex}</span> -{' '}
              <span className="font-semibold text-slate-900">{endItemIndex}</span> trên tổng số{' '}
              <span className="font-semibold text-slate-900">{totalElements}</span> chương trình
            </p>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span>Số dòng / trang</span>
                <select
                  aria-label="Số dòng trên mỗi trang"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 focus:border-[#E11D48] focus:outline-none"
                >
                  <option value={8}>8</option>
                  <option value={15}>15</option>
                  <option value={30}>30</option>
                </select>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Trang trước"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-50"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>

                {paginationItems.map((item, idx) =>
                  item === '...' ? (
                    <span key={`ellipsis-${idx}`} className="px-1.5 text-slate-400">...</span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setPage(item)}
                      className={`min-w-[28px] rounded-lg px-2 py-1 font-semibold transition ${
                        item === page
                          ? 'border border-rose-200 bg-rose-50 text-[#E11D48]'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {item}
                    </button>
                  ),
                )}

                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Trang sau"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-50"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PromotionStopModal
        promotion={promotionToStop}
        isOpen={Boolean(promotionToStop)}
        isSubmitting={isStopping}
        onClose={() => setPromotionToStop(null)}
        onConfirm={handleConfirmStop}
      />
    </AdminLayout>
  );
}
