package com.cgdn.cinema.security;

import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.modules.user.entity.User;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class JwtAuthenticationFilterTest {

    @Test
    void rejectsAccessTokenAfterTokenVersionChanges() throws Exception {
        JwtProperties properties = new JwtProperties();
        properties.setSecret("test-only-signing-key-with-at-least-256-bits");
        JwtTokenProvider tokenProvider = new JwtTokenProvider(properties);
        User user = new User();
        user.setId(12L);
        user.setUsername("member12");
        user.setRole(Role.KHACH_HANG);
        user.setTokenVersion(4);
        String accessToken = tokenProvider.generateAccessToken(user);

        CustomUserDetailsService userDetailsService = mock(CustomUserDetailsService.class);
        user.setTokenVersion(5);
        CustomUserDetails currentDetails = new CustomUserDetails(user);
        when(userDetailsService.loadUserByUsername("member12")).thenReturn(currentDetails);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(tokenProvider, userDetailsService,
                new ObjectMapper());
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer " + accessToken);
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        SecurityContextHolder.clearContext();
        filter.doFilter(request, response, chain);

        assertEquals(401, response.getStatus());
        verify(chain, org.mockito.Mockito.never()).doFilter(org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any());
        SecurityContextHolder.clearContext();
    }
}
