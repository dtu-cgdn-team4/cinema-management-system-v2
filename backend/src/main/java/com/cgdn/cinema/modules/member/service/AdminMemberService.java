package com.cgdn.cinema.modules.member.service;

import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.common.response.PageResponse;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.auth.repository.AuthRefreshTokenRepository;
import com.cgdn.cinema.modules.cinema.service.CinemaService;
import com.cgdn.cinema.modules.member.dto.MemberDetailResponse;
import com.cgdn.cinema.modules.member.dto.MemberListItemResponse;
import com.cgdn.cinema.modules.member.dto.MemberTab;
import com.cgdn.cinema.modules.member.dto.MemberUpdateRequest;
import com.cgdn.cinema.modules.member.repository.MemberSpecification;
import com.cgdn.cinema.modules.user.entity.User;
import com.cgdn.cinema.modules.user.repository.UserRepository;
import com.cgdn.cinema.modules.user.service.UserProfileValidator;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.LocalDate;
import java.time.Period;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class AdminMemberService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private static final String LOWER = "abcdefghijkmnopqrstuvwxyz";
    private static final String DIGITS = "23456789";
    private static final String SYMBOLS = "!@#$%^&*()-_=+";
    private static final String ALL = UPPER + LOWER + DIGITS + SYMBOLS;

    private final UserRepository userRepository;
    private final AuthRefreshTokenRepository refreshTokenRepository;
    private final CinemaService cinemaService;
    private final MemberPasswordEmailService emailService;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;
    private final int maxFailedAttempts;

    public AdminMemberService(UserRepository userRepository,
                              AuthRefreshTokenRepository refreshTokenRepository,
                              CinemaService cinemaService,
                              MemberPasswordEmailService emailService,
                              PasswordEncoder passwordEncoder,
                              Clock clock,
                              @Value("${app.security.max-failed-attempts:5}") int maxFailedAttempts) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.cinemaService = cinemaService;
        this.emailService = emailService;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
        this.maxFailedAttempts = maxFailedAttempts;
    }

    @Transactional(readOnly = true)
    public PageResponse<MemberListItemResponse> list(int page, int size, String keyword, MemberTab tab) {
        if (page < 0 || size < 1 || size > 100) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "page/size", "Phân trang không hợp lệ.");
        }
        MemberTab selectedTab = tab == null ? MemberTab.ALL : tab;
        Page<User> result = userRepository.findAll(
                MemberSpecification.forSearch(selectedTab, keyword, maxFailedAttempts),
                PageRequest.of(page, size, Sort.by(Sort.Direction.ASC, "status")
                        .and(Sort.by(Sort.Direction.ASC, "locked"))
                        .and(Sort.by(Sort.Direction.DESC, "id"))));
        List<MemberListItemResponse> items = result.getContent().stream().map(this::toListItem).toList();
        return new PageResponse<>(items, result.getNumber(), result.getSize(), result.getTotalElements(),
                result.getTotalPages(), result.isLast());
    }

    @Transactional(readOnly = true)
    public MemberDetailResponse detail(Long id) {
        return toDetail(requireMember(id));
    }

    @Transactional
    public MemberDetailResponse update(Long id, MemberUpdateRequest request) {
        if (request == null || !request.getUnknownFields().isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST,
                    "Trường không được phép: " + (request == null ? "request" : request.getUnknownFields().iterator().next()));
        }
        User member = requireMemberForUpdate(id);
        member.setFullName(UserProfileValidator.normalizeFullName(request.getFullName()));
        member.setEmail(UserProfileValidator.normalizeEmail(request.getEmail()));
        member.setPhoneNumber(UserProfileValidator.normalizeVietnameseMobile(request.getPhoneNumber()));
        member.setGender(UserProfileValidator.normalizeGender(request.getGender()));
        member.setAddress(UserProfileValidator.normalizeOptionalAddress(request.getAddress()));
        LocalDate birthDate = request.getDateOfBirth();
        int age = birthDate == null ? 0 : Period.between(birthDate, LocalDate.now(clock)).getYears();
        if (birthDate == null || !birthDate.isBefore(LocalDate.now(clock)) || age < 13 || age > 120) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "dateOfBirth", "Tuổi phải từ 13 đến 120.");
        }
        member.setDateOfBirth(birthDate);
        return saveAndRespond(member);
    }

    @Transactional
    public MemberDetailResponse lock(Long id) {
        User member = requireMemberForUpdate(id);
        if (!Integer.valueOf(RecordStatus.DELETED.getCode()).equals(member.getStatus())) {
            member.setStatus(RecordStatus.DELETED.getCode());
            invalidateSessions(member);
        }
        return saveAndRespond(member);
    }

    @Transactional
    public MemberDetailResponse unlock(Long id) {
        User member = requireMemberForUpdate(id);
        if (!Integer.valueOf(RecordStatus.ACTIVE.getCode()).equals(member.getStatus())) {
            member.setStatus(RecordStatus.ACTIVE.getCode());
            invalidateSessions(member);
        }
        return saveAndRespond(member);
    }

    @Transactional
    public MemberDetailResponse promoteToStaff(Long id, Long cinemaId) {
        User member = requireMemberForUpdate(id);
        if (!Integer.valueOf(RecordStatus.ACTIVE.getCode()).equals(member.getStatus())
                || Boolean.TRUE.equals(member.getLocked())) {
            throw new BusinessException(ErrorCode.ACCOUNT_LOCKED, "Tài khoản đang bị khóa, không thể chuyển role.");
        }
        member.setRole(Role.NHAN_VIEN);
        member.setCinemaId(cinemaService.requireActiveCinema(cinemaId).getId());
        invalidateSessions(member);
        return saveAndRespond(member);
    }

    @Transactional
    public void resetPassword(Long id) {
        User member = requireMemberForUpdate(id);
        String temporaryPassword = generateTemporaryPassword();
        member.setPassword(passwordEncoder.encode(temporaryPassword));
        member.setRequirePasswordChange(true);
        if (Boolean.TRUE.equals(member.getLocked())
                && member.getFailedLoginAttempts() != null
                && member.getFailedLoginAttempts() >= maxFailedAttempts) {
            member.setLocked(false);
            member.setFailedLoginAttempts(0);
        }
        invalidateSessions(member);
        userRepository.saveAndFlush(member);
        emailService.sendTemporaryPassword(member.getEmail(), member.getFullName(), temporaryPassword);
    }

    private void invalidateSessions(User member) {
        member.setTokenVersion((member.getTokenVersion() == null ? 0 : member.getTokenVersion()) + 1);
        refreshTokenRepository.revokeAllForUser(member.getId(), LocalDateTime.now(clock));
    }

    private User requireMember(Long id) {
        User user = userRepository.findById(id).orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        if (user.getRole() != Role.KHACH_HANG) throw new BusinessException(ErrorCode.USER_NOT_FOUND);
        return user;
    }

    private User requireMemberForUpdate(Long id) {
        User user = userRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        if (user.getRole() != Role.KHACH_HANG) throw new BusinessException(ErrorCode.USER_NOT_FOUND);
        return user;
    }

    private MemberDetailResponse saveAndRespond(User member) {
        try {
            return toDetail(userRepository.saveAndFlush(member));
        } catch (DataIntegrityViolationException exception) {
            BusinessException mapped = UserProfileValidator.mapUniqueConstraintViolation(exception);
            if (mapped != null) throw mapped;
            throw exception;
        }
    }

    private MemberListItemResponse toListItem(User user) {
        boolean temporary = isTemporaryLock(user);
        return new MemberListItemResponse(user.getId(), "TV%07d".formatted(user.getId()), user.getUsername(),
                user.getFullName(), UserProfileValidator.maskCitizenId(user.getCitizenId()), user.getEmail(),
                user.getPhoneNumber(), user.getAddress(), user.getStatus(), temporary);
    }

    private MemberDetailResponse toDetail(User user) {
        return new MemberDetailResponse(user.getId(), "TV%07d".formatted(user.getId()), user.getUsername(),
                user.getFullName(), user.getEmail(), user.getPhoneNumber(), user.getDateOfBirth(), user.getGender(),
                user.getCitizenId(), user.getAddress(), user.getAvatarUrl(), user.getRole(), user.getCinemaId(),
                user.getStatus(), isTemporaryLock(user));
    }

    private boolean isTemporaryLock(User user) {
        return Integer.valueOf(RecordStatus.ACTIVE.getCode()).equals(user.getStatus())
                && Boolean.TRUE.equals(user.getLocked())
                && user.getFailedLoginAttempts() != null
                && user.getFailedLoginAttempts() >= maxFailedAttempts;
    }

    private String generateTemporaryPassword() {
        StringBuilder result = new StringBuilder(16);
        result.append(randomChar(UPPER)).append(randomChar(LOWER)).append(randomChar(DIGITS)).append(randomChar(SYMBOLS));
        while (result.length() < 16) result.append(randomChar(ALL));
        for (int i = result.length() - 1; i > 0; i--) {
            int swap = RANDOM.nextInt(i + 1);
            char current = result.charAt(i);
            result.setCharAt(i, result.charAt(swap));
            result.setCharAt(swap, current);
        }
        return result.toString();
    }

    private char randomChar(String chars) {
        return chars.charAt(RANDOM.nextInt(chars.length()));
    }
}
