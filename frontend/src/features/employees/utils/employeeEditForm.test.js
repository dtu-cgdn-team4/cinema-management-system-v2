import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildUpdateEmployeeRequest,
  createInitialEditFormValues,
  getChangedEditFields,
  mapResetPasswordApiErrors,
  mapUpdateEmployeeApiErrors,
  normalizeIncomingGender,
  validateEmployeeEditForm,
  validateResetPasswordForm,
} from './employeeEditForm.js';

const TODAY = new Date('2026-12-04T00:00:00Z');

function createEmployeeDetail(overrides = {}) {
  return {
    id: 42,
    employeeCode: 'NV000042',
    username: 'nv_minhhoang',
    fullName: 'Lê Minh Hoàng',
    gender: 'MALE',
    dateOfBirth: '1998-08-15',
    citizenId: '048098001234',
    phoneNumber: '0905123456',
    email: 'hoang.le@galaxycinema.vn',
    address: '116 Nguyễn Du, Quận 1, TP. Hồ Chí Minh',
    cinemaId: 1,
    role: 'NHAN_VIEN',
    status: 'ACTIVE',
    avatarUrl: 'https://res.cloudinary.com/demo/image/upload/nv42.jpg',
    ...overrides,
  };
}

function createValidFile() {
  return new File([new Uint8Array(1024)], 'avatar.jpg', { type: 'image/jpeg' });
}

test('normalizeIncomingGender chuẩn hóa đúng mã và nhãn tiếng Việt về MALE/FEMALE/OTHER', () => {
  assert.equal(normalizeIncomingGender('MALE'), 'MALE');
  assert.equal(normalizeIncomingGender('Nam'), 'MALE');
  assert.equal(normalizeIncomingGender('FEMALE'), 'FEMALE');
  assert.equal(normalizeIncomingGender('Nữ'), 'FEMALE');
  assert.equal(normalizeIncomingGender('nu'), 'FEMALE');
  assert.equal(normalizeIncomingGender('OTHER'), 'OTHER');
  assert.equal(normalizeIncomingGender('Khác'), 'OTHER');
  assert.equal(normalizeIncomingGender('khac'), 'OTHER');
  assert.equal(normalizeIncomingGender('UNKNOWN'), '');
  assert.equal(normalizeIncomingGender(null), '');
});

test('createInitialEditFormValues map đúng yyyy-MM-dd -> dd/mm/yyyy, gender, cinemaId và address null -> rỗng', () => {
  const employee = createEmployeeDetail({
    fullName: '  Lê Minh Hoàng  ',
    gender: 'Nữ',
    dateOfBirth: '1998-08-15',
    citizenId: ' 048098001234 ',
    phoneNumber: ' 0905123456 ',
    email: ' hoang.le@galaxycinema.vn ',
    address: null,
    cinemaId: 3,
  });

  assert.deepEqual(createInitialEditFormValues(employee), {
    fullName: 'Lê Minh Hoàng',
    gender: 'FEMALE',
    dateOfBirth: '15/08/1998',
    citizenId: '048098001234',
    phoneNumber: '0905123456',
    email: 'hoang.le@galaxycinema.vn',
    address: '',
    cinemaId: '3',
  });
});

test('validateEmployeeEditForm cho phép avatarFile = null, không validate username/password và bắt đúng lỗi các trường', () => {
  const baseValues = createInitialEditFormValues(createEmployeeDetail());
  assert.deepEqual(validateEmployeeEditForm(baseValues, null, { today: TODAY }), {});

  const emptyAddressValues = { ...baseValues, address: '   ' };
  assert.deepEqual(validateEmployeeEditForm(emptyAddressValues, null, { today: TODAY }), {});

  const invalidValues = {
    ...baseValues,
    username: '',
    password: '123',
    phoneNumber: '0123456789',
    email: 'khong-hop-le',
    citizenId: '12345',
    dateOfBirth: '15/08/2012',
    address: '123',
  };

  const errors = validateEmployeeEditForm(invalidValues, null, { today: TODAY });
  assert.equal(errors.username, undefined);
  assert.equal(errors.password, undefined);
  assert.ok(errors.phoneNumber);
  assert.ok(errors.email);
  assert.equal(errors.citizenId, 'Số CCCD phải gồm đúng 12 chữ số.');
  assert.equal(errors.dateOfBirth, 'Nhân viên phải từ 18 đến 120 tuổi.');
  assert.equal(errors.address, 'Địa chỉ phải có ít nhất 5 ký tự.');
  assert.equal(errors.avatar, undefined);
});

test('validateEmployeeEditForm từ chối avatar sai định dạng hoặc vượt quá 5 MB', () => {
  const values = createInitialEditFormValues(createEmployeeDetail());

  const gifFile = new File([new Uint8Array(100)], 'avatar.gif', { type: 'image/gif' });
  const gifErrors = validateEmployeeEditForm(values, gifFile, { today: TODAY });
  assert.match(gifErrors.avatar, /JPG, PNG hoặc WEBP/);

  const bigFile = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' });
  const bigErrors = validateEmployeeEditForm(values, bigFile, { today: TODAY });
  assert.match(bigErrors.avatar, /vượt quá 5 MB/);
});

test('buildUpdateEmployeeRequest thay đổi 1 hoặc nhiều field không kèm avatar trả về mode json chỉ gồm các field đổi', () => {
  const initial = createEmployeeDetail();
  const values = createInitialEditFormValues(initial);

  const singleChange = buildUpdateEmployeeRequest(
    initial,
    { ...values, fullName: '  Lê Minh Hoàng Anh  ' },
    null,
  );
  assert.equal(singleChange.mode, 'json');
  assert.deepEqual(singleChange.payload, { fullName: 'Lê Minh Hoàng Anh' });
  assert.equal('avatar' in singleChange.payload, false);
  assert.equal('avatarUrl' in singleChange.payload, false);

  const multiChange = buildUpdateEmployeeRequest(
    initial,
    {
      ...values,
      email: 'hoang.anh@galaxycinema.vn',
      phoneNumber: '+84905999888',
      dateOfBirth: '20/10/1995',
      gender: 'OTHER',
      cinemaId: '5',
    },
    null,
  );
  assert.equal(multiChange.mode, 'json');
  assert.deepEqual(multiChange.payload, {
    email: 'hoang.anh@galaxycinema.vn',
    phoneNumber: '+84905999888',
    dateOfBirth: '1995-10-20',
    gender: 'OTHER',
    cinemaId: 5,
  });
  assert.equal(typeof multiChange.payload.cinemaId, 'number');
});

test('buildUpdateEmployeeRequest xử lý đúng trường address khi xóa trắng và khi vốn null/rỗng không đổi', () => {
  const withAddress = createEmployeeDetail({ address: '116 Nguyễn Du' });
  const clearedValues = { ...createInitialEditFormValues(withAddress), address: '   ' };
  const clearedReq = buildUpdateEmployeeRequest(withAddress, clearedValues, null);
  assert.equal(clearedReq.mode, 'json');
  assert.deepEqual(clearedReq.payload, { address: '' });

  const withoutAddress = createEmployeeDetail({ address: null });
  const untouchedValues = { ...createInitialEditFormValues(withoutAddress), address: '   ' };
  const untouchedReq = buildUpdateEmployeeRequest(withoutAddress, untouchedValues, null);
  assert.equal(untouchedReq.mode, 'json');
  assert.deepEqual(untouchedReq.payload, {});
  assert.equal('address' in untouchedReq.payload, false);
});

test('buildUpdateEmployeeRequest khi chọn avatar trả về mode multipart FormData chỉ gồm avatar và field thay đổi, loại bỏ field cấm', () => {
  const initial = createEmployeeDetail();
  const values = {
    ...createInitialEditFormValues(initial),
    cinemaId: '2',
    fullName: 'Trần Minh Tâm',
    username: 'hacked_user',
    password: 'HackedPassword1',
    role: 'ADMIN',
    status: 'DISABLED',
    avatarUrl: 'https://evil.example/avatar.jpg',
    employeeCode: 'NV999999',
    id: 999,
  };
  const avatarFile = createValidFile();

  const request = buildUpdateEmployeeRequest(initial, values, avatarFile);
  assert.equal(request.mode, 'multipart');
  assert.ok(request.payload instanceof FormData);
  assert.deepEqual(Array.from(request.payload.keys()).sort(), ['avatar', 'cinemaId', 'fullName']);
  assert.equal(request.payload.get('cinemaId'), '2');
  assert.equal(request.payload.get('fullName'), 'Trần Minh Tâm');
  assert.equal(request.payload.get('avatar'), avatarFile);

  for (const forbidden of ['username', 'password', 'role', 'status', 'avatarUrl', 'employeeCode', 'id']) {
    assert.equal(request.payload.get(forbidden), null);
    assert.equal(forbidden in request.changedFields, false);
  }
});

test('getChangedEditFields bỏ qua email chỉ khác chữ hoa/thường và trả rỗng khi không có thay đổi', () => {
  const initial = createEmployeeDetail({ email: 'Hoang.Le@GalaxyCinema.vn' });
  const values = {
    ...createInitialEditFormValues(initial),
    email: 'hoang.le@galaxycinema.vn',
  };
  assert.deepEqual(getChangedEditFields(initial, values), {});
});

test('mapUpdateEmployeeApiErrors ánh xạ đầy đủ các mã lỗi BE và lỗi mạng', () => {
  const emailExists = mapUpdateEmployeeApiErrors({
    response: { status: 409, data: { errorCode: 'EMAIL_EXISTS', message: 'Email đã tồn tại.' } },
  });
  assert.equal(emailExists.fieldErrors.email, 'Email đã tồn tại.');
  assert.equal(emailExists.formError, '');
  assert.equal(emailExists.isNotFound, false);
  assert.equal(emailExists.isDisabled, false);

  const phoneExists = mapUpdateEmployeeApiErrors({
    response: { status: 409, data: { errorCode: 'PHONE_EXISTS', message: 'SĐT đã tồn tại.' } },
  });
  assert.equal(phoneExists.fieldErrors.phoneNumber, 'SĐT đã tồn tại.');
  assert.equal(phoneExists.formError, '');

  const citizenExists = mapUpdateEmployeeApiErrors({
    response: { status: 409, data: { errorCode: 'CITIZEN_ID_EXISTS', message: 'CCCD đã tồn tại.' } },
  });
  assert.equal(citizenExists.fieldErrors.citizenId, 'CCCD đã tồn tại.');
  assert.equal(citizenExists.formError, '');

  const cinemaInactive = mapUpdateEmployeeApiErrors({
    response: { status: 400, data: { errorCode: 'CINEMA_INACTIVE', message: 'Rạp ngừng hoạt động.' } },
  });
  assert.equal(cinemaInactive.fieldErrors.cinemaId, 'Rạp ngừng hoạt động.');
  assert.equal(cinemaInactive.formError, '');
  assert.equal(cinemaInactive.isNotFound, false);

  const cinemaNotFound404 = mapUpdateEmployeeApiErrors({
    response: { status: 404, data: { errorCode: 'CINEMA_NOT_FOUND', message: 'Không tìm thấy rạp.' } },
  });
  assert.equal(cinemaNotFound404.fieldErrors.cinemaId, 'Không tìm thấy rạp.');
  assert.equal(cinemaNotFound404.isNotFound, false);

  const uploadFailed = mapUpdateEmployeeApiErrors({
    response: { status: 500, data: { errorCode: 'IMAGE_UPLOAD_FAILED', message: 'Lỗi Cloudinary.' } },
  });
  assert.equal(uploadFailed.fieldErrors.avatar, 'Lỗi Cloudinary.');
  assert.equal(uploadFailed.formError, '');

  const notFound = mapUpdateEmployeeApiErrors({
    response: { status: 404, data: { errorCode: 'EMPLOYEE_NOT_FOUND', message: 'Không tìm thấy nhân viên.' } },
  });
  assert.equal(notFound.isNotFound, true);
  assert.equal(notFound.isDisabled, false);
  assert.equal(notFound.formError, 'Không tìm thấy nhân viên.');

  const disabled = mapUpdateEmployeeApiErrors({
    response: { status: 409, data: { errorCode: 'ACCOUNT_DISABLED', message: 'Tài khoản đã bị vô hiệu hóa.' } },
  });
  assert.equal(disabled.isDisabled, true);
  assert.equal(disabled.isNotFound, false);
  assert.equal(disabled.formError, 'Tài khoản đã bị vô hiệu hóa.');

  const validationError = mapUpdateEmployeeApiErrors({
    response: {
      status: 400,
      data: {
        errorCode: 'VALIDATION_ERROR',
        message: 'Dữ liệu không hợp lệ.',
        errors: {
          fullName: 'Họ tên không hợp lệ.',
          email: 'Email sai định dạng.',
        },
      },
    },
  });
  assert.deepEqual(validationError.fieldErrors, {
    fullName: 'Họ tên không hợp lệ.',
    email: 'Email sai định dạng.',
  });
  assert.equal(validationError.formError, '');

  const networkError = mapUpdateEmployeeApiErrors(new Error('Network Error'));
  assert.equal(networkError.errorCode, 'NETWORK_ERROR');
  assert.deepEqual(networkError.fieldErrors, {});
  assert.match(networkError.formError, /Không thể kết nối/);
  assert.equal(networkError.isNotFound, false);
  assert.equal(networkError.isDisabled, false);
});

test('validateResetPasswordForm kiểm tra trống, mật khẩu yếu, > 72 byte UTF-8, xác nhận không khớp và giữ nguyên khoảng trắng', () => {
  assert.deepEqual(validateResetPasswordForm({ newPassword: '', confirmPassword: '' }), {
    newPassword: 'Vui lòng nhập mật khẩu mới.',
    confirmPassword: 'Vui lòng nhập lại mật khẩu mới.',
  });

  assert.deepEqual(validateResetPasswordForm({ newPassword: '   ', confirmPassword: '   ' }), {
    newPassword: 'Vui lòng nhập mật khẩu mới.',
    confirmPassword: 'Vui lòng nhập lại mật khẩu mới.',
  });

  const weakErrors = validateResetPasswordForm({ newPassword: 'password', confirmPassword: 'password' });
  assert.equal(
    weakErrors.newPassword,
    'Mật khẩu mới tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và số.',
  );
  assert.equal(weakErrors.confirmPassword, undefined);

  // 3 ký tự ASCII + 24 ký tự 'ế' (3 byte/ký tự) = 27 ký tự nhưng 75 byte UTF-8 (> 72 byte)
  const overUtf8Limit = `Ab1${'ế'.repeat(24)}`;
  const utf8Errors = validateResetPasswordForm({
    newPassword: overUtf8Limit,
    confirmPassword: overUtf8Limit,
  });
  assert.match(utf8Errors.newPassword, /72 byte UTF-8/);
  assert.equal(utf8Errors.confirmPassword, undefined);

  // Không trim khi so sánh: có khoảng trắng ở đầu/cuối phải khớp chính xác
  const mismatchSpaceErrors = validateResetPasswordForm({
    newPassword: 'Abc12345 ',
    confirmPassword: 'Abc12345',
  });
  assert.deepEqual(mismatchSpaceErrors, {
    confirmPassword: 'Mật khẩu xác nhận không khớp.',
  });

  // Hợp lệ kể cả khi có khoảng trắng nếu 2 ô khớp nhau và đạt policy
  assert.deepEqual(
    validateResetPasswordForm({ newPassword: ' Abc12345 ', confirmPassword: ' Abc12345 ' }),
    {},
  );
});

test('mapResetPasswordApiErrors ánh xạ VALIDATION_ERROR theo field, EMPLOYEE_NOT_FOUND, ACCOUNT_DISABLED, auth/invalid và lỗi mạng', () => {
  const validationError = mapResetPasswordApiErrors({
    response: {
      status: 400,
      data: {
        errorCode: 'VALIDATION_ERROR',
        message: 'Dữ liệu không hợp lệ.',
        errors: {
          newPassword: 'Mật khẩu mới không đạt yêu cầu.',
          confirmPassword: 'Mật khẩu xác nhận không khớp.',
        },
      },
    },
  });
  assert.deepEqual(validationError.fieldErrors, {
    newPassword: 'Mật khẩu mới không đạt yêu cầu.',
    confirmPassword: 'Mật khẩu xác nhận không khớp.',
  });
  assert.equal(validationError.formError, '');
  assert.equal(validationError.isNotFound, false);
  assert.equal(validationError.isDisabled, false);

  const notFound = mapResetPasswordApiErrors({
    response: {
      status: 404,
      data: { errorCode: 'EMPLOYEE_NOT_FOUND', message: 'Không tìm thấy nhân viên.' },
    },
  });
  assert.equal(notFound.isNotFound, true);
  assert.equal(notFound.isDisabled, false);
  assert.equal(notFound.formError, 'Không tìm thấy nhân viên.');

  const disabled = mapResetPasswordApiErrors({
    response: {
      status: 409,
      data: { errorCode: 'ACCOUNT_DISABLED', message: 'Tài khoản đã bị vô hiệu hóa.' },
    },
  });
  assert.equal(disabled.isDisabled, true);
  assert.equal(disabled.isNotFound, false);
  assert.equal(disabled.formError, 'Tài khoản đã bị vô hiệu hóa.');

  const invalidRequest = mapResetPasswordApiErrors({
    response: {
      status: 400,
      data: { errorCode: 'INVALID_REQUEST', message: 'Yêu cầu không hợp lệ.' },
    },
  });
  assert.equal(invalidRequest.formError, 'Yêu cầu không hợp lệ.');

  const forbidden = mapResetPasswordApiErrors({
    response: {
      status: 403,
      data: { errorCode: 'FORBIDDEN' },
    },
  });
  assert.match(forbidden.formError, /không có quyền/);

  const unauthorized = mapResetPasswordApiErrors({
    response: {
      status: 401,
      data: { errorCode: 'UNAUTHORIZED' },
    },
  });
  assert.match(unauthorized.formError, /Phiên đăng nhập/);

  const networkError = mapResetPasswordApiErrors(new Error('Network Error'));
  assert.deepEqual(networkError.fieldErrors, {});
  assert.equal(
    networkError.formError,
    'Không thể kết nối đến máy chủ Backend. Vui lòng kiểm tra kết nối và thử lại.',
  );
  assert.equal(networkError.isNotFound, false);
  assert.equal(networkError.isDisabled, false);
});
