# Báo cáo tiến độ — PR3 chuyển nhân viên nghỉ việc

**Cập nhật:** 2026-12-02 22:23 (Asia/Saigon)

## Đã làm trong PR3

- Thêm `POST /api/admin/employees/{id}/resign` dành cho Admin.
- Chuyển role từ `NHAN_VIEN` sang `KHACH_HANG`, bỏ liên kết rạp, và phân loại hồ sơ là `RESIGNED`.
- Access JWT cũ bị từ chối khi role ghi trong token khác role hiện tại trong DB; thu hồi refresh token trong cùng transaction.
- Từ chối thao tác nếu nhân viên không còn ở trạng thái làm việc hoặc tài khoản không hoạt động.
- Bộ lọc danh sách nhận diện nhân viên đã nghỉ qua lịch sử bán vé hiện có.

## Chưa làm

- Xuất Excel thuộc PR4.
- Vô hiệu hóa tài khoản vĩnh viễn thuộc phần việc riêng; PR3 không xóa hồ sơ hay chuyển `trang_thai` tài khoản sang 2.
- Chưa chạy Postman/runtime test.

## File thêm

- `src/main/java/com/cgdn/cinema/modules/employee/dto/response/EmployeeTransitionResponse.java`
- `src/main/java/com/cgdn/cinema/modules/employee/exception/EmployeeConflictException.java`
- `src/main/java/com/cgdn/cinema/modules/employee/exception/EmployeeExceptionHandler.java`
- `src/main/java/com/cgdn/cinema/modules/employee/service/AdminEmployeeRoleService.java`

## File cập nhật

- `src/main/java/com/cgdn/cinema/modules/employee/controller/AdminEmployeeController.java`
- `src/main/java/com/cgdn/cinema/modules/employee/repository/AdminEmployeeRepository.java`
- `src/main/java/com/cgdn/cinema/modules/employee/repository/EmployeeSpecification.java`
- `src/main/java/com/cgdn/cinema/modules/user/entity/User.java`
- `src/main/java/com/cgdn/cinema/security/CustomUserDetails.java`
- `src/main/java/com/cgdn/cinema/security/JwtAuthenticationFilter.java`
- `src/main/java/com/cgdn/cinema/security/JwtTokenProvider.java`
- `src/main/java/com/cgdn/cinema/security/SecurityConfig.java`
