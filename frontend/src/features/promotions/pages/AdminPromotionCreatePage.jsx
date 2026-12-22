import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import { errorMessage } from '@/services/apiClient';
import { adminPromotionApi } from '../api/adminPromotionApi';
import AdminPromotionForm from '../components/AdminPromotionForm';
import {
  extractPromotionFieldErrors,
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
 * Trang Thêm mới chương trình khuyến mãi / mã giảm giá (Task 6.15.2).
 */
export default function AdminPromotionCreatePage() {
  const navigate = useNavigate();
  const submitLockRef = useRef(false);

  const [form, setForm] = useState(INITIAL_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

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

    const errors = validatePromotionForm(form, { imageFile, requireImage: true });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setGeneralError('Vui lòng kiểm tra lại các trường thông tin được đánh dấu.');
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    setGeneralError('');
    try {
      const created = await adminPromotionApi.createPromotion(form, imageFile);
      navigate('/admin/promotions', {
        replace: true,
        state: {
          toast: {
            type: 'success',
            title: `Đã thêm khuyến mãi "${created?.title ?? form.title}"`,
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
        { label: 'Thêm mới khuyến mãi' },
      ]}
    >
      <main className="flex-1 overflow-y-auto px-6 py-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Thêm mới khuyến mãi
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Thiết lập chương trình ưu đãi hoặc mã giảm giá mới cho khách hàng trên toàn hệ thống.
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
          isEdit={false}
          isSubmitting={isSubmitting}
          submitLabel={isSubmitting ? 'Đang lưu...' : 'Thêm mới khuyến mãi'}
          onChange={handleChange}
          onSelectImage={handleSelectImage}
          onRemoveImage={handleRemoveImage}
          onToggleDay={handleToggleDay}
          onCancel={() => navigate('/admin/promotions')}
          onSubmit={handleSubmit}
        />
      </main>
    </AdminLayout>
  );
}
