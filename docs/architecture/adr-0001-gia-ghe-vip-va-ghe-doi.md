# ADR-0001: Chính sách giá ghế VIP và hoãn triển khai ghế đôi

- **Trạng thái:** Đã chốt (để ghi nhận và triển khai `V12` sau khi PR `#146` merge)
- **Ngày:** 2026-12-24
- **Người quyết định:** NguyenMinhNguyen1706 (theo góp ý buổi review dự án)
- **Liên quan:** `V1__khoi_tao_csdl.sql`, `PricingService`, `PaymentService`, `PR #144` (trang bảng giá `#6.8`), `PR #146` (`V11`)

## 1. Bối cảnh (Context)

- Hiện tại bảng `bang_gia` (khởi tạo ở `V1`) mới chỉ có **7 dòng giá ghế thường (`THUONG`)** kèm ghi chú *"Giá VIP chưa chốt"*:
  - Thứ 2, 4, 5: `50.000đ`
  - Thứ 3: `45.000đ`
  - Thứ 6, 7, Chủ nhật: `65.000đ`
- `PricingService.getPricesForDay()` đang dùng fallback tạm:
  ```java
  prices.putIfAbsent(SeatType.VIP, prices.get(SeatType.THUONG));
  ```
  nên **ghế VIP hiện bán đúng bằng giá ghế thường**, khiến thao tác cấu hình đổi loại ghế (`THUONG` ↔ `VIP`) ở mục `6.12.2` chưa tạo khác biệt doanh thu.
- Buổi review dự án cũng đề xuất làm rõ **ghế đôi (`DOI`)** (ghép cặp, tính 2 vé và áp giá tương ứng). Tuy nhiên toàn bộ schema (`SeatType`), đặt ghế (`SeatHoldProcessor`, `SeatRuleValidator`), quầy POS và quản lý phòng (`6.12`) hiện mới thiết kế cho ghế đơn (`THUONG`, `VIP`).
- Trang bảng giá khách hàng ở **PR `#144`** (`TicketPricesPage.jsx`) đã gọi động API `GET /api/v1/prices` và đã có sẵn khung hiển thị cho cả `THUONG`, `VIP`, `DOI` (riêng `DOI` đã ghi rõ *"Giá ghế đôi sẽ được cập nhật khi có cấu hình"*).

## 2. Quyết định (Decision)

1. **Giá ghế VIP = Giá ghế thường cùng thứ + `20.000đ`** (bám sát mô hình thực tế đã tham khảo và góp ý review):

   | Thứ (ISO) | Ghế thường (`THUONG`) | Ghế VIP (`VIP`) |
   |---|---|---|
   | Thứ 2 (`1`), Thứ 4 (`3`), Thứ 5 (`4`) | `50.000đ` | **`70.000đ`** |
   | Thứ 3 (`2`) | `45.000đ` | **`65.000đ`** |
   | Thứ 6 (`5`), Thứ 7 (`6`), Chủ nhật (`7`) | `65.000đ` | **`85.000đ`** |

2. **Nguồn sự thật duy nhất (Source of Truth):** Bảng `bang_gia` ở Backend (`GET /api/v1/prices`). Frontend tuyệt đối **không** tự cộng `+20.000đ` phía client.
3. **Thời điểm chốt giá (Price Snapshot) & Đổi loại ghế:**
   - Giá từng ghế tiếp tục được lưu cố định trong `ghe_suat_chieu.gia` — đơn đã bán hoặc đang giữ không bị đổi giá ngầm khi Admin đổi loại ghế (`THUONG` ↔ `VIP`) hay sửa giá.
   - Nếu giá ghế thay đổi lúc khách đang giữ ghế trước khi tạo thanh toán, `PaymentService.create` chặn lại với `409 SEAT_PRICE_CHANGED` để khách thấy giá mới và xác nhận lại.
4. **Chiến lược Migration & Bỏ fallback im lặng:**
   - **Không sửa `V1`**. Chờ **PR `#146` (đang giữ `V11`)** merge vào `develop` và xác nhận `flyway_schema_history` có `V11` thành công, sau đó tạo migration mới (dự kiến **`V12`** — kiểm tra lại số version trước khi tạo) để `INSERT` 7 dòng `VIP`. Không dùng `INSERT IGNORE` để tránh che lỗi trùng/sai constraint.
   - Khi có migration seed `VIP`, bỏ cơ chế im lặng `putIfAbsent(VIP, THUONG)` trong `PricingService` (nên báo lỗi rõ ràng hoặc tối thiểu ghi log cảnh báo nếu thiếu cấu hình bắt buộc) kèm unit test cho đủ 7 ngày × 2 loại ghế.
5. **Hoãn ghế đôi (`DOI`) sang Sprint tiếp theo:** Chưa sửa code/DB ở đợt này; chốt sẵn thiết kế ở `docs/architecture/spec-ghe-doi.md` để sprint sau triển khai an toàn.

## 3. Các phương án đã cân nhắc (Alternatives)

| Phương án | Ưu điểm | Nhược điểm |
|---|---|---|
| **A. Seed 7 dòng `VIP` (+20.000đ) + Hoãn `DOI` (Đã chọn)** | Giải quyết ngay sai lệch giá VIP, tương thích sẵn PR `#144`, rủi ro thấp, không làm trễ các PR đang mở | Chưa có ghế đôi ngay trong sprint hiện tại |
| **B. Làm cả giá VIP và Ghế đôi ngay bây giờ** | Đáp ứng hết 100% góp ý review trong 1 đợt | Phạm vi quá lớn (schema + giữ ghế nguyên tử + validator + POS + vé đôi + UI), dễ gây conflict và lỗi bán trùng ghế |
| **C. Giữ nguyên `VIP = THUONG`** | Không cần migration | Sai nghiệp vụ, làm mất ý nghĩa màn cấu hình ghế VIP ở `6.12.2` |

## 4. Đánh đổi & Hệ quả (Trade-offs & Consequences)

- **Tích cực:**
  - PR `#144` tự động hiển thị đúng đủ 14 mức giá (`7 THUONG` + `7 VIP`) ngay sau khi migration `V12` chạy mà không cần sửa Frontend.
  - Không phá dữ liệu vé đã mua (`ghe_suat_chieu.gia`) và tránh đụng độ Flyway version với PR `#146`.
- **Hạn chế chấp nhận được:**
  - Góp ý về **ghế đôi** được giải quyết ở mức đặc tả (`spec-ghe-doi.md`) và lên lịch cho sprint sau.
  - Nếu trong tương lai cần màn hình Admin chỉnh bảng giá động (thay vì seed SQL), có thể bổ sung CRUD `bang_gia` dựa trên cùng schema hiện tại.
