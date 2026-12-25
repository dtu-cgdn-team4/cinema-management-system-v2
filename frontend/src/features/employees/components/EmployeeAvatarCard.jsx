import { useRef, useState } from 'react';
import { AlertCircle, Loader2, Upload, User, X } from 'lucide-react';
import { sanitizeBlobPreviewUrl } from '../utils/employeeFormValidation';

/**
 * Chỉ cho phép URL ảnh đã lưu có scheme `http:` hoặc `https:` (chặn `javascript:` / `data:`).
 */
function sanitizeExistingAvatarUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

/**
 * Card chọn và xem trước ảnh đại diện dùng trong trang Thêm và Chỉnh sửa nhân viên.
 * Hỗ trợ chọn tệp qua hộp thoại hoặc kéo-thả, hiển thị trạng thái: đang tải, lỗi, ảnh mới chọn, ảnh đã lưu hoặc chưa có ảnh.
 */
export default function EmployeeAvatarCard({
  avatarFile,
  previewUrl,
  error,
  isUploading,
  disabled,
  onSelectFile,
  onRemoveFile,
  existingAvatarUrl = '',
  existingAvatarStatusText = 'Đã tải ảnh lên Cloudinary',
  canRemoveSavedAvatar = true,
  savedRemoveDisabledReason = 'Chưa hỗ trợ xóa ảnh đã lưu trên hệ thống. Bạn chỉ có thể đổi ảnh mới hoặc hủy ảnh mới chưa chọn.',
}) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [failedExistingUrl, setFailedExistingUrl] = useState('');

  const safeLocalPreviewUrl = sanitizeBlobPreviewUrl(previewUrl);
  const safeExistingUrl = sanitizeExistingAvatarUrl(existingAvatarUrl);
  const hasExistingImgError = Boolean(safeExistingUrl) && failedExistingUrl === safeExistingUrl;
  const hasNewSelection = Boolean(avatarFile || safeLocalPreviewUrl);

  // Reset input.value trước khi mở picker để người dùng có thể chọn lại cùng một file nếu vừa xóa/lỗi
  const openPicker = () => {
    if (disabled || isUploading) return;
    if (inputRef.current) {
      inputRef.current.value = '';
      inputRef.current.click();
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (file) onSelectFile(file);
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    if (!disabled && !isUploading) setIsDragging(true);
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    if (disabled || isUploading) return;
    const file = event.dataTransfer.files?.[0];
    if (file) onSelectFile(file);
  };

  const hasVisibleImage = Boolean((safeLocalPreviewUrl || (safeExistingUrl && !hasExistingImgError)) && !isUploading);

  const dropzoneStateClass = error
    ? 'border-dashed border-[#dc2626] bg-[#fef2f2]'
    : isDragging
      ? 'border-dashed border-[#dc2626] bg-[#fef2f2]/50'
      : hasVisibleImage
        ? 'border-solid border-[#d9d9d9] bg-[#f3f4f6]'
        : 'border-dashed border-[#d9d9d9] bg-[#f3f4f6] hover:border-[#9ca3af]';

  const showSavedAvatarRemoveNote =
    !isUploading && !error && !hasNewSelection && Boolean(safeExistingUrl) && canRemoveSavedAvatar === false;

  return (
    <section className="flex w-full flex-col gap-[16px] rounded-[12px] border border-[#e5e7eb] bg-white px-[24px] py-[20px]">
      <div className="flex flex-col gap-[4px]">
        <h2 className="text-[15px] font-semibold leading-normal text-[#111827]">
          Ảnh đại diện
        </h2>
        <p className="text-[12px] font-normal leading-normal text-[#6b7280]">
          JPG, PNG hoặc WEBP, tối đa 5 MB
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="sr-only"
        aria-label="Chọn ảnh đại diện"
        disabled={disabled || isUploading}
      />

      <div
        role="button"
        tabIndex={disabled || isUploading ? -1 : 0}
        onClick={openPicker}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openPicker();
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        aria-label="Khu vực tải lên ảnh đại diện"
        className={`flex h-[230px] w-full cursor-pointer flex-col items-center justify-center gap-[10px] overflow-hidden rounded-[10px] border-[1.5px] px-[16px] py-[20px] text-center transition ${dropzoneStateClass} ${disabled || isUploading ? 'cursor-not-allowed' : ''}`}
      >
        {isUploading ? (
          <>
            <Loader2 className="h-7 w-7 animate-spin text-[#2563eb]" />
            <p className="text-[12px] font-medium text-[#2563eb]">
              Đang tải ảnh lên Cloudinary...
            </p>
            <div className="h-1.5 w-[180px] overflow-hidden rounded-full bg-[#e5e7eb]">
              <div className="h-full w-2/3 animate-pulse rounded-full bg-[#2563eb]" />
            </div>
            {avatarFile?.name && (
              <p className="max-w-full truncate text-[11px] text-[#6b7280]">
                {avatarFile.name}
              </p>
            )}
          </>
        ) : error ? (
          <>
            <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#dc2626] text-[#dc2626]">
              <X className="h-4 w-4 stroke-[2.5]" />
            </span>
            <p className="text-[13px] font-semibold text-[#dc2626]">Tải ảnh thất bại</p>
            <p className="text-[11px] text-[#6b7280]">
              {safeLocalPreviewUrl || safeExistingUrl
                ? 'Ảnh hiện tại vẫn được giữ nguyên'
                : 'Chọn tệp JPG, PNG hoặc WEBP ≤ 5 MB'}
            </p>
          </>
        ) : safeLocalPreviewUrl ? (
          <>
            <img
              src={safeLocalPreviewUrl}
              alt={avatarFile?.name || 'Ảnh đại diện nhân viên'}
              className="h-[124px] w-[124px] rounded-full border-2 border-white object-cover shadow-xs"
            />
            <p className="max-w-full truncate text-[12px] font-medium text-[#065f46]">
              {avatarFile?.name ? `Đã chọn: ${avatarFile.name}` : 'Ảnh đại diện đã sẵn sàng'}
            </p>
          </>
        ) : safeExistingUrl ? (
          hasExistingImgError ? (
            <>
              <div className="grid h-[124px] w-[124px] place-items-center rounded-full border-2 border-white bg-[#e5e7eb] text-[#6b7280] shadow-xs">
                <User className="h-10 w-10" strokeWidth={1.75} />
              </div>
              <p className="text-[12px] font-medium text-[#6b7280]">Không thể hiển thị ảnh đã lưu</p>
              <p className="text-[11px] text-[#9ca3af]">Kéo thả hoặc nhấn chọn tệp mới</p>
            </>
          ) : (
            <>
              <img
                key={safeExistingUrl}
                src={safeExistingUrl}
                alt="Ảnh đại diện nhân viên hiện tại"
                onError={() => setFailedExistingUrl(safeExistingUrl)}
                className="h-[124px] w-[124px] rounded-full border-2 border-white object-cover shadow-xs"
              />
              {existingAvatarStatusText && (
                <p className="max-w-full truncate text-[12px] font-medium text-[#065f46]">
                  {existingAvatarStatusText}
                </p>
              )}
            </>
          )
        ) : (
          <>
            <Upload className="h-7 w-7 text-[#6b7280]" strokeWidth={1.75} />
            <p className="text-[13px] font-medium text-[#6b7280]">Chưa có ảnh đại diện</p>
            <p className="text-[11px] text-[#9ca3af]">Kéo thả hoặc nhấn chọn tệp</p>
          </>
        )}
      </div>

      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-[11px] leading-4 text-[#dc2626]">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      <div className="flex flex-col gap-[8px]">
        <div className="flex flex-wrap items-center gap-[8px]">
          {isUploading ? (
            <button
              type="button"
              disabled
              className="inline-flex items-center justify-center rounded-[8px] border border-[#d9d9d9] bg-white px-[16px] py-[9px] text-[13px] font-medium text-[#6b7280] opacity-75"
            >
              Đang tải...
            </button>
          ) : error ? (
            <>
              <button
                type="button"
                onClick={openPicker}
                disabled={disabled}
                className="inline-flex cursor-pointer items-center justify-center rounded-[8px] border border-[#d9d9d9] bg-white px-[16px] py-[9px] text-[13px] font-medium text-[#111827] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Thử lại
              </button>
              {hasNewSelection && (
                <button
                  type="button"
                  onClick={onRemoveFile}
                  disabled={disabled}
                  className="inline-flex cursor-pointer items-center justify-center rounded-[8px] border border-[#dc2626] bg-white px-[16px] py-[9px] text-[13px] font-medium text-[#dc2626] transition hover:bg-[#fef2f2] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Xóa ảnh
                </button>
              )}
            </>
          ) : hasNewSelection ? (
            <>
              <button
                type="button"
                onClick={openPicker}
                disabled={disabled}
                className="inline-flex cursor-pointer items-center justify-center rounded-[8px] border border-[#d9d9d9] bg-white px-[16px] py-[9px] text-[13px] font-medium text-[#111827] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Đổi ảnh
              </button>
              <button
                type="button"
                onClick={onRemoveFile}
                disabled={disabled}
                className="inline-flex cursor-pointer items-center justify-center rounded-[8px] border border-[#dc2626] bg-white px-[16px] py-[9px] text-[13px] font-medium text-[#dc2626] transition hover:bg-[#fef2f2] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Xóa ảnh
              </button>
            </>
          ) : safeExistingUrl ? (
            <>
              <button
                type="button"
                onClick={openPicker}
                disabled={disabled}
                className="inline-flex cursor-pointer items-center justify-center rounded-[8px] border border-[#d9d9d9] bg-white px-[16px] py-[9px] text-[13px] font-medium text-[#111827] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Đổi ảnh
              </button>
              {canRemoveSavedAvatar === false ? (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title={savedRemoveDisabledReason}
                  className="inline-flex cursor-not-allowed items-center justify-center rounded-[8px] border border-[#e5e7eb] bg-[#f9fafb] px-[16px] py-[9px] text-[13px] font-medium text-[#9ca3af]"
                >
                  Xóa ảnh
                </button>
              ) : (
                onRemoveFile && (
                  <button
                    type="button"
                    onClick={onRemoveFile}
                    disabled={disabled}
                    className="inline-flex cursor-pointer items-center justify-center rounded-[8px] border border-[#dc2626] bg-white px-[16px] py-[9px] text-[13px] font-medium text-[#dc2626] transition hover:bg-[#fef2f2] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Xóa ảnh
                  </button>
                )
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={openPicker}
              disabled={disabled}
              className="inline-flex cursor-pointer items-center justify-center rounded-[8px] border border-[#d9d9d9] bg-white px-[16px] py-[9px] text-[13px] font-medium text-[#111827] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Chọn tệp
            </button>
          )}
        </div>

        {showSavedAvatarRemoveNote && (
          <p className="text-[11px] leading-[1.4] text-[#6b7280]">
            Chưa hỗ trợ xóa ảnh đã lưu trên BE; nút Xóa ảnh chỉ dùng để bỏ ảnh mới chưa lưu.
          </p>
        )}
      </div>
    </section>
  );
}
