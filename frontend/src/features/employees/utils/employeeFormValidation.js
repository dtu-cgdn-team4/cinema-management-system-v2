// Giới hạn dung lượng và định dạng ảnh đại diện theo đúng quy định BE (AvatarFileValidator)
export const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_AVATAR_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const ALLOWED_AVATAR_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

// Biểu thức chính quy kiểm tra dữ liệu khớp với UserProfileValidator ở BE
export const USERNAME_REGEX = /^[A-Za-z0-9_]{3,30}$/;
export const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/;
export const VN_MOBILE_REGEX = /^(?:0|\+84)[35789][0-9]{8}$/;
export const CITIZEN_ID_REGEX = /^[0-9]{12}$/;
export const EMPLOYEE_MIN_AGE = 18;
export const EMPLOYEE_MAX_AGE = 120;

export const GENDER_OPTIONS = [
  { value: 'MALE', label: 'Nam' },
  { value: 'FEMALE', label: 'Nữ' },
  { value: 'OTHER', label: 'Khác' },
];

const VALID_GENDERS = new Set(GENDER_OPTIONS.map((item) => item.value));

/** Chuyển chuỗi ngày sinh dd/mm/yyyy sang yyyy-MM-dd nếu hợp lệ, ngược lại trả null. */
export function parseDisplayDateToIso(rawValue) {
  if (typeof rawValue !== 'string') return null;
  const trimmed = rawValue.trim();
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) {
    return null;
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Chuyển yyyy-MM-dd (từ input date) sang dd/mm/yyyy để hiển thị. */
export function formatIsoDateToDisplay(isoDate) {
  if (typeof isoDate !== 'string') return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return '';
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/** Định dạng tự động khi người dùng gõ số ngày sinh dd/mm/yyyy. */
export function formatDateInputMask(value) {
  const digits = String(value ?? '').replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function calculateAgeFromIso(isoDate, today = new Date()) {
  const [year, month, day] = isoDate.split('-').map(Number);
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1;
  const currentDay = today.getDate();

  const isFutureOrToday =
    year > currentYear
    || (year === currentYear && month > currentMonth)
    || (year === currentYear && month === currentMonth && day >= currentDay);

  if (isFutureOrToday) {
    return { isPast: false, age: -1 };
  }

  let age = currentYear - year;
  if (currentMonth < month || (currentMonth === month && currentDay < day)) {
    age -= 1;
  }
  return { isPast: true, age };
}

function getUtf8ByteLength(value) {
  return new TextEncoder().encode(value).length;
}

function hasRequiredPasswordChars(password) {
  let hasLower = false;
  let hasUpper = false;
  let hasDigit = false;
  for (let i = 0; i < password.length; i += 1) {
    const code = password.charCodeAt(i);
    if (code >= 97 && code <= 122) hasLower = true;
    else if (code >= 65 && code <= 90) hasUpper = true;
    else if (code >= 48 && code <= 57) hasDigit = true;
    if (hasLower && hasUpper && hasDigit) return true;
  }
  return false;
}

/** Kiểm tra file ảnh đại diện (JPG/PNG/WEBP, khác rỗng và không vượt quá 5 MB). */
export function validateAvatarFile(file) {
  if (!file) {
    return 'Vui lòng chọn ảnh đại diện (JPG, PNG hoặc WEBP, tối đa 5 MB).';
  }
  const hasValidType = file.type
    ? ALLOWED_AVATAR_MIME_TYPES.has(file.type.toLowerCase())
    : ALLOWED_AVATAR_EXTENSIONS.test(file.name || '');
  const hasValidExtension = !file.name || ALLOWED_AVATAR_EXTENSIONS.test(file.name) || ALLOWED_AVATAR_MIME_TYPES.has((file.type || '').toLowerCase());

  if (!hasValidType || !hasValidExtension) {
    return 'Chỉ chấp nhận ảnh định dạng JPG, PNG hoặc WEBP hợp lệ.';
  }
  if (file.size <= 0) {
    return 'Tệp ảnh đại diện rỗng.';
  }
  if (file.size > MAX_AVATAR_SIZE_BYTES) {
    return 'Tải ảnh thất bại: Dung lượng vượt quá 5 MB.';
  }
  return '';
}

/**
 * Chuẩn hóa MIME type ảnh theo allowlist cố định để tránh trình duyệt diễn giải sai nội dung blob.
 */
export function resolveSafeAvatarMimeType(file) {
  const rawType = String(file?.type || '').toLowerCase();
  if (rawType === 'image/jpeg') return 'image/jpeg';
  if (rawType === 'image/png') return 'image/png';
  if (rawType === 'image/webp') return 'image/webp';
  const name = String(file?.name || '').toLowerCase();
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

/**
 * Chỉ cho phép URL xem trước có scheme `blob:` hợp lệ trước khi gán vào <img src> (chặn DOM XSS).
 */
export function sanitizeBlobPreviewUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.startsWith('blob:')) {
    return '';
  }
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'blob:' ? parsed.href : '';
  } catch {
    return '';
  }
}

/** Kiểm tra hợp lệ từng trường của form nhân viên; trả về chuỗi lỗi hoặc chuỗi rỗng. */
export function validateEmployeeField(name, value, { today = new Date() } = {}) {
  switch (name) {
    case 'username': {
      const trimmed = String(value ?? '').trim();
      if (!trimmed) return 'Vui lòng nhập tên đăng nhập.';
      if (!USERNAME_REGEX.test(trimmed)) {
        return 'Tên đăng nhập phải có 3–30 ký tự chữ, số hoặc dấu gạch dưới.';
      }
      return '';
    }
    case 'password': {
      const raw = String(value ?? '');
      if (!raw.trim()) return 'Vui lòng tạo mật khẩu.';
      if (raw.length < 8 || !hasRequiredPasswordChars(raw)) {
        return 'Mật khẩu tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và số.';
      }
      if (getUtf8ByteLength(raw) > 72) {
        return 'Mật khẩu không được vượt quá 72 byte UTF-8.';
      }
      return '';
    }
    case 'fullName': {
      const trimmed = String(value ?? '').trim();
      if (!trimmed) return 'Vui lòng nhập họ và tên.';
      if (trimmed.length < 2 || trimmed.length > 150) {
        return 'Họ và tên phải có 2–150 ký tự.';
      }
      return '';
    }
    case 'gender': {
      if (!value || !VALID_GENDERS.has(String(value).trim().toUpperCase())) {
        return 'Vui lòng chọn giới tính.';
      }
      return '';
    }
    case 'dateOfBirth': {
      const trimmed = String(value ?? '').trim();
      if (!trimmed) return 'Vui lòng chọn ngày sinh.';
      const isoDate = parseDisplayDateToIso(trimmed);
      if (!isoDate) return 'Ngày sinh phải đúng định dạng dd/mm/yyyy.';
      const { isPast, age } = calculateAgeFromIso(isoDate, today);
      if (!isPast) return 'Ngày sinh phải là ngày trong quá khứ.';
      if (age < EMPLOYEE_MIN_AGE || age > EMPLOYEE_MAX_AGE) {
        return 'Nhân viên phải từ 18 đến 120 tuổi.';
      }
      return '';
    }
    case 'citizenId': {
      const trimmed = String(value ?? '').trim();
      if (!trimmed) return 'Vui lòng nhập số CCCD.';
      if (!CITIZEN_ID_REGEX.test(trimmed)) {
        return 'Số CCCD phải gồm đúng 12 chữ số.';
      }
      return '';
    }
    case 'phoneNumber': {
      const trimmed = String(value ?? '').trim();
      if (!trimmed) return 'Vui lòng nhập số điện thoại.';
      if (!VN_MOBILE_REGEX.test(trimmed)) {
        return 'Số điện thoại phải đúng định dạng di động Việt Nam (0xxxxxxxxx hoặc +84xxxxxxxxx).';
      }
      return '';
    }
    case 'email': {
      const trimmed = String(value ?? '').trim();
      if (!trimmed) return 'Vui lòng nhập email.';
      if (trimmed.length > 254) return 'Email quá dài (tối đa 254 ký tự).';
      if (!EMAIL_REGEX.test(trimmed)) return 'Email không đúng định dạng.';
      return '';
    }
    case 'address': {
      const trimmed = String(value ?? '').trim();
      if (!trimmed) return '';
      if (trimmed.length < 5) return 'Địa chỉ phải có ít nhất 5 ký tự.';
      if (trimmed.length > 255) return 'Địa chỉ không được vượt quá 255 ký tự.';
      return '';
    }
    case 'cinemaId': {
      if (!value || !/^\d+$/.test(String(value).trim())) {
        return 'Vui lòng chọn rạp làm việc.';
      }
      return '';
    }
    case 'avatar': {
      return validateAvatarFile(value);
    }
    default:
      return '';
  }
}

/** Kiểm tra toàn bộ form Thêm nhân viên mới (gồm tất cả các trường bắt buộc và ảnh đại diện). */
export function validateEmployeeForm(values, avatarFile, options) {
  const fields = [
    'username',
    'password',
    'fullName',
    'gender',
    'dateOfBirth',
    'citizenId',
    'phoneNumber',
    'email',
    'address',
    'cinemaId',
  ];

  const errors = {};
  for (const field of fields) {
    const message = validateEmployeeField(field, values[field], options);
    if (message) errors[field] = message;
  }

  const avatarError = validateAvatarFile(avatarFile);
  if (avatarError) errors.avatar = avatarError;

  return errors;
}

/** Tạo FormData đúng whitelist tham số của POST /api/v1/admin/employees. */
export function buildCreateEmployeeFormData(values, avatarFile) {
  const formData = new FormData();
  const isoDob = parseDisplayDateToIso(values.dateOfBirth);

  formData.append('username', String(values.username ?? '').trim());
  formData.append('password', String(values.password ?? ''));
  formData.append('fullName', String(values.fullName ?? '').trim());
  formData.append('email', String(values.email ?? '').trim());
  formData.append('phoneNumber', String(values.phoneNumber ?? '').trim());
  formData.append('dateOfBirth', isoDob || '');
  formData.append('gender', String(values.gender ?? '').trim().toUpperCase());
  formData.append('citizenId', String(values.citizenId ?? '').trim());
  formData.append('cinemaId', String(values.cinemaId ?? '').trim());

  const trimmedAddress = String(values.address ?? '').trim();
  if (trimmedAddress) {
    formData.append('address', trimmedAddress);
  }

  if (avatarFile) {
    formData.append('avatar', avatarFile);
  }

  return formData;
}

const ERROR_CODE_FIELD_MAP = {
  USERNAME_EXISTS: 'username',
  EMAIL_EXISTS: 'email',
  PHONE_EXISTS: 'phoneNumber',
  CITIZEN_ID_EXISTS: 'citizenId',
  CINEMA_NOT_FOUND: 'cinemaId',
  CINEMA_INACTIVE: 'cinemaId',
  IMAGE_UPLOAD_FAILED: 'avatar',
};

const ERROR_CODE_FALLBACK_MESSAGE = {
  USERNAME_EXISTS: 'Tên đăng nhập đã tồn tại trong hệ thống.',
  EMAIL_EXISTS: 'Email đã được sử dụng cho tài khoản khác.',
  PHONE_EXISTS: 'Số điện thoại đã được sử dụng cho tài khoản khác.',
  CITIZEN_ID_EXISTS: 'Số CCCD đã tồn tại trong hệ thống.',
};

/** Ánh xạ lỗi trả về từ BE (GlobalExceptionHandler) sang lỗi từng trường và lỗi chung. */
export function mapCreateEmployeeApiErrors(error) {
  if (!error?.response) {
    return {
      fieldErrors: {},
      formError: 'Không thể kết nối đến máy chủ Backend. Vui lòng kiểm tra kết nối và thử lại.',
    };
  }

  const data = error.response.data || {};
  const fieldErrors = {};

  if (data.errors && typeof data.errors === 'object' && !Array.isArray(data.errors)) {
    for (const [field, message] of Object.entries(data.errors)) {
      if (typeof message === 'string' && message.trim()) {
        fieldErrors[field] = message;
      }
    }
  }

  const errorCode = data.errorCode || data.code;
  const mappedField = ERROR_CODE_FIELD_MAP[errorCode];
  if (mappedField) {
    if (errorCode === 'USERNAME_EXISTS' || errorCode === 'EMAIL_EXISTS') {
      fieldErrors[mappedField] = ERROR_CODE_FALLBACK_MESSAGE[errorCode];
    } else if (!fieldErrors[mappedField]) {
      fieldErrors[mappedField] =
        data.message || ERROR_CODE_FALLBACK_MESSAGE[errorCode] || 'Dữ liệu không hợp lệ.';
    }
  }

  if (errorCode === 'IMAGE_UPLOAD_FAILED' || errorCode === 'AVATAR_UPLOAD_FAILED') {
    fieldErrors.avatar = data.message || 'Tải ảnh thất bại: Lỗi kết nối Cloudinary.';
  }

  let formError = '';
  if (Object.keys(fieldErrors).length === 0) {
    formError = data.message || 'Không thể tạo nhân viên. Vui lòng kiểm tra lại thông tin và thử lại.';
  }

  return { fieldErrors, formError };
}
