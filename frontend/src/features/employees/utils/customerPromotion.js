import {
  CITIZEN_ID_REGEX,
  EMAIL_REGEX,
  VN_MOBILE_REGEX,
  parseDisplayDateToIso,
  validateAvatarFile,
  validateEmployeeField,
} from './employeeFormValidation.js';

// Bảng ánh xạ mã lý do không đủ điều kiện từ CustomerLookupResponse.ineligibleReason sang thông báo tiếng Việt
export const INELIGIBLE_REASON_MESSAGES = {
  ACCOUNT_DISABLED: 'Tài khoản khách hàng này đang bị vô hiệu hóa (ngừng hoạt động), không thể nâng cấp thành nhân viên.',
  ACCOUNT_LOCKED: 'Tài khoản khách hàng này đang bị khóa, không thể nâng cấp thành nhân viên.',
  EMPLOYEE_ALREADY_EXISTS: 'Tài khoản này đã có vai trò NHAN_VIEN. Hệ thống chỉ cho phép chuyển đổi từ tài khoản KHACH_HANG đang hoạt động.',
  CANNOT_PROMOTE_ADMIN: 'Không thể chuyển đổi tài khoản Quản trị viên (ADMIN) thành nhân viên.',
  INVALID_REQUEST: 'Tài khoản không thuộc vai trò KHACH_HANG hợp lệ để chuyển đổi.',
};

/** Kiểm tra từ khóa tra cứu (email, số điện thoại hoặc username) trước khi gọi API lookup. */
export function validateLookupIdentifier(rawValue) {
  const trimmed = String(rawValue ?? '').trim();
  if (!trimmed) {
    return 'Vui lòng nhập email, số điện thoại hoặc username.';
  }
  if (trimmed.length > 254) {
    return 'Thông tin tìm kiếm quá dài (tối đa 254 ký tự).';
  }
  return '';
}

/** Chuyển mã ineligibleReason thành câu giải thích tiếng Việt để hiển thị ở Bước 1. */
export function getIneligibleReasonText(reasonCode) {
  return INELIGIBLE_REASON_MESSAGES[reasonCode]
    || 'Tài khoản này không đủ điều kiện để chuyển đổi sang nhân viên.';
}

/**
 * Tổng hợp nhanh các thông tin còn thiếu từ kết quả lookup (chỉ dựa trên dữ liệu BE trả về).
 * Lưu ý: BE luôn yêu cầu chọn rạp làm việc khi chuyển đổi.
 */
export function summarizeMissingCustomerInfo(customer) {
  if (!customer) return [];
  const missing = [];
  if (!customer.fullName?.trim()) missing.push('Họ và tên');
  if (!customer.maskedEmail) missing.push('Email');
  if (!customer.maskedPhoneNumber) missing.push('Số điện thoại');
  if (!customer.maskedCitizenId) missing.push('CCCD 12 số');
  if (!customer.hasManagedAvatar) missing.push('Ảnh nhân viên');
  missing.push('Rạp làm việc');
  return missing;
}

/**
 * Khởi tạo state form cho Bước 2 (Bổ sung thông tin).
 * Chỉ prefill fullName vì CustomerLookupResponse chỉ trả bản đã che cho email/SĐT/CCCD
 * và không trả ngày sinh, giới tính, địa chỉ — giữ trống các ô này để không điền dữ liệu giả.
 */
export function createInitialPromoteForm(customer) {
  return {
    fullName: customer?.fullName?.trim() || '',
    email: '',
    phoneNumber: '',
    dateOfBirth: '',
    gender: '',
    citizenId: '',
    address: '',
    clearAddress: false,
    cinemaId: '',
  };
}

/**
 * Kiểm tra hợp lệ phía FE trước khi gọi POST /api/v1/admin/employees/promotions.
 * Các trường đã có dữ liệu trên hồ sơ (maskedEmail, maskedPhoneNumber, maskedCitizenId)
 * hoặc chưa có trong lookup (dateOfBirth, gender) chỉ validate khi admin có nhập/chọn,
 * để BE tự giữ nguyên dữ liệu cũ nếu bỏ trống.
 */
export function validatePromoteForm({
  customer,
  formValues,
  avatarFile,
  today = new Date(),
}) {
  const errors = {};

  if (!customer?.customerId) {
    errors.customerId = 'Vui lòng chọn tài khoản khách hàng cần nâng cấp.';
  }

  const fullNameError = validateEmployeeField('fullName', formValues.fullName, { today });
  if (fullNameError) errors.fullName = fullNameError;

  // Email: bắt buộc nhập nếu khách hàng chưa có email; nếu đã có thì chỉ kiểm tra khi admin sửa
  const emailTrimmed = String(formValues.email ?? '').trim();
  if (!customer?.maskedEmail && !emailTrimmed) {
    errors.email = 'Vui lòng nhập email.';
  } else if (emailTrimmed && !EMAIL_REGEX.test(emailTrimmed)) {
    errors.email = 'Email không đúng định dạng.';
  } else if (emailTrimmed.length > 254) {
    errors.email = 'Email không được vượt quá 254 ký tự.';
  }

  // Số điện thoại: bắt buộc nhập nếu chưa có; nếu đã có thì chỉ kiểm tra khi admin sửa
  const phoneTrimmed = String(formValues.phoneNumber ?? '').trim();
  if (!customer?.maskedPhoneNumber && !phoneTrimmed) {
    errors.phoneNumber = 'Vui lòng nhập số điện thoại.';
  } else if (phoneTrimmed && !VN_MOBILE_REGEX.test(phoneTrimmed)) {
    errors.phoneNumber = 'Số điện thoại phải đúng định dạng di động Việt Nam (10 số, 03/05/07/08/09 hoặc +84).';
  }

  // CCCD 12 số: bắt buộc nhập nếu chưa có; nếu đã có thì chỉ kiểm tra khi admin sửa
  const citizenTrimmed = String(formValues.citizenId ?? '').trim();
  if (!customer?.maskedCitizenId && !citizenTrimmed) {
    errors.citizenId = 'Vui lòng nhập số CCCD.';
  } else if (citizenTrimmed && !CITIZEN_ID_REGEX.test(citizenTrimmed)) {
    errors.citizenId = 'Số CCCD phải gồm đúng 12 chữ số.';
  }

  // Ngày sinh & Giới tính: chỉ validate khi admin nhập/chọn (trống = giữ nguyên hồ sơ cũ trên BE)
  const dobTrimmed = String(formValues.dateOfBirth ?? '').trim();
  if (dobTrimmed) {
    const dobError = validateEmployeeField('dateOfBirth', dobTrimmed, { today });
    if (dobError) errors.dateOfBirth = dobError;
  }

  const genderTrimmed = String(formValues.gender ?? '').trim();
  if (genderTrimmed) {
    const genderError = validateEmployeeField('gender', genderTrimmed, { today });
    if (genderError) errors.gender = genderError;
  }

  // Địa chỉ: tùy chọn; chỉ kiểm tra độ dài 5–255 ký tự khi admin nhập mới và không tick xóa
  const addressTrimmed = String(formValues.address ?? '').trim();
  if (!formValues.clearAddress && addressTrimmed) {
    const addressError = validateEmployeeField('address', addressTrimmed, { today });
    if (addressError) errors.address = addressError;
  }

  if (!String(formValues.cinemaId ?? '').trim()) {
    errors.cinemaId = 'Vui lòng chọn một rạp làm việc đang hoạt động.';
  }

  // Ảnh nhân viên: bắt buộc upload nếu chưa có managed avatar (ảnh Google không thay thế được)
  if (avatarFile) {
    const avatarError = validateAvatarFile(avatarFile);
    if (avatarError) errors.avatar = avatarError;
  } else if (!customer?.hasManagedAvatar) {
    errors.avatar = 'Nhân viên bắt buộc phải tải lên ảnh đại diện chính (JPG, PNG hoặc WEBP, tối đa 5 MB).';
  }

  return errors;
}

/**
 * Tạo FormData chỉ gồm các field hợp lệ trong whitelist của AdminEmployeeController:
 * customerId, cinemaId, fullName, email, phoneNumber, dateOfBirth, gender, citizenId, address, avatar.
 * Bỏ qua các trường đang trống để BE tự lấy giá trị cũ của khách hàng.
 */
export function buildPromoteFormData({ customer, formValues, avatarFile }) {
  const formData = new FormData();
  formData.append('customerId', String(customer.customerId));
  formData.append('cinemaId', String(formValues.cinemaId).trim());

  // Chỉ gửi fullName nếu admin thay đổi so với giá trị gốc từ lookup
  const fullNameTrimmed = String(formValues.fullName ?? '').trim();
  if (fullNameTrimmed && fullNameTrimmed !== (customer?.fullName?.trim() || '')) {
    formData.append('fullName', fullNameTrimmed);
  }

  const emailTrimmed = String(formValues.email ?? '').trim();
  if (emailTrimmed) {
    formData.append('email', emailTrimmed);
  }

  const phoneTrimmed = String(formValues.phoneNumber ?? '').trim();
  if (phoneTrimmed) {
    formData.append('phoneNumber', phoneTrimmed);
  }

  const dobIso = parseDisplayDateToIso(String(formValues.dateOfBirth ?? '').trim());
  if (dobIso) {
    formData.append('dateOfBirth', dobIso);
  }

  const genderTrimmed = String(formValues.gender ?? '').trim().toUpperCase();
  if (genderTrimmed) {
    formData.append('gender', genderTrimmed);
  }

  const citizenTrimmed = String(formValues.citizenId ?? '').trim();
  if (citizenTrimmed) {
    formData.append('citizenId', citizenTrimmed);
  }

  // Phân biệt rõ: tick "Xóa địa chỉ" -> gửi rỗng để BE set null; bỏ trống -> không gửi để giữ nguyên
  if (formValues.clearAddress) {
    formData.append('address', '');
  } else {
    const addressTrimmed = String(formValues.address ?? '').trim();
    if (addressTrimmed) {
      formData.append('address', addressTrimmed);
    }
  }

  if (avatarFile) {
    formData.append('avatar', avatarFile);
  }

  return formData;
}

/** Ánh xạ lỗi từ API POST /api/v1/admin/employees/promotions sang lỗi từng trường và banner tổng. */
export function mapPromoteApiErrors(error) {
  if (!error?.response) {
    return {
      errorCode: 'NETWORK_ERROR',
      bannerMessage: 'Không thể kết nối đến máy chủ Backend. Vui lòng kiểm tra kết nối và thử lại.',
      fieldErrors: {},
      isAvatarUploadFailure: false,
    };
  }

  const data = error.response.data || {};
  const errorCode = data.errorCode || '';
  const serverMessage = data.message || '';
  const rawErrors = data.errors && typeof data.errors === 'object' ? data.errors : {};

  const fieldErrors = {};
  for (const [key, value] of Object.entries(rawErrors)) {
    if (typeof value === 'string' && value.trim()) {
      fieldErrors[key] = value.trim();
    }
  }

  // Dự phòng gắn lỗi vào đúng trường khi BE trả errorCode mà không kèm map errors chi tiết
  if (errorCode === 'EMAIL_EXISTS' && !fieldErrors.email) {
    fieldErrors.email = serverMessage || 'Email đã tồn tại trong hệ thống.';
  } else if (errorCode === 'PHONE_EXISTS' && !fieldErrors.phoneNumber) {
    fieldErrors.phoneNumber = serverMessage || 'Số điện thoại đã tồn tại trong hệ thống.';
  } else if (errorCode === 'CITIZEN_ID_EXISTS' && !fieldErrors.citizenId) {
    fieldErrors.citizenId = serverMessage || 'Số CCCD đã tồn tại trong hệ thống.';
  } else if ((errorCode === 'CINEMA_NOT_FOUND' || errorCode === 'CINEMA_INACTIVE') && !fieldErrors.cinemaId) {
    fieldErrors.cinemaId = serverMessage || 'Rạp làm việc không hợp lệ hoặc đã ngừng hoạt động.';
  } else if (errorCode === 'IMAGE_UPLOAD_FAILED' && !fieldErrors.avatar) {
    fieldErrors.avatar = serverMessage || 'Không thể tải ảnh nhân viên lên máy chủ lưu trữ. Vui lòng thử lại.';
  }

  const bannerMessage =
    serverMessage
    || (Object.keys(fieldErrors).length > 0
      ? 'Không thể chuyển đổi — Vui lòng kiểm tra các trường báo lỗi bên dưới.'
      : 'Không thể chuyển đổi tài khoản. Vui lòng thử lại.');

  return {
    errorCode,
    bannerMessage,
    fieldErrors,
    isAvatarUploadFailure: errorCode === 'IMAGE_UPLOAD_FAILED' || Boolean(fieldErrors.avatar),
  };
}
