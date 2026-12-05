import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Calendar, ChevronDown, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import EmployeeAdminShell from '../components/EmployeeAdminShell';
import EmployeeAvatarCard from '../components/EmployeeAvatarCard';
import { createEmployee, fetchActiveCinemas, getEmployeeErrorMessage } from '../api/adminEmployeeApi';
import {
  GENDER_OPTIONS,
  buildCreateEmployeeFormData,
  formatDateInputMask,
  formatIsoDateToDisplay,
  mapCreateEmployeeApiErrors,
  parseDisplayDateToIso,
  resolveSafeAvatarMimeType,
  validateAvatarFile,
  validateEmployeeField,
  validateEmployeeForm,
} from '../utils/employeeFormValidation';

const INITIAL_VALUES = {
  username: '',
  password: '',
  fullName: '',
  gender: '',
  dateOfBirth: '',
  citizenId: '',
  phoneNumber: '',
  email: '',
  address: '',
  cinemaId: '',
};

function FieldLabel({ htmlFor, label, required = false }) {
  return (
    <label
      htmlFor={htmlFor}
      className="flex items-center gap-[3px] text-[12px] font-medium leading-normal text-[#111827]"
    >
      <span>{label}</span>
      {required && <span className="text-[#dc2626]">*</span>}
    </label>
  );
}

function FieldError({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-center gap-[5px] text-[11px] font-normal leading-normal text-[#dc2626]">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

/**
 * Trang ADMIN: Thêm nhân viên mới (tạo tài khoản mới hoàn toàn với role NHAN_VIEN).
 * Khác với luồng chuyển đổi khách hàng tại AdminCustomerPromotePage.
 */
export default function AdminEmployeeCreatePage() {
  const navigate = useNavigate();
  const datePickerRef = useRef(null);
  // Khóa chống bấm submit nhiều lần liên tiếp trong lúc chờ API phản hồi
  const submitLockRef = useRef(false);

  const [values, setValues] = useState(INITIAL_VALUES);
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [cinemas, setCinemas] = useState([]);
  const [isCinemasLoading, setIsCinemasLoading] = useState(true);
  const [cinemasError, setCinemasError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Thông báo phụ khi admin bấm vào công cụ chưa phát triển trên thanh header/sidebar
  const [toastMessage, setToastMessage] = useState('');

  // Tải danh sách rạp đang hoạt động khi mở trang
  useEffect(() => {
    let active = true;
    async function loadCinemas() {
      setIsCinemasLoading(true);
      setCinemasError('');
      try {
        const list = await fetchActiveCinemas();
        if (active) setCinemas(list);
      } catch (error) {
        if (active) {
          setCinemasError(await getEmployeeErrorMessage(error));
        }
      } finally {
        if (active) setIsCinemasLoading(false);
      }
    }
    loadCinemas();
    return () => {
      active = false;
    };
  }, []);

  // Thu hồi object URL xem trước ảnh khi đổi ảnh mới hoặc rời trang để tránh rò rỉ bộ nhớ
  useEffect(() => () => {
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
  }, [avatarPreviewUrl]);

  // Cập nhật giá trị ô nhập (tự format dd/mm/yyyy cho ngày sinh) và xóa lỗi cũ của trường đó
  const handleFieldChange = (field, nextValue) => {
    const formattedValue = field === 'dateOfBirth' ? formatDateInputMask(nextValue) : nextValue;
    setValues((prev) => ({ ...prev, [field]: formattedValue }));
    setGeneralError('');
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
  };

  // Kiểm tra nhanh từng trường khi người dùng rời khỏi ô nhập (onBlur)
  const handleFieldBlur = (field, rawValue) => {
    const valueToValidate = rawValue !== undefined ? rawValue : values[field];
    const message = validateEmployeeField(field, valueToValidate);
    setFieldErrors((prev) => {
      if (!message) {
        if (!prev[field]) return prev;
        const copy = { ...prev };
        delete copy[field];
        return copy;
      }
      return { ...prev, [field]: message };
    });
  };

  const handleDatePickerChange = (event) => {
    const displayValue = formatIsoDateToDisplay(event.target.value);
    if (!displayValue) return;
    setValues((prev) => ({ ...prev, dateOfBirth: displayValue }));
    setGeneralError('');
    setFieldErrors((prev) => {
      if (!prev.dateOfBirth) return prev;
      const copy = { ...prev };
      delete copy.dateOfBirth;
      return copy;
    });
  };

  const handleOpenDatePicker = () => {
    if (isSubmitting || !datePickerRef.current) return;
    if (typeof datePickerRef.current.showPicker === 'function') {
      datePickerRef.current.showPicker();
    } else {
      datePickerRef.current.click();
    }
  };

  // Kiểm tra file ảnh hợp lệ (JPG/PNG/WEBP ≤ 5 MB) và tạo preview local
  const handleSelectAvatar = (file) => {
    const validationError = validateAvatarFile(file);
    if (validationError) {
      setFieldErrors((prev) => ({ ...prev, avatar: validationError }));
      return;
    }

    const safeBlob = new Blob([file], { type: resolveSafeAvatarMimeType(file) });
    const nextUrl = URL.createObjectURL(safeBlob);
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    setAvatarFile(file);
    setAvatarPreviewUrl(nextUrl);
    setGeneralError('');
    setFieldErrors((prev) => {
      if (!prev.avatar) return prev;
      const copy = { ...prev };
      delete copy.avatar;
      return copy;
    });
  };

  const handleRemoveAvatar = () => {
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    setAvatarFile(null);
    setAvatarPreviewUrl('');
    setFieldErrors((prev) => {
      if (!prev.avatar) return prev;
      const copy = { ...prev };
      delete copy.avatar;
      return copy;
    });
  };

  // Validate toàn bộ form, đóng gói FormData và gọi POST /api/v1/admin/employees
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitLockRef.current || isSubmitting) return;

    const errors = validateEmployeeForm(values, avatarFile);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setGeneralError('Vui lòng kiểm tra và hoàn thiện các trường bắt buộc trước khi lưu.');
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    setGeneralError('');
    setFieldErrors({});

    try {
      const formData = buildCreateEmployeeFormData(values, avatarFile);
      const created = await createEmployee(formData);
      const createdName = created?.fullName || values.fullName.trim();
      const createdUsername = created?.username || values.username.trim();
      navigate('/admin/employees', {
        replace: true,
        state: {
          successMessage: `Thêm nhân viên ${createdName} (${createdUsername}) thành công.`,
          createdEmployeeId: created?.id ?? null,
        },
      });
    } catch (error) {
      const mapped = mapCreateEmployeeApiErrors(error);
      setFieldErrors(mapped.fieldErrors);
      setGeneralError(mapped.formError);
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const inputBaseClass = (hasError, isPlaceholder = false) =>
    `h-[40px] w-full rounded-[8px] bg-white px-[12px] text-[13px] ${
      isPlaceholder ? 'text-[#9ca3af]' : 'text-[#111827]'
    } outline-none placeholder:text-[#9ca3af] transition ${
      hasError
        ? 'border-[1.5px] border-[#dc2626] focus:border-[#dc2626]'
        : 'border border-[#d9d9d9] focus:border-[#dc2626]'
    } disabled:bg-[#f9fafb] disabled:text-[#6b7280]`;

  const isoDateForPicker = parseDisplayDateToIso(values.dateOfBirth) || '';

  return (
    <EmployeeAdminShell
      breadcrumbCurrent="Thêm nhân viên"
      breadcrumbParentTo="/admin/employees"
      sidebarWidthClass="w-[208px]"
      headerHeightClass="h-[72px]"
      activeNavBgClass="bg-[#dc2626]"
      bodyBgClass="bg-[#f6f7f9]"
      onToast={(_, message) => setToastMessage(message)}
    >
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-white px-4 pb-[32px] pt-[28px] sm:px-6 lg:px-[32px]">
        <div className="flex w-full max-w-[1168px] flex-col gap-[24px]">
          <div className="flex flex-col gap-[4px]">
            <h1 className="text-[22px] font-semibold leading-normal text-[#111827]">
              Thêm nhân viên mới
            </h1>
            <p className="text-[13px] font-normal leading-normal text-[#6b7280]">
              Tạo tài khoản và hồ sơ nhân viên rạp chiếu phim.
            </p>
          </div>

          {toastMessage && (
            <div className="flex items-center justify-between rounded-[8px] border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-[12px] font-medium text-sky-800">
              <span>{toastMessage}</span>
              <button
                type="button"
                onClick={() => setToastMessage('')}
                className="ml-3 text-sky-700 hover:underline"
              >
                Đóng
              </button>
            </div>
          )}

          {generalError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[13px] font-medium text-[#b91c1c]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{generalError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-[24px]">
            <div className="flex flex-col items-start gap-[24px] lg:flex-row">
              {/* Cột trái: 300px */}
              <div className="flex w-full shrink-0 flex-col gap-[20px] lg:w-[300px]">
                <EmployeeAvatarCard
                  avatarFile={avatarFile}
                  previewUrl={avatarPreviewUrl}
                  error={fieldErrors.avatar}
                  isUploading={isSubmitting && Boolean(avatarFile)}
                  disabled={isSubmitting}
                  onSelectFile={handleSelectAvatar}
                  onRemoveFile={handleRemoveAvatar}
                />

                <section className="flex w-full flex-col gap-[16px] rounded-[12px] border border-[#e5e7eb] bg-white px-[24px] py-[20px]">
                  <h2 className="text-[15px] font-semibold leading-normal text-[#111827]">
                    Phân quyền &amp; Trạng thái
                  </h2>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-normal text-[#6b7280]">
                      Vai trò mặc định
                    </span>
                    <span className="inline-flex items-center rounded-full bg-[#eff6ff] px-[10px] py-[4px] text-[11px] font-semibold text-[#1d4ed8]">
                      Nhân viên (STAFF)
                    </span>
                  </div>
                  <p className="text-[11px] font-normal leading-[1.45] text-[#6b7280]">
                    Tài khoản nhân viên được gán quyền NHAN_VIEN ở backend và bắt buộc gắn một rạp làm việc.
                  </p>
                </section>
              </div>

              {/* Cột phải: 844px ở viewport 1440px */}
              <div className="flex w-full min-w-0 flex-1 flex-col gap-[20px]">
                {/* Thông tin tài khoản */}
                <section className="flex w-full flex-col gap-[16px] rounded-[12px] border border-[#e5e7eb] bg-white px-[24px] py-[20px]">
                  <div className="flex flex-col gap-[4px]">
                    <h2 className="text-[15px] font-semibold leading-normal text-[#111827]">
                      Thông tin tài khoản
                    </h2>
                    <p className="text-[12px] font-normal leading-normal text-[#6b7280]">
                      Các trường có dấu * là bắt buộc.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-[16px] md:grid-cols-2">
                    <div className="flex flex-col gap-[6px]">
                      <FieldLabel htmlFor="employee-username" label="Username" required />
                      <input
                        id="employee-username"
                        name="username"
                        type="text"
                        autoComplete="off"
                        value={values.username}
                        onChange={(e) => handleFieldChange('username', e.target.value)}
                        onBlur={(e) => handleFieldBlur('username', e.target.value)}
                        placeholder="VD: nv_nguyenvana"
                        disabled={isSubmitting}
                        aria-invalid={Boolean(fieldErrors.username)}
                        className={inputBaseClass(Boolean(fieldErrors.username))}
                      />
                      {fieldErrors.username ? (
                        <FieldError message={fieldErrors.username} />
                      ) : (
                        <p className="text-[11px] leading-normal text-[#6b7280]">
                          3–30 ký tự chữ, số hoặc dấu gạch dưới
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col gap-[6px]">
                      <FieldLabel htmlFor="employee-password" label="Mật khẩu khởi tạo" required />
                      <div className="relative">
                        <input
                          id="employee-password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={values.password}
                          onChange={(e) => handleFieldChange('password', e.target.value)}
                          onBlur={(e) => handleFieldBlur('password', e.target.value)}
                          placeholder="Nhập mật khẩu khởi tạo"
                          disabled={isSubmitting}
                          aria-invalid={Boolean(fieldErrors.password)}
                          className={`${inputBaseClass(Boolean(fieldErrors.password))} pr-10`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7280] hover:text-[#111827]"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {fieldErrors.password ? (
                        <FieldError message={fieldErrors.password} />
                      ) : (
                        <p className="text-[11px] leading-normal text-[#6b7280]">
                          Tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và số
                        </p>
                      )}
                    </div>
                  </div>
                </section>

                {/* Thông tin cá nhân & Liên hệ */}
                <section className="flex w-full flex-col gap-[16px] rounded-[12px] border border-[#e5e7eb] bg-white px-[24px] py-[20px]">
                  <div className="flex flex-col gap-[4px]">
                    <h2 className="text-[15px] font-semibold leading-normal text-[#111827]">
                      Thông tin cá nhân &amp; Liên hệ
                    </h2>
                    <p className="text-[12px] font-normal leading-normal text-[#6b7280]">
                      Dùng thông tin định danh và liên hệ nội bộ của nhân viên.
                    </p>
                  </div>

                  <div className="flex flex-col gap-[6px]">
                    <FieldLabel htmlFor="employee-fullName" label="Họ và tên" required />
                    <input
                      id="employee-fullName"
                      name="fullName"
                      type="text"
                      value={values.fullName}
                      onChange={(e) => handleFieldChange('fullName', e.target.value)}
                      onBlur={(e) => handleFieldBlur('fullName', e.target.value)}
                      placeholder="VD: Nguyễn Văn An"
                      disabled={isSubmitting}
                      aria-invalid={Boolean(fieldErrors.fullName)}
                      className={inputBaseClass(Boolean(fieldErrors.fullName))}
                    />
                    <FieldError message={fieldErrors.fullName} />
                  </div>

                  <div className="grid grid-cols-1 gap-[16px] md:grid-cols-2">
                    <div className="flex flex-col gap-[6px]">
                      <FieldLabel htmlFor="employee-gender" label="Giới tính" required />
                      <div className="relative">
                        <select
                          id="employee-gender"
                          name="gender"
                          value={values.gender}
                          onChange={(e) => handleFieldChange('gender', e.target.value)}
                          onBlur={(e) => handleFieldBlur('gender', e.target.value)}
                          disabled={isSubmitting}
                          aria-invalid={Boolean(fieldErrors.gender)}
                          className={`${inputBaseClass(Boolean(fieldErrors.gender), !values.gender)} appearance-none pr-9`}
                        >
                          <option value="">Chọn giới tính</option>
                          {GENDER_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value} className="text-[#111827]">
                              {option.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7280]" />
                      </div>
                      <FieldError message={fieldErrors.gender} />
                    </div>

                    <div className="flex flex-col gap-[6px]">
                      <FieldLabel htmlFor="employee-dob" label="Ngày sinh" required />
                      <div className="relative">
                        <input
                          id="employee-dob"
                          name="dateOfBirth"
                          type="text"
                          inputMode="numeric"
                          value={values.dateOfBirth}
                          onChange={(e) => handleFieldChange('dateOfBirth', e.target.value)}
                          onBlur={(e) => handleFieldBlur('dateOfBirth', e.target.value)}
                          placeholder="dd/mm/yyyy"
                          disabled={isSubmitting}
                          aria-invalid={Boolean(fieldErrors.dateOfBirth)}
                          className={`${inputBaseClass(Boolean(fieldErrors.dateOfBirth))} pr-9`}
                        />
                        <input
                          ref={datePickerRef}
                          type="date"
                          tabIndex={-1}
                          aria-hidden="true"
                          value={isoDateForPicker}
                          onChange={handleDatePickerChange}
                          className="pointer-events-none absolute right-0 top-0 h-full w-8 opacity-0"
                        />
                        <button
                          type="button"
                          onClick={handleOpenDatePicker}
                          disabled={isSubmitting}
                          aria-label="Chọn ngày sinh từ lịch"
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7280] hover:text-[#111827]"
                        >
                          <Calendar className="h-4 w-4" />
                        </button>
                      </div>
                      <FieldError message={fieldErrors.dateOfBirth} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-[16px] md:grid-cols-2">
                    <div className="flex flex-col gap-[6px]">
                      <FieldLabel htmlFor="employee-citizenId" label="Số CCCD" required />
                      <input
                        id="employee-citizenId"
                        name="citizenId"
                        type="text"
                        inputMode="numeric"
                        maxLength={12}
                        value={values.citizenId}
                        onChange={(e) => handleFieldChange('citizenId', e.target.value)}
                        onBlur={(e) => handleFieldBlur('citizenId', e.target.value)}
                        placeholder="Nhập đúng 12 chữ số"
                        disabled={isSubmitting}
                        aria-invalid={Boolean(fieldErrors.citizenId)}
                        className={inputBaseClass(Boolean(fieldErrors.citizenId))}
                      />
                      <FieldError message={fieldErrors.citizenId} />
                    </div>

                    <div className="flex flex-col gap-[6px]">
                      <FieldLabel htmlFor="employee-phoneNumber" label="Số điện thoại" required />
                      <input
                        id="employee-phoneNumber"
                        name="phoneNumber"
                        type="tel"
                        value={values.phoneNumber}
                        onChange={(e) => handleFieldChange('phoneNumber', e.target.value)}
                        onBlur={(e) => handleFieldBlur('phoneNumber', e.target.value)}
                        placeholder="VD: 0905123456 hoặc +84905123456"
                        disabled={isSubmitting}
                        aria-invalid={Boolean(fieldErrors.phoneNumber)}
                        className={inputBaseClass(Boolean(fieldErrors.phoneNumber))}
                      />
                      <FieldError message={fieldErrors.phoneNumber} />
                    </div>
                  </div>

                  <div className="flex flex-col gap-[6px]">
                    <FieldLabel htmlFor="employee-email" label="Email nội bộ" required />
                    <input
                      id="employee-email"
                      name="email"
                      type="email"
                      value={values.email}
                      onChange={(e) => handleFieldChange('email', e.target.value)}
                      onBlur={(e) => handleFieldBlur('email', e.target.value)}
                      placeholder="VD: an.nguyen@galaxycinema.vn"
                      disabled={isSubmitting}
                      aria-invalid={Boolean(fieldErrors.email)}
                      className={inputBaseClass(Boolean(fieldErrors.email))}
                    />
                    <FieldError message={fieldErrors.email} />
                  </div>

                  <div className="flex flex-col gap-[6px]">
                    <FieldLabel htmlFor="employee-address" label="Địa chỉ" />
                    <input
                      id="employee-address"
                      name="address"
                      type="text"
                      value={values.address}
                      onChange={(e) => handleFieldChange('address', e.target.value)}
                      onBlur={(e) => handleFieldBlur('address', e.target.value)}
                      placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành"
                      disabled={isSubmitting}
                      aria-invalid={Boolean(fieldErrors.address)}
                      className={inputBaseClass(Boolean(fieldErrors.address))}
                    />
                    <FieldError message={fieldErrors.address} />
                  </div>
                </section>

                {/* Phân công rạp làm việc */}
                <section className="flex w-full flex-col gap-[16px] rounded-[12px] border border-[#e5e7eb] bg-white px-[24px] py-[20px]">
                  <div className="flex flex-col gap-[4px]">
                    <h2 className="text-[15px] font-semibold leading-normal text-[#111827]">
                      Phân công rạp làm việc
                    </h2>
                    <p className="text-[12px] font-normal leading-normal text-[#6b7280]">
                      Nhân viên bắt buộc thuộc về một rạp đang hoạt động.
                    </p>
                  </div>

                  <div className="flex flex-col gap-[6px]">
                    <FieldLabel htmlFor="employee-cinemaId" label="Rạp làm việc" required />
                    <div className="relative">
                      <select
                        id="employee-cinemaId"
                        name="cinemaId"
                        value={values.cinemaId}
                        onChange={(e) => handleFieldChange('cinemaId', e.target.value)}
                        onBlur={(e) => handleFieldBlur('cinemaId', e.target.value)}
                        disabled={isSubmitting || isCinemasLoading}
                        aria-invalid={Boolean(fieldErrors.cinemaId)}
                        className={`${inputBaseClass(Boolean(fieldErrors.cinemaId), !values.cinemaId)} appearance-none pr-9`}
                      >
                        <option value="">
                          {isCinemasLoading ? 'Đang tải danh sách rạp...' : 'Chọn rạp làm việc'}
                        </option>
                        {cinemas.map((cinema) => (
                          <option key={cinema.id} value={String(cinema.id)} className="text-[#111827]">
                            {cinema.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7280]" />
                    </div>
                    <FieldError message={fieldErrors.cinemaId || cinemasError} />
                  </div>
                </section>
              </div>
            </div>

            {/* Thao tác dưới form */}
            <div className="flex w-full items-center justify-end gap-[12px]">
              <button
                type="button"
                onClick={() => navigate('/admin/employees')}
                disabled={isSubmitting}
                className="inline-flex cursor-pointer items-center justify-center rounded-[8px] border border-[#d9d9d9] bg-white px-[16px] py-[9px] text-[13px] font-medium leading-normal text-[#111827] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[8px] border border-[#dc2626] bg-[#dc2626] px-[16px] py-[9px] text-[13px] font-medium leading-normal text-white transition hover:bg-[#b91c1c] disabled:cursor-not-allowed disabled:border-[#f87171] disabled:bg-[#f87171]"
              >
                {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isSubmitting ? 'Đang lưu...' : 'Thêm nhân viên'}</span>
              </button>
            </div>
          </form>
        </div>
      </main>
    </EmployeeAdminShell>
  );
}
