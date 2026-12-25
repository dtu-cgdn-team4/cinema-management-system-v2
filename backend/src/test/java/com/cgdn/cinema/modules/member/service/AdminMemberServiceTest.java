package com.cgdn.cinema.modules.member.service;

import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.modules.auth.repository.AuthRefreshTokenRepository;
import com.cgdn.cinema.modules.cinema.entity.Cinema;
import com.cgdn.cinema.modules.cinema.service.CinemaService;
import com.cgdn.cinema.modules.member.dto.MemberDetailResponse;
import com.cgdn.cinema.modules.user.entity.User;
import com.cgdn.cinema.modules.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AdminMemberServiceTest {

    private UserRepository userRepository;
    private AuthRefreshTokenRepository refreshTokenRepository;
    private CinemaService cinemaService;
    private MemberPasswordEmailService emailService;
    private PasswordEncoder passwordEncoder;
    private AdminMemberService service;
    private User member;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        refreshTokenRepository = mock(AuthRefreshTokenRepository.class);
        cinemaService = mock(CinemaService.class);
        emailService = mock(MemberPasswordEmailService.class);
        passwordEncoder = mock(PasswordEncoder.class);
        Clock clock = Clock.fixed(Instant.parse("2026-12-18T00:00:00Z"), ZoneId.of("UTC"));
        service = new AdminMemberService(userRepository, refreshTokenRepository, cinemaService,
                emailService, passwordEncoder, clock, 5);
        member = new User();
        member.setId(42L);
        member.setUsername("member42");
        member.setFullName("Nguyen Van A");
        member.setEmail("a@example.com");
        member.setRole(Role.KHACH_HANG);
        member.setStatus(RecordStatus.ACTIVE.getCode());
        member.setLocked(true);
        member.setFailedLoginAttempts(5);
        member.setTokenVersion(2);
        when(userRepository.findByIdForUpdate(42L)).thenReturn(Optional.of(member));
        when(userRepository.findById(42L)).thenReturn(Optional.of(member));
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(refreshTokenRepository.revokeAllForUser(eq(42L), any())).thenReturn(1);
        when(passwordEncoder.encode(any())).thenReturn("bcrypt-hash");
    }

    @Test
    void resetPasswordClearsOnlyTemporaryLockAndInvalidatesSessions() {
        service.resetPassword(42L);

        assertFalse(member.getLocked());
        assertEquals(0, member.getFailedLoginAttempts());
        assertTrue(member.getRequirePasswordChange());
        assertEquals(3, member.getTokenVersion());
        assertEquals("bcrypt-hash", member.getPassword());
        verify(refreshTokenRepository).revokeAllForUser(eq(42L), any());
        org.mockito.ArgumentCaptor<String> password = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(emailService).sendTemporaryPassword(eq("a@example.com"), eq("Nguyen Van A"), password.capture());
        assertTrue(password.getValue().matches("(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,64}"));
    }

    @Test
    void resetPasswordDoesNotEnableAdminDisabledAccount() {
        member.setStatus(RecordStatus.DELETED.getCode());
        member.setLocked(false);
        member.setFailedLoginAttempts(0);

        service.resetPassword(42L);

        assertEquals(RecordStatus.DELETED.getCode(), member.getStatus());
        assertTrue(member.getRequirePasswordChange());
    }

    @Test
    void lockAndUnlockAdvanceTokenVersionAndRevokeRefreshTokens() {
        MemberDetailResponse locked = service.lock(42L);
        assertEquals(RecordStatus.DELETED.getCode(), locked.accountStatus());
        assertEquals(3, member.getTokenVersion());

        MemberDetailResponse unlocked = service.unlock(42L);
        assertEquals(RecordStatus.ACTIVE.getCode(), unlocked.accountStatus());
        assertEquals(4, member.getTokenVersion());
        verify(refreshTokenRepository, org.mockito.Mockito.times(2)).revokeAllForUser(eq(42L), any());
    }

    @Test
    void promoteToStaffKeepsSameUserAndRequiresActiveCinema() {
        Cinema cinema = new Cinema();
        cinema.setId(8L);
        member.setLocked(false);
        member.setFailedLoginAttempts(0);
        when(cinemaService.requireActiveCinema(8L)).thenReturn(cinema);

        MemberDetailResponse result = service.promoteToStaff(42L, 8L);

        assertEquals(Role.NHAN_VIEN, result.role());
        assertEquals(8L, result.cinemaId());
        assertEquals(3, member.getTokenVersion());
        assertEquals("member42", member.getUsername());
        verify(refreshTokenRepository).revokeAllForUser(eq(42L), any());
    }
}
