import { useRef } from 'react';
import { ImagePlus, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { handleMovieImageError } from '@/utils/imageFallback';
import {
  ALLOWED_PROMOTION_IMAGE_TYPES,
  ISO_DAYS,
  MAX_PROMOTION_IMAGE_BYTES,
} from '../utils/adminPromotionUtils';

function sanitizeImageSrc(src) {
  if (!src || typeof src !== 'string') return '';
  const trimmed = src.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('blob:')) return trimmed;
  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.href;
  } catch {
    return '';
  }
  return '';
}

function FieldLabel({ htmlFor, label, required = false, hint }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <label htmlFor={htmlFor} className="text-xs font-semibold text-slate-700">
        {label} {required && <span className="text-[#E11D48]">*</span>}
      </label>
      {hint && <span className="text-[11px] text-slate-400">{hint}</span>}
    </div>
  );
}

function FieldError({ message }) {
  if (!message) return null;
  return <p className="mt-1 text-[11px] font-medium text-rose-600">{message}</p>;
}

/**
 * Form dùng chung cho trang Thêm mới & Chỉnh sửa khuyến mãi / mã giảm giá (Task 6.15).
 */
export default function AdminPromotionForm({
  form,
  imageFile,
  imagePreview,
  fieldErrors,
  isEdit = false,
  isSubmitting = false,
  submitLabel,
  onChange,
  onSelectImage,
  onRemoveImage,
  onToggleDay,
  onCancel,
  onSubmit,
}) {
  const fileInputRef = useRef(null);
  const rawPreviewSrc = imagePreview || (form.imageUrl && form.imageUrl.trim()) || '';
  const previewSrc = sanitizeImageSrc(rawPreviewSrc);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!ALLOWED_PROMOTION_IMAGE_TYPES.includes(file.type)) {
      onSelectImage(null, 'Chỉ hỗ trợ ảnh JPG, PNG hoặc WEBP.');
      return;
    }
    if (file.size > MAX_PROMOTION_IMAGE_BYTES) {
      onSelectImage(null, 'Kích thước ảnh không được vượt quá 5 MB.');
      return;
    }
    onSelectImage(file, '');
  };

  return (
    <form onSubmit={onSubmit} noValidate className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Cột trái: Ảnh banner + Trạng thái phát hành */}
      <section className="space-y-4 lg:col-span-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <FieldLabel
            htmlFor="promotion-image-url"
            label="Ảnh banner khuyến mãi"
            required={!isEdit}
            hint="16:9, tối đa 5 MB"
          />

          <div className="relative mt-2 overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50">
            {previewSrc ? (
              <div className="relative aspect-video w-full">
                <img
                  src={previewSrc}
                  alt="Xem trước banner khuyến mãi"
                  onError={handleMovieImageError}
                  className="h-full w-full object-cover"
                />
                {imageFile && (
                  <button
                    type="button"
                    onClick={onRemoveImage}
                    title="Gỡ tệp ảnh mới chọn"
                    className="absolute top-2.5 right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/80 text-white transition hover:bg-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex aspect-video w-full flex-col items-center justify-center gap-2 px-4 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              >
                <ImagePlus className="h-8 w-8" />
                <span className="text-xs font-semibold">Bấm để tải ảnh banner</span>
                <span className="text-[11px]">JPG, PNG hoặc WEBP (tối đa 5 MB)</span>
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <UploadCloud className="h-4 w-4 text-slate-500" />
            <span>{imageFile ? `Đã chọn: ${imageFile.name}` : 'Tải ảnh từ máy (Cloudinary)'}</span>
          </button>

          <div className="mt-4">
            <FieldLabel
              htmlFor="promotion-image-url"
              label="Hoặc dán đường dẫn ảnh (URL)"
              hint="Tùy chọn nếu đã tải tệp"
            />
            <input
              id="promotion-image-url"
              type="url"
              value={form.imageUrl}
              onChange={(e) => onChange('imageUrl', e.target.value)}
              placeholder="https://res.cloudinary.com/..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:outline-none"
            />
          </div>

          <FieldError message={fieldErrors.image || fieldErrors.imageUrl} />
        </div>

        {isEdit && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <FieldLabel htmlFor="promotion-status" label="Trạng thái chương trình" />
            <select
              id="promotion-status"
              value={String(form.status)}
              onChange={(e) => onChange('status', Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-[#E11D48] focus:outline-none"
            >
              <option value="1">Đang hoạt động (Hiển thị theo lịch)</option>
              <option value="2">Ngừng áp dụng (Ẩn khỏi trang Ưu đãi)</option>
            </select>
            <p className="mt-1.5 text-[11px] text-slate-500">
              Không chọn ảnh mới sẽ giữ nguyên banner hiện tại.
            </p>
          </div>
        )}
      </section>

      {/* Cột phải: Thông tin chính, mức giảm giá, thời gian & thứ áp dụng */}
      <section className="space-y-6 lg:col-span-8">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
            Thông tin chương trình
          </h2>

          <div className="mt-4 space-y-4">
            <div>
              <FieldLabel htmlFor="promotion-title" label="Tiêu đề chương trình" required />
              <input
                id="promotion-title"
                type="text"
                value={form.title}
                onChange={(e) => onChange('title', e.target.value)}
                placeholder="VD: Giảm 20% vé xem phim Thứ 3 vui vẻ"
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:outline-none"
              />
              <FieldError message={fieldErrors.title} />
            </div>

            <div>
              <FieldLabel htmlFor="promotion-content" label="Nội dung & điều kiện áp dụng" required />
              <textarea
                id="promotion-content"
                rows={4}
                value={form.content}
                onChange={(e) => onChange('content', e.target.value)}
                placeholder="Mô tả chi tiết ưu đãi, điều kiện áp dụng, lưu ý cho khách hàng..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:outline-none"
              />
              <FieldError message={fieldErrors.content} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
            Mã giảm giá & mức ưu đãi
          </h2>

          <div className="mt-4 space-y-5">
            <div>
              <span className="mb-2 block text-xs font-semibold text-slate-700">
                Hình thức nhận khuyến mãi <span className="text-[#E11D48]">*</span>
              </span>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-xs transition ${
                    !form.autoApplied
                      ? 'border-[#E11D48] bg-rose-50/50 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="autoApplied"
                    checked={!form.autoApplied}
                    onChange={() => onChange('autoApplied', false)}
                    className="mt-0.5 accent-[#E11D48]"
                  />
                  <span>
                    <span className="block font-bold">Nhập mã giảm giá</span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">
                      Khách nhập mã khi thanh toán để được giảm.
                    </span>
                  </span>
                </label>

                <label
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-xs transition ${
                    form.autoApplied
                      ? 'border-[#E11D48] bg-rose-50/50 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="autoApplied"
                    checked={Boolean(form.autoApplied)}
                    onChange={() => {
                      onChange('autoApplied', true);
                      onChange('code', '');
                    }}
                    className="mt-0.5 accent-[#E11D48]"
                  />
                  <span>
                    <span className="block font-bold">Tự động áp dụng</span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">
                      Hệ thống tự trừ khi đơn đủ điều kiện thời gian/thứ.
                    </span>
                  </span>
                </label>
              </div>
            </div>

            {!form.autoApplied && (
              <div>
                <FieldLabel
                  htmlFor="promotion-code"
                  label="Mã giảm giá"
                  required
                  hint="Chữ in hoa, số, - hoặc _"
                />
                <input
                  id="promotion-code"
                  type="text"
                  value={form.code}
                  onChange={(e) => onChange('code', e.target.value.toUpperCase())}
                  placeholder="VD: GALAXY20, HE2026..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-mono text-xs font-bold tracking-wider text-slate-900 uppercase placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-[#E11D48] focus:outline-none"
                />
                <FieldError message={fieldErrors.code} />
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="promotion-discount-type" label="Loại giảm giá" required />
                <select
                  id="promotion-discount-type"
                  value={form.discountType}
                  onChange={(e) => onChange('discountType', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-900 focus:border-[#E11D48] focus:outline-none"
                >
                  <option value="SO_TIEN">Giảm số tiền cố định (VNĐ / đơn)</option>
                  <option value="PHAN_TRAM">Giảm theo phần trăm (%)</option>
                </select>
                <FieldError message={fieldErrors.discountType} />
              </div>

              <div>
                <FieldLabel
                  htmlFor="promotion-discount-value"
                  label={form.discountType === 'PHAN_TRAM' ? 'Phần trăm giảm (%)' : 'Số tiền giảm (VNĐ)'}
                  required
                  hint={form.discountType === 'PHAN_TRAM' ? 'Từ 1 đến 100' : 'Trừ 1 lần trên cả đơn'}
                />
                <input
                  id="promotion-discount-value"
                  type="number"
                  min={1}
                  max={form.discountType === 'PHAN_TRAM' ? 100 : undefined}
                  step={form.discountType === 'PHAN_TRAM' ? 1 : 1000}
                  value={form.discountValue}
                  onChange={(e) => onChange('discountValue', e.target.value)}
                  placeholder={form.discountType === 'PHAN_TRAM' ? 'VD: 20' : 'VD: 30000'}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:outline-none"
                />
                <FieldError message={fieldErrors.discountValue} />
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
            Thời gian & ngày áp dụng
          </h2>

          <div className="mt-4 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="promotion-start" label="Thời gian bắt đầu" required />
                <input
                  id="promotion-start"
                  type="datetime-local"
                  value={form.startTime}
                  onChange={(e) => onChange('startTime', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-[#E11D48] focus:outline-none"
                />
                <FieldError message={fieldErrors.startTime} />
              </div>

              <div>
                <FieldLabel htmlFor="promotion-end" label="Thời gian kết thúc" required />
                <input
                  id="promotion-end"
                  type="datetime-local"
                  value={form.endTime}
                  onChange={(e) => onChange('endTime', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-[#E11D48] focus:outline-none"
                />
                <FieldError message={fieldErrors.endTime} />
              </div>
            </div>

            <div>
              <FieldLabel
                htmlFor="promotion-days"
                label="Thứ trong tuần áp dụng"
                hint="Bỏ trống = áp dụng tất cả các ngày"
              />
              <div id="promotion-days" className="mt-2 flex flex-wrap gap-2">
                {ISO_DAYS.map((day) => {
                  const selected = form.daysOfWeek.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => onToggleDay(day.value)}
                      aria-pressed={selected}
                      className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? 'border-[#E11D48] bg-[#E11D48] text-white shadow-2xs'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                Đang áp dụng:{' '}
                <span className="font-semibold text-slate-700">
                  {form.daysOfWeek.length === 0
                    ? 'Tất cả các ngày trong tuần'
                    : ISO_DAYS.filter((d) => form.daysOfWeek.includes(d.value))
                        .map((d) => d.label)
                        .join(', ')}
                </span>
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            {isEdit ? 'Quay lại' : 'Hủy'}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-lg bg-[#E11D48] px-6 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{submitLabel}</span>
          </button>
        </div>
      </section>
    </form>
  );
}
