import { ChevronDown, ChevronLeft, ChevronRight, FileText, SearchX } from 'lucide-react';
import {
  PAGE_SIZE_OPTIONS,
  formatBookingCurrency,
  formatShowtimeLine,
  getPaginationItems,
  getPickupStatusMeta,
} from '../utils/staffBookingFormat';
import { BookingChannelBadge, StaffBookingStatusBadge } from './StaffBookingStatusBadge';

function TableSkeletonRows({ count, isReadOnly }) {
  return Array.from({ length: count }, (_, idx) => (
    <tr key={idx} className="border-b border-[#f1f5f9]">
      <td className="px-4 py-5" colSpan={isReadOnly ? 8 : 9}>
        <div className={`grid items-center gap-4 ${isReadOnly ? 'grid-cols-8' : 'grid-cols-9'}`}>
          <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
          <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
          <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
          <div className="h-4 w-32 animate-pulse rounded bg-slate-200" />
          <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
          <div className="h-4 w-12 animate-pulse rounded bg-slate-200" />
          <div className="h-4 w-16 animate-pulse rounded bg-slate-200" />
          <div className="h-6 w-24 animate-pulse rounded-full bg-slate-200" />
          {!isReadOnly && <div className="ml-auto h-8 w-24 animate-pulse rounded-md bg-slate-200" />}
        </div>
      </td>
    </tr>
  ));
}

export default function StaffBookingTable({
  items,
  isLoading,
  loadError,
  keyword,
  page,
  pageSize,
  totalElements,
  totalPages,
  exportingCode,
  isReadOnly = false,
  onPageChange,
  onPageSizeChange,
  onResetFilters,
  onRetry,
  onOpenPreview,
  onReprintPdf,
}) {
  const startIdx = totalElements === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(page * pageSize, totalElements);
  const paginationItems = getPaginationItems(page, totalPages);

  if (!isLoading && loadError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-[#dc2626]">
          <SearchX className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-base font-bold text-[#202631]">Không thể tải danh sách đặt vé</h2>
        <p className="mt-1.5 max-w-md text-sm text-[#667080]">{loadError}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 rounded-lg bg-[#dc2626] px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-700"
        >
          Thử tải lại
        </button>
      </div>
    );
  }

  if (!isLoading && items.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full border border-rose-100 bg-rose-50 text-[#dc2626]">
          <SearchX className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-base font-bold text-[#202631]">Không tìm thấy vé đặt phù hợp</h2>
        <p className="mt-1.5 max-w-md text-[13px] text-[#667080]">
          {keyword.trim()
            ? `Không có mã đặt vé hoặc số điện thoại nào khớp với "${keyword.trim()}".`
            : 'Chưa có đơn đặt vé nào khớp với bộ lọc hiện tại.'}
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-5 rounded-lg bg-[#dc2626] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-red-700"
        >
          Xóa tìm kiếm &amp; Lọc
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3 p-3 md:hidden">
        {isLoading ? <div className="rounded-lg border border-[#e7e9ed] bg-white p-4 text-sm text-[#667080]">Đang tải danh sách vé...</div> : items.map((item) => {
          const meta = getPickupStatusMeta(item.pickupStatus);
          const isExporting = exportingCode === item.bookingCode;
          return <article key={item.bookingCode} className="rounded-xl border border-[#e7e9ed] bg-white p-3.5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><p className="break-all text-sm font-bold text-[#202631]">{item.bookingCode}</p><div className="mt-1"><BookingChannelBadge channel={item.channel} /></div></div>
              <div className="shrink-0"><StaffBookingStatusBadge status={item.pickupStatus} collectedAt={item.collectedAt} /></div>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs">
              <div className="min-w-0"><dt className="text-[#667080]">Khách hàng</dt><dd className="mt-0.5 break-words font-medium text-[#202631]">{item.customerName || '--'}</dd></div>
              <div className="min-w-0"><dt className="text-[#667080]">Số điện thoại</dt><dd className="mt-0.5 break-words font-medium text-[#202631]">{item.customerPhone || '--'}</dd></div>
              <div className="col-span-2 min-w-0"><dt className="text-[#667080]">Phim</dt><dd className="mt-0.5 break-words font-medium text-[#202631]">{item.movie?.title || '--'}</dd></div>
              <div className="min-w-0"><dt className="text-[#667080]">Suất chiếu</dt><dd className="mt-0.5 break-words text-[#202631]">{formatShowtimeLine(item.showtime?.startsAt, item.showtime?.roomName)}</dd></div>
              <div className="min-w-0"><dt className="text-[#667080]">Ghế</dt><dd className="mt-0.5 break-words font-medium text-[#202631]">{Array.isArray(item.seats) && item.seats.length ? item.seats.join(', ') : '--'}</dd></div>
              <div className="col-span-2 flex items-center justify-between border-t border-[#eef0f3] pt-2"><dt className="text-[#667080]">Tổng tiền</dt><dd className="font-bold text-[#202631]">{formatBookingCurrency(item.totalAmount)}</dd></div>
            </dl>
            {!isReadOnly && (
              <div className="mt-3 flex gap-2 border-t border-[#eef0f3] pt-3">
                <button
                  type="button"
                  disabled={!meta.canCollect}
                  onClick={() => onOpenPreview(item.bookingCode)}
                  className={`h-10 flex-1 rounded-lg px-3 text-xs font-semibold ${
                    meta.canCollect
                      ? 'bg-[#dc2626] text-white'
                      : 'cursor-not-allowed bg-slate-100 text-slate-500'
                  }`}
                >
                  {item.pickupStatus === 'COLLECTED'
                    ? 'Đã nhận vé'
                    : item.pickupStatus === 'EXPIRED'
                      ? 'Quá hạn'
                      : 'Nhận vé'}
                </button>
                <button
                  type="button"
                  disabled={!meta.canExportPdf || isExporting}
                  aria-label={
                    Number(item.printCount ?? 0) >= 1
                      ? `In lại PDF vé ${item.bookingCode}`
                      : `Xuất PDF vé ${item.bookingCode}`
                  }
                  onClick={() => onReprintPdf(item.bookingCode, item.printCount ?? 0)}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#d1d5db] px-3 text-xs font-semibold text-[#dc2626] disabled:cursor-not-allowed disabled:text-slate-300"
                >
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  <span>{Number(item.printCount ?? 0) >= 1 ? `In lại (${item.printCount})` : 'PDF'}</span>
                </button>
              </div>
            )}
          </article>;
        })}
      </div>
      <div className="hidden min-h-0 flex-1 overflow-auto md:block">
        <table className="w-full min-w-[920px] border-collapse text-left">
          <thead className="sticky top-0 z-10 bg-[#f8fafc]">
            <tr className="border-y border-[#e7e9ed] bg-[#f8fafc] text-[12px] font-semibold text-[#64748b]">
              <th className="py-3 pl-5 pr-3">Mã vé</th>
              <th className="px-3 py-3">Tên khách hàng</th>
              <th className="px-3 py-3">Số điện thoại</th>
              <th className="px-3 py-3">Phim</th>
              <th className="px-3 py-3">Suất chiếu</th>
              <th className="px-3 py-3">Ghế</th>
              <th className="px-3 py-3">Tổng tiền</th>
              <th className={`py-3 pl-3 ${isReadOnly ? 'pr-5' : 'pr-3'}`}>Trạng thái vé</th>
              {!isReadOnly && <th className="py-3 pl-3 pr-5 text-right">Thao tác</th>}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <TableSkeletonRows count={Math.min(pageSize, 6)} isReadOnly={isReadOnly} />
            ) : (
              items.map((item) => {
                const meta = getPickupStatusMeta(item.pickupStatus);
                const isExporting = exportingCode === item.bookingCode;
                const actionLabel =
                  item.pickupStatus === 'COLLECTED'
                    ? 'Đã nhận vé'
                    : item.pickupStatus === 'EXPIRED'
                      ? 'Quá hạn'
                      : 'Nhận vé';

                return (
                  <tr
                    key={item.bookingCode}
                    className="border-b border-[#f1f5f9] bg-white transition hover:bg-slate-50/70"
                  >
                    <td className="py-4 pl-5 pr-3 align-middle">
                      <div className="flex flex-col items-start">
                        <span className="text-[13px] font-semibold text-[#202631]">
                          {item.bookingCode}
                        </span>
                        <BookingChannelBadge channel={item.channel} />
                      </div>
                    </td>
                    <td className="px-3 py-4 align-middle text-[13px] font-medium text-[#202631]">
                      {item.customerName || '--'}
                    </td>
                    <td className="px-3 py-4 align-middle text-[13px] text-[#475569] tabular-nums">
                      {item.customerPhone || '--'}
                    </td>
                    <td className="max-w-[180px] truncate px-3 py-4 align-middle text-[13px] font-medium text-[#202631]">
                      {item.movie?.title || '--'}
                    </td>
                    <td className="px-3 py-4 align-middle text-[12px] text-[#475569] whitespace-nowrap">
                      <div>{formatShowtimeLine(item.showtime?.startsAt, item.showtime?.roomName)}</div>
                      {isReadOnly && item.showtime?.cinemaName && (
                        <div className="mt-0.5 text-[11px] font-medium text-[#64748b]">
                          {item.showtime.cinemaName}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-4 align-middle text-[13px] font-semibold text-[#202631]">
                      {Array.isArray(item.seats) && item.seats.length > 0
                        ? item.seats.join(', ')
                        : '--'}
                    </td>
                    <td className="px-3 py-4 align-middle text-[13px] font-semibold text-[#202631] whitespace-nowrap tabular-nums">
                      {formatBookingCurrency(item.totalAmount)}
                    </td>
                    <td className={`py-4 pl-3 align-middle ${isReadOnly ? 'pr-5' : 'pr-3'}`}>
                      <StaffBookingStatusBadge
                        status={item.pickupStatus}
                        collectedAt={item.collectedAt}
                      />
                    </td>
                    {!isReadOnly && (
                      <td className="py-4 pl-3 pr-5 align-middle">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={!meta.canCollect}
                            onClick={() => onOpenPreview(item.bookingCode)}
                            className={`h-8 min-w-[82px] rounded-[6px] px-2.5 text-[12px] font-semibold whitespace-nowrap transition ${
                              meta.canCollect
                                ? 'cursor-pointer bg-[#dc2626] text-white hover:bg-red-700'
                                : 'cursor-not-allowed border border-[#e2e8f0] bg-[#f1f5f9] font-medium text-[#94a3b8]'
                            }`}
                          >
                            {actionLabel}
                          </button>
                          <button
                            type="button"
                            disabled={!meta.canExportPdf || isExporting}
                            title={
                              meta.canExportPdf
                                ? Number(item.printCount ?? 0) >= 1
                                  ? `In lại vé PDF (cần nhập lý do — đã in ${item.printCount} lần)`
                                  : 'Xuất vé PDF 80mm lần đầu'
                                : item.pickupStatus === 'PENDING'
                                  ? 'Vui lòng bấm Nhận vé để xem trước và xuất PDF'
                                  : 'Vé quá hạn không thể xuất PDF'
                            }
                            aria-label={
                              Number(item.printCount ?? 0) >= 1
                                ? `In lại PDF vé ${item.bookingCode}`
                                : `Xuất PDF vé ${item.bookingCode}`
                            }
                            onClick={() => onReprintPdf(item.bookingCode, item.printCount ?? 0)}
                            className={`inline-flex h-8 items-center justify-center gap-1 rounded-[6px] border px-2 text-[11px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626] ${
                              meta.canExportPdf && !isExporting
                                ? 'cursor-pointer border-[#d1d5db] bg-white text-[#dc2626] hover:border-red-300 hover:bg-red-50'
                                : 'cursor-not-allowed border-[#e2e8f0] bg-[#f8fafc] text-[#cbd5e1]'
                            }`}
                          >
                            <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {meta.canExportPdf && Number(item.printCount ?? 0) >= 1 && (
                              <span className="whitespace-nowrap">In lại</span>
                            )}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Thanh phân trang */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#e7e9ed] bg-white px-3 py-3.5 text-[11px] text-[#667080] sm:px-5 sm:text-[13px]">
        <p>
          Hiển thị <span className="font-medium text-[#202631]">{startIdx}</span> -{' '}
          <span className="font-medium text-[#202631]">{endIdx}</span> trên tổng số{' '}
          <span className="font-medium text-[#202631]">{totalElements}</span> vé
        </p>

        <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto sm:gap-4">
          <div className="flex items-center gap-2">
            <span>Số dòng / trang</span>
            <div className="relative">
              <select
                aria-label="Số dòng trên mỗi trang"
                value={pageSize}
                onChange={(e) => onPageSizeChange(Number(e.target.value))}
                className="h-9 cursor-pointer appearance-none rounded-lg border border-[#d1d5db] bg-white pr-8 pl-3 text-[13px] font-medium text-[#202631] focus:border-[#dc2626] focus:outline-none"
              >
                {PAGE_SIZE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#6b7280]" />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              aria-label="Trang trước"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#e5e7eb] bg-white text-[#475569] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {paginationItems.map((entry, idx) =>
              entry === '...' ? (
                <span
                  key={`ellipsis-${idx}`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#e5e7eb] bg-white text-[#475569]"
                >
                  ...
                </span>
              ) : (
                <button
                  key={entry}
                  type="button"
                  onClick={() => onPageChange(entry)}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border text-[13px] transition ${
                    entry === page
                      ? 'border-[#fca5a5] bg-[#fef2f2] font-semibold text-[#dc2626]'
                      : 'border-[#e5e7eb] bg-white font-medium text-[#475569] hover:bg-slate-50'
                  }`}
                >
                  {entry}
                </button>
              ),
            )}

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              aria-label="Trang sau"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#e5e7eb] bg-white text-[#475569] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Ghi chú quầy vé */}
      {!isReadOnly && (
        <div className="shrink-0 border-t border-[#f1f5f9] bg-[#f8fafc] px-5 py-3 text-[12px] text-[#667080]">
          Lưu ý: Vé ở trạng thái &quot;Đã nhận vé&quot; hoặc &quot;Quá hạn&quot; sẽ tự động khóa thao tác nhận vé để tránh xuất trùng hoặc in vé đã hết hạn.
        </div>
      )}
    </>
  );
}
