import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import EmployeeAdminShell from '../components/EmployeeAdminShell';
import EmployeeAvatarCard from '../components/EmployeeAvatarCard';
import {
  fetchActiveCinemas,
  fetchAdminEmployeeForEdit,
  getEmployeeErrorMessage,
  resetAdminEmployeePassword,
  updateAdminEmployee,
} from '../api/adminEmployeeApi';
import {
  buildUpdateEmployeeRequest,
  createInitialEditFormValues,
  mapResetPasswordApiErrors,
  mapUpdateEmployeeApiErrors,
  validateEmployeeEditForm,
  validateResetPasswordForm,
} from '../utils/employeeEditForm';
import {
  GENDER_OPTIONS,
  formatDateInputMask,
  formatIsoDateToDisplay,
  parseDisplayDateToIso,
  resolveSafeAvatarMimeType,
  validateAvatarFile,
  validateEmployeeField,
} from '../utils/employeeFormValidation';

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
    <p role="alert" className="flex items-center gap-[5px] text-[12px] font-normal leading-normal text-[#dc2626]">
      <AlertCircle className="h-[13px] w-[13px] shrink-0" />
      <span>{message}</span>
    </p>
  );
}

/**
 * Trang ADMIN: Chỉnh sửa hồ sơ nhân viên.
 */
export default function AdminEmployeeEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const datePickerRef = useRef(null);
  const submitLockRef = useRef(false);
  const passwordSubmitLockRef = useRef(false);

  const [employeeState, setEmployeeState] = useState({
    loadedId: null,
    employee: null,
    error: null,
  });
  const [retryTick, setRetryTick] = useState(0);

  const [cinemasState, setCinemasState] = useState({
    list: [],
    loadedTick: -1,
    error: '',
  });
  const [cinemasRetryTick, setCinemasRetryTick] = useState(0);

  const [values, setValues] = useState({});
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordFieldErrors, setPasswordFieldErrors] = useState({});
  const [passwordFormError, setPasswordFormError] = useState('');
  const [passwordSuccessMessage, setPasswordSuccessMessage] = useState('');
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  // Tải thông tin nhân viên theo :id (tự reset khi :id đổi hoặc nhấn Thử lại)
  useEffect(() => {
    if (!id) return undefined;
    let active = true;

    fetchAdminEmployeeForEdit(id)
      .then((data) => {
        if (!active) return;
        setEmployeeState({ loadedId: id, employee: data, error: null });
        setValues(createInitialEditFormValues(data));
        setAvatarFile(null);
        setAvatarPreviewUrl((prevUrl) => {
          if (prevUrl) URL.revokeObjectURL(prevUrl);
          return '';
        });
        setFieldErrors({});
        setGeneralError('');
        setNewPassword('');
        setConfirmPassword('');
        setShowNewPassword(false);
        setShowConfirmPassword(false);
        setPasswordFieldErrors({});
        setPasswordFormError('');
        setPasswordSuccessMessage('');
      })
      .catch(async (error) => {
        if (!active) return;
        const status = error?.response?.status;
        const errorCode = error?.response?.data?.errorCode || error?.response?.data?.code;
        const isNotFound = status === 404 || errorCode === 'EMPLOYEE_NOT_FOUND';
        const message = await getEmployeeErrorMessage(error);
        if (!active) return;
        setEmployeeState({
          loadedId: id,
          employee: null,
          error: { isNotFound, message },
        });
      });

    return () => {
      active = false;
    };
  }, [id, retryTick]);

  // Tải song song danh sách rạp đang hoạt động (lỗi tải rạp không chặn hiển thị hồ sơ nhân viên)
  useEffect(() => {
    let active = true;

    fetchActiveCinemas()
      .then((list) => {
        if (!active) return;
        setCinemasState({ list, loadedTick: cinemasRetryTick, error: '' });
      })
      .catch(async (error) => {
        if (!active) return;
        const message = await getEmployeeErrorMessage(error);
        if (!active) return;
        setCinemasState((prev) => ({
          list: prev.list,
          loadedTick: cinemasRetryTick,
          error: message,
        }));
      });

    return () => {
      active = false;
    };
  }, [cinemasRetryTick]);

  // Thu hồi object URL xem trước ảnh khi đổi ảnh hoặc rời trang để tránh rò rỉ bộ nhớ
  useEffect(() => () => {
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
  }, [avatarPreviewUrl]);

  const isLoadingEmployee = Boolean(id) && employeeState.loadedId !== id;
  const employee = employeeState.loadedId === id ? employeeState.employee : null;
  const loadError = !id
    ? { isNotFound: true, message: 'Không tìm thấy mã nhân viên hợp lệ trên đường dẫn.' }
    : employeeState.loadedId === id
      ? employeeState.error
      : null;

  const isCinemasLoading = cinemasState.loadedTick !== cinemasRetryTick;
  const cinemas = cinemasState.list;
  const cinemasError = cinemasState.error;

  const isEmployeeInactive = Boolean(employee) && employee.status !== 1;
  const isFormDisabled = isSubmitting || isEmployeeInactive;
  const isResetFormDisabled = isResettingPassword || isSubmitting || isEmployeeInactive;

  const handleRetryEmployee = () => {
    setEmployeeState({ loadedId: null, employee: null, error: null });
    setRetryTick((tick) => tick + 1);
  };

  const handleRetryCinemas = () => {
    setCinemasState((prev) => ({ ...prev, error: '' }));
    setCinemasRetryTick((tick) => tick + 1);
  };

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
    if (isFormDisabled || !datePickerRef.current) return;
    if (typeof datePickerRef.current.showPicker === 'function') {
      datePickerRef.current.showPicker();
    } else {
      datePickerRef.current.click();
    }
  };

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

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitLockRef.current || isSubmitting || isEmployeeInactive || !employee) return;

    const errors = validateEmployeeEditForm(values, avatarFile);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setGeneralError('');
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    setGeneralError('');
    setFieldErrors({});

    try {
      const request = buildUpdateEmployeeRequest(employee, values, avatarFile);
      const requestPayload = request && 'payload' in request ? request.payload : request;
      const updated = await updateAdminEmployee(id, requestPayload);
      const updatedName = updated?.fullName || String(values.fullName ?? '').trim() || employee.fullName || '';
      const updatedUsername = updated?.username || employee.username || '';
      navigate('/admin/employees', {
        replace: true,
        state: {
          successMessage: `Cập nhật hồ sơ nhân viên ${updatedName} (${updatedUsername}) thành công.`,
          updatedEmployee: updated,
        },
      });
    } catch (error) {
      const mapped = mapUpdateEmployeeApiErrors(error);
      setFieldErrors(mapped?.fieldErrors || {});
      setGeneralError(mapped?.formError || '');
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handlePasswordFieldChange = (field, nextValue) => {
    if (field === 'newPassword') {
      setNewPassword(nextValue);
    } else {
      setConfirmPassword(nextValue);
    }
    setPasswordFormError('');
    setPasswordSuccessMessage('');
    setPasswordFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
  };

  const handlePasswordFieldBlur = (field, rawValue) => {
    const nextNew = field === 'newPassword' ? rawValue : newPassword;
    const nextConfirm = field === 'confirmPassword' ? rawValue : confirmPassword;
    const errors = validateResetPasswordForm({
      newPassword: nextNew,
      confirmPassword: nextConfirm,
    });

    setPasswordFieldErrors((prev) => {
      const nextErrors = { ...prev };
      if (errors[field]) {
        nextErrors[field] = errors[field];
      } else {
        delete nextErrors[field];
      }
      if (field === 'newPassword' && (nextConfirm || prev.confirmPassword)) {
        if (errors.confirmPassword) {
          nextErrors.confirmPassword = errors.confirmPassword;
        } else {
          delete nextErrors.confirmPassword;
        }
      }
      return nextErrors;
    });
  };

  const handleResetPasswordSubmit = async (event) => {
    event.preventDefault();
    if (
      passwordSubmitLockRef.current
      || isResettingPassword
      || isSubmitting
      || isEmployeeInactive
      || !employee
    ) {
      return;
    }

    const errors = validateResetPasswordForm({ newPassword, confirmPassword });
    if (Object.keys(errors).length > 0) {
      setPasswordFieldErrors(errors);
      setPasswordFormError('');
      setPasswordSuccessMessage('');
      return;
    }

    passwordSubmitLockRef.current = true;
    setIsResettingPassword(true);
    setPasswordFieldErrors({});
    setPasswordFormError('');
    setPasswordSuccessMessage('');

    try {
      await resetAdminEmployeePassword(id, { newPassword, confirmPassword });
      const targetName = employee.fullName || employeeCodeLabel;
      const targetUsername = employee.username ? ` (${employee.username})` : '';
      setNewPassword('');
      setConfirmPassword('');
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      setPasswordSuccessMessage(
        `Đặt lại mật khẩu cho nhân viên ${targetName}${targetUsername} thành công.`,
      );
    } catch (error) {
      const mapped = mapResetPasswordApiErrors(error);
      setPasswordFieldErrors(mapped?.fieldErrors || {});
      setPasswordFormError(mapped?.formError || '');
    } finally {
      passwordSubmitLockRef.current = false;
      setIsResettingPassword(false);
    }
  };

  const inputBaseClass = (hasError, isPlaceholder = false) =>
    `h-[40px] w-full rounded-[8px] bg-white px-[12px] text-[13px] ${
      isPlaceholder ? 'text-[#9ca3af]' : 'text-[#111827]'
    } outline-none placeholder:text-[#9ca3af] transition ${
      hasError
        ? 'border-[1.5px] border-[#dc2626] focus:border-[#dc2626]'
        : 'border border-[#d9d9d9] focus:border-[#dc2626]'
    } disabled:cursor-not-allowed disabled:bg-[#f9fafb] disabled:text-[#6b7280]`;

  const isoDateForPicker = parseDisplayDateToIso(values.dateOfBirth) || '';
  const hasCurrentCinemaInActiveList =
    employee?.cinemaId != null
    && employee.cinemaId !== ''
    && cinemas.some((cinema) => String(cinema.id) === String(employee.cinemaId));
  const shouldIncludeInactiveCinemaOption =
    employee?.cinemaId != null && employee.cinemaId !== '' && !hasCurrentCinemaInActiveList;

  const employeeCodeLabel = employee
    ? employee.employeeCode || `NV${String(employee.id).padStart(7, '0')}`
    : '';

  return (
    <EmployeeAdminShell
      breadcrumbCurrent="Chỉnh sửa nhân viên"
      breadcrumbParentTo="/admin/employees"
      sidebarWidthClass="w-[208px]"
      headerHeightClass="h-[72px]"
      activeNavBgClass="bg-[#dc2626]"
      bodyBgClass="bg-[#f6f7f9]"
      onToast={(_, message) => setToastMessage(message)}
    >
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-white px-4 pb-[32px] pt-[28px] sm:px-6 lg:px-[32px]">
        <div className="flex w-full max-w-[1168px] flex-col gap-[24px]">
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

          {isLoadingEmployee ? (
            <div
              role="status"
              className="flex min-h-[320px] w-full flex-col items-center justify-center gap-3 rounded-[12px] border border-[#e5e7eb] bg-white px-6 py-12 text-center"
            >
              <Loader2 className="h-7 w-7 animate-spin text-[#dc2626]" />
              <p className="text-[14px] font-medium text-[#4b5563]">
                Đang tải hồ sơ nhân viên...
              </p>
            </div>
          ) : loadError ? (
            <section
              role="alert"
              className="flex flex-col gap-4 rounded-[12px] border border-[#fecaca] bg-[#fef2f2]/50 px-6 py-6"
            >
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#fee2e2] text-[#dc2626]">
                  <AlertCircle className="h-5 w-5" />
                </span>
                <div className="flex flex-col gap-1">
                  <h1 className="text-[18px] font-semibold text-[#111827]">
                    {loadError.isNotFound ? 'Không tìm thấy nhân viên' : 'Không thể tải hồ sơ nhân viên'}
                  </h1>
                  <p className="text-[13px] text-[#4b5563]">
                    {loadError.message || 'Đã có lỗi xảy ra khi tải thông tin nhân viên.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-[12px]">
                <button
                  type="button"
                  onClick={() => navigate('/admin/employees')}
                  className="inline-flex cursor-pointer items-center justify-center rounded-[8px] border border-[#d9d9d9] bg-white px-[16px] py-[9px] text-[13px] font-medium text-[#111827] transition hover:bg-slate-50"
                >
                  Quay lại danh sách
                </button>
                {!loadError.isNotFound && (
                  <button
                    type="button"
                    onClick={handleRetryEmployee}
                    className="inline-flex cursor-pointer items-center justify-center rounded-[8px] border border-[#dc2626] bg-[#dc2626] px-[16px] py-[9px] text-[13px] font-medium text-white transition hover:bg-[#b91c1c]"
                  >
                    Thử lại
                  </button>
                )}
              </div>
            </section>
          ) : employee ? (
            <>
              <div className="flex flex-col gap-[4px]">
                <h1 className="text-[22px] font-semibold leading-normal text-[#111827]">
                  Chỉnh sửa hồ sơ nhân viên
                </h1>
                <p className="text-[13px] font-normal leading-normal text-[#6b7280]">
                  {`Cập nhật thông tin cá nhân, rạp làm việc và ảnh đại diện cho ${employeeCodeLabel}.`}
                </p>
              </div>

              {isEmployeeInactive && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[10px] border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-[13px] font-medium text-[#92400e]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#d97706]" />
                  <span>
                    Tài khoản nhân viên này đã ngừng hoạt động (vô hiệu hóa). Không thể cập nhật hồ sơ.
                  </span>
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
                      existingAvatarUrl={employee.avatarUrl || ''}
                      existingAvatarStatusText={
                        employee.avatarSource === 'UPLOAD'
                          ? 'Đã tải ảnh lên Cloudinary'
                          : employee.avatarSource === 'GOOGLE'
                            ? 'Ảnh đại diện từ Google'
                            : 'Ảnh đại diện hiện tại'
                      }
                      canRemoveSavedAvatar={false}
                      error={fieldErrors.avatar}
                      isUploading={isSubmitting && Boolean(avatarFile)}
                      disabled={isFormDisabled}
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
                          {`Nhân viên (${employee.roleCode || 'STAFF'})`}
                        </span>
                      </div>
                      <p className="text-[11px] font-normal leading-[1.45] text-[#6b7280]">
                        Tài khoản nhân viên được gán quyền NHAN_VIEN ở backend và bắt buộc gắn một rạp làm việc.
                      </p>
                    </section>
                  </div>

                  {/* Cột phải */}
                  <div className="flex w-full min-w-0 flex-1 flex-col gap-[20px]">
                    {/* Thông tin tài khoản */}
                    <section className="flex w-full flex-col gap-[16px] rounded-[12px] border border-[#e5e7eb] bg-white px-[24px] py-[20px]">
                      <div className="flex flex-col gap-[4px]">
                        <h2 className="text-[15px] font-semibold leading-normal text-[#111827]">
                          Thông tin tài khoản
                        </h2>
                        <p className="text-[12px] font-normal leading-normal text-[#6b7280]">
                          Username cố định sau khi tạo; mật khẩu không hiển thị thô — cấp lại ở khối Đặt lại mật khẩu bên dưới.
                        </p>
                      </div>

                      <div className="flex flex-col gap-[6px]">
                        <FieldLabel htmlFor="employee-username" label="Username" />
                        <div className="relative">
                          <input
                            id="employee-username"
                            name="username"
                            type="text"
                            value={employee.username ?? ''}
                            readOnly
                            aria-readonly="true"
                            className="h-[40px] w-full cursor-not-allowed rounded-[8px] border border-[#d9d9d9] bg-[#f3f4f6] px-[12px] pr-10 text-[13px] font-medium text-[#111827] outline-none"
                          />
                          <Lock className="pointer-events-none absolute right-3 top-1/2 h-[14px] w-[14px] -translate-y-1/2 text-[#6b7280]" />
                        </div>
                        <p className="text-[11px] leading-normal text-[#6b7280]">
                          Không thể thay đổi username
                        </p>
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
                          value={values.fullName ?? ''}
                          onChange={(e) => handleFieldChange('fullName', e.target.value)}
                          onBlur={(e) => handleFieldBlur('fullName', e.target.value)}
                          placeholder="VD: Nguyễn Văn An"
                          disabled={isFormDisabled}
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
                              value={values.gender ?? ''}
                              onChange={(e) => handleFieldChange('gender', e.target.value)}
                              onBlur={(e) => handleFieldBlur('gender', e.target.value)}
                              disabled={isFormDisabled}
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
                              value={values.dateOfBirth ?? ''}
                              onChange={(e) => handleFieldChange('dateOfBirth', e.target.value)}
                              onBlur={(e) => handleFieldBlur('dateOfBirth', e.target.value)}
                              placeholder="dd/mm/yyyy"
                              disabled={isFormDisabled}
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
                              disabled={isFormDisabled}
                              aria-label="Chọn ngày sinh từ lịch"
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7280] hover:text-[#111827] disabled:cursor-not-allowed disabled:opacity-50"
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
                            value={values.citizenId ?? ''}
                            onChange={(e) => handleFieldChange('citizenId', e.target.value)}
                            onBlur={(e) => handleFieldBlur('citizenId', e.target.value)}
                            placeholder="Nhập đúng 12 chữ số"
                            disabled={isFormDisabled}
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
                            value={values.phoneNumber ?? ''}
                            onChange={(e) => handleFieldChange('phoneNumber', e.target.value)}
                            onBlur={(e) => handleFieldBlur('phoneNumber', e.target.value)}
                            placeholder="VD: 0905123456 hoặc +84905123456"
                            disabled={isFormDisabled}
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
                          value={values.email ?? ''}
                          onChange={(e) => handleFieldChange('email', e.target.value)}
                          onBlur={(e) => handleFieldBlur('email', e.target.value)}
                          placeholder="VD: an.nguyen@galaxycinema.vn"
                          disabled={isFormDisabled}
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
                          value={values.address ?? ''}
                          onChange={(e) => handleFieldChange('address', e.target.value)}
                          onBlur={(e) => handleFieldBlur('address', e.target.value)}
                          placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành"
                          disabled={isFormDisabled}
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
                            value={String(values.cinemaId ?? '')}
                            onChange={(e) => handleFieldChange('cinemaId', e.target.value)}
                            onBlur={(e) => handleFieldBlur('cinemaId', e.target.value)}
                            disabled={isFormDisabled || isCinemasLoading}
                            aria-invalid={Boolean(fieldErrors.cinemaId)}
                            className={`${inputBaseClass(Boolean(fieldErrors.cinemaId), !values.cinemaId)} appearance-none pr-9`}
                          >
                            <option value="">
                              {isCinemasLoading ? 'Đang tải danh sách rạp...' : 'Chọn rạp làm việc'}
                            </option>
                            {shouldIncludeInactiveCinemaOption && (
                              <option value={String(employee.cinemaId)} className="text-[#111827]">
                                {`${employee.cinemaName || 'Rạp hiện tại'} (Không còn hoạt động)`}
                              </option>
                            )}
                            {cinemas.map((cinema) => (
                              <option key={cinema.id} value={String(cinema.id)} className="text-[#111827]">
                                {cinema.name}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7280]" />
                        </div>
                        <FieldError message={fieldErrors.cinemaId} />
                        {cinemasError && (
                          <div role="alert" className="flex flex-wrap items-center gap-2 text-[12px] text-[#dc2626]">
                            <AlertCircle className="h-[13px] w-[13px] shrink-0" />
                            <span>{cinemasError}</span>
                            <button
                              type="button"
                              onClick={handleRetryCinemas}
                              disabled={isCinemasLoading || isSubmitting}
                              className="cursor-pointer font-medium underline hover:text-[#b91c1c] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              Thử lại
                            </button>
                          </div>
                        )}
                      </div>
                    </section>
                  </div>
                </div>

                {/* Hàng nút dưới form */}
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
                    disabled={isSubmitting || isEmployeeInactive}
                    className={`inline-flex items-center justify-center gap-2 rounded-[8px] border px-[16px] py-[9px] text-[13px] font-medium leading-normal text-white transition ${
                      isSubmitting
                        ? 'cursor-not-allowed border-[#ef8b8b] bg-[#ef8b8b]'
                        : isEmployeeInactive
                          ? 'cursor-not-allowed border-[#ef8b8b] bg-[#ef8b8b] opacity-75'
                          : 'cursor-pointer border-[#dc2626] bg-[#dc2626] hover:bg-[#b91c1c]'
                    }`}
                  >
                    {isSubmitting && <Loader2 className="h-[14px] w-[14px] animate-spin" />}
                    <span>{isSubmitting ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                  </button>
                </div>
              </form>

              {/* Khối Đặt lại mật khẩu riêng nằm ngoài <form> */}
              <section
                aria-labelledby="reset-password-heading"
                className="flex w-full flex-col gap-[16px] rounded-[12px] border border-[#e5e7eb] bg-white px-[24px] py-[20px]"
              >
                <h2
                  id="reset-password-heading"
                  className="text-[15px] font-semibold leading-normal text-[#111827]"
                >
                  Đặt lại mật khẩu
                </h2>

                <form onSubmit={handleResetPasswordSubmit} noValidate className="flex flex-col gap-[16px]">
                  {passwordSuccessMessage && (
                    <div
                      role="status"
                      className="flex items-start gap-2.5 rounded-[8px] border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] font-medium text-emerald-800"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{passwordSuccessMessage}</span>
                    </div>
                  )}

                  {passwordFormError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-[8px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-[13px] font-medium text-[#b91c1c]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{passwordFormError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-[16px] md:grid-cols-2">
                    <div className="flex flex-col gap-[6px]">
                      <FieldLabel htmlFor="employee-new-password" label="Mật khẩu mới" required />
                      <div className="relative">
                        <input
                          id="employee-new-password"
                          name="newPassword"
                          type={showNewPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => handlePasswordFieldChange('newPassword', e.target.value)}
                          onBlur={(e) => handlePasswordFieldBlur('newPassword', e.target.value)}
                          placeholder="Nhập mật khẩu mới (tối thiểu 8 ký tự)"
                          disabled={isResetFormDisabled}
                          aria-invalid={Boolean(passwordFieldErrors.newPassword)}
                          className={`${inputBaseClass(Boolean(passwordFieldErrors.newPassword))} pr-10`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          disabled={isResetFormDisabled}
                          aria-label={showNewPassword ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[#6b7280] hover:text-[#111827] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      <FieldError message={passwordFieldErrors.newPassword} />
                    </div>

                    <div className="flex flex-col gap-[6px]">
                      <FieldLabel htmlFor="employee-confirm-password" label="Xác nhận mật khẩu mới" required />
                      <div className="relative">
                        <input
                          id="employee-confirm-password"
                          name="confirmPassword"
                          type={showConfirmPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => handlePasswordFieldChange('confirmPassword', e.target.value)}
                          onBlur={(e) => handlePasswordFieldBlur('confirmPassword', e.target.value)}
                          placeholder="Nhập lại mật khẩu mới"
                          disabled={isResetFormDisabled}
                          aria-invalid={Boolean(passwordFieldErrors.confirmPassword)}
                          className={`${inputBaseClass(Boolean(passwordFieldErrors.confirmPassword))} pr-10`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((prev) => !prev)}
                          disabled={isResetFormDisabled}
                          aria-label={showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[#6b7280] hover:text-[#111827] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      <FieldError message={passwordFieldErrors.confirmPassword} />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isResetFormDisabled}
                      className="inline-flex h-[36px] cursor-pointer items-center justify-center gap-2 rounded-[8px] bg-[#1e293b] px-[16px] text-[13px] font-semibold text-white transition hover:bg-[#0f172a] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isResettingPassword && <Loader2 className="h-[14px] w-[14px] animate-spin" />}
                      <span>{isResettingPassword ? 'Đang đặt lại...' : 'Đặt lại mật khẩu'}</span>
                    </button>
                  </div>
                </form>
              </section>
            </>
          ) : null}
        </div>
      </main>
    </EmployeeAdminShell>
  );
}
