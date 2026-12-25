# Spec: Thiết kế ghế đôi (`DOI`) cho Sprint tiếp theo

- **Trạng thái:** Đặc tả dự kiến (chưa triển khai code)
- **Ngày:** 2026-12-24
- **Liên quan:** `ADR-0001`, `docs/database/database.md`, `SeatType`, `SeatHoldProcessor`, `SeatRuleValidator`, `AdminRoomSeatsPage` (`6.12.2`), `TicketPricesPage` (`#144`)

## 1. Mục tiêu & Phạm vi

Bổ sung loại ghế **Ghế đôi (`DOI` / Love Seat)** vào hệ thống nhiều rạp Galaxy Cinema với nguyên tắc:
- Một cặp ghế đôi đại diện cho **2 vị trí ngồi liền kề** nhưng luôn được **chọn, giữ, mua và hủy cùng nhau** (không cho khách tách nửa cặp).
- Tính tiền tương ứng **2 vé** (hoặc mức giá cặp cấu hình riêng trong `bang_gia`).
- Không làm hỏng dữ liệu phòng chiếu, suất chiếu và vé đã bán của ghế đơn (`THUONG`, `VIP`).

## 2. Thiết kế Dữ liệu (Schema)

> **Quyết định nền:** Mỗi vị trí vật lý vẫn giữ 1 dòng trong bảng `ghe` để giữ nguyên ràng buộc `UNIQUE(phong_chieu_id, ten_hang, so_ghe)` và tính tương thích với sơ đồ lưới (`so_hang × so_cot`).

- Mở rộng enum `SeatType`: `THUONG`, `VIP`, `DOI`.
- Thêm cột ghép cặp (nullable) trên bảng `ghe`:
  - `ma_cap_ghe VARCHAR(20) NULL` *(ví dụ `H-05-06`)* — cả 2 ghế trong cùng cặp dùng chung `ma_cap_ghe`, bắt buộc tạo thành đúng 2 ghế liền kề cùng hàng (`vi_tri_cot` và `vi_tri_cot + 1`).
  - Hoặc `ghe_ghep_id BIGINT NULL FK -> ghe(id)` (hai chiều đối xứng) — **chọn 1 trong 2** khi bắt đầu code sprint sau; `ma_cap_ghe` đơn giản hơn khi migrate và truy vấn nhóm, còn `ghe_ghep_id` chặt FK hơn.
- Bảng `bang_gia`: thêm 7 dòng `loai_ghe = 'DOI'` (quy định rõ giá trong bảng là **giá cho 1 vị trí** hay **giá trọn cặp 2 người** để tránh tính nhầm ×2). Khuyến nghị lưu **giá trọn cặp** và chia đôi hoặc ghi rõ trên từng vé.

## 3. Quy tắc Nghiệp vụ & Đặt ghế (Atomic Booking)

1. **Chọn & giữ ghế nguyên tử (Atomic Hold):**
   - Khi người dùng gửi 1 ghế thuộc cặp `DOI`, Backend tự động kéo theo ghế còn lại trong cặp (hoặc từ chối `400` nếu client gửi thiếu nửa cặp).
   - **Khóa cả 2 dòng `ghe_suat_chieu` trong cùng 1 transaction**, sắp xếp theo thứ tự `id` tăng dần để tránh deadlock.
   - Hai vị trí phải **cùng trống** mới được giữ/đặt; nếu 1 trong 2 đã bị giữ hoặc bán thì từ chối toàn bộ (`409`).
2. **Đặt vé, số lượng vé & Hủy vé:**
   - Rõ ràng số dòng chi tiết: **1 cặp ghế đôi = 2 ghế vật lý trong `ghe_suat_chieu`**, khi tính tổng số ghế / giới hạn tối đa vé mỗi đơn (`Booking capacity`) phải tính là **2 vé**.
   - **Xuất vé PDF & QR:** Chốt rõ sprint sau xuất **1 vé QR cho cả cặp** (ghi `H5-H6`) hay **2 vé QR riêng từng chỗ** — khuyến nghị **1 mã vé/QR dùng cho 2 người** để soát cửa 1 lần cho cặp đôi, hoặc 2 QR nếu cặp đôi có thể vào rạp lệch giờ.
   - Hủy đơn hoặc hết hạn giữ ghế phải **giải phóng đồng thời cả 2 vị trí** trong cùng transaction.
3. **Tách nhóm quy tắc kiểm tra (không nhồi `if/else` vào `SeatRuleValidator`):**
   - *Topology validation:* ghế `DOI` luôn tồn tại theo cặp liền kề hợp lệ.
   - *Availability validation:* cả cặp phải cùng `TRONG`.
   - *Selection validation:* không cho chọn lẻ 1 nửa cặp; kiểm tra ghế lẻ (`Orphan Seat Prevention`) coi cả cặp là **1 khối không thể tách**.
   - *Booking capacity validation:* đếm 1 cặp = 2 vé khi kiểm tra giới hạn đơn.

## 4. Ảnh hưởng tới Quản trị phòng (`6.12.2`) & Giao diện

- **Màn cấu hình ghế (`6.12.2`):**
  - Chặn Admin đổi loại riêng **1 nửa cặp `DOI`** (chỉ cho tạo/xóa/đổi cả cặp 2 ghế liền kề).
  - Không cho chuyển cặp ghế sang loại khác nếu cặp ghế đang có `hold`/đơn còn hiệu lực ở suất chiếu sắp tới.
- **Sơ đồ ghế đặt vé (Web & POS):**
  - Render cặp ghế đôi thành 1 khối rộng gấp đôi (hoặc 2 ô nối liền viền chung), hover/click luôn highlight cả 2 vị trí.
- **Trang bảng giá (`#144`):**
  - Đã có sẵn thẻ `DOI` (`couple-seats.jpg`), chỉ cần Backend trả thêm giá `DOI` là tự hiển thị đúng.

## 5. Danh mục Kiểm thử Bắt buộc khi Triển khai

1. Giữ/đặt lẻ 1 ghế trong cặp `DOI` → bị chặn hoặc tự gộp đủ cặp theo contract.
2. Hai người cùng giữ 2 nửa đối nhau (`H5` và `H6`) đồng thời → chỉ **1** người thành công, **1** người nhận `409` (không deadlock, không xé cặp).
3. Hủy đơn / nhả ghế quá hạn → cả `H5` và `H6` đều về `TRONG`.
4. Đổi giá / đổi loại ghế ở `6.12.2` → không làm thay đổi giá `ghe_suat_chieu.gia` của vé đã bán.
5. Admin cố đổi riêng `H5` từ `DOI` sang `THUONG` mà bỏ quên `H6` → bị chặn rõ ràng.
6. Giới hạn tối đa vé/đơn: đặt 4 cặp ghế đôi tính là 8 vé.
