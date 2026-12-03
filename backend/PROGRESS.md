# Tiến độ PR5 — Vô hiệu hóa nhân viên

**Cập nhật:** 2026-12-03 21:11 (Asia/Saigon)

## Đã làm

- Thêm `POST /api/admin/employees/{id}/disable`, chỉ Admin gọi được.
- Khóa dòng user trong transaction; chỉ cho vô hiệu hóa nhân viên đang làm việc và đang active.
- Đặt `trang_thai = 2`, giữ nguyên role và thông tin hồ sơ; không xóa dòng dữ liệu.
- Thu hồi refresh token hiện có; login và request được bảo vệ bị chặn bởi kiểm tra trạng thái active sẵn có.
- Không thêm cột, bảng hay migration; tái sử dụng `RecordStatus.DELETED`, `lockUser`, `revokeRefreshTokens` và `EmployeeConflictException`.
- Không có API khôi phục; thao tác lặp lại trả `409`.

## Chưa làm

- Chưa chạy kiểm tra runtime/Postman.
- Chưa commit hoặc push branch PR5.

## File thêm

- `src/main/java/com/cgdn/cinema/modules/employee/dto/response/EmployeeDisableResponse.java`
- `src/main/java/com/cgdn/cinema/modules/employee/service/AdminEmployeeDisableService.java`

## File sửa

- `src/main/java/com/cgdn/cinema/modules/employee/controller/AdminEmployeeController.java`

## Xác minh

- `mvn compile`: BUILD SUCCESS.
