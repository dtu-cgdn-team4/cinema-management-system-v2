import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Lock,
  Search,
  Upload,
  XCircle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import EmployeeAdminShell from '../components/EmployeeAdminShell';
import {
  fetchActiveCinemas,
  getEmployeeErrorMessage,
  lookupCustomerForPromotion,
  promoteCustomerToEmployee,
} from '../api/adminEmployeeApi';
import {
  GENDER_OPTIONS,
  formatDateInputMask,
  resolveSafeAvatarMimeType,
  sanitizeBlobPreviewUrl,
  validateAvatarFile,
} from '../utils/employeeFormValidation';
import {
  buildPromoteFormData,
  createInitialPromoteForm,
  getIneligibleReasonText,
  mapPromoteApiErrors,
  summarizeMissingCustomerInfo,
  validateLookupIdentifier,
  validatePromoteForm,
} from '../utils/customerPromotion';

/** Lấy 2 chữ cái đầu làm avatar chữ khi chưa có ảnh nhân viên. */
function getInitials(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'KH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Hiển thị badge "Đã có" (xanh) hoặc "Cần bổ sung" (vàng) bên cạnh nhãn trường. */
function StatusBadge({ available }) {
  if (available) {
    return (
      <span className="inline-flex items-center rounded-full bg-[#f0fdf4] px-[10px] py-[2px] text-[12px] font-semibold text-[#15803d]">
        Đã có
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-[#fef3c7] px-[10px] py-[2px] text-[12px] font-semibold text-[#b45309]">
      Cần bổ sung
    </span>
  );
}

/** Hiển thị thông báo lỗi inline ngay dưới ô nhập liệu. */
function PromoteFieldError({ message }) {
  if (!message) return null;
  return (
    <p className="flex items-center gap-1 text-[12px] text-[#dc2626]">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

/** Trả về class viền/nền ô nhập theo 3 trạng thái: lỗi đỏ, cần bổ sung vàng, hoặc mặc định. */
function inputClassName({ hasError = false, needsAttention = false } = {}) {
  if (hasError) {
    return 'h-[40px] w-full rounded-[8px] border-[1.5px] border-[#dc2626] bg-white px-[12px] text-[13px] text-[#111827] outline-none placeholder:text-[#9ca3af] disabled:bg-[#f3f4f6] disabled:text-[#4b5563]';
  }
  if (needsAttention) {
    return 'h-[40px] w-full rounded-[8px] border-[1.5px] border-[#f59e0b] bg-[#fffbeb] px-[12px] text-[13px] text-[#111827] outline-none placeholder:text-[#9ca3af] focus:border-[#dc2626] focus:bg-white disabled:bg-[#f3f4f6] disabled:text-[#4b5563]';
  }
  return 'h-[40px] w-full rounded-[8px] border border-[#e5e7eb] bg-white px-[12px] text-[13px] text-[#111827] outline-none placeholder:text-[#9ca3af] focus:border-[#dc2626] disabled:bg-[#f3f4f6] disabled:text-[#4b5563]';
}

/**
 * Trang ADMIN: Chuyển tài khoản khách hàng (KHACH_HANG) hiện có thành nhân viên (NHAN_VIEN).
 * Luồng gồm 2 bước:
 *  - Bước 1 (lookup): Tra cứu chính xác khách hàng và kiểm tra điều kiện eligible.
 *  - Bước 2 (supplement): Bổ sung thông tin còn thiếu, chọn rạp, tải ảnh nhân viên và xác nhận.
 */
export default function AdminCustomerPromotePage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  // State điều hướng bước và tra cứu khách hàng (Bước 1)
  const [step, setStep] = useState('lookup'); // 'lookup' | 'supplement'
  const [identifierInput, setIdentifierInput] = useState('');
  const [lastSearchedKeyword, setLastSearchedKeyword] = useState('');
  const [lookupStatus, setLookupStatus] = useState('idle'); // 'idle' | 'not_found' | 'found'
  const [lookupError, setLookupError] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [customer, setCustomer] = useState(null);

  // Danh sách rạp hoạt động lấy từ GET /api/v1/cinemas
  const [cinemas, setCinemas] = useState([]);
  const [isLoadingCinemas, setIsLoadingCinemas] = useState(true);
  const [cinemaLoadError, setCinemaLoadError] = useState('');

  // State form bổ sung & ảnh nhân viên (Bước 2)
  const [formValues, setFormValues] = useState(() => createInitialPromoteForm(null));
  const [fieldErrors, setFieldErrors] = useState({});
  const [formBannerError, setFormBannerError] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Tải danh sách rạp đang hoạt động khi mở trang
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setIsLoadingCinemas(true);
        const list = await fetchActiveCinemas();
        if (active) {
          setCinemas(list);
          setCinemaLoadError('');
        }
      } catch (err) {
        if (active) {
          setCinemaLoadError(await getEmployeeErrorMessage(err));
        }
      } finally {
        if (active) setIsLoadingCinemas(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Tạo URL xem trước ảnh local với MIME type từ allowlist và tự động thu hồi khi đổi/xóa ảnh hoặc unmount
  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreviewUrl('');
      return undefined;
    }
    const safeBlob = new Blob([avatarFile], { type: resolveSafeAvatarMimeType(avatarFile) });
    const objectUrl = URL.createObjectURL(safeBlob);
    setAvatarPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [avatarFile]);

  const safeAvatarPreviewUrl = sanitizeBlobPreviewUrl(avatarPreviewUrl);

  const missingSummary = useMemo(() => summarizeMissingCustomerInfo(customer), [customer]);

  /** Bước 1: Gọi API tra cứu chính xác khách hàng theo email, SĐT hoặc username. */
  const handleLookupSubmit = async (event) => {
    event.preventDefault();
    if (isLookingUp) return;

    const validationError = validateLookupIdentifier(identifierInput);
    if (validationError) {
      setLookupError(validationError);
      return;
    }

    const keyword = identifierInput.trim();
    setLookupError('');
    setIsLookingUp(true);
    setLastSearchedKeyword(keyword);

    try {
      const result = await lookupCustomerForPromotion(keyword);
      setCustomer(result);
      setLookupStatus('found');
    } catch (err) {
      const errorCode = err?.response?.data?.errorCode;
      if (errorCode === 'USER_NOT_FOUND') {
        setCustomer(null);
        setLookupStatus('not_found');
      } else {
        const msg = err?.response?.data?.errors?.identifier || (await getEmployeeErrorMessage(err));
        setLookupError(msg);
      }
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleResetLookup = () => {
    setIdentifierInput('');
    setLastSearchedKeyword('');
    setLookupStatus('idle');
    setLookupError('');
    setCustomer(null);
  };

  /** Bước 1 -> Bước 2: Chỉ cho phép chuyển bước khi khách hàng có eligible === true. */
  const handleProceedToSupplement = () => {
    if (!customer || customer.eligible !== true) return;
    setFormValues(createInitialPromoteForm(customer));
    setFieldErrors({});
    setFormBannerError('');
    setAvatarFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setStep('supplement');
  };

  const handleBackToLookup = () => {
    if (isSubmitting) return;
    setStep('lookup');
    setFieldErrors({});
    setFormBannerError('');
  };

  const updateField = (name, value) => {
    setFormValues((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'address' && value.trim() ? { clearAddress: false } : {}),
    }));
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const handleAvatarFileChange = (event) => {
    const file = event.target.files?.[0] || null;
    if (!file) return;

    const error = validateAvatarFile(file);
    if (error) {
      setAvatarFile(null);
      setFieldErrors((prev) => ({ ...prev, avatar: error }));
      event.target.value = '';
      return;
    }

    setAvatarFile(file);
    setFieldErrors((prev) => {
      if (!prev.avatar) return prev;
      const next = { ...prev };
      delete next.avatar;
      return next;
    });
  };

  const handleRemoveAvatar = () => {
    if (isSubmitting) return;
    setAvatarFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  /** Bước 2: Kiểm tra dữ liệu, đóng gói FormData đúng whitelist và gọi API nâng cấp. */
  const submitPromotion = async () => {
    if (isSubmitting || !customer || customer.eligible !== true) return;

    const clientErrors = validatePromoteForm({
      customer,
      formValues,
      avatarFile,
    });

    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setFormBannerError(
        'Vui lòng kiểm tra các trường báo lỗi bên dưới. Dữ liệu bạn đã nhập vẫn được giữ lại và tài khoản vẫn ở vai trò KHACH_HANG.'
      );
      return;
    }

    setIsSubmitting(true);
    setFieldErrors({});
    setFormBannerError('');

    try {
      const formData = buildPromoteFormData({
        customer,
        formValues,
        avatarFile,
      });
      const promoted = await promoteCustomerToEmployee(formData);
      const cinemaName = promoted?.cinemaName || cinemas.find((c) => String(c.id) === String(formValues.cinemaId))?.name || '';
      const displayName = promoted?.fullName || formValues.fullName || customer.fullName;
      const displayUsername = promoted?.username || customer.username;
      const successMessage = `Đã chuyển tài khoản ${displayName} (${displayUsername}) thành nhân viên (NHAN_VIEN)${cinemaName ? ` tại ${cinemaName}` : ''}. Giữ nguyên tài khoản cũ, lịch sử vé và điểm tích lũy.`;

      navigate('/admin/employees', {
        state: {
          successMessage,
          promotedEmployee: promoted,
        },
      });
    } catch (err) {
      const mapped = mapPromoteApiErrors(err);
      setFieldErrors(mapped.fieldErrors);
      setFormBannerError(
        mapped.isAvatarUploadFailure
          ? mapped.bannerMessage
          : `${mapped.bannerMessage} Dữ liệu bạn đã nhập vẫn được giữ lại và tài khoản vẫn ở vai trò KHACH_HANG.`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePromoteSubmit = (event) => {
    event.preventDefault();
    submitPromotion();
  };

  const loginMethodLabel = customer?.googleLinked
    ? 'Liên kết Google (Giữ nguyên)'
    : 'Tài khoản mật khẩu (Giữ nguyên)';

  const hasBannerErrors = Boolean(formBannerError) || Object.keys(fieldErrors).length > 0;

  return (
    <EmployeeAdminShell
      breadcrumbCurrent="Chuyển khách hàng thành nhân viên"
      breadcrumbParentTo="/admin/employees"
      sidebarWidthClass="w-[208px]"
      headerHeightClass="h-[72px]"
      activeNavBgClass="bg-[#dc2626]"
      bodyBgClass="bg-[#f6f7f9]"
    >
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-white px-4 pb-[32px] pt-[28px] sm:px-6 lg:px-[32px]">
        <div className="flex w-full max-w-[1168px] flex-col gap-[24px]">
          {step === 'lookup' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 flex-1 flex-col gap-[4px]">
                  <h1 className="text-[22px] font-semibold leading-tight text-[#111827]">
                    Chuyển tài khoản khách hàng thành nhân viên
                  </h1>
                  <p className="text-[13px] text-[#6b7280]">
                    {lookupStatus === 'found' && customer?.eligible
                      ? 'Xác nhận đúng tài khoản khách hàng trước khi bổ sung hồ sơ nhân viên. Hệ thống không tự động chuyển đổi chỉ vì email trùng.'
                      : lookupStatus === 'found' && !customer?.eligible
                        ? 'Chỉ các tài khoản KHACH_HANG đang hoạt động mới đủ điều kiện chuyển đổi sang nhân viên.'
                        : 'Chuyển chính tài khoản KHACH_HANG hiện có sang NHAN_VIEN. Không tạo tài khoản thứ hai; giữ nguyên username, đăng nhập, lịch sử vé và điểm tích lũy.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/admin/employees/new')}
                  className="shrink-0 rounded-[8px] border border-[#e5e7eb] bg-white px-[16px] py-[9px] text-[13px] font-semibold text-[#111827] transition hover:bg-slate-50"
                >
                  Tạo nhân viên mới
                </button>
              </div>

              {lookupStatus === 'idle' && (
                <div className="flex flex-col gap-[4px] rounded-[10px] border border-[#bfdbfe] bg-[#eff6ff] px-[16px] py-[12px]">
                  <p className="text-[13px] font-semibold text-[#1e40af]">
                    Khác biệt với Tạo nhân viên mới
                  </p>
                  <p className="text-[12px] text-[#1e3a8a]">
                    Luồng này dùng cho khách hàng đã có tài khoản trên hệ thống. Không cần nhập mật khẩu khởi tạo; username được giữ nguyên và khóa chỉnh sửa.
                  </p>
                </div>
              )}

              <section className="flex flex-col gap-[16px] rounded-[12px] border border-[#e7e9ed] bg-white px-[24px] py-[20px]">
                <div>
                  <h2 className="text-[16px] font-semibold text-[#111827]">
                    {lookupStatus === 'found' && customer?.eligible
                      ? 'Bước 1: Tìm & chọn tài khoản khách hàng'
                      : 'Bước 1: Tìm tài khoản khách hàng'}
                  </h2>
                  {lookupStatus === 'idle' && (
                    <p className="mt-1 text-[13px] text-[#6b7280]">
                      Nhập chính xác email, số điện thoại hoặc username của khách hàng để kiểm tra điều kiện chuyển đổi.
                    </p>
                  )}
                </div>

                <form onSubmit={handleLookupSubmit} className="flex flex-col gap-2">
                  <div className="flex flex-col gap-[12px] sm:flex-row sm:items-center">
                    <div
                      className={`flex h-[42px] flex-1 items-center gap-[8px] rounded-[8px] border bg-white px-[14px] ${
                        lookupError ? 'border-[1.5px] border-[#dc2626]' : 'border-[#d1d5db] focus-within:border-[#dc2626]'
                      }`}
                    >
                      <Search className="h-4 w-4 shrink-0 text-[#6b7280]" />
                      <input
                        type="text"
                        value={identifierInput}
                        onChange={(e) => {
                          setIdentifierInput(e.target.value);
                          if (lookupError) setLookupError('');
                        }}
                        placeholder="Nhập email, số điện thoại hoặc username khách hàng..."
                        aria-label="Email, số điện thoại hoặc username khách hàng"
                        className="w-full bg-transparent text-[13px] text-[#111827] outline-none placeholder:text-[#9ca3af]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isLookingUp}
                      className="inline-flex h-[42px] shrink-0 items-center justify-center gap-2 rounded-[8px] bg-[#dc2626] px-[16px] text-[13px] font-semibold text-white transition hover:bg-[#b91c1c] disabled:bg-[#f87171]"
                    >
                      {isLookingUp ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Đang tìm...</span>
                        </>
                      ) : (
                        <span>Tìm tài khoản</span>
                      )}
                    </button>
                  </div>

                  <PromoteFieldError message={lookupError} />
                </form>

                {lookupStatus === 'idle' && (
                  <div className="flex flex-col items-center justify-center gap-[8px] rounded-[10px] border border-[#e5e7eb] bg-[#f9fafb] px-[24px] py-[48px] text-center">
                    <p className="text-[15px] font-semibold text-[#111827]">
                      Chưa thực hiện tìm kiếm
                    </p>
                    <p className="max-w-[560px] text-[13px] text-[#6b7280]">
                      Hệ thống sẽ kiểm tra vai trò hiện tại (KHACH_HANG) và hiển thị thông tin đã che bớt để bạn xác nhận đúng người trước khi chuyển đổi.
                    </p>
                  </div>
                )}

                {lookupStatus === 'not_found' && (
                  <div className="flex flex-col items-center justify-center gap-[10px] rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-[24px] py-[48px] text-center">
                    <p className="text-[15px] font-semibold text-[#991b1b]">
                      Không tìm thấy tài khoản khách hàng phù hợp
                    </p>
                    <p className="max-w-[580px] text-[13px] text-[#7f1d1d]">
                      Không có tài khoản nào khớp với từ khóa “{lastSearchedKeyword}”. Vui lòng kiểm tra lại email, số điện thoại hoặc username — hoặc tạo tài khoản nhân viên mới nếu người này chưa từng đăng ký.
                    </p>
                    <div className="mt-1 flex flex-wrap items-center justify-center gap-[12px]">
                      <button
                        type="button"
                        onClick={handleResetLookup}
                        className="rounded-[8px] border border-[#e5e7eb] bg-white px-[16px] py-[9px] text-[13px] font-semibold text-[#111827] transition hover:bg-slate-50"
                      >
                        Xóa từ khóa & tìm lại
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/admin/employees/new')}
                        className="rounded-[8px] bg-[#dc2626] px-[16px] py-[9px] text-[13px] font-semibold text-white transition hover:bg-[#b91c1c]"
                      >
                        Tạo nhân viên mới
                      </button>
                    </div>
                  </div>
                )}

                {lookupStatus === 'found' && customer && customer.eligible === true && (
                  <>
                    <div className="flex flex-col gap-[16px] rounded-[10px] border border-[#d1d5db] bg-[#f9fafb] p-[20px]">
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div className="flex items-center gap-[14px]">
                          <div className="flex size-[48px] shrink-0 items-center justify-center rounded-full bg-[#dbeafe] text-[16px] font-semibold text-[#1d4ed8]">
                            {getInitials(customer.fullName || customer.username)}
                          </div>
                          <div className="flex flex-col gap-[4px]">
                            <div className="flex flex-wrap items-center gap-[8px]">
                              <span className="text-[16px] font-semibold text-[#111827]">
                                {customer.fullName || customer.username}
                              </span>
                              <span className="rounded-full border border-[#bfdbfe] bg-[#eff6ff] px-[10px] py-[3px] text-[12px] font-semibold text-[#1d4ed8]">
                                {customer.role}
                              </span>
                              <span className="rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-[10px] py-[3px] text-[12px] font-semibold text-[#15803d]">
                                Đủ điều kiện chuyển đổi
                              </span>
                            </div>
                            <p className="text-[13px] text-[#4b5563]">
                              Username cố định: <span className="font-medium text-[#111827]">{customer.username}</span> • Đã xác nhận đúng tài khoản
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleProceedToSupplement}
                          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[8px] bg-[#dc2626] px-[16px] py-[9px] text-[13px] font-semibold text-white transition hover:bg-[#b91c1c]"
                        >
                          <span>Tiếp tục chuyển đổi</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-[16px] border-t border-[#e5e7eb] pt-[14px] sm:grid-cols-2 lg:grid-cols-4">
                        <div className="flex flex-col gap-[4px]">
                          <span className="text-[12px] text-[#6b7280]">Email (đã che)</span>
                          <span className="text-[13px] font-semibold text-[#111827]">
                            {customer.maskedEmail || 'Chưa có'}
                          </span>
                        </div>
                        <div className="flex flex-col gap-[4px]">
                          <span className="text-[12px] text-[#6b7280]">Số điện thoại (đã che)</span>
                          <span className="text-[13px] font-semibold text-[#111827]">
                            {customer.maskedPhoneNumber || 'Chưa có'}
                          </span>
                        </div>
                        <div className="flex flex-col gap-[4px]">
                          <span className="text-[12px] text-[#6b7280]">CCCD & Đăng nhập</span>
                          <span className="text-[13px] font-semibold text-[#111827]">
                            {customer.maskedCitizenId || 'Chưa có CCCD'} • {customer.googleLinked ? 'Google' : 'Mật khẩu'}
                          </span>
                        </div>
                        <div className="flex flex-col gap-[4px]">
                          <span className="text-[12px] text-[#6b7280]">Thông tin cần bổ sung</span>
                          <span className="text-[13px] font-semibold text-[#b45309]">
                            {missingSummary.join(', ')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-[4px] rounded-[10px] border border-[#e5e7eb] bg-[#f9fafb] px-[16px] py-[12px]">
                      <p className="text-[13px] font-semibold text-[#374151]">
                        Lưu ý trước khi tiếp tục
                      </p>
                      <p className="text-[12px] text-[#6b7280]">
                        Hệ thống chỉ chuyển vai trò sau khi bạn bổ sung đầy đủ thông tin nhân viên hợp lệ ở bước tiếp theo và bấm Xác nhận chuyển đổi.
                      </p>
                    </div>
                  </>
                )}

                {lookupStatus === 'found' && customer && customer.eligible !== true && (
                  <div className="flex flex-col gap-[14px] rounded-[10px] border border-[#fecaca] bg-[#fef2f2] p-[20px]">
                    <div className="flex items-center gap-[12px]">
                      <div className="flex size-[44px] shrink-0 items-center justify-center rounded-full bg-[#fee2e2] text-[15px] font-semibold text-[#dc2626]">
                        {getInitials(customer.fullName || customer.username)}
                      </div>
                      <div className="flex flex-col gap-[4px]">
                        <div className="flex flex-wrap items-center gap-[8px]">
                          <span className="text-[15px] font-semibold text-[#111827]">
                            {customer.fullName || customer.username}
                          </span>
                          <span className="rounded-full border border-[#fde68a] bg-[#fef3c7] px-[10px] py-[3px] text-[12px] font-semibold text-[#b45309]">
                            {customer.role}
                          </span>
                          <span className="rounded-full border border-[#fecaca] bg-[#fee2e2] px-[10px] py-[3px] text-[12px] font-semibold text-[#dc2626]">
                            Không đủ điều kiện
                          </span>
                        </div>
                        <p className="text-[12px] text-[#4b5563]">
                          Username: {customer.username}
                          {customer.maskedEmail ? ` • Email: ${customer.maskedEmail}` : ''}
                          {customer.maskedPhoneNumber ? ` • SĐT: ${customer.maskedPhoneNumber}` : ''}
                        </p>
                      </div>
                    </div>

                    <p className="text-[13px] text-[#7f1d1d]">
                      <span className="font-semibold">Lý do không thể chuyển đổi:</span>{' '}
                      {getIneligibleReasonText(customer.ineligibleReason)}
                    </p>

                    <div className="flex flex-wrap items-center gap-[12px]">
                      <button
                        type="button"
                        onClick={handleResetLookup}
                        className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#dc2626] px-[16px] py-[9px] text-[13px] font-semibold text-white transition hover:bg-[#b91c1c]"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        <span>Quay lại chọn tài khoản khác</span>
                      </button>
                      {customer.role === 'NHAN_VIEN' && (
                        <button
                          type="button"
                          onClick={() => navigate('/admin/employees')}
                          className="rounded-[8px] border border-[#e5e7eb] bg-white px-[16px] py-[9px] text-[13px] font-semibold text-[#111827] transition hover:bg-slate-50"
                        >
                          Xem danh sách nhân viên
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </section>
            </>
          ) : (
            <form onSubmit={handlePromoteSubmit} className="flex flex-col gap-[24px]" noValidate>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 flex-1 flex-col gap-[4px]">
                  <h1 className="text-[22px] font-semibold leading-tight text-[#111827]">
                    {customer?.googleLinked
                      ? 'Chuyển tài khoản Google thành nhân viên'
                      : 'Bổ sung thông tin chuyển đổi nhân viên'}
                  </h1>
                  <p className="text-[13px] text-[#6b7280]">
                    {customer?.googleLinked
                      ? 'Tài khoản này đăng nhập bằng Google. Không cần tạo mật khẩu mới; phương thức đăng nhập Google được giữ nguyên.'
                      : 'Chuyển tài khoản KHACH_HANG hiện có sang NHAN_VIEN. Các trường đã có dữ liệu có thể bỏ trống để giữ nguyên hồ sơ cũ.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/admin/employees/new')}
                  className="shrink-0 rounded-[8px] border border-[#e5e7eb] bg-white px-[16px] py-[9px] text-[13px] font-semibold text-[#111827] transition hover:bg-slate-50"
                >
                  Tạo nhân viên mới
                </button>
              </div>

              {hasBannerErrors ? (
                <div
                  role="alert"
                  className="flex flex-col gap-[4px] rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-[16px] py-[12px]"
                >
                  <p className="text-[13px] font-semibold text-[#991b1b]">
                    Không thể chuyển đổi — Dữ liệu chưa hợp lệ
                  </p>
                  <p className="text-[12px] text-[#7f1d1d]">
                    {formBannerError || 'Vui lòng kiểm tra các trường báo lỗi bên dưới. Dữ liệu bạn đã nhập vẫn được giữ lại và tài khoản vẫn ở vai trò KHACH_HANG.'}
                  </p>
                </div>
              ) : customer?.googleLinked ? (
                <div className="flex flex-col gap-[4px] rounded-[10px] border border-[#bfdbfe] bg-[#eff6ff] px-[16px] py-[12px]">
                  <p className="text-[13px] font-semibold text-[#1e40af]">
                    Tài khoản đăng nhập bằng Google — Không yêu cầu tạo mật khẩu
                  </p>
                  <p className="text-[12px] text-[#1e3a8a]">
                    Khách hàng tiếp tục đăng nhập bằng Google như trước đây. Vui lòng kiểm tra thông tin cá nhân, chọn rạp làm việc và tải ảnh nhân viên chính thức nếu chưa có.
                  </p>
                </div>
              ) : null}

              <div className="flex flex-col items-start gap-[24px] lg:flex-row">
                {/* Cột trái */}
                <div className="flex w-full shrink-0 flex-col gap-[20px] lg:w-[300px]">
                  <section className="flex flex-col gap-[14px] rounded-[12px] border border-[#e7e9ed] bg-white px-[24px] py-[20px]">
                    <div className="flex items-center gap-[6px] text-[15px] font-semibold">
                      <h2 className="text-[#111827]">Ảnh nhân viên chính thức</h2>
                      {!customer?.hasManagedAvatar && <span className="text-[#dc2626]">*</span>}
                    </div>
                    <p className="text-[12px] text-[#6b7280]">
                      {customer?.hasManagedAvatar
                        ? 'Khách hàng đã có ảnh hợp lệ trên hệ thống. Bạn có thể giữ nguyên hoặc tải ảnh mới (JPG, PNG, WEBP, tối đa 5 MB).'
                        : 'JPG, PNG hoặc WEBP, tối đa 5 MB. Bắt buộc tải ảnh nhân viên lên hệ thống.'}
                    </p>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                      onChange={handleAvatarFileChange}
                      disabled={isSubmitting}
                      className="hidden"
                      aria-label="Chọn tệp ảnh nhân viên"
                    />

                    {fieldErrors.avatar ? (
                      <>
                        <div className="flex flex-col items-center justify-center gap-[8px] rounded-[10px] border-[1.5px] border-[#dc2626] bg-[#fef2f2] px-[16px] py-[28px] text-center">
                          <XCircle className="h-6 w-6 text-[#dc2626]" />
                          <p className="text-[13px] font-semibold text-[#dc2626]">Tải ảnh thất bại</p>
                          <p className="text-[12px] text-[#7f1d1d]">
                            {fieldErrors.avatar} Tài khoản vẫn ở trạng thái KHACH_HANG.
                          </p>
                        </div>
                        <p className="text-[12px] text-[#dc2626]">
                          ! Chưa thể xác nhận chuyển đổi khi chưa có ảnh nhân viên hợp lệ.
                        </p>
                        <div className="flex flex-wrap gap-[8px]">
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={submitPromotion}
                            className="rounded-[8px] bg-[#dc2626] px-[16px] py-[9px] text-[13px] font-semibold text-white transition hover:bg-[#b91c1c] disabled:opacity-60"
                          >
                            Thử lại
                          </button>
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => fileInputRef.current?.click()}
                            className="rounded-[8px] border border-[#e5e7eb] bg-white px-[16px] py-[9px] text-[13px] font-semibold text-[#111827] transition hover:bg-slate-50 disabled:opacity-60"
                          >
                            Đổi ảnh
                          </button>
                        </div>
                      </>
                    ) : safeAvatarPreviewUrl ? (
                      <>
                        <div className="flex flex-col items-center justify-center gap-[10px] rounded-[10px] border border-[#e5e7eb] bg-[#f3f4f6] px-[16px] py-[24px] text-center">
                          <img
                            src={safeAvatarPreviewUrl}
                            alt="Xem trước ảnh nhân viên"
                            className="size-[88px] rounded-full border border-[#e5e7eb] object-cover"
                          />
                          <p className="text-[12px] font-semibold text-[#15803d]">
                            Đã chọn ảnh nhân viên mới
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-[8px]">
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => fileInputRef.current?.click()}
                            className="rounded-[8px] border border-[#e5e7eb] bg-white px-[16px] py-[9px] text-[13px] font-semibold text-[#111827] transition hover:bg-slate-50 disabled:text-[#9ca3af]"
                          >
                            Đổi ảnh
                          </button>
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={handleRemoveAvatar}
                            className="rounded-[8px] border border-[#e5e7eb] bg-white px-[16px] py-[9px] text-[13px] font-semibold text-[#111827] transition hover:bg-slate-50 disabled:text-[#9ca3af]"
                          >
                            Xóa ảnh
                          </button>
                        </div>
                      </>
                    ) : customer?.hasManagedAvatar ? (
                      <>
                        <div className="flex flex-col items-center justify-center gap-[10px] rounded-[10px] border border-[#bbf7d0] bg-[#f0fdf4] px-[16px] py-[24px] text-center">
                          <div className="flex size-[72px] items-center justify-center rounded-full bg-[#dcfce7] text-[20px] font-semibold text-[#15803d]">
                            {getInitials(customer.fullName || customer.username)}
                          </div>
                          <p className="text-[12px] font-semibold text-[#15803d]">
                            Đã có ảnh nhân viên trên hệ thống
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => fileInputRef.current?.click()}
                          className="w-fit rounded-[8px] border border-[#e5e7eb] bg-white px-[16px] py-[9px] text-[13px] font-semibold text-[#111827] transition hover:bg-slate-50 disabled:text-[#9ca3af]"
                        >
                          Đổi ảnh mới (tùy chọn)
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="flex flex-col items-center justify-center gap-[6px] rounded-[10px] border-[1.5px] border-[#f59e0b] bg-[#fffbeb] px-[16px] py-[32px] text-center">
                          <Upload className="h-5 w-5 text-[#b45309]" />
                          <p className="text-[13px] font-semibold text-[#92400e]">
                            Chưa có ảnh nhân viên
                          </p>
                          <p className="text-[12px] text-[#b45309]">
                            Cần tải ảnh nhân viên chính thức trước khi xác nhận
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => fileInputRef.current?.click()}
                          className="w-fit rounded-[8px] border border-[#e5e7eb] bg-white px-[16px] py-[9px] text-[13px] font-semibold text-[#111827] transition hover:bg-slate-50 disabled:text-[#9ca3af]"
                        >
                          Chọn tệp ảnh nhân viên
                        </button>
                      </>
                    )}

                    {customer?.googleLinked && (
                      <div className="flex flex-col gap-[8px] rounded-[8px] border border-[#e5e7eb] bg-[#f9fafb] p-[12px]">
                        <div className="flex items-center gap-[10px]">
                          <div className="flex size-[32px] shrink-0 items-center justify-center rounded-full bg-[#dbeafe] text-[13px] font-bold text-[#1d4ed8]">
                            G
                          </div>
                          <div className="flex flex-col gap-[2px]">
                            <p className="text-[12px] font-semibold text-[#374151]">
                              Ảnh từ tài khoản Google (tham khảo)
                            </p>
                            <p className="text-[11px] text-[#b45309]">
                              Không tính là ảnh nhân viên
                            </p>
                          </div>
                        </div>
                        <p className="text-[11px] text-[#6b7280]">
                          Nếu khách hàng đổi ảnh Google sau này, ảnh nhân viên trong hệ thống vẫn giữ nguyên.
                        </p>
                      </div>
                    )}
                  </section>

                  <section className="flex flex-col gap-[12px] rounded-[12px] border border-[#e7e9ed] bg-white px-[24px] py-[20px]">
                    <h2 className="text-[15px] font-semibold text-[#111827]">Chuyển đổi vai trò</h2>
                    <div className="flex items-center gap-[8px]">
                      <span className="rounded-full bg-[#eff6ff] px-[10px] py-[4px] text-[12px] font-semibold text-[#1d4ed8]">
                        KHACH_HANG
                      </span>
                      <span className="text-[13px] font-semibold text-[#6b7280]">→</span>
                      <span className="rounded-full bg-[#f0fdf4] px-[10px] py-[4px] text-[12px] font-semibold text-[#15803d]">
                        NHAN_VIEN
                      </span>
                    </div>
                    <p className="text-[12px] text-[#6b7280]">
                      Chỉ chuyển role sau khi toàn bộ thông tin hợp lệ. Nếu lưu lỗi, tài khoản vẫn là KHACH_HANG.
                    </p>
                  </section>
                </div>

                {/* Cột phải */}
                <div className="flex w-full min-w-0 flex-1 flex-col gap-[20px]">
                  <section className="flex flex-col gap-[14px] rounded-[12px] border border-[#e7e9ed] bg-white px-[24px] py-[20px]">
                    <div>
                      <h2 className="text-[15px] font-semibold text-[#111827]">
                        Thông tin tài khoản hiện có
                      </h2>
                      <p className="mt-1 text-[12px] text-[#6b7280]">
                        Không tạo tài khoản mới và không yêu cầu mật khẩu khởi tạo.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2">
                      <div className="flex flex-col gap-[6px]">
                        <label className="text-[13px] font-semibold text-[#111827]">Username</label>
                        <div className="flex h-[40px] items-center justify-between rounded-[8px] border border-[#e5e7eb] bg-[#f3f4f6] px-[12px] text-[13px] text-[#4b5563]">
                          <span className="truncate">{customer?.username}</span>
                          <Lock className="h-3.5 w-3.5 shrink-0 text-[#6b7280]" />
                        </div>
                        <p className="text-[12px] text-[#6b7280]">
                          Username giữ nguyên từ tài khoản khách hàng, không thể chỉnh sửa.
                        </p>
                      </div>

                      <div className="flex flex-col gap-[6px]">
                        <label className="text-[13px] font-semibold text-[#111827]">
                          Phương thức đăng nhập
                        </label>
                        <div className="flex h-[40px] items-center justify-between rounded-[8px] border border-[#e5e7eb] bg-[#f3f4f6] px-[12px] text-[13px] text-[#4b5563]">
                          <span className="truncate">{loginMethodLabel}</span>
                          <Lock className="h-3.5 w-3.5 shrink-0 text-[#6b7280]" />
                        </div>
                        <p className="text-[12px] text-[#6b7280]">
                          {customer?.googleLinked
                            ? 'Tài khoản Google vẫn dùng để đăng nhập bình thường.'
                            : 'Giữ nguyên thông tin đăng nhập hiện tại của khách hàng.'}
                        </p>
                      </div>
                    </div>
                  </section>

                  <section className="flex flex-col gap-[14px] rounded-[12px] border border-[#e7e9ed] bg-white px-[24px] py-[20px]">
                    <div>
                      <h2 className="text-[15px] font-semibold text-[#111827]">
                        Thông tin cá nhân & Liên hệ
                      </h2>
                      <p className="mt-1 text-[12px] text-[#6b7280]">
                        Các trường đã có trên hồ sơ khách hàng có thể để trống nếu không cần thay đổi (trừ các trường chưa có dữ liệu).
                      </p>
                    </div>

                    <div className="flex flex-col gap-[6px]">
                      <div className="flex items-center gap-[6px]">
                        <label htmlFor="promote-fullName" className="text-[13px] font-semibold text-[#111827]">
                          Họ và tên <span className="text-[#dc2626]">*</span>
                        </label>
                        <StatusBadge available={Boolean(customer?.fullName?.trim())} />
                      </div>
                      <input
                        id="promote-fullName"
                        type="text"
                        value={formValues.fullName}
                        disabled={isSubmitting}
                        onChange={(e) => updateField('fullName', e.target.value)}
                        placeholder="Nhập họ và tên nhân viên"
                        className={inputClassName({
                          hasError: Boolean(fieldErrors.fullName),
                          needsAttention: !customer?.fullName?.trim() && !formValues.fullName.trim(),
                        })}
                      />
                      <PromoteFieldError message={fieldErrors.fullName} />
                    </div>

                    <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2">
                      <div className="flex flex-col gap-[6px]">
                        <div className="flex items-center gap-[6px]">
                          <label htmlFor="promote-gender" className="text-[13px] font-semibold text-[#111827]">
                            Giới tính <span className="text-[#dc2626]">*</span>
                          </label>
                        </div>
                        <select
                          id="promote-gender"
                          value={formValues.gender}
                          disabled={isSubmitting}
                          onChange={(e) => updateField('gender', e.target.value)}
                          className={inputClassName({ hasError: Boolean(fieldErrors.gender) })}
                        >
                          <option value="">Giữ nguyên theo hồ sơ cũ (hoặc chọn mới)</option>
                          {GENDER_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <PromoteFieldError message={fieldErrors.gender} />
                      </div>

                      <div className="flex flex-col gap-[6px]">
                        <div className="flex items-center gap-[6px]">
                          <label htmlFor="promote-dob" className="text-[13px] font-semibold text-[#111827]">
                            Ngày sinh <span className="text-[#dc2626]">*</span>
                          </label>
                        </div>
                        <input
                          id="promote-dob"
                          type="text"
                          inputMode="numeric"
                          value={formValues.dateOfBirth}
                          disabled={isSubmitting}
                          onChange={(e) => updateField('dateOfBirth', formatDateInputMask(e.target.value))}
                          placeholder="dd/mm/yyyy (để trống nếu giữ nguyên)"
                          className={inputClassName({ hasError: Boolean(fieldErrors.dateOfBirth) })}
                        />
                        <PromoteFieldError message={fieldErrors.dateOfBirth} />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2">
                      <div className="flex flex-col gap-[6px]">
                        <div className="flex items-center gap-[6px]">
                          <label htmlFor="promote-citizenId" className="text-[13px] font-semibold text-[#111827]">
                            Số CCCD <span className="text-[#dc2626]">*</span>
                          </label>
                          <StatusBadge available={Boolean(customer?.maskedCitizenId)} />
                        </div>
                        <input
                          id="promote-citizenId"
                          type="text"
                          inputMode="numeric"
                          maxLength={12}
                          value={formValues.citizenId}
                          disabled={isSubmitting}
                          onChange={(e) => updateField('citizenId', e.target.value.replace(/\D/g, '').slice(0, 12))}
                          placeholder={
                            customer?.maskedCitizenId
                              ? `Hiện có: ${customer.maskedCitizenId} (để trống nếu giữ nguyên)`
                              : 'Nhập đúng 12 chữ số CCCD'
                          }
                          className={inputClassName({
                            hasError: Boolean(fieldErrors.citizenId),
                            needsAttention: !customer?.maskedCitizenId && !formValues.citizenId.trim(),
                          })}
                        />
                        {fieldErrors.citizenId ? (
                          <p className="flex items-center gap-1 text-[12px] text-[#dc2626]">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>{fieldErrors.citizenId}</span>
                          </p>
                        ) : (
                          <p className="text-[12px] text-[#6b7280]">
                            Bắt buộc đúng 12 chữ số
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col gap-[6px]">
                        <div className="flex items-center gap-[6px]">
                          <label htmlFor="promote-phone" className="text-[13px] font-semibold text-[#111827]">
                            Số điện thoại <span className="text-[#dc2626]">*</span>
                          </label>
                          <StatusBadge available={Boolean(customer?.maskedPhoneNumber)} />
                        </div>
                        <input
                          id="promote-phone"
                          type="text"
                          value={formValues.phoneNumber}
                          disabled={isSubmitting}
                          onChange={(e) => updateField('phoneNumber', e.target.value)}
                          placeholder={
                            customer?.maskedPhoneNumber
                              ? `Hiện có: ${customer.maskedPhoneNumber} (để trống nếu giữ nguyên)`
                              : 'Nhập số di động Việt Nam (03/05/07/08/09...)'
                          }
                          className={inputClassName({
                            hasError: Boolean(fieldErrors.phoneNumber),
                            needsAttention: !customer?.maskedPhoneNumber && !formValues.phoneNumber.trim(),
                          })}
                        />
                        {fieldErrors.phoneNumber ? (
                          <p className="flex items-center gap-1 text-[12px] text-[#dc2626]">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>{fieldErrors.phoneNumber}</span>
                          </p>
                        ) : (
                          <p className="text-[12px] text-[#6b7280]">
                            Số di động Việt Nam hợp lệ, không trùng
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-[6px]">
                      <div className="flex items-center gap-[6px]">
                        <label htmlFor="promote-email" className="text-[13px] font-semibold text-[#111827]">
                          Email <span className="text-[#dc2626]">*</span>
                        </label>
                        <StatusBadge available={Boolean(customer?.maskedEmail)} />
                      </div>
                      <input
                        id="promote-email"
                        type="email"
                        value={formValues.email}
                        disabled={isSubmitting}
                        onChange={(e) => updateField('email', e.target.value)}
                        placeholder={
                          customer?.maskedEmail
                            ? `Hiện có: ${customer.maskedEmail} (để trống nếu giữ nguyên)`
                            : 'Nhập email nhân viên'
                        }
                        className={inputClassName({
                          hasError: Boolean(fieldErrors.email),
                          needsAttention: !customer?.maskedEmail && !formValues.email.trim(),
                        })}
                      />
                      <PromoteFieldError message={fieldErrors.email} />
                    </div>

                    <div className="flex flex-col gap-[6px]">
                      <label htmlFor="promote-address" className="text-[13px] font-semibold text-[#111827]">
                        Địa chỉ
                      </label>
                      <input
                        id="promote-address"
                        type="text"
                        value={formValues.address}
                        disabled={isSubmitting || formValues.clearAddress}
                        onChange={(e) => updateField('address', e.target.value)}
                        placeholder="Nhập địa chỉ mới (5–255 ký tự) hoặc để trống để giữ nguyên"
                        className={inputClassName({ hasError: Boolean(fieldErrors.address) })}
                      />
                      <label className="mt-1 inline-flex w-fit items-center gap-2 text-[12px] text-[#4b5563]">
                        <input
                          type="checkbox"
                          checked={formValues.clearAddress}
                          disabled={isSubmitting}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setFormValues((prev) => ({
                              ...prev,
                              clearAddress: checked,
                              address: checked ? '' : prev.address,
                            }));
                            setFieldErrors((prev) => {
                              if (!prev.address) return prev;
                              const next = { ...prev };
                              delete next.address;
                              return next;
                            });
                          }}
                          className="h-3.5 w-3.5 rounded border-[#d1d5db] text-[#dc2626] focus:ring-[#dc2626]"
                        />
                        <span>Xóa địa chỉ hiện có trên hồ sơ khách hàng</span>
                      </label>
                      <PromoteFieldError message={fieldErrors.address} />
                    </div>
                  </section>

                  <section className="flex flex-col gap-[12px] rounded-[12px] border border-[#e7e9ed] bg-white px-[24px] py-[20px]">
                    <div>
                      <h2 className="text-[15px] font-semibold text-[#111827]">
                        Phân công rạp làm việc
                      </h2>
                      <p className="mt-1 text-[12px] text-[#6b7280]">
                        Nhân viên bắt buộc thuộc về một rạp đang hoạt động.
                      </p>
                    </div>
                    <div className="flex flex-col gap-[6px]">
                      <div className="flex items-center gap-[6px]">
                        <label htmlFor="promote-cinemaId" className="text-[13px] font-semibold text-[#111827]">
                          Rạp làm việc <span className="text-[#dc2626]">*</span>
                        </label>
                        {!formValues.cinemaId && <StatusBadge available={false} />}
                      </div>
                      <select
                        id="promote-cinemaId"
                        value={formValues.cinemaId}
                        disabled={isSubmitting || isLoadingCinemas}
                        onChange={(e) => updateField('cinemaId', e.target.value)}
                        className={inputClassName({
                          hasError: Boolean(fieldErrors.cinemaId),
                          needsAttention: !formValues.cinemaId,
                        })}
                      >
                        <option value="">
                          {isLoadingCinemas
                            ? 'Đang tải danh sách rạp...'
                            : 'Chọn rạp làm việc đang hoạt động...'}
                        </option>
                        {cinemas.map((cinema) => (
                          <option key={cinema.id} value={String(cinema.id)}>
                            {cinema.name}
                          </option>
                        ))}
                      </select>
                      <PromoteFieldError message={fieldErrors.cinemaId || cinemaLoadError} />
                    </div>
                  </section>
                </div>
              </div>

              <div className="flex items-center justify-end gap-[12px]">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleBackToLookup}
                  className="rounded-[8px] border border-[#e5e7eb] bg-white px-[16px] py-[9px] text-[13px] font-semibold text-[#111827] transition hover:bg-slate-50 disabled:text-[#9ca3af]"
                >
                  Quay lại
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-2 rounded-[8px] bg-[#dc2626] px-[16px] py-[9px] text-[13px] font-semibold text-white transition hover:bg-[#b91c1c] disabled:bg-[#fca5a5]"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Đang chuyển đổi...</span>
                    </>
                  ) : (
                    <span>Xác nhận chuyển đổi</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </EmployeeAdminShell>
  );
}
