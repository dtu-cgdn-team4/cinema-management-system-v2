import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPromoteFormData,
  createInitialPromoteForm,
  mapPromoteApiErrors,
  summarizeMissingCustomerInfo,
  validateLookupIdentifier,
  validatePromoteForm,
} from './customerPromotion.js';

test('validateLookupIdentifier rejects blank and overly long values', () => {
  assert.ok(validateLookupIdentifier('   '));
  assert.ok(validateLookupIdentifier('a'.repeat(255)));
  assert.equal(validateLookupIdentifier('kh_minhtuan'), '');
  assert.equal(validateLookupIdentifier('minhtuan@example.com'), '');
});

test('createInitialPromoteForm keeps masked/unknown fields empty instead of prefilling fake values', () => {
  const form = createInitialPromoteForm({
    customerId: 42,
    username: 'kh_minhtuan',
    fullName: 'Nguyễn Minh Tuấn',
    maskedEmail: 'm***@example.com',
    maskedPhoneNumber: '091***678',
    maskedCitizenId: '********1234',
  });
  assert.equal(form.fullName, 'Nguyễn Minh Tuấn');
  assert.equal(form.email, '');
  assert.equal(form.phoneNumber, '');
  assert.equal(form.citizenId, '');
  assert.equal(form.dateOfBirth, '');
  assert.equal(form.gender, '');
  assert.equal(form.address, '');
  assert.equal(form.clearAddress, false);
});

test('validatePromoteForm requires avatar when hasManagedAvatar is false even if googleLinked is true', () => {
  const errors = validatePromoteForm({
    customer: {
      customerId: 10,
      fullName: 'Nguyễn Minh Tuấn',
      maskedEmail: 'm***@example.com',
      maskedPhoneNumber: '091***678',
      maskedCitizenId: '********1234',
      googleLinked: true,
      hasManagedAvatar: false,
    },
    formValues: {
      fullName: 'Nguyễn Minh Tuấn',
      email: '',
      phoneNumber: '',
      citizenId: '',
      dateOfBirth: '',
      gender: '',
      address: '',
      clearAddress: false,
      cinemaId: '1',
    },
    avatarFile: null,
  });

  assert.ok(errors.avatar);
  assert.equal(errors.email, undefined);
  assert.equal(errors.phoneNumber, undefined);
  assert.equal(errors.citizenId, undefined);
});

test('validatePromoteForm allows omitting avatar when hasManagedAvatar is true', () => {
  const errors = validatePromoteForm({
    customer: {
      customerId: 10,
      fullName: 'Nguyễn Minh Tuấn',
      maskedEmail: 'm***@example.com',
      maskedPhoneNumber: '091***678',
      maskedCitizenId: '********1234',
      googleLinked: false,
      hasManagedAvatar: true,
    },
    formValues: {
      fullName: 'Nguyễn Minh Tuấn',
      email: '',
      phoneNumber: '',
      citizenId: '',
      dateOfBirth: '',
      gender: '',
      address: '',
      clearAddress: false,
      cinemaId: '1',
    },
    avatarFile: null,
  });

  assert.deepEqual(errors, {});
});

test('validatePromoteForm requires missing masked fields when customer lacks them', () => {
  const errors = validatePromoteForm({
    customer: {
      customerId: 10,
      fullName: 'Nguyễn Minh Tuấn',
      maskedEmail: null,
      maskedPhoneNumber: null,
      maskedCitizenId: null,
      hasManagedAvatar: true,
    },
    formValues: {
      fullName: 'Nguyễn Minh Tuấn',
      email: '',
      phoneNumber: '',
      citizenId: '',
      dateOfBirth: '',
      gender: '',
      address: '',
      clearAddress: false,
      cinemaId: '',
    },
    avatarFile: null,
  });

  assert.ok(errors.email);
  assert.ok(errors.phoneNumber);
  assert.ok(errors.citizenId);
  assert.ok(errors.cinemaId);
});

test('buildPromoteFormData omits untouched fields and whitelists allowed keys only', () => {
  const formData = buildPromoteFormData({
    customer: {
      customerId: 99,
      fullName: 'Nguyễn Minh Tuấn',
      username: 'kh_minhtuan',
    },
    formValues: {
      fullName: 'Nguyễn Minh Tuấn',
      email: '',
      phoneNumber: '',
      citizenId: '079098001234',
      dateOfBirth: '12/05/1995',
      gender: 'MALE',
      address: '',
      clearAddress: false,
      cinemaId: '3',
    },
    avatarFile: null,
  });

  const keys = Array.from(formData.keys());
  assert.deepEqual(keys.sort(), ['cinemaId', 'citizenId', 'customerId', 'dateOfBirth', 'gender']);
  assert.equal(formData.get('customerId'), '99');
  assert.equal(formData.get('cinemaId'), '3');
  assert.equal(formData.get('dateOfBirth'), '1995-05-12');
  assert.equal(formData.get('gender'), 'MALE');
  assert.equal(formData.get('citizenId'), '079098001234');
});

test('buildPromoteFormData sends empty address only when clearAddress is true', () => {
  const formData = buildPromoteFormData({
    customer: { customerId: 5, fullName: 'A B' },
    formValues: {
      fullName: 'A B',
      clearAddress: true,
      address: '',
      cinemaId: '1',
    },
    avatarFile: null,
  });
  assert.equal(formData.has('address'), true);
  assert.equal(formData.get('address'), '');
});

test('mapPromoteApiErrors maps field errors and IMAGE_UPLOAD_FAILED', () => {
  const mapped = mapPromoteApiErrors({
    response: {
      data: {
        errorCode: 'PHONE_EXISTS',
        message: 'Số điện thoại đã tồn tại.',
        errors: { phoneNumber: 'Số điện thoại đã tồn tại.' },
      },
    },
  });
  assert.equal(mapped.errorCode, 'PHONE_EXISTS');
  assert.equal(mapped.fieldErrors.phoneNumber, 'Số điện thoại đã tồn tại.');
  assert.equal(mapped.isAvatarUploadFailure, false);

  const uploadErr = mapPromoteApiErrors({
    response: {
      data: {
        errorCode: 'IMAGE_UPLOAD_FAILED',
        message: 'Upload Cloudinary lỗi',
      },
    },
  });
  assert.equal(uploadErr.isAvatarUploadFailure, true);
  assert.ok(uploadErr.fieldErrors.avatar);
});

test('summarizeMissingCustomerInfo reports missing fields accurately', () => {
  const missing = summarizeMissingCustomerInfo({
    fullName: 'Nguyễn Minh Tuấn',
    maskedEmail: 'm***@example.com',
    maskedPhoneNumber: null,
    maskedCitizenId: null,
    hasManagedAvatar: false,
  });
  assert.deepEqual(missing, ['Số điện thoại', 'CCCD 12 số', 'Ảnh nhân viên', 'Rạp làm việc']);
});
