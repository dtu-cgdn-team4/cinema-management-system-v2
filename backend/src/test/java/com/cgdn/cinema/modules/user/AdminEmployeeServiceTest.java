package com.cgdn.cinema.modules.user;

import com.cgdn.cinema.common.constants.AppConstants;
import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.infrastructure.storage.AvatarFileValidator;
import com.cgdn.cinema.infrastructure.storage.AvatarStorageService;
import com.cgdn.cinema.infrastructure.storage.AvatarUploadResult;
import com.cgdn.cinema.modules.cinema.entity.Cinema;
import com.cgdn.cinema.modules.cinema.service.CinemaService;
import com.cgdn.cinema.modules.user.dto.request.ChangePasswordRequest;
import com.cgdn.cinema.modules.user.dto.request.CreateEmployeeRequest;
import com.cgdn.cinema.modules.user.dto.request.PromoteEmployeeRequest;
import com.cgdn.cinema.modules.user.dto.request.UpdateEmployeeRequest;
import com.cgdn.cinema.modules.user.entity.User;
import com.cgdn.cinema.modules.user.repository.UserRepository;
import com.cgdn.cinema.modules.user.service.AdminEmployeeService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.SimpleTransactionStatus;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AdminEmployeeServiceTest {

    private static final byte[] VALID_PNG = new byte[]{
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x01, 0x02
    };

    private UserRepository userRepository;
    private CinemaService cinemaService;
    private AvatarStorageService avatarStorageService;
    private PasswordEncoder passwordEncoder;
    private AdminEmployeeService service;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        cinemaService = mock(CinemaService.class);
        avatarStorageService = mock(AvatarStorageService.class);
        passwordEncoder = new BCryptPasswordEncoder();
        PlatformTransactionManager txManager = new PlatformTransactionManager() {
            @Override
            public TransactionStatus getTransaction(TransactionDefinition definition) {
                return new SimpleTransactionStatus();
            }

            @Override
            public void commit(TransactionStatus status) {
            }

            @Override
            public void rollback(TransactionStatus status) {
            }
        };
        Clock clock = Clock.fixed(Instant.parse("2026-12-01T10:00:00Z"), AppConstants.ZONE);
        service = new AdminEmployeeService(
                userRepository,
                cinemaService,
                new AvatarFileValidator(),
                avatarStorageService,
                passwordEncoder,
                txManager,
                clock);

        Cinema activeCinema = new Cinema();
        activeCinema.setId(1L);
        activeCinema.setName("Galaxy Landmark 81");
        activeCinema.setStatus(RecordStatus.ACTIVE.getCode());
        when(cinemaService.requireActiveCinema(1L)).thenReturn(activeCinema);
    }

    @Test
    void createEmployee_cleansUpUploadedAvatarWhenDbThrowsUniqueViolation() {
        CreateEmployeeRequest req = validCreateRequest();
        MockMultipartFile avatar = new MockMultipartFile("avatar", "emp.png", "image/png", VALID_PNG);
        when(avatarStorageService.uploadEmployeeAvatar(any(), any()))
                .thenReturn(new AvatarUploadResult("https://cdn.example/emp.png", "cinema/employees/avatars/emp1"));
        when(userRepository.saveAndFlush(any(User.class)))
                .thenThrow(new DataIntegrityViolationException("Duplicate entry for key 'nguoi_dung.uq_nguoi_dung_cccd'"));

        assertThatThrownBy(() -> service.createEmployee(req, avatar, 1L, "admin"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException biz = (BusinessException) ex;
                    assertThat(biz.getErrorCode()).isEqualTo(ErrorCode.CITIZEN_ID_EXISTS);
                    assertThat(biz.field()).isEqualTo("citizenId");
                });

        verify(avatarStorageService).deleteAvatarQuietly("cinema/employees/avatars/emp1");
    }

    @Test
    void promoteCustomer_doesNotChangeRoleWhenAvatarUploadFails() {
        User customer = sampleCustomer(10L);
        when(userRepository.findById(10L)).thenReturn(Optional.of(customer));
        when(avatarStorageService.uploadEmployeeAvatar(any(), any()))
                .thenThrow(new BusinessException(ErrorCode.IMAGE_UPLOAD_FAILED));

        PromoteEmployeeRequest req = new PromoteEmployeeRequest();
        req.setCustomerId(10L);
        req.setCinemaId(1L);
        req.setCitizenId("048202009999");

        MockMultipartFile avatar = new MockMultipartFile("avatar", "emp.png", "image/png", VALID_PNG);

        assertThatThrownBy(() -> service.promoteCustomer(
                req, Set.of("customerId", "cinemaId", "citizenId"), avatar, 1L, "admin"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.IMAGE_UPLOAD_FAILED);

        assertThat(customer.getRole()).isEqualTo(Role.KHACH_HANG);
        assertThat(customer.getCinemaId()).isNull();
        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void promoteCustomer_deletesOldManagedAvatarOnlyAfterCommit() {
        User customer = sampleCustomer(10L);
        customer.setAvatarUrl("https://cdn.example/cinema/employees/avatars/old.png");

        when(userRepository.findById(10L)).thenReturn(Optional.of(customer));
        when(userRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(customer));
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(avatarStorageService.uploadEmployeeAvatar(any(), any()))
                .thenReturn(new AvatarUploadResult("https://cdn.example/new.png", "cinema/employees/avatars/new"));

        PromoteEmployeeRequest req = new PromoteEmployeeRequest();
        req.setCustomerId(10L);
        req.setCinemaId(1L);
        req.setCitizenId("048202009999");
        req.setPhoneNumber("+84905123456");

        MockMultipartFile avatar = new MockMultipartFile("avatar", "new.png", "image/png", VALID_PNG);
        var response = service.promoteCustomer(
                req,
                Set.of("customerId", "cinemaId", "citizenId", "phoneNumber"),
                avatar,
                1L,
                "admin");

        assertThat(response.role()).isEqualTo(Role.NHAN_VIEN);
        assertThat(response.phoneNumber()).isEqualTo("0905123456");
        assertThat(response.avatarUrl()).isEqualTo("https://cdn.example/new.png");
        verify(avatarStorageService).deleteAvatarQuietly("cinema/employees/avatars/old");
    }

    @Test
    void createEmployee_rejectsUnder18AndAcceptsExactly18YearsOld() {
        CreateEmployeeRequest under18 = validCreateRequest();
        // Clock cố định là 2026-12-01 => 2008-12-02 mới 17 tuổi.
        under18.setDateOfBirth(LocalDate.of(2008, 12, 2));
        MockMultipartFile avatar = new MockMultipartFile("avatar", "emp.png", "image/png", VALID_PNG);

        assertThatThrownBy(() -> service.createEmployee(under18, avatar, 1L, "admin"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException biz = (BusinessException) ex;
                    assertThat(biz.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR);
                    assertThat(biz.field()).isEqualTo("dateOfBirth");
                });
        verify(avatarStorageService, never()).uploadEmployeeAvatar(any(), any());
        verify(userRepository, never()).saveAndFlush(any());

        CreateEmployeeRequest exactly18 = validCreateRequest();
        exactly18.setDateOfBirth(LocalDate.of(2008, 12, 1));
        when(avatarStorageService.uploadEmployeeAvatar(any(), any()))
                .thenReturn(new AvatarUploadResult("https://cdn.example/emp18.png", "cinema/employees/avatars/emp18"));
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(99L);
            return u;
        });

        var created = service.createEmployee(exactly18, avatar, 1L, "admin");
        assertThat(created.dateOfBirth()).isEqualTo(LocalDate.of(2008, 12, 1));
    }

    @Test
    void updateEmployee_cleansUpNewAvatarAndKeepsOldAvatarWhenDbThrowsUniqueViolation() {
        User employee = sampleEmployee(20L);
        employee.setAvatarUrl("https://cdn.example/cinema/employees/avatars/old_emp.png");
        when(userRepository.findById(20L)).thenReturn(Optional.of(employee));
        when(userRepository.findByIdForUpdate(20L)).thenReturn(Optional.of(employee));
        when(avatarStorageService.uploadEmployeeAvatar(any(), any()))
                .thenReturn(new AvatarUploadResult("https://cdn.example/new_emp.png", "cinema/employees/avatars/new_emp"));
        when(userRepository.saveAndFlush(any(User.class)))
                .thenThrow(new DataIntegrityViolationException("Duplicate entry for key 'nguoi_dung.uq_nguoi_dung_email'"));

        UpdateEmployeeRequest req = new UpdateEmployeeRequest();
        req.setEmail("dup@cinema.vn");
        MockMultipartFile avatar = new MockMultipartFile("avatar", "new.png", "image/png", VALID_PNG);

        assertThatThrownBy(() -> service.updateEmployee(20L, req, avatar, 1L, "admin"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException biz = (BusinessException) ex;
                    assertThat(biz.getErrorCode()).isEqualTo(ErrorCode.EMAIL_EXISTS);
                    assertThat(biz.field()).isEqualTo("email");
                });

        verify(avatarStorageService).deleteAvatarQuietly("cinema/employees/avatars/new_emp");
        verify(avatarStorageService, never()).deleteAvatarQuietly("cinema/employees/avatars/old_emp");
    }

    @Test
    void updateEmployee_doesNotModifyDbOrDeleteOldAvatarWhenAvatarUploadFails() {
        User employee = sampleEmployee(20L);
        employee.setAvatarUrl("https://cdn.example/cinema/employees/avatars/old_emp.png");
        when(userRepository.findById(20L)).thenReturn(Optional.of(employee));
        when(avatarStorageService.uploadEmployeeAvatar(any(), any()))
                .thenThrow(new BusinessException(ErrorCode.IMAGE_UPLOAD_FAILED));

        UpdateEmployeeRequest req = new UpdateEmployeeRequest();
        req.setFullName("Tên Mới");
        MockMultipartFile avatar = new MockMultipartFile("avatar", "new.png", "image/png", VALID_PNG);

        assertThatThrownBy(() -> service.updateEmployee(20L, req, avatar, 1L, "admin"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.IMAGE_UPLOAD_FAILED);

        verify(userRepository, never()).saveAndFlush(any());
        verify(avatarStorageService, never()).deleteAvatarQuietly(any());
    }

    @Test
    void changeEmployeePassword_updatesEncodedPasswordWhenValid() {
        User employee = sampleEmployee(20L);
        employee.setPassword(passwordEncoder.encode("OldPass@123"));
        when(userRepository.findByIdForUpdate(20L)).thenReturn(Optional.of(employee));
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        service.changeEmployeePassword(20L, passwordRequest("OldPass@123", "NewPass@456", "NewPass@456"), 1L, "admin");

        assertThat(passwordEncoder.matches("NewPass@456", employee.getPassword())).isTrue();
        assertThat(passwordEncoder.matches("OldPass@123", employee.getPassword())).isFalse();
        verify(userRepository).saveAndFlush(employee);
    }

    @Test
    void changeEmployeePassword_rejectsGoogleAccountWithoutPassword() {
        User employee = sampleEmployee(20L);
        employee.setPassword(null);
        when(userRepository.findByIdForUpdate(20L)).thenReturn(Optional.of(employee));

        assertThatThrownBy(() -> service.changeEmployeePassword(
                20L, passwordRequest("OldPass@123", "NewPass@456", "NewPass@456"), 1L, "admin"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.GOOGLE_PASSWORD_NOT_SET);

        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void changeEmployeePassword_rejectsWrongCurrentPassword() {
        User employee = sampleEmployee(20L);
        String originalHash = passwordEncoder.encode("OldPass@123");
        employee.setPassword(originalHash);
        when(userRepository.findByIdForUpdate(20L)).thenReturn(Optional.of(employee));

        assertThatThrownBy(() -> service.changeEmployeePassword(
                20L, passwordRequest("WrongPass@1", "NewPass@456", "NewPass@456"), 1L, "admin"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.CURRENT_PASSWORD_INVALID);

        assertThat(employee.getPassword()).isEqualTo(originalHash);
        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void changeEmployeePassword_rejectsWeakOver72BytesOrReusedPassword() {
        User employee = sampleEmployee(20L);
        employee.setPassword(passwordEncoder.encode("OldPass@123"));
        when(userRepository.findByIdForUpdate(20L)).thenReturn(Optional.of(employee));

        // Yếu (thiếu chữ hoa/số hoặc < 8 ký tự)
        assertThatThrownBy(() -> service.changeEmployeePassword(
                20L, passwordRequest("OldPass@123", "weakpass", "weakpass"), 1L, "admin"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException biz = (BusinessException) ex;
                    assertThat(biz.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR);
                    assertThat(biz.field()).isEqualTo("newPassword");
                });

        // Quá 72 byte UTF-8
        String over72Bytes = "Aa1" + "é".repeat(35);
        assertThat(over72Bytes.getBytes(StandardCharsets.UTF_8).length).isGreaterThan(72);
        assertThatThrownBy(() -> service.changeEmployeePassword(
                20L, passwordRequest("OldPass@123", over72Bytes, over72Bytes), 1L, "admin"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException biz = (BusinessException) ex;
                    assertThat(biz.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR);
                    assertThat(biz.field()).isEqualTo("newPassword");
                });

        // Trùng mật khẩu cũ
        assertThatThrownBy(() -> service.changeEmployeePassword(
                20L, passwordRequest("OldPass@123", "OldPass@123", "OldPass@123"), 1L, "admin"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException biz = (BusinessException) ex;
                    assertThat(biz.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR);
                    assertThat(biz.field()).isEqualTo("newPassword");
                });

        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void changeEmployeePassword_rejectsConfirmMismatchAndUnknownFields() {
        User employee = sampleEmployee(20L);
        employee.setPassword(passwordEncoder.encode("OldPass@123"));
        when(userRepository.findByIdForUpdate(20L)).thenReturn(Optional.of(employee));

        assertThatThrownBy(() -> service.changeEmployeePassword(
                20L, passwordRequest("OldPass@123", "NewPass@456", "OtherPass@456"), 1L, "admin"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException biz = (BusinessException) ex;
                    assertThat(biz.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR);
                    assertThat(biz.field()).isEqualTo("confirmPassword");
                });

        ChangePasswordRequest withUnknown = passwordRequest("OldPass@123", "NewPass@456", "NewPass@456");
        withUnknown.captureUnknownField("role", "ADMIN");
        assertThatThrownBy(() -> service.changeEmployeePassword(20L, withUnknown, 1L, "admin"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.INVALID_REQUEST);

        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void changeEmployeePassword_rejectsMissingNonEmployeeAndDisabledEmployee() {
        when(userRepository.findByIdForUpdate(999L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.changeEmployeePassword(
                999L, passwordRequest("OldPass@123", "NewPass@456", "NewPass@456"), 1L, "admin"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.EMPLOYEE_NOT_FOUND);

        User customer = sampleCustomer(10L);
        when(userRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(customer));
        assertThatThrownBy(() -> service.changeEmployeePassword(
                10L, passwordRequest("OldPass@123", "NewPass@456", "NewPass@456"), 1L, "admin"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.EMPLOYEE_NOT_FOUND);

        User disabledEmployee = sampleEmployee(30L);
        disabledEmployee.setStatus(RecordStatus.DELETED.getCode());
        when(userRepository.findByIdForUpdate(30L)).thenReturn(Optional.of(disabledEmployee));
        assertThatThrownBy(() -> service.changeEmployeePassword(
                30L, passwordRequest("OldPass@123", "NewPass@456", "NewPass@456"), 1L, "admin"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.ACCOUNT_DISABLED);

        verify(userRepository, never()).saveAndFlush(any());
    }

    private ChangePasswordRequest passwordRequest(String current, String next, String confirm) {
        ChangePasswordRequest req = new ChangePasswordRequest();
        req.setCurrentPassword(current);
        req.setNewPassword(next);
        req.setConfirmPassword(confirm);
        return req;
    }

    private CreateEmployeeRequest validCreateRequest() {
        CreateEmployeeRequest req = new CreateEmployeeRequest();
        req.setUsername("staff_new");
        req.setPassword("Secret@123");
        req.setFullName("Nhân Viên Mới");
        req.setEmail("staffnew@cinema.vn");
        req.setPhoneNumber("+84901234567");
        req.setDateOfBirth(LocalDate.of(2000, 1, 15));
        req.setGender("MALE");
        req.setCitizenId("048202001234");
        req.setCinemaId(1L);
        return req;
    }

    private User sampleCustomer(Long id) {
        User user = new User();
        user.setId(id);
        user.setUsername("khach_test");
        user.setPassword("hash");
        user.setFullName("Khách Hàng Test");
        user.setEmail("khach@cinema.vn");
        user.setPhoneNumber("0905123456");
        user.setDateOfBirth(LocalDate.of(2000, 2, 2));
        user.setGender("MALE");
        user.setRole(Role.KHACH_HANG);
        user.setStatus(RecordStatus.ACTIVE.getCode());
        user.setLocked(false);
        user.setLoyaltyPoints(100);
        return user;
    }

    private User sampleEmployee(Long id) {
        User user = sampleCustomer(id);
        user.setUsername("nhanvien_test");
        user.setCitizenId("048202001234");
        user.setRole(Role.NHAN_VIEN);
        user.setCinemaId(1L);
        return user;
    }
}
