import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { ImageUp, Search, X } from 'lucide-react';

/** Modal quét mã QR từ camera (kèm upload ảnh QR hoặc nhập mã nhanh khi máy không có webcam). */
export default function QrScannerModal({
  isOpen,
  onClose,
  onScanCode,
  onFallbackPhoneSearch,
  title = 'Quét mã QR đặt vé',
  subtitle = 'Đưa mã QR trên điện thoại khách hàng vào khung hình',
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const fileInputRef = useRef(null);
  const lockedRef = useRef(false);

  const [scanState, setScanState] = useState('scanning'); // 'scanning' | 'verifying' | 'error' | 'no-camera'
  const [errorMessage, setErrorMessage] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [retrySeed, setRetrySeed] = useState(0);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const handleDetectedCode = useCallback(
    async (rawValue) => {
      if (lockedRef.current) return;
      lockedRef.current = true;
      setScanState('verifying');
      try {
        await onScanCode(rawValue);
      } catch (err) {
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          'Mã QR không hợp lệ hoặc không tồn tại';
        setErrorMessage(msg);
        setScanState('error');
        stopCamera();
      }
    },
    [onScanCode, stopCamera],
  );

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return undefined;
    }

    let cancelled = false;
    lockedRef.current = false;

    const tick = () => {
      if (cancelled || lockedRef.current) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState >= video.HAVE_ENOUGH_DATA) {
        const width = video.videoWidth;
        const height = video.videoHeight;
        if (width > 0 && height > 0) {
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, width, height);
            const imageData = ctx.getImageData(0, 0, width, height);
            const decoded = jsQR(imageData.data, width, height, {
              inversionAttempts: 'dontInvert',
            });
            if (decoded?.data) {
              handleDetectedCode(decoded.data);
              return;
            }
          }
        }
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setScanState('no-camera');
        return;
      }
      setScanState('scanning');
      setErrorMessage('');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        rafRef.current = window.requestAnimationFrame(tick);
      } catch {
        if (!cancelled) {
          setScanState('no-camera');
        }
      }
    };

    startCamera();

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
      stopCamera();
    };
  }, [isOpen, retrySeed, handleDetectedCode, onClose, stopCamera]);

  if (!isOpen) return null;

  const isError = scanState === 'error';

  const handleUploadQrImage = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const canvas = canvasRef.current ?? document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('Canvas unavailable');
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, img.width, img.height);
        const decoded = jsQR(imageData.data, img.width, img.height);
        if (!decoded?.data) {
          setErrorMessage('Mã QR không hợp lệ hoặc không tồn tại');
          setScanState('error');
          return;
        }
        lockedRef.current = false;
        handleDetectedCode(decoded.data);
      } catch {
        setErrorMessage('Mã QR không hợp lệ hoặc không tồn tại');
        setScanState('error');
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setErrorMessage('Không thể đọc file ảnh mã QR.');
      setScanState('error');
    };
    img.src = objectUrl;
  };

  const handleManualSubmit = (event) => {
    event.preventDefault();
    if (!manualCode.trim()) return;
    lockedRef.current = false;
    handleDetectedCode(manualCode);
  };

  const handleRetry = () => {
    lockedRef.current = false;
    setErrorMessage('');
    setScanState('scanning');
    setRetrySeed((prev) => prev + 1);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[480px] overflow-hidden rounded-2xl border border-[#e7e9ed] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex h-16 items-center justify-between border-b border-[#f1f5f9] px-6">
          <h2 id="qr-modal-title" className="text-[18px] font-bold text-[#202631]">
            {isError ? 'Quét mã QR thất bại' : title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại quét QR"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f8fafc] text-[#64748b] transition hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Camera viewport */}
        <div className="px-6 pt-5 pb-4">
          <div
            className={`relative h-[260px] w-full overflow-hidden rounded-xl bg-[#111827] ${
              isError ? 'border-2 border-[#ef4444]' : 'border border-slate-800'
            }`}
          >
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${
                scanState === 'no-camera' ? 'opacity-20' : 'opacity-100'
              }`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* 4 góc khung quét Figma */}
            <div className="pointer-events-none absolute inset-6">
              <span className="absolute top-0 left-0 h-7 w-7 rounded-tl-[2px] border-t-4 border-l-4 border-[#ef4444]" />
              <span className="absolute top-0 right-0 h-7 w-7 rounded-tr-[2px] border-t-4 border-r-4 border-[#ef4444]" />
              <span className="absolute bottom-0 left-0 h-7 w-7 rounded-bl-[2px] border-b-4 border-l-4 border-[#ef4444]" />
              <span className="absolute right-0 bottom-0 h-7 w-7 rounded-br-[2px] border-r-4 border-b-4 border-[#ef4444]" />

              {/* QR sample placeholder khi chưa thấy stream hoặc đang báo lỗi */}
              {(scanState === 'no-camera' || isError) && (
                <div className="absolute top-1/2 left-1/2 flex h-24 w-24 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-lg border border-[#374151] bg-[#1f2937]/90">
                  <div className="grid grid-cols-2 gap-3 p-3">
                    <span className="h-6 w-6 rounded border border-[#9ca3af]" />
                    <span className="h-6 w-6 rounded border border-[#9ca3af]" />
                    <span className="h-6 w-6 rounded border border-[#9ca3af]" />
                    <span className="h-4 w-4 self-end justify-self-end rounded-[2px] bg-[#9ca3af]" />
                  </div>
                </div>
              )}

              {/* Đường quét laser */}
              <div className="absolute top-1/2 right-4 left-4 h-4 -translate-y-1/2 bg-[#ef4444]/15">
                <div className="mt-[7px] h-0.5 w-full bg-[#ef4444]" />
              </div>
            </div>

            {/* Pill trạng thái dưới đáy camera */}
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2">
              {isError ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-[#fca5a5] bg-[#fef2f2] px-3.5 py-1 text-[12px] font-semibold text-[#dc2626] whitespace-nowrap">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#dc2626]" />
                  Mã QR không hợp lệ
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-full bg-[#1f2937]/85 px-3.5 py-1 text-[11px] font-medium text-[#e5e7eb] whitespace-nowrap">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
                  {scanState === 'verifying'
                    ? 'Đang tra cứu mã vé...'
                    : scanState === 'no-camera'
                      ? 'Không phát hiện camera'
                      : 'Đang bật camera quét...'}
                </span>
              )}
            </div>
          </div>

          {/* Thông báo lỗi hoặc hướng dẫn */}
          {isError ? (
            <div className="mt-3.5 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5">
              <p className="text-[13px] font-bold text-[#dc2626]">
                {errorMessage || 'Mã QR không hợp lệ hoặc không tồn tại'}
              </p>
              <p className="mt-0.5 text-[12px] text-[#991b1b]">
                Vui lòng quét lại mã của rạp hoặc tìm kiếm theo SĐT khách.
              </p>
            </div>
          ) : (
            <div className="mt-4 text-center">
              <p className="text-[13px] font-medium text-[#475569]">{subtitle}</p>
              <p className="mt-0.5 text-[12px] text-[#64748b]">
                để hệ thống tự động tra cứu thông tin vé
              </p>

              {/* Dự phòng nhập mã / chọn ảnh QR khi máy bàn không có webcam */}
              <form onSubmit={handleManualSubmit} className="mt-3 flex items-center gap-2">
                <input
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="Hoặc dán/nhập mã QR (VD: GLX-DEMO-...)"
                  className="h-9 flex-1 rounded-lg border border-[#d1d5db] px-3 text-xs text-[#202631] placeholder:text-[#9ca3af] focus:border-[#dc2626] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1 rounded-lg bg-slate-800 px-3 text-xs font-semibold text-white transition hover:bg-slate-900"
                >
                  <Search className="h-3.5 w-3.5" />
                  Tra
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Tải ảnh chứa mã QR"
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#d1d5db] bg-white px-2.5 text-xs font-medium text-[#374151] transition hover:bg-slate-50"
                >
                  <ImageUp className="h-3.5 w-3.5" />
                  Ảnh QR
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadQrImage}
                  className="hidden"
                />
              </form>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#f1f5f9] bg-[#f8fafc] px-6 py-4">
          {isError ? (
            <>
              {onFallbackPhoneSearch ? (
                <button
                  type="button"
                  onClick={onFallbackPhoneSearch}
                  className="h-10 rounded-lg border border-[#cbd5e1] bg-white px-4 text-[13px] font-semibold text-[#334155] transition hover:bg-slate-100"
                >
                  Tìm bằng SĐT
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 rounded-lg border border-[#cbd5e1] bg-white px-4 text-[13px] font-semibold text-[#334155] transition hover:bg-slate-100"
                >
                  Đóng
                </button>
              )}
              <button
                type="button"
                onClick={handleRetry}
                className="h-10 rounded-lg bg-[#dc2626] px-6 text-[14px] font-semibold text-white transition hover:bg-red-700"
              >
                Quét lại
              </button>
            </>
          ) : (
            <div className="ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-lg border border-[#d1d5db] bg-white px-6 text-[14px] font-semibold text-[#374151] transition hover:bg-slate-100"
              >
                Đóng
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
