import {
  CITIZEN_ID_REGEX,
  EMAIL_REGEX,
  GENDER_OPTIONS,
  VN_MOBILE_REGEX,
  formatIsoDateToDisplay,
  parseDisplayDateToIso,
  validateAvatarFile,
  validateEmployeeField,
} from './employeeFormValidation.js';

export {
  CITIZEN_ID_REGEX,
  EMAIL_REGEX,
  GENDER_OPTIONS,
  VN_MOBILE_REGEX,
  formatIsoDateToDisplay,
  parseDisplayDateToIso,
  validateAvatarFile,
  validateEmployeeField,
};

const EDITABLE_FORM_FIELDS = [
  'fullName',
  'gender',
  'dateOfBirth',
  'citizenId',
  'phoneNumber',
  'email',
  'address',
  'cinemaId',
];

const INCOMING_GENDER_MAP = {
  MALE: 'MALE',
  NAM: 'MALE',
  FEMALE: 'FEMALE',
  NU: 'FEMALE',
  'NỮ': 'FEMALE',
  OTHER: 'OTHER',
  KHAC: 'OTHER',
  'KHÁC': 'OTHER',
};

const ERROR_CODE_FALLBACKS = {
  EMAIL_EXISTS: {
    field: 'email',
    message: 'Email đã được sử dụng cho tài khoản khác.',
  },
  PHONE_EXISTS: {
    field: 'phoneNumber',
    message: 'Số điện thoại đã được sử dụng cho tài khoản khác.',
  },
  CITIZEN_ID_EXISTS: {
    field: 'citizenId',
    message: 'Số CCCD đã được sử dụng cho tài khoản khác.',
  },
  CINEMA_NOT_FOUND: {
    field: 'cinemaId',
    message: 'Rạp làm việc không tồn tại hoặc không hoạt động.',
  },
  CINEMA_INACTIVE: {
    field: 'cinemaId',
    message: 'Rạp làm việc không tồn tại hoặc không hoạt động.',
  },
  IMAGE_UPLOAD_FAILED: {
    field: 'avatar',
    message: 'Tải ảnh thất bại: Không thể lưu ảnh lên Cloudinary.',
  },
};

function normalizePhone(phone) {
  return phone.startsWith('+84') ? `0${phone.slice(3)}` : phone;
}

/** Chuẩn hóa giá trị giới tính đầu vào (MALE/Nam, FEMALE/Nữ, OTHER/Khác) về enum BE. */
export function normalizeIncomingGender(rawGender) {
  const normalized = String(rawGender ?? '').trim().toUpperCase();
  return INCOMING_GENDER_MAP[normalized] || '';
}

/** Khởi tạo state form chỉnh sửa từ EmployeeDetailResponse (GET /api/v1/admin/employees/{id}). */
export function createInitialEditFormValues(employee) {
  return {
    fullName: String(employee?.fullName ?? '').trim(),
    gender: normalizeIncomingGender(employee?.gender),
    dateOfBirth: formatIsoDateToDisplay(employee?.dateOfBirth || ''),
    citizenId: String(employee?.citizenId ?? '').trim(),
    phoneNumber: String(employee?.phoneNumber ?? '').trim(),
    email: String(employee?.email ?? '').trim(),
    address: employee?.address ?? '',
    cinemaId: employee?.cinemaId != null ? String(employee.cinemaId) : '',
  };
}

/**
 * Kiểm tra hợp lệ 8 trường của form Chỉnh sửa nhân viên (không kiểm tra username/password).
 * Chỉ kiểm tra avatarFile khi người dùng chọn ảnh mới.
 */
export function validateEmployeeEditForm(values, avatarFile, options) {
  const errors = {};
  for (const field of EDITABLE_FORM_FIELDS) {
    const message = validateEmployeeField(field, values?.[field], options);
    if (message) errors[field] = message;
  }

  if (avatarFile != null) {
    const avatarError = validateAvatarFile(avatarFile);
    if (avatarError) errors.avatar = avatarError;
  }

  return errors;
}

/**
 * So sánh giá trị form hiện tại với hồ sơ gốc và chỉ trả về các trường thật sự thay đổi
 * thuộc whitelist của PATCH /api/v1/admin/employees/{id}.
 */
export function getChangedEditFields(initialEmployee, values) {
  const changed = {};

  const initialFullName = String(initialEmployee?.fullName ?? '').trim();
  const currentFullName = String(values?.fullName ?? '').trim();
  if (currentFullName !== initialFullName) {
    changed.fullName = currentFullName;
  }

  const initialEmail = String(initialEmployee?.email ?? '').trim();
  const currentEmail = String(values?.email ?? '').trim();
  if (currentEmail.toLowerCase() !== initialEmail.toLowerCase()) {
    changed.email = currentEmail;
  }

  const initialPhone = String(initialEmployee?.phoneNumber ?? '').trim();
  const currentPhone = String(values?.phoneNumber ?? '').trim();
  if (normalizePhone(currentPhone) !== normalizePhone(initialPhone) || currentPhone !== initialPhone) {
    changed.phoneNumber = currentPhone;
  }

  const initialIsoDob = String(initialEmployee?.dateOfBirth ?? '').trim();
  const currentIsoDob = parseDisplayDateToIso(String(values?.dateOfBirth ?? '').trim()) || '';
  if (currentIsoDob && currentIsoDob !== initialIsoDob) {
    changed.dateOfBirth = currentIsoDob;
  }

  const initialGender = normalizeIncomingGender(initialEmployee?.gender);
  const currentGender = normalizeIncomingGender(values?.gender);
  if (currentGender && currentGender !== initialGender) {
    changed.gender = currentGender;
  }

  const initialCitizenId = String(initialEmployee?.citizenId ?? '').trim();
  const currentCitizenId = String(values?.citizenId ?? '').trim();
  if (currentCitizenId !== initialCitizenId) {
    changed.citizenId = currentCitizenId;
  }

  const initialAddr = String(initialEmployee?.address ?? '').trim();
  const currentAddr = String(values?.address ?? '').trim();
  if (currentAddr !== initialAddr) {
    changed.address = currentAddr;
  }

  const initialCinemaId = initialEmployee?.cinemaId != null ? String(initialEmployee.cinemaId).trim() : '';
  const currentCinemaId = String(values?.cinemaId ?? '').trim();
  const cinemaIdNumber = Number(currentCinemaId);
  if (currentCinemaId !== initialCinemaId && Number.isInteger(cinemaIdNumber) && cinemaIdNumber > 0) {
    changed.cinemaId = cinemaIdNumber;
  }

  return changed;
}

/**
 * Tạo payload tối ưu cho PATCH /api/v1/admin/employees/{id}:
 * dùng multipart/form-data khi có ảnh mới và application/json khi chỉ cập nhật thông tin chữ.
 */
export function buildUpdateEmployeeRequest(initialEmployee, values, avatarFile) {
  const changed = getChangedEditFields(initialEmployee, values);

  if (avatarFile) {
    const formData = new FormData();
    for (const [key, value] of Object.entries(changed)) {
      formData.append(key, String(value));
    }
    formData.append('avatar', avatarFile);
    return { mode: 'multipart', payload: formData, changedFields: changed };
  }

  return { mode: 'json', payload: changed, changedFields: changed };
}

/** Ánh xạ lỗi từ PATCH /api/v1/admin/employees/{id} sang fieldErrors, formError và cờ trạng thái. */
export function mapUpdateEmployeeApiErrors(error) {
  if (!error?.response) {
    return {
      errorCode: 'NETWORK_ERROR',
      fieldErrors: {},
      formError: 'Không thể kết nối đến máy chủ Backend. Vui lòng kiểm tra kết nối và thử lại.',
      isNotFound: false,
      isDisabled: false,
    };
  }

  const data = error.response.data || {};
  const errorCode = data.errorCode || data.code || '';
  const status = error.response.status;
  const fieldErrors = {};

  if (data.errors && typeof data.errors === 'object' && !Array.isArray(data.errors)) {
    for (const [field, message] of Object.entries(data.errors)) {
      if (typeof message === 'string' && message.trim()) {
        fieldErrors[field] = message.trim();
      }
    }
  }

  const fallback = ERROR_CODE_FALLBACKS[errorCode];
  if (fallback && !fieldErrors[fallback.field]) {
    fieldErrors[fallback.field] = data.message || fallback.message;
  }

  const isNotFound = errorCode === 'EMPLOYEE_NOT_FOUND' || (status === 404 && !errorCode.startsWith('CINEMA'));
  const isDisabled = errorCode === 'ACCOUNT_DISABLED';

  let formError = '';
  if (isNotFound) {
    formError = data.message || 'Không tìm thấy nhân viên hoặc nhân viên đã bị xóa khỏi hệ thống.';
  } else if (isDisabled) {
    formError = data.message || 'Tài khoản nhân viên đã bị vô hiệu hóa, không thể chỉnh sửa.';
  } else if (Object.keys(fieldErrors).length === 0) {
    formError = data.message || 'Không thể cập nhật thông tin nhân viên. Vui lòng thử lại.';
  }

  return {
    errorCode,
    fieldErrors,
    formError,
    isNotFound,
    isDisabled,
  };
}

/**
 * Kiểm tra hợp lệ form Đặt lại mật khẩu (không trim mật khẩu trước khi so sánh/gửi để khớp BE).
 * Tái sử dụng quy tắc mật khẩu của validateEmployeeField('password', ...).
 */
export function validateResetPasswordForm({ newPassword, confirmPassword } = {}) {
  const errors = {};
  const rawNew = newPassword == null ? '' : String(newPassword);
  const rawConfirm = confirmPassword == null ? '' : String(confirmPassword);

  if (!rawNew.trim()) {
    errors.newPassword = 'Vui lòng nhập mật khẩu mới.';
  } else {
    const policyError = validateEmployeeField('password', rawNew);
    if (policyError) {
      errors.newPassword = policyError.replace(/^Mật khẩu\b/, 'Mật khẩu mới');
    }
  }

  if (!rawConfirm.trim()) {
    errors.confirmPassword = 'Vui lòng nhập lại mật khẩu mới.';
  } else if (rawConfirm !== rawNew) {
    errors.confirmPassword = 'Mật khẩu xác nhận không khớp.';
  }

  return errors;
}

/** Ánh xạ lỗi từ PATCH /api/v1/admin/employees/{id}/password sang fieldErrors, formError và cờ trạng thái. */
export function mapResetPasswordApiErrors(error) {
  if (!error?.response) {
    return {
      errorCode: 'NETWORK_ERROR',
      fieldErrors: {},
      formError: 'Không thể kết nối đến máy chủ Backend. Vui lòng kiểm tra kết nối và thử lại.',
      isNotFound: false,
      isDisabled: false,
    };
  }

  const data = error.response.data || {};
  const errorCode = data.errorCode || data.code || '';
  const status = error.response.status;
  const fieldErrors = {};

  if (data.errors && typeof data.errors === 'object' && !Array.isArray(data.errors)) {
    for (const field of ['newPassword', 'confirmPassword']) {
      const message = data.errors[field];
      if (typeof message === 'string' && message.trim()) {
        fieldErrors[field] = message.trim();
      }
    }
  }

  const isNotFound = errorCode === 'EMPLOYEE_NOT_FOUND' || status === 404;
  const isDisabled = errorCode === 'ACCOUNT_DISABLED';

  let formError = '';
  if (isNotFound) {
    formError = data.message || 'Không tìm thấy nhân viên hoặc nhân viên đã bị xóa khỏi hệ thống.';
  } else if (isDisabled) {
    formError = data.message || 'Tài khoản nhân viên đã bị vô hiệu hóa, không thể đặt lại mật khẩu.';
  } else if (Object.keys(fieldErrors).length === 0) {
    if (errorCode === 'UNAUTHORIZED' || status === 401) {
      formError = data.message || 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.';
    } else if (errorCode === 'FORBIDDEN' || status === 403) {
      formError = data.message || 'Bạn không có quyền thực hiện thao tác đặt lại mật khẩu.';
    } else if (errorCode === 'INVALID_REQUEST') {
      formError = data.message || 'Yêu cầu đặt lại mật khẩu không hợp lệ. Vui lòng kiểm tra lại.';
    } else {
      formError = data.message || 'Không thể đặt lại mật khẩu. Vui lòng thử lại.';
    }
  }

  return {
    errorCode,
    fieldErrors,
    formError,
    isNotFound,
    isDisabled,
  };
}
