import { useEffect, useRef, useState } from 'react';
import { Check, CheckCircle2, ChevronDown, QrCode, Search, ShieldCheck, X } from 'lucide-react';
import { STATUS_FILTER_OPTIONS } from '../utils/staffBookingFormat';
import QrScannerModal from './QrScannerModal';
import ReprintReasonModal from './ReprintReasonModal';
import SeatCheckinModal from './SeatCheckinModal';
import StaffBookingTable from './StaffBookingTable';
import TicketPreviewPdfModal from './TicketPreviewPdfModal';

/** Khối giao diện dùng chung cho tra cứu, lọc đơn đặt vé và thao tác quầy vé (chỉ STAFF). */
export default function BookingManagementWorkspace({
  bookingsState,
  isAdmin = false,
  canCounter = false,
  searchInputRef,
}) {
  const internalSearchRef = useRef(null);
  const resolvedSearchRef = searchInputRef ?? internalSearchRef;
  const filterRef = useRef(null);
  const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);

  const {
    keywordInput,
    statusFilter,
    cinemaId,
    cinemas,
    page,
    pageSize,
    items,
    counts,
    totalElements,
    totalPages,
    isLoading,
    loadError,
    isQrModalOpen,
    isCheckinModalOpen,
    previewDetail,
    isLoadingDetail,
    isConfirmingCollect,
    exportingCode,
    reprintTarget,
    isReprinting,
    reprintError,
    toast,
    setIsQrModalOpen,
    setIsCheckinModalOpen,
    setPage,
    handleKeywordChange,
    handleStatusChange,
    handleCinemaChange,
    handlePageSizeChange,
    resetFilters,
    reloadBookings,
    openPreviewForBooking,
    closePreview,
    handleQrScanCode,
    confirmCollectAndExport,
    reprintBookingPdf,
    closeReprintModal,
    submitReprintPdf,
    handleSeatCheckedIn,
  } = bookingsState;

  // Phím tắt Cmd/Ctrl + K để focus nhanh vào ô tìm kiếm mã đặt vé / SĐT
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        resolvedSearchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resolvedSearchRef]);

  // Đóng dropdown lọc trạng thái khi click ra ngoài
  useEffect(() => {
    if (!isStatusMenuOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (filterRef.current && !filterRef.current.contains(event.target)) {
        setIsStatusMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isStatusMenuOpen]);

  const showCounterActions = canCounter && !isAdmin;
  const currentStatusOption =
    STATUS_FILTER_OPTIONS.find((opt) => opt.key === statusFilter) ?? STATUS_FILTER_OPTIONS[0];
  const hasSearchOrFilter =
    Boolean(keywordInput.trim()) || statusFilter !== 'ALL' || Boolean(isAdmin && cinemaId);
  const summaryPillText = hasSearchOrFilter
    ? `${totalElements} kết quả`
    : `${counts.today} vé hôm nay`;

  const handleFallbackPhoneSearch = () => {
    setIsQrModalOpen(false);
    window.setTimeout(() => resolvedSearchRef.current?.focus(), 60);
  };

  return (
    <>
      {/* Tiêu đề & Toast thông báo */}
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-[24px] font-bold tracking-tight text-[#202631]">
              Quản lý đặt vé
            </h1>
            <span className="rounded-[6px] bg-[#eef2f6] px-2.5 py-1 text-[12px] font-semibold text-[#475569]">
              {summaryPillText}
            </span>
          </div>
          <p className="mt-1 text-[14px] text-[#667080]">
            {isAdmin
              ? 'Tra cứu và theo dõi danh sách đơn đặt vé trên toàn hệ thống rạp'
              : 'Tra cứu vé đặt trực tuyến và xuất vé in cho khách hàng'}
          </p>
        </div>

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className={`inline-flex items-center gap-2.5 rounded-lg border px-4 py-2.5 text-[13px] font-semibold shadow-xs ${
              toast.type === 'success'
                ? 'border-[#86efac] bg-[#dcfce7] text-[#15803d]'
                : toast.type === 'error'
                  ? 'border-[#fecaca] bg-[#fef2f2] text-[#dc2626]'
                  : 'border-sky-200 bg-sky-50 text-sky-800'
            }`}
          >
            {toast.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            <span>{toast.message}</span>
          </div>
        )}
      </div>

      {/* Card bảng chính — chỉ cuộn bên trong khung danh sách giống trang Quản lý phim */}
      <section className="mt-4 flex flex-col rounded-xl border border-[#e7e9ed] bg-white md:min-h-0 md:flex-1 md:overflow-hidden">
        {/* Thanh tìm kiếm + lọc rạp (Admin) / Quét mã QR (Staff) + Dropdown lọc trạng thái */}
        <div className="flex shrink-0 flex-col items-stretch gap-3 px-3 py-3 sm:px-5 sm:py-4 md:flex-row md:flex-wrap md:items-center md:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <div className="relative w-full min-w-0 flex-1 sm:min-w-[260px] sm:max-w-[560px]">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6b7280]" />
              <input
                ref={resolvedSearchRef}
                type="text"
                value={keywordInput}
                onChange={(e) => handleKeywordChange(e.target.value)}
                placeholder="Nhập mã đặt vé hoặc số điện thoại khách hàng..."
                aria-label="Tìm kiếm theo mã đặt vé hoặc số điện thoại"
                className={`h-10 w-full rounded-lg border bg-white pr-9 pl-10 text-[13px] text-[#202631] placeholder:text-[#9ca3af] focus:outline-none ${
                  keywordInput
                    ? 'border-[#dc2626]'
                    : 'border-[#d1d5db] focus:border-[#dc2626]'
                }`}
              />
              {keywordInput && (
                <button
                  type="button"
                  onClick={() => handleKeywordChange('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute top-1/2 right-2.5 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-slate-100 text-[#64748b] transition hover:bg-slate-200 hover:text-[#202631]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {showCounterActions && (
              <>
                <button
                  type="button"
                  onClick={() => setIsQrModalOpen(true)}
                  className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-[#dc2626] px-4 text-[14px] font-semibold text-white transition hover:bg-red-700 sm:w-auto"
                >
                  <QrCode className="h-4 w-4" />
                  <span>Quét mã QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsCheckinModalOpen(true)}
                  className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-2 rounded-lg border border-[#16a34a] bg-[#f0fdf4] px-4 text-[14px] font-semibold text-[#15803d] transition hover:bg-[#dcfce7] sm:w-auto"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Soát vé vào rạp</span>
                </button>
              </>
            )}
          </div>

          <div className="flex w-full flex-wrap items-center gap-3 md:w-auto">
            {isAdmin && (
              <div className="relative w-full md:w-auto">
                <select
                  aria-label="Chọn rạp"
                  value={cinemaId}
                  onChange={(e) => handleCinemaChange(e.target.value)}
                  className="h-10 w-full min-w-0 cursor-pointer appearance-none rounded-lg border border-[#d1d5db] bg-white pr-9 pl-3.5 text-[13px] font-medium text-[#374151] transition hover:border-slate-400 focus:border-[#dc2626] focus:outline-none md:min-w-[200px]"
                >
                  <option value="">Tất cả rạp</option>
                  {cinemas.map((cinema) => (
                    <option key={cinema.id} value={String(cinema.id)}>
                      {cinema.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#6b7280]" />
              </div>
            )}

            {/* Bộ lọc trạng thái dropdown khớp Figma 2179:3498 */}
            <div ref={filterRef} className="relative w-full md:w-auto">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={isStatusMenuOpen}
                onClick={() => setIsStatusMenuOpen((prev) => !prev)}
                className={`flex h-10 w-full items-center justify-between rounded-lg border bg-white px-3.5 text-[13px] font-medium text-[#374151] transition md:w-[212px] ${
                  isStatusMenuOpen ? 'border-[#dc2626]' : 'border-[#d1d5db] hover:border-slate-400'
                }`}
              >
                <span>{currentStatusOption.label}</span>
                <ChevronDown className="h-4 w-4 text-[#6b7280]" />
              </button>

              {isStatusMenuOpen && (
                <ul
                  role="listbox"
                  aria-label="Lọc theo trạng thái vé"
                  className="absolute right-0 z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-[#e7e9ed] bg-white py-1 shadow-xl md:w-[212px]"
                >
                  {STATUS_FILTER_OPTIONS.map((option) => {
                    const selected = option.key === statusFilter;
                    return (
                      <li key={option.key}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={selected}
                          onClick={() => {
                            handleStatusChange(option.key);
                            setIsStatusMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-[13px] transition hover:bg-slate-50 ${
                            selected ? 'font-semibold text-[#dc2626]' : 'font-medium text-[#374151]'
                          }`}
                        >
                          <span>{option.label}</span>
                          {selected && <Check className="h-4 w-4 text-[#dc2626]" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>

        <StaffBookingTable
          items={items}
          isLoading={isLoading || isLoadingDetail}
          loadError={loadError}
          keyword={keywordInput}
          page={page}
          pageSize={pageSize}
          totalElements={totalElements}
          totalPages={totalPages}
          exportingCode={exportingCode}
          isReadOnly={!showCounterActions}
          onPageChange={setPage}
          onPageSizeChange={handlePageSizeChange}
          onResetFilters={resetFilters}
          onRetry={reloadBookings}
          onOpenPreview={openPreviewForBooking}
          onReprintPdf={reprintBookingPdf}
        />
      </section>

      {showCounterActions && (
        <>
          <QrScannerModal
            isOpen={isQrModalOpen}
            onClose={() => setIsQrModalOpen(false)}
            onScanCode={handleQrScanCode}
            onFallbackPhoneSearch={handleFallbackPhoneSearch}
          />

          <TicketPreviewPdfModal
            key={previewDetail?.bookingCode ?? 'closed'}
            detail={previewDetail}
            isConfirming={isConfirmingCollect}
            onClose={closePreview}
            onConfirmAndExport={confirmCollectAndExport}
          />

          <ReprintReasonModal
            key={reprintTarget?.bookingCode ?? 'closed-reprint'}
            target={reprintTarget}
            isSubmitting={isReprinting}
            errorMessage={reprintError}
            onClose={closeReprintModal}
            onSubmit={submitReprintPdf}
          />

          <SeatCheckinModal
            isOpen={isCheckinModalOpen}
            onClose={() => setIsCheckinModalOpen(false)}
            onCheckedIn={handleSeatCheckedIn}
          />
        </>
      )}
    </>
  );
}
