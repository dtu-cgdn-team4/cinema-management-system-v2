import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import { errorMessage } from '@/services/apiClient';
import { adminPromotionApi } from '../api/adminPromotionApi';
import AdminPromotionForm from '../components/AdminPromotionForm';
import {
  extractPromotionFieldErrors,
  toDateTimeInputValue,
  validatePromotionForm,
} from '../utils/adminPromotionUtils';

const INITIAL_FORM = {
  code: '',
  title: '',
  content: '',
  imageUrl: '',
  discountType: 'SO_TIEN',
  discountValue: '',
  startTime: '',
  endTime: '',
  autoApplied: false,
  status: 1,
  daysOfWeek: [],
};

/**
 * Trang Chỉnh sửa chương trình khuyến mãi / mã giảm giá (Task 6.15.3).
 */
export default function AdminPromotionEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const submitLockRef = useRef(false);

  const [form, setForm] = useState(INITIAL_FORM);
  const [usageCount, setUsageCount] = useState(0);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [isLoadingPage, setIsLoadingPage] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoadingPage(true);
    setLoadError('');
    setFieldErrors({});
    setGeneralError('');
    adminPromotionApi
      .getPromotionDetail(id, controller.signal)
      .then((detail) => {
        if (controller.signal.aborted) return;
        setForm({
          code: detail.code ?? '',
          title: detail.title ?? '',
          content: detail.content ?? '',
          imageUrl: detail.imageUrl ?? '',
          discountType: detail.discountType ?? 'SO_TIEN',
          discountValue: detail.discountValue != null ? String(detail.discountValue) : '',
          startTime: toDateTimeInputValue(detail.startTime),
          endTime: toDateTimeInputValue(detail.endTime),
          autoApplied: Boolean(detail.autoApplied),
          status: detail.status ?? 1,
          daysOfWeek: Array.isArray(detail.daysOfWeek) ? detail.daysOfWeek : [],
        });
        setUsageCount(detail.usageCount ?? 0);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setLoadError(errorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingPage(false);
      });
    return () => controller.abort();
  }, [id]);

  useEffect(
    () => () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    },
    [imagePreview],
  );

  const clearFieldError = (field) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setGeneralError('');
    clearFieldError(field);
    if (field === 'imageUrl') clearFieldError('image');
  };

  const handleSelectImage = (file, errMsg) => {
    if (errMsg) {
      setFieldErrors((prev) => ({ ...prev, image: errMsg }));
      return;
    }
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(file ? URL.createObjectURL(file) : '');
    clearFieldError('image');
    clearFieldError('imageUrl');
  };

  const handleRemoveImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview('');
  };

  const handleToggleDay = (day) => {
    setForm((prev) => {
      const exists = prev.daysOfWeek.includes(day);
      const next = exists
        ? prev.daysOfWeek.filter((d) => d !== day)
        : [...prev.daysOfWeek, day].sort((a, b) => a - b);
      return { ...prev, daysOfWeek: next };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitLockRef.current) return;

    const errors = validatePromotionForm(form, { imageFile, requireImage: false });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setGeneralError('Vui lòng kiểm tra lại các trường thông tin được đánh dấu.');
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    setGeneralError('');
    try {
      const updated = await adminPromotionApi.updatePromotion(id, form, imageFile);
      navigate('/admin/promotions', {
        replace: true,
        state: {
          toast: {
            type: 'success',
            title: `Đã cập nhật khuyến mãi "${updated?.title ?? form.title}"`,
          },
        },
      });
    } catch (err) {
      setFieldErrors(extractPromotionFieldErrors(err));
      setGeneralError(errorMessage(err));
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <AdminLayout
      activeNavKey="promotions"
      breadcrumbs={[
        { label: 'Khuyến mãi', to: '/admin/promotions' },
        { label: 'Chỉnh sửa khuyến mãi' },
      ]}
    >
      <main className="flex-1 overflow-y-auto px-6 py-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Chỉnh sửa khuyến mãi
              </h1>
              {!isLoadingPage && !loadError && (
                <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                  Đã dùng: {usageCount} đơn
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Cập nhật nội dung, mã giảm giá, mức ưu đãi hoặc thời gian áp dụng của chương trình.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/admin/promotions')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay lại danh sách</span>
          </button>
        </div>

        {isLoadingPage ? (
          <div className="mt-10 flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#E11D48]" />
            <span>Đang tải thông tin khuyến mãi...</span>
          </div>
        ) : loadError ? (
          <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
            <p className="text-sm font-semibold text-rose-700">{loadError}</p>
            <button
              type="button"
              onClick={() => navigate('/admin/promotions')}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Quay lại danh sách khuyến mãi</span>
            </button>
          </div>
        ) : (
          <>
            {generalError && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{generalError}</span>
              </div>
            )}

            <AdminPromotionForm
              form={form}
              imageFile={imageFile}
              imagePreview={imagePreview}
              fieldErrors={fieldErrors}
              isEdit
              isSubmitting={isSubmitting}
              submitLabel={isSubmitting ? 'Đang cập nhật...' : 'Lưu thay đổi'}
              onChange={handleChange}
              onSelectImage={handleSelectImage}
              onRemoveImage={handleRemoveImage}
              onToggleDay={handleToggleDay}
              onCancel={() => navigate('/admin/promotions')}
              onSubmit={handleSubmit}
            />
          </>
        )}
      </main>
    </AdminLayout>
  );
}
