import { useRef } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { FieldError } from './MovieFormFields';

/**
 * Chỉ cho phép URL xem trước ảnh có scheme hợp lệ (blob:, http:, https:) để chặn DOM XSS.
 */
function sanitizePosterPreviewUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return ['blob:', 'http:', 'https:'].includes(parsed.protocol) ? parsed.href : '';
  } catch {
    return '';
  }
}

/**
 * Thẻ chọn tệp và xem trước ảnh poster phim (tải lên Cloudinary khi submit).
 */
export default function MoviePosterUploadCard({
  posterFile,
  posterPreview,
  required = true,
  error,
  onSelectFile,
  onRemoveFile,
}) {
  const fileInputRef = useRef(null);
  const safePosterPreview = sanitizePosterPreviewUrl(posterPreview);

  const handleRemove = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onRemoveFile();
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <h2 className="text-sm font-bold text-slate-900">
        Ảnh bìa / Poster phim {required && <span className="text-[#E11D48]">*</span>}
      </h2>
      <p className="mt-1 text-xs text-slate-500">
        Ảnh sẽ được tự động tải lên Cloudinary. Hỗ trợ JPG, PNG, WEBP (tối đa 5 MB).
      </p>

      <div className="mt-4">
        {safePosterPreview ? (
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            <img
              src={safePosterPreview}
              alt="Xem trước poster phim"
              className="aspect-[2/3] w-full object-cover"
            />
            <button
              type="button"
              onClick={handleRemove}
              aria-label="Xóa ảnh đã chọn"
              className="absolute top-2.5 right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/75 text-white transition hover:bg-rose-600"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex aspect-[2/3] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 text-center transition hover:border-[#E11D48] hover:bg-rose-50/40"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-slate-500 shadow-xs">
              <ImagePlus className="h-6 w-6" />
            </div>
            <p className="text-xs font-semibold text-slate-700">Bấm để chọn tệp ảnh</p>
            <p className="text-[11px] text-slate-400">Tỉ lệ khuyên dùng 2:3 (VD: 800×1200)</p>
          </button>
        )}

        <input
          ref={fileInputRef}
          id="poster-file-input"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={onSelectFile}
          className="hidden"
        />

        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{posterFile || safePosterPreview ? 'Đổi tệp ảnh khác' : 'Chọn tệp'}</span>
          </button>
        </div>

        {posterFile && (
          <p className="mt-2 truncate text-[11px] text-slate-500">
            Đã chọn: <span className="font-medium text-slate-700">{posterFile.name}</span>
          </p>
        )}
        <FieldError message={error} />
      </div>
    </div>
  );
}
