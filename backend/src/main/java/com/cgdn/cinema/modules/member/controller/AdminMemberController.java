package com.cgdn.cinema.modules.member.controller;

import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.common.response.PageResponse;
import com.cgdn.cinema.modules.member.dto.MemberDetailResponse;
import com.cgdn.cinema.modules.member.dto.MemberListItemResponse;
import com.cgdn.cinema.modules.member.dto.MemberTab;
import com.cgdn.cinema.modules.member.dto.MemberUpdateRequest;
import com.cgdn.cinema.modules.member.dto.PromoteMemberRequest;
import com.cgdn.cinema.modules.member.service.AdminMemberService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/members")
@PreAuthorize("hasRole('ADMIN')")
public class AdminMemberController {

    private final AdminMemberService memberService;

    public AdminMemberController(AdminMemberService memberService) {
        this.memberService = memberService;
    }

    @GetMapping
    public ApiResponse<PageResponse<MemberListItemResponse>> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "ALL") MemberTab tab) {
        return ApiResponse.success(memberService.list(page, size, keyword, tab));
    }

    @GetMapping("/{id}")
    public ApiResponse<MemberDetailResponse> detail(@PathVariable Long id) {
        return ApiResponse.success(memberService.detail(id));
    }

    @PutMapping("/{id}")
    public ApiResponse<MemberDetailResponse> update(
            @PathVariable Long id, @RequestBody MemberUpdateRequest request) {
        return ApiResponse.success("Cập nhật thành viên thành công", memberService.update(id, request));
    }

    @PatchMapping("/{id}/lock")
    public ApiResponse<MemberDetailResponse> lock(@PathVariable Long id) {
        return ApiResponse.success("Đã khóa tài khoản thành viên", memberService.lock(id));
    }

    @PatchMapping("/{id}/unlock")
    public ApiResponse<MemberDetailResponse> unlock(@PathVariable Long id) {
        return ApiResponse.success("Đã mở khóa tài khoản thành viên", memberService.unlock(id));
    }

    @PostMapping("/{id}/reset-password")
    public ApiResponse<Void> resetPassword(@PathVariable Long id) {
        memberService.resetPassword(id);
        return ApiResponse.success("Đã đặt lại mật khẩu và gửi email cho thành viên", null);
    }

    @PostMapping("/{id}/promote-to-staff")
    public ApiResponse<MemberDetailResponse> promoteToStaff(
            @PathVariable Long id, @RequestBody PromoteMemberRequest request) {
        return ApiResponse.success("Đã chuyển thành viên thành nhân viên",
                memberService.promoteToStaff(id, request == null ? null : request.cinemaId()));
    }
}
