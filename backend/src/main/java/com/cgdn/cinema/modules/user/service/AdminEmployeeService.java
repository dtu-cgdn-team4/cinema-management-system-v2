package com.cgdn.cinema.modules.user.service;

import com.cgdn.cinema.common.enums.AvatarSource;
import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.common.response.PageResponse;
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
import com.cgdn.cinema.modules.user.dto.response.EmployeeDetailResponse;
import com.cgdn.cinema.modules.user.dto.response.EmployeeSummaryResponse;
import com.cgdn.cinema.modules.user.dto.response.CustomerLookupResponse;
import com.cgdn.cinema.modules.user.entity.User;
import com.cgdn.cinema.modules.user.repository.UserRepository;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

/**
 * Nghiệp vụ quản trị nhân viên dành cho ADMIN: tạo mới, nâng cấp từ khách hàng, xem chi tiết và cập nhật.
 */
@Service
public class AdminEmployeeService {

    private static final Logger log = LoggerFactory.getLogger(AdminEmployeeService.class);

    private final UserRepository userRepository;
    private final CinemaService cinemaService;
    private final AvatarFileValidator avatarFileValidator;
    private final AvatarStorageService avatarStorageService;
    private final PasswordEncoder passwordEncoder;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;
    // Khóa đồng bộ ghi dữ liệu nhân viên trong JVM để tránh trùng CCCD khi không thêm UNIQUE constraint ở DB.
    private final Object employeeWriteLock = new Object();

    public AdminEmployeeService(
            UserRepository userRepository,
            CinemaService cinemaService,
            AvatarFileValidator avatarFileValidator,
            AvatarStorageService avatarStorageService,
            PasswordEncoder passwordEncoder,
            PlatformTransactionManager transactionManager,
            Clock clock) {
        this.userRepository = userRepository;
        this.cinemaService = cinemaService;
        this.avatarFileValidator = avatarFileValidator;
        this.avatarStorageService = avatarStorageService;
        this.passwordEncoder = passwordEncoder;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.clock = clock;
    }

    /**
     * Tạo mới tài khoản nhân viên, tải avatar chính lên kho quản lý và ghi nhật ký quản trị.
     * Kiểm tra dữ liệu, rạp hoạt động và trùng lặp trước khi upload để tránh giữ DB transaction
     * trong lúc gọi mạng và tránh tải ảnh rác khi đầu vào không hợp lệ.
     */
    public EmployeeDetailResponse createEmployee(
            CreateEmployeeRequest request,
            MultipartFile avatar,
            Long actorId,
            String actorUsername) {
        if (request == null) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST);
        }

        NormalizedCreateInput input = normalizeAndValidateCreateRequest(request);
        byte[] avatarBytes = avatarFileValidator.readAndValidate(avatar);

        Cinema cinema = cinemaService.requireActiveCinema(request.getCinemaId());
        ensureUniqueForCreation(input.username(), input.email(), input.phoneNumber(), input.citizenId());

        AvatarUploadResult upload = avatarStorageService.uploadEmployeeAvatar(
                avatarBytes, avatar.getOriginalFilename());
        try {
            User saved;
            synchronized (employeeWriteLock) {
                saved = Objects.requireNonNull(transactionTemplate.execute(status -> {
                    // Kiểm tra lại trong transaction để giảm race condition trước khi lưu DB.
                    ensureUniqueForCreation(input.username(), input.email(), input.phoneNumber(), input.citizenId());
                    Cinema activeCinema = cinemaService.requireActiveCinema(cinema.getId());

                    User employee = buildNewEmployee(input, request.getPassword(), upload, activeCinema.getId());
                    User persisted = saveAndFlushMappingConflicts(employee);
                    recordAudit(
                            "CREATE_EMPLOYEE",
                            persisted.getId(),
                            actorId,
                            actorUsername,
                            null,
                            activeCinema.getId(),
                            "Tạo mới nhân viên username=" + persisted.getUsername()
                                    + ", cccd=" + UserProfileValidator.maskCitizenId(input.citizenId()));
                    return persisted;
                }));
            }
            return toDetailResponse(saved, cinema.getName());
        } catch (RuntimeException ex) {
            // Dọn ảnh đã upload lên Cloudinary nếu lưu DB hoặc ghi audit log thất bại.
            avatarStorageService.deleteAvatarQuietly(upload.publicId());
            throw ex;
        }
    }

    private NormalizedCreateInput normalizeAndValidateCreateRequest(CreateEmployeeRequest request) {
        String username = UserProfileValidator.normalizeUsername(request.getUsername());
        UserProfileValidator.validatePasswordPolicy(request.getPassword(), "password");
        return new NormalizedCreateInput(
                username,
                UserProfileValidator.normalizeFullName(request.getFullName()),
                UserProfileValidator.normalizeEmail(request.getEmail()),
                UserProfileValidator.normalizeVietnameseMobile(request.getPhoneNumber()),
                UserProfileValidator.validateDateOfBirth(request.getDateOfBirth(), clock),
                UserProfileValidator.normalizeGender(request.getGender()),
                UserProfileValidator.normalizeEmployeeCitizenId(request.getCitizenId()),
                UserProfileValidator.normalizeOptionalAddress(request.getAddress()));
    }

    private User buildNewEmployee(
            NormalizedCreateInput input,
            String rawPassword,
            AvatarUploadResult upload,
            Long cinemaId) {
        User employee = new User();
        employee.setUsername(input.username());
        employee.setPassword(passwordEncoder.encode(rawPassword));
        employee.setFullName(input.fullName());
        employee.setEmail(input.email());
        employee.setPhoneNumber(input.phoneNumber());
        employee.setDateOfBirth(input.dateOfBirth());
        employee.setGender(input.gender());
        employee.setCitizenId(input.citizenId());
        employee.setAddress(input.address());
        employee.setAvatarUrl(upload.url());
        employee.setRole(Role.NHAN_VIEN);
        employee.setCinemaId(cinemaId);
        employee.setLoyaltyPoints(0);
        employee.setFailedLoginAttempts(0);
        employee.setLocked(false);
        employee.setStatus(RecordStatus.ACTIVE.getCode());
        return employee;
    }

    /**
     * Nâng cấp tài khoản KHACH_HANG hiện có thành NHAN_VIEN trên chính bản ghi đó.
     * Chỉ nâng cấp sau khi dữ liệu gộp và avatar hợp lệ; lỗi ở bất kỳ bước nào giữ nguyên role KHACH_HANG.
     */
    public EmployeeDetailResponse promoteCustomer(
            PromoteEmployeeRequest request,
            Set<String> presentParams,
            MultipartFile avatar,
            Long actorId,
            String actorUsername) {
        if (request == null || request.getCustomerId() == null) {
            throw BusinessException.forField(ErrorCode.VALIDATION_ERROR, "customerId");
        }

        User target = userRepository.findById(request.getCustomerId())
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        validateCustomerEligibleForPromotion(target);

        Cinema cinema = cinemaService.requireActiveCinema(request.getCinemaId());
        MergedProfile merged = mergeAndValidateForPromotion(target, request, presentParams);
        ensureUniqueExcludingUser(merged.email(), merged.phoneNumber(), merged.citizenId(), target.getId());

        byte[] newAvatarBytes = validatePromotionAvatar(target, avatar);
        AvatarUploadResult newUpload = newAvatarBytes == null
                ? null
                : avatarStorageService.uploadEmployeeAvatar(newAvatarBytes, avatar.getOriginalFilename());

        String oldManagedPublicId = newUpload != null
                ? UserProfileValidator.extractManagedAvatarPublicId(target.getAvatarUrl())
                : null;

        try {
            User updated;
            synchronized (employeeWriteLock) {
                updated = Objects.requireNonNull(transactionTemplate.execute(status -> {
                    User lockedTarget = userRepository.findByIdForUpdate(request.getCustomerId())
                            .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
                    validateCustomerEligibleForPromotion(lockedTarget);

                    Cinema activeCinema = cinemaService.requireActiveCinema(cinema.getId());
                    MergedProfile lockedMerged = mergeAndValidateForPromotion(lockedTarget, request, presentParams);
                    ensureUniqueExcludingUser(
                            lockedMerged.email(),
                            lockedMerged.phoneNumber(),
                            lockedMerged.citizenId(),
                            lockedTarget.getId());

                    lockedTarget.setFullName(lockedMerged.fullName());
                    lockedTarget.setEmail(lockedMerged.email());
                    lockedTarget.setPhoneNumber(lockedMerged.phoneNumber());
                    lockedTarget.setDateOfBirth(lockedMerged.dateOfBirth());
                    lockedTarget.setGender(lockedMerged.gender());
                    lockedTarget.setCitizenId(lockedMerged.citizenId());
                    lockedTarget.setAddress(lockedMerged.address());
                    lockedTarget.setRole(Role.NHAN_VIEN);
                    lockedTarget.setCinemaId(activeCinema.getId());
                    if (newUpload != null) {
                        lockedTarget.setAvatarUrl(newUpload.url());
                    }

                    User persisted = saveAndFlushMappingConflicts(lockedTarget);
                    recordAudit(
                            "PROMOTE_CUSTOMER",
                            persisted.getId(),
                            actorId,
                            actorUsername,
                            null,
                            activeCinema.getId(),
                            "Nâng cấp khách hàng thành nhân viên username=" + persisted.getUsername()
                                    + ", cccd=" + UserProfileValidator.maskCitizenId(lockedMerged.citizenId()));
                    return persisted;
                }));
            }

            if (oldManagedPublicId != null && !oldManagedPublicId.equals(newUpload.publicId())) {
                avatarStorageService.deleteAvatarQuietly(oldManagedPublicId);
            }
            return toDetailResponse(updated, cinema.getName());
        } catch (RuntimeException ex) {
            if (newUpload != null) {
                avatarStorageService.deleteAvatarQuietly(newUpload.publicId());
            }
            throw ex;
        }
    }

    /** Tra cứu đúng một tài khoản để admin xác nhận trước khi gửi customerId sang API chuyển đổi. */
    @Transactional(readOnly = true)
    public CustomerLookupResponse lookupCustomer(String identifier) {
        if (!StringUtils.hasText(identifier)) {
            throw BusinessException.forField(ErrorCode.VALIDATION_ERROR, "identifier");
        }
        String key = identifier.trim();
        Optional<User> found;
        if (key.contains("@")) {
            found = userRepository.findByEmailIgnoreCase(key);
        } else if (key.startsWith("+84")) {
            found = userRepository.findByPhoneNumber(normalizeLookupPhone(key));
        } else if (key.matches("0[35789][0-9]{8}")) {
            Optional<User> byUsername = userRepository.findByUsername(key);
            Optional<User> byPhone = userRepository.findByPhoneNumber(key);
            if (byUsername.isPresent() && byPhone.isPresent()
                    && !byUsername.get().getId().equals(byPhone.get().getId())) {
                throw new BusinessException(ErrorCode.INVALID_REQUEST, "identifier",
                        "Thông tin tìm kiếm khớp nhiều tài khoản. Vui lòng dùng email.");
            }
            found = byUsername.isPresent() ? byUsername : byPhone;
        } else {
            found = userRepository.findByUsername(key);
        }

        User user = found.orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        ErrorCode blocker = promotionBlocker(user);
        return new CustomerLookupResponse(
                user.getId(),
                user.getUsername(),
                user.getFullName(),
                maskEmail(user.getEmail()),
                maskPhoneNumber(user.getPhoneNumber()),
                UserProfileValidator.maskCitizenId(user.getCitizenId()),
                user.getRole(),
                blocker == null,
                blocker == null ? null : blocker.getCode(),
                StringUtils.hasText(user.getGoogleId()),
                UserProfileValidator.inferAvatarSource(user) == AvatarSource.UPLOAD);
    }

    private String normalizeLookupPhone(String phone) {
        try {
            return UserProfileValidator.normalizeVietnameseMobile(phone);
        } catch (BusinessException ex) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "identifier",
                    "Số điện thoại tìm kiếm không đúng định dạng di động Việt Nam.");
        }
    }

    private String maskEmail(String email) {
        if (!StringUtils.hasText(email)) {
            return null;
        }
        int at = email.indexOf('@');
        if (at <= 0) {
            return "*".repeat(email.length());
        }
        String local = email.substring(0, at);
        return local.substring(0, 1) + "*".repeat(Math.max(0, local.length() - 1)) + email.substring(at);
    }

    private String maskPhoneNumber(String phone) {
        if (!StringUtils.hasText(phone)) {
            return null;
        }
        int visibleSuffix = Math.min(4, phone.length());
        int visiblePrefix = phone.length() >= 8 ? 3 : 0;
        return phone.substring(0, visiblePrefix)
                + "*".repeat(phone.length() - visiblePrefix - visibleSuffix)
                + phone.substring(phone.length() - visibleSuffix);
    }

    /**
     * Lấy chi tiết một nhân viên để phục vụ màn hình sửa nhân viên của ADMIN.
     */
    @Transactional(readOnly = true)
    public EmployeeDetailResponse getEmployee(Long employeeId) {
        User employee = requireEmployee(employeeId);
        return toDetailResponse(employee, cinemaService.findCinemaName(employee.getCinemaId()));
    }

    /**
     * Lấy danh sách nhân viên có phân trang (CCCD luôn được che một phần).
     */
    @Transactional(readOnly = true)
    public PageResponse<EmployeeSummaryResponse> listEmployees(String keyword, Long cinemaId, Pageable pageable) {
        Specification<User> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("role"), Role.NHAN_VIEN));
            if (cinemaId != null) {
                predicates.add(cb.equal(root.get("cinemaId"), cinemaId));
            }
            if (StringUtils.hasText(keyword)) {
                String pattern = "%" + keyword.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("username")), pattern),
                        cb.like(cb.lower(root.get("fullName")), pattern),
                        cb.like(cb.lower(root.get("email")), pattern),
                        cb.like(cb.lower(root.get("phoneNumber")), pattern)));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<User> page = userRepository.findAll(spec, pageable);
        return PageResponse.from(page.map(user -> toSummaryResponse(
                user, cinemaService.findCinemaName(user.getCinemaId()))));
    }

    /**
     * Cập nhật các trường được phép của nhân viên (gồm chuyển rạp và tùy chọn thay avatar qua multipart).
     * Từ chối mọi yêu cầu sửa username, role, password hoặc gán URL avatar tùy ý.
     */
    public EmployeeDetailResponse updateEmployee(
            Long employeeId,
            UpdateEmployeeRequest request,
            MultipartFile avatar,
            Long actorId,
            String actorUsername) {
        if (request == null) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST);
        }
        if (request.hasUnknownFields()) {
            String unknown = request.getUnknownFields().keySet().iterator().next();
            throw new BusinessException(
                    ErrorCode.INVALID_REQUEST,
                    unknown,
                    "Trường '" + unknown + "' không được phép cập nhật.");
        }

        User existing = requireActiveEmployee(employeeId);
        validateUpdateFields(existing, request);

        byte[] newAvatarBytes = avatar == null ? null : avatarFileValidator.readAndValidate(avatar);
        AvatarUploadResult newUpload = newAvatarBytes == null
                ? null
                : avatarStorageService.uploadEmployeeAvatar(newAvatarBytes, avatar.getOriginalFilename());

        String oldManagedPublicId = newUpload != null
                ? UserProfileValidator.extractManagedAvatarPublicId(existing.getAvatarUrl())
                : null;

        try {
            User updated;
            synchronized (employeeWriteLock) {
                updated = Objects.requireNonNull(transactionTemplate.execute(status -> {
                    User lockedEmployee = requireActiveEmployeeForUpdate(employeeId);
                    ValidatedUpdates lockedValidated = validateUpdateFields(lockedEmployee, request);

                    Long oldCinemaId = lockedEmployee.getCinemaId();
                    List<String> changedFields = new ArrayList<>();

                    if (lockedValidated.fullName() != null) {
                        lockedEmployee.setFullName(lockedValidated.fullName());
                        changedFields.add("fullName");
                    }
                    if (lockedValidated.email() != null) {
                        lockedEmployee.setEmail(lockedValidated.email());
                        changedFields.add("email");
                    }
                    if (lockedValidated.phoneNumber() != null) {
                        lockedEmployee.setPhoneNumber(lockedValidated.phoneNumber());
                        changedFields.add("phoneNumber");
                    }
                    if (lockedValidated.dateOfBirth() != null) {
                        lockedEmployee.setDateOfBirth(lockedValidated.dateOfBirth());
                        changedFields.add("dateOfBirth");
                    }
                    if (lockedValidated.gender() != null) {
                        lockedEmployee.setGender(lockedValidated.gender());
                        changedFields.add("gender");
                    }
                    if (lockedValidated.citizenId() != null) {
                        lockedEmployee.setCitizenId(lockedValidated.citizenId());
                        changedFields.add("citizenId");
                    }
                    if (request.isAddressPresent()) {
                        lockedEmployee.setAddress(lockedValidated.address());
                        changedFields.add("address");
                    }
                    if (lockedValidated.cinema() != null) {
                        lockedEmployee.setCinemaId(lockedValidated.cinema().getId());
                        changedFields.add("cinemaId");
                    }
                    if (newUpload != null) {
                        lockedEmployee.setAvatarUrl(newUpload.url());
                        changedFields.add("avatar");
                    }

                    User persisted = saveAndFlushMappingConflicts(lockedEmployee);
                    boolean cinemaChanged = !Objects.equals(oldCinemaId, persisted.getCinemaId());
                    if (!changedFields.isEmpty()) {
                        recordAudit(
                                cinemaChanged ? "CHANGE_CINEMA" : "UPDATE_EMPLOYEE",
                                persisted.getId(),
                                actorId,
                                actorUsername,
                                oldCinemaId,
                                persisted.getCinemaId(),
                                "Cập nhật nhân viên fields=" + String.join(",", changedFields));
                    }
                    return persisted;
                }));
            }

            if (oldManagedPublicId != null && !oldManagedPublicId.equals(newUpload.publicId())) {
                avatarStorageService.deleteAvatarQuietly(oldManagedPublicId);
            }
            return toDetailResponse(updated, cinemaService.findCinemaName(updated.getCinemaId()));
        } catch (RuntimeException ex) {
            if (newUpload != null) {
                avatarStorageService.deleteAvatarQuietly(newUpload.publicId());
            }
            throw ex;
        }
    }

    /**
     * Cập nhật mật khẩu cho nhân viên đang hoạt động sau khi xác minh mật khẩu hiện tại.
     * Thực hiện trong khóa ghi và transaction có PESSIMISTIC_WRITE để tránh race condition khi đổi mật khẩu đồng thời.
     */
    public void changeEmployeePassword(
            Long employeeId,
            ChangePasswordRequest request,
            Long actorId,
            String actorUsername) {
        if (request == null) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST);
        }
        // Từ chối mọi trường ngoài hợp đồng (như userId, role, status) thay vì bỏ qua âm thầm.
        if (!request.getUnknownFields().isEmpty()) {
            String unknown = request.getUnknownFields().iterator().next();
            throw new BusinessException(
                    ErrorCode.INVALID_REQUEST,
                    unknown,
                    "Trường '" + unknown + "' không được phép gửi trong yêu cầu này.");
        }

        synchronized (employeeWriteLock) {
            transactionTemplate.executeWithoutResult(status -> {
                User employee = requireActiveEmployeeForUpdate(employeeId);
                // Tài khoản nâng cấp từ Google chưa có mật khẩu nội bộ thì không thể xác minh mật khẩu cũ.
                if (!StringUtils.hasText(employee.getPassword())) {
                    throw new BusinessException(ErrorCode.GOOGLE_PASSWORD_NOT_SET);
                }
                // Không trim mật khẩu trước khi so khớp để giữ nguyên ký tự khoảng trắng nếu có trong credential.
                if (request.getCurrentPassword() == null
                        || !passwordEncoder.matches(request.getCurrentPassword(), employee.getPassword())) {
                    throw new BusinessException(ErrorCode.CURRENT_PASSWORD_INVALID);
                }

                String newPassword = request.getNewPassword();
                UserProfileValidator.validatePasswordPolicy(newPassword, "newPassword");
                // So sánh bằng PasswordEncoder.matches vì mật khẩu hiện tại trong DB đang lưu dạng BCrypt hash.
                if (passwordEncoder.matches(newPassword, employee.getPassword())) {
                    throw new BusinessException(
                            ErrorCode.VALIDATION_ERROR,
                            "newPassword",
                            "Mật khẩu mới không được trùng với mật khẩu hiện tại.");
                }
                if (!newPassword.equals(request.getConfirmPassword())) {
                    throw new BusinessException(
                            ErrorCode.VALIDATION_ERROR,
                            "confirmPassword",
                            "Mật khẩu xác nhận không khớp.");
                }

                employee.setPassword(passwordEncoder.encode(newPassword));
                saveAndFlushMappingConflicts(employee);
                // Chỉ ghi nhận hành động và username nhân viên, tuyệt đối không ghi mật khẩu thô hoặc hash vào log.
                recordAudit(
                        "CHANGE_EMPLOYEE_PASSWORD",
                        employee.getId(),
                        actorId,
                        actorUsername,
                        employee.getCinemaId(),
                        employee.getCinemaId(),
                        "Cập nhật mật khẩu nhân viên username=" + employee.getUsername());
            });
        }
    }

    private void validateCustomerEligibleForPromotion(User target) {
        ErrorCode blocker = promotionBlocker(target);
        if (blocker == ErrorCode.ACCOUNT_LOCKED) {
            throw new BusinessException(
                    ErrorCode.ACCOUNT_LOCKED,
                    "Tài khoản đang bị khóa, không thể nâng cấp thành nhân viên.");
        }
        if (blocker != null) {
            throw new BusinessException(blocker);
        }
    }

    private ErrorCode promotionBlocker(User target) {
        if (!Integer.valueOf(RecordStatus.ACTIVE.getCode()).equals(target.getStatus())) {
            return ErrorCode.ACCOUNT_DISABLED;
        }
        if (Boolean.TRUE.equals(target.getLocked())) {
            return ErrorCode.ACCOUNT_LOCKED;
        }
        if (target.getRole() == Role.NHAN_VIEN) {
            return ErrorCode.EMPLOYEE_ALREADY_EXISTS;
        }
        if (target.getRole() == Role.ADMIN) {
            return ErrorCode.CANNOT_PROMOTE_ADMIN;
        }
        return target.getRole() == Role.KHACH_HANG ? null : ErrorCode.INVALID_REQUEST;
    }

    private MergedProfile mergeAndValidateForPromotion(
            User target,
            PromoteEmployeeRequest request,
            Set<String> presentParams) {
        String rawFullName = presentParams.contains("fullName") ? request.getFullName() : target.getFullName();
        String rawEmail = presentParams.contains("email") ? request.getEmail() : target.getEmail();
        String rawPhone = presentParams.contains("phoneNumber") ? request.getPhoneNumber() : target.getPhoneNumber();
        LocalDate rawDob = presentParams.contains("dateOfBirth") ? request.getDateOfBirth() : target.getDateOfBirth();
        String rawGender = presentParams.contains("gender") ? request.getGender() : target.getGender();
        String rawCitizenId = presentParams.contains("citizenId") ? request.getCitizenId() : target.getCitizenId();
        String rawAddress = presentParams.contains("address") ? request.getAddress() : target.getAddress();

        return new MergedProfile(
                UserProfileValidator.normalizeFullName(rawFullName),
                UserProfileValidator.normalizeEmail(rawEmail),
                UserProfileValidator.normalizeVietnameseMobile(rawPhone),
                UserProfileValidator.validateDateOfBirth(rawDob, clock),
                UserProfileValidator.normalizeGender(rawGender),
                UserProfileValidator.normalizeEmployeeCitizenId(rawCitizenId),
                UserProfileValidator.normalizeOptionalAddress(rawAddress));
    }

    private byte[] validatePromotionAvatar(User target, MultipartFile avatar) {
        if (avatar != null) {
            return avatarFileValidator.readAndValidate(avatar);
        }
        boolean hasManagedAvatar = UserProfileValidator.inferAvatarSource(target) == AvatarSource.UPLOAD;
        if (!hasManagedAvatar) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "avatar",
                    "Nhân viên bắt buộc phải tải lên ảnh đại diện chính (JPG, PNG hoặc WEBP, tối đa 5 MB).");
        }
        return null;
    }

    private ValidatedUpdates validateUpdateFields(User employee, UpdateEmployeeRequest request) {
        String fullName = request.isFullNamePresent()
                ? UserProfileValidator.normalizeFullName(request.getFullName())
                : null;
        String email = request.isEmailPresent()
                ? UserProfileValidator.normalizeEmail(request.getEmail())
                : null;
        String phoneNumber = request.isPhoneNumberPresent()
                ? UserProfileValidator.normalizeVietnameseMobile(request.getPhoneNumber())
                : null;
        LocalDate dateOfBirth = request.isDateOfBirthPresent()
                ? UserProfileValidator.validateDateOfBirth(request.getDateOfBirth(), clock)
                : null;
        String gender = request.isGenderPresent()
                ? UserProfileValidator.normalizeGender(request.getGender())
                : null;
        String citizenId = request.isCitizenIdPresent()
                ? UserProfileValidator.normalizeEmployeeCitizenId(request.getCitizenId())
                : null;
        String address = request.isAddressPresent()
                ? UserProfileValidator.normalizeOptionalAddress(request.getAddress())
                : null;
        Cinema cinema = request.isCinemaIdPresent()
                ? cinemaService.requireActiveCinema(request.getCinemaId())
                : null;

        ensureUniqueExcludingUser(email, phoneNumber, citizenId, employee.getId());
        return new ValidatedUpdates(fullName, email, phoneNumber, dateOfBirth, gender, citizenId, address, cinema);
    }

    private void ensureUniqueForCreation(String username, String email, String phoneNumber, String citizenId) {
        if (userRepository.existsByUsername(username)) {
            throw BusinessException.forField(ErrorCode.USERNAME_EXISTS, "username");
        }
        if (userRepository.existsByEmail(email)) {
            throw BusinessException.forField(ErrorCode.EMAIL_EXISTS, "email");
        }
        if (userRepository.existsByPhoneNumber(phoneNumber)) {
            throw BusinessException.forField(ErrorCode.PHONE_EXISTS, "phoneNumber");
        }
        if (userRepository.existsByCitizenId(citizenId)) {
            throw BusinessException.forField(ErrorCode.CITIZEN_ID_EXISTS, "citizenId");
        }
    }

    private void ensureUniqueExcludingUser(String email, String phoneNumber, String citizenId, Long userId) {
        if (email != null && userRepository.existsByEmailAndIdNot(email, userId)) {
            throw BusinessException.forField(ErrorCode.EMAIL_EXISTS, "email");
        }
        if (phoneNumber != null && userRepository.existsByPhoneNumberAndIdNot(phoneNumber, userId)) {
            throw BusinessException.forField(ErrorCode.PHONE_EXISTS, "phoneNumber");
        }
        if (citizenId != null && userRepository.existsByCitizenIdAndIdNot(citizenId, userId)) {
            throw BusinessException.forField(ErrorCode.CITIZEN_ID_EXISTS, "citizenId");
        }
    }

    /** Kiểm tra bản ghi tồn tại và đúng vai trò NHAN_VIEN. */
    private User requireEmployee(Long employeeId) {
        return requireEmployee(userRepository.findById(employeeId));
    }

    /** Kiểm tra nhân viên tồn tại, đúng vai trò NHAN_VIEN và đang hoạt động (ACTIVE). */
    private User requireActiveEmployee(Long employeeId) {
        return requireActiveEmployee(userRepository.findById(employeeId));
    }

    /** Tương tự requireActiveEmployee nhưng khóa bản ghi (PESSIMISTIC_WRITE) trước khi cập nhật DB. */
    private User requireActiveEmployeeForUpdate(Long employeeId) {
        return requireActiveEmployee(userRepository.findByIdForUpdate(employeeId));
    }

    private User requireEmployee(Optional<User> found) {
        User user = found.orElseThrow(() -> new BusinessException(ErrorCode.EMPLOYEE_NOT_FOUND));
        if (user.getRole() != Role.NHAN_VIEN) {
            throw new BusinessException(ErrorCode.EMPLOYEE_NOT_FOUND);
        }
        return user;
    }

    private User requireActiveEmployee(Optional<User> found) {
        User employee = requireEmployee(found);
        if (!Integer.valueOf(RecordStatus.ACTIVE.getCode()).equals(employee.getStatus())) {
            throw new BusinessException(ErrorCode.ACCOUNT_DISABLED);
        }
        return employee;
    }

    private User saveAndFlushMappingConflicts(User user) {
        try {
            return userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException exception) {
            BusinessException mapped = UserProfileValidator.mapUniqueConstraintViolation(exception);
            if (mapped != null) {
                throw mapped;
            }
            throw exception;
        }
    }

    private void recordAudit(
            String action,
            Long employeeId,
            Long actorId,
            String actorUsername,
            Long oldCinemaId,
            Long newCinemaId,
            String details) {
        log.info("Employee audit action={} actorId={} actorUsername={} employeeId={} oldCinemaId={} newCinemaId={} details={}",
                action, actorId, sanitizeForLog(actorUsername), employeeId, oldCinemaId, newCinemaId, sanitizeForLog(details));
    }

    private String sanitizeForLog(String value) {
        return value == null ? null : value.replace('\r', '_').replace('\n', '_');
    }

    private EmployeeDetailResponse toDetailResponse(User user, String cinemaName) {
        return new EmployeeDetailResponse(
                user.getId(),
                String.format(Locale.ROOT, "NV%07d", user.getId()),
                user.getUsername(),
                user.getFullName(),
                user.getEmail(),
                user.getPhoneNumber(),
                user.getDateOfBirth(),
                user.getGender(),
                user.getCitizenId(),
                user.getAddress(),
                user.getAvatarUrl(),
                UserProfileValidator.inferAvatarSource(user),
                user.getRole(),
                user.getRole().getSecurityRole(),
                user.getCinemaId(),
                cinemaName,
                StringUtils.hasText(user.getGoogleId()),
                user.getLoyaltyPoints(),
                user.getStatus(),
                user.getCreatedAt(),
                user.getUpdatedAt());
    }

    private EmployeeSummaryResponse toSummaryResponse(User user, String cinemaName) {
        return new EmployeeSummaryResponse(
                user.getId(),
                String.format(Locale.ROOT, "NV%07d", user.getId()),
                user.getUsername(),
                user.getFullName(),
                user.getEmail(),
                user.getPhoneNumber(),
                UserProfileValidator.maskCitizenId(user.getCitizenId()),
                user.getAvatarUrl(),
                UserProfileValidator.inferAvatarSource(user),
                user.getRole(),
                user.getCinemaId(),
                cinemaName,
                StringUtils.hasText(user.getGoogleId()),
                user.getStatus(),
                user.getCreatedAt());
    }

    private record NormalizedCreateInput(
            String username,
            String fullName,
            String email,
            String phoneNumber,
            LocalDate dateOfBirth,
            String gender,
            String citizenId,
            String address) {
    }

    private record MergedProfile(
            String fullName,
            String email,
            String phoneNumber,
            LocalDate dateOfBirth,
            String gender,
            String citizenId,
            String address) {
    }

    private record ValidatedUpdates(
            String fullName,
            String email,
            String phoneNumber,
            LocalDate dateOfBirth,
            String gender,
            String citizenId,
            String address,
            Cinema cinema) {
    }
}
