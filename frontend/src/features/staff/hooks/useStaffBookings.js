import { useCallback, useEffect, useRef, useState } from 'react';
import { getCinemas } from '@/features/cinemas/api/cinemaApi';
import {
  collectStaffBooking,
  extractStaffErrorInfo,
  extractStaffErrorMessage,
  fetchStaffBookingDetail,
  fetchStaffBookings,
  fetchStaffBookingPdfBlob,
  reprintStaffBookingPdfBlob,
} from '../api/staffBookingApi';
import { parseQrBookingCode } from '../utils/staffBookingFormat';

const DEFAULT_COUNTS = { all: 0, pending: 0, collected: 0, expired: 0, today: 0 };

function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `collect-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function openOrDownloadPdf(blob, bookingCode) {
  const url = URL.createObjectURL(blob);
  const popup = window.open(url, '_blank', 'noopener,noreferrer');
  if (!popup) {
    const link = document.createElement('a');
    link.href = url;
    link.download = `ve-${bookingCode || 'ticket'}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Quản lý state tra cứu, lọc trạng thái, quét QR và xác nhận nhận vé / xuất PDF 80mm. */
export default function useStaffBookings({ isAdmin = false } = {}) {
  const [keywordInput, setKeywordInput] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [cinemaId, setCinemaId] = useState('');
  const [cinemas, setCinemas] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState(DEFAULT_COUNTS);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isCheckinModalOpen, setIsCheckinModalOpen] = useState(false);
  const [previewDetail, setPreviewDetail] = useState(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isConfirmingCollect, setIsConfirmingCollect] = useState(false);
  const [exportingCode, setExportingCode] = useState('');
  const [reprintTarget, setReprintTarget] = useState(null);
  const [isReprinting, setIsReprinting] = useState(false);
  const [reprintError, setReprintError] = useState('');
  const [toast, setToast] = useState(null);

  const toastTimerRef = useRef(null);
  const idempotencyKeyRef = useRef('');

  const reloadBookings = useCallback(() => {
    setReloadNonce((nonce) => nonce + 1);
  }, []);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4500);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedKeyword(keywordInput);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [keywordInput]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    let active = true;
    getCinemas()
      .then((data) => {
        if (active) setCinemas(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) setCinemas([]);
      });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      setLoadError('');
      try {
        const data = await fetchStaffBookings({
          keyword: debouncedKeyword,
          status: statusFilter,
          cinemaId,
          isAdmin,
          page: Math.max(0, page - 1),
          size: pageSize,
        });
        if (!active) return;
        const pageData = data?.bookings ?? {};
        setItems(Array.isArray(pageData.content) ? pageData.content : []);
        setTotalElements(pageData.totalElements ?? 0);
        setTotalPages(Math.max(1, pageData.totalPages ?? 1));
        setCounts(data?.counts ?? DEFAULT_COUNTS);
      } catch (err) {
        if (!active) return;
        setItems([]);
        setTotalElements(0);
        setTotalPages(1);
        setLoadError(await extractStaffErrorMessage(err));
      } finally {
        if (active) setIsLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [debouncedKeyword, statusFilter, cinemaId, isAdmin, page, pageSize, reloadNonce]);

  const handleKeywordChange = useCallback((nextValue) => {
    setKeywordInput(nextValue);
    setPage(1);
  }, []);

  const handleStatusChange = useCallback((nextStatus) => {
    setStatusFilter(nextStatus);
    setPage(1);
  }, []);

  const handleCinemaChange = useCallback((nextCinemaId) => {
    setCinemaId(nextCinemaId);
    setPage(1);
  }, []);

  const handlePageSizeChange = useCallback((nextSize) => {
    setPageSize(nextSize);
    setPage(1);
  }, []);

  const resetFilters = useCallback(() => {
    setKeywordInput('');
    setDebouncedKeyword('');
    setStatusFilter('ALL');
    setCinemaId('');
    setPage(1);
  }, []);

  const openPreviewForBooking = useCallback(
    async (bookingCode) => {
      if (isAdmin) return;
      setIsLoadingDetail(true);
      try {
        const detail = await fetchStaffBookingDetail(bookingCode);
        idempotencyKeyRef.current = createIdempotencyKey();
        setPreviewDetail(detail);
      } catch (err) {
        showToast('error', await extractStaffErrorMessage(err));
      } finally {
        setIsLoadingDetail(false);
      }
    },
    [isAdmin, showToast],
  );

  const closePreview = useCallback(() => {
    if (isConfirmingCollect) return;
    idempotencyKeyRef.current = '';
    setPreviewDetail(null);
  }, [isConfirmingCollect]);

  const handleQrScanCode = useCallback(
    async (rawText) => {
      if (isAdmin) return null;
      const code = parseQrBookingCode(rawText);
      if (!code) {
        throw new Error('Mã QR không hợp lệ hoặc không tồn tại');
      }
      const detail = await fetchStaffBookingDetail(code, 'QR');
      idempotencyKeyRef.current = createIdempotencyKey();
      setIsQrModalOpen(false);
      setPreviewDetail(detail);
      return detail;
    },
    [isAdmin],
  );

  const confirmCollectAndExport = useCallback(async () => {
    if (isAdmin || !previewDetail?.bookingCode || isConfirmingCollect) return;
    const code = previewDetail.bookingCode;
    const currentPrintCount = Number(previewDetail.printCount ?? 0);

    // Vé đã in ít nhất 1 lần: buộc nhập lý do in lại thay vì gọi GET /pdf
    if (previewDetail.pickupStatus === 'COLLECTED' && currentPrintCount >= 1) {
      setPreviewDetail(null);
      setReprintError('');
      setReprintTarget({ bookingCode: code, printCount: currentPrintCount });
      return;
    }

    let collectionConfirmed = false;
    setIsConfirmingCollect(true);
    try {
      if (previewDetail.pickupStatus === 'PENDING') {
        const collection = await collectStaffBooking(
          code,
          idempotencyKeyRef.current || createIdempotencyKey(),
        );
        collectionConfirmed = true;
        idempotencyKeyRef.current = '';
        setPreviewDetail((current) =>
          current?.bookingCode === code
            ? {
                ...current,
                pickupStatus: 'COLLECTED',
                collectedAt: collection?.collectedAt ?? current.collectedAt,
              }
            : current,
        );
      }
      const pdfBlob = await fetchStaffBookingPdfBlob(code);
      openOrDownloadPdf(pdfBlob, code);

      idempotencyKeyRef.current = '';
      setPreviewDetail(null);
      reloadBookings();
      showToast(
        'success',
        previewDetail.pickupStatus === 'PENDING'
          ? 'Đã xác nhận nhận vé và xuất file PDF thành công!'
          : `Đã xuất file PDF vé ${code} thành công!`,
      );
    } catch (err) {
      const { errorCode, message } = await extractStaffErrorInfo(err);
      if (errorCode === 'TICKET_REPRINT_REASON_REQUIRED') {
        setPreviewDetail(null);
        setReprintError('');
        setReprintTarget({ bookingCode: code, printCount: Math.max(1, currentPrintCount) });
        reloadBookings();
        return;
      }
      showToast(
        'error',
        collectionConfirmed
          ? `Đã xác nhận nhận vé nhưng không thể tải PDF. ${message} Vui lòng bấm "In vé PDF" để thử lại.`
          : message,
      );
      reloadBookings();
    } finally {
      setIsConfirmingCollect(false);
    }
  }, [isAdmin, previewDetail, isConfirmingCollect, reloadBookings, showToast]);

  const reprintBookingPdf = useCallback(
    async (bookingCode, printCount = 0) => {
      if (isAdmin || !bookingCode || exportingCode || isReprinting) return;
      if (Number(printCount) >= 1) {
        setReprintError('');
        setReprintTarget({ bookingCode, printCount: Number(printCount) });
        return;
      }
      setExportingCode(bookingCode);
      try {
        const pdfBlob = await fetchStaffBookingPdfBlob(bookingCode);
        openOrDownloadPdf(pdfBlob, bookingCode);
        reloadBookings();
        showToast('success', `Đã xuất file PDF cho vé ${bookingCode}.`);
      } catch (err) {
        const { errorCode, message } = await extractStaffErrorInfo(err);
        if (errorCode === 'TICKET_REPRINT_REASON_REQUIRED') {
          setReprintError('');
          setReprintTarget({ bookingCode, printCount: 1 });
          reloadBookings();
          return;
        }
        showToast('error', message);
      } finally {
        setExportingCode('');
      }
    },
    [isAdmin, exportingCode, isReprinting, reloadBookings, showToast],
  );

  const closeReprintModal = useCallback(() => {
    if (isReprinting) return;
    setReprintTarget(null);
    setReprintError('');
  }, [isReprinting]);

  const submitReprintPdf = useCallback(
    async ({ reasonCode, reasonDetail }) => {
      if (isAdmin || !reprintTarget?.bookingCode || isReprinting) return;
      const code = reprintTarget.bookingCode;
      setIsReprinting(true);
      setReprintError('');
      try {
        const pdfBlob = await reprintStaffBookingPdfBlob(code, { reasonCode, reasonDetail });
        openOrDownloadPdf(pdfBlob, code);
        setReprintTarget(null);
        reloadBookings();
        showToast('success', `Đã in lại vé ${code} (đã ghi nhận lý do vào lịch sử).`);
      } catch (err) {
        setReprintError(await extractStaffErrorMessage(err));
      } finally {
        setIsReprinting(false);
      }
    },
    [isAdmin, reprintTarget, isReprinting, reloadBookings, showToast],
  );

  const handleSeatCheckedIn = useCallback(
    (result) => {
      reloadBookings();
      const seatLabel = (result?.checkedInSeats ?? []).join(', ');
      showToast(
        'success',
        seatLabel
          ? `Đã soát vé vào rạp thành công (Ghế ${seatLabel}).`
          : 'Đã soát vé vào rạp thành công.',
      );
    },
    [reloadBookings, showToast],
  );

  return {
    keywordInput,
    debouncedKeyword,
    statusFilter,
    cinemaId,
    cinemas: isAdmin ? cinemas : [],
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
    setPage,
    setIsQrModalOpen,
    setIsCheckinModalOpen,
    showToast,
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
  };
}
