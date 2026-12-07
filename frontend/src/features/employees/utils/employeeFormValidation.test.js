import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCreateEmployeeFormData,
  formatDateInputMask,
  formatIsoDateToDisplay,
  mapCreateEmployeeApiErrors,
  parseDisplayDateToIso,
  validateAvatarFile,
  validateEmployeeForm,
} from './employeeFormValidation.js';

const TODAY = new Date('2026-12-04T00:00:00Z');

function createValidValues() {
  return {
    username: 'nv_minhhoang',
    password: 'Password123',
    fullName: 'Lê Minh Hoàng',
    gender: 'MALE',
    dateOfBirth: '15/08/1998',
    citizenId: '048098001234',
    phoneNumber: '0905123456',
    email: 'hoang.le@galaxycinema.vn',
    address: '116 Nguyễn Du, Quận 1, TP. Hồ Chí Minh',
    cinemaId: '1',
  };
}

function createValidFile() {
  return new File([new Uint8Array(1024)], 'avatar.jpg', { type: 'image/jpeg' });
}

test('parseDisplayDateToIso và formatIsoDateToDisplay chuyển đổi đúng dd/mm/yyyy <-> yyyy-MM-dd', () => {
  assert.equal(parseDisplayDateToIso('15/08/1998'), '1998-08-15');
  assert.equal(parseDisplayDateToIso('31/02/2000'), null);
  assert.equal(parseDisplayDateToIso('1998-08-15'), null);
  assert.equal(formatIsoDateToDisplay('1998-08-15'), '15/08/1998');
  assert.equal(formatDateInputMask('15081998'), '15/08/1998');
});

test('validateEmployeeForm trả về rỗng khi tất cả dữ liệu và avatar hợp lệ', () => {
  const errors = validateEmployeeForm(createValidValues(), createValidFile(), { today: TODAY });
  assert.deepEqual(errors, {});
});

test('validateEmployeeForm bắt đủ lỗi form rỗng, CCCD sai, tuổi < 18, địa chỉ quá ngắn', () => {
  const emptyErrors = validateEmployeeForm(
    {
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
    },
    null,
    { today: TODAY },
  );

  assert.ok(emptyErrors.username);
  assert.ok(emptyErrors.password);
  assert.ok(emptyErrors.fullName);
  assert.ok(emptyErrors.gender);
  assert.ok(emptyErrors.dateOfBirth);
  assert.ok(emptyErrors.citizenId);
  assert.ok(emptyErrors.phoneNumber);
  assert.ok(emptyErrors.email);
  assert.ok(emptyErrors.cinemaId);
  assert.ok(emptyErrors.avatar);
  assert.equal(emptyErrors.address, undefined);

  const badErrors = validateEmployeeForm(
    {
      ...createValidValues(),
      citizenId: '04809800',
      dateOfBirth: '15/08/2012',
      address: '123',
    },
    createValidFile(),
    { today: TODAY },
  );

  assert.equal(badErrors.citizenId, 'Số CCCD phải gồm đúng 12 chữ số.');
  assert.equal(badErrors.dateOfBirth, 'Nhân viên phải từ 18 đến 120 tuổi.');
  assert.equal(badErrors.address, 'Địa chỉ phải có ít nhất 5 ký tự.');
});

test('validateAvatarFile từ chối file sai định dạng hoặc vượt quá 5 MB', () => {
  const gifFile = new File([new Uint8Array(100)], 'avatar.gif', { type: 'image/gif' });
  assert.match(validateAvatarFile(gifFile), /JPG, PNG hoặc WEBP/);

  const bigFile = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' });
  assert.match(validateAvatarFile(bigFile), /vượt quá 5 MB/);
});

test('buildCreateEmployeeFormData chỉ chứa đúng các trường whitelist và bỏ address nếu rỗng', () => {
  const values = { ...createValidValues(), address: '   ' };
  const file = createValidFile();
  const formData = buildCreateEmployeeFormData(values, file);

  assert.deepEqual(Array.from(formData.keys()).sort(), [
    'avatar',
    'cinemaId',
    'citizenId',
    'dateOfBirth',
    'email',
    'fullName',
    'gender',
    'password',
    'phoneNumber',
    'username',
  ]);
  assert.equal(formData.get('dateOfBirth'), '1998-08-15');
  assert.equal(formData.get('gender'), 'MALE');
  assert.equal(formData.get('role'), null);
  assert.equal(formData.get('status'), null);
  assert.equal(formData.get('avatarUrl'), null);
});

test('mapCreateEmployeeApiErrors ánh xạ đúng lỗi từ BE và lỗi mạng', () => {
  const usernameDup = mapCreateEmployeeApiErrors({
    response: {
      data: {
        errorCode: 'USERNAME_EXISTS',
        message: 'Tên đăng nhập đã tồn tại trong hệ thống.',
        errors: { username: 'Tên đăng nhập đã tồn tại trong hệ thống.' },
      },
    },
  });
  assert.equal(usernameDup.fieldErrors.username, 'Tên đăng nhập đã tồn tại trong hệ thống.');
  assert.equal(usernameDup.formError, '');

  const avatarErr = mapCreateEmployeeApiErrors({
    response: {
      data: {
        errorCode: 'VALIDATION_ERROR',
        errors: { avatar: 'Ảnh đại diện không được vượt quá 5 MB.' },
      },
    },
  });
  assert.equal(avatarErr.fieldErrors.avatar, 'Ảnh đại diện không được vượt quá 5 MB.');

  const networkErr = mapCreateEmployeeApiErrors(new Error('Network Error'));
  assert.match(networkErr.formError, /Không thể kết nối/);
});
