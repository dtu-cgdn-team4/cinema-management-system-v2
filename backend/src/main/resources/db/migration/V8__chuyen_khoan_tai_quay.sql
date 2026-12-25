-- Bổ sung thanh toán chuyển khoản QR tại quầy (mục 6.9).
-- V6 đã cho phép lưu giao dịch chờ khi chưa có vé, cùng suất chiếu, khách,
-- khuyến mãi và tổng tiền. V8 tái sử dụng các cột đó và ma_giao_dich.
-- V7 lưu tiền khách đưa và tiền thối cho tiền mặt, nên không cần thêm
-- các khoản tiền mặt vào luồng chuyển khoản.
-- Khi tạo QR, giao dịch ở trạng thái CHO_THANH_TOAN. Chỉ khi nhân viên
-- đối chiếu tiền đã đến và hệ thống kiểm tra lại ghế, tiền, suất chiếu
-- mới tạo đơn TAI_QUAY. Nếu tiền đã đến nhưng không thể bán vé, giao dịch
-- được đánh dấu CAN_DOI_SOAT để nhân viên xử lý.
-- Các cột bổ sung cho phép NULL để giữ tương thích với giao dịch cũ.

-- Khóa do client gửi để thử lại cùng yêu cầu mà không tạo giao dịch mới.
-- Giới hạn 76 ký tự theo API. Khóa được phân biệt theo nhân viên bằng
-- ràng buộc uq_transfer_key ở cuối migration.
ALTER TABLE thanh_toan ADD COLUMN khoa_lap_lai VARCHAR(76) NULL;

-- Nhân viên tạo giao dịch. Khi chưa có đơn, chưa thể lấy nhân viên từ dat_ve.
-- Lưu rạp tại thời điểm tạo để kiểm tra quyền ngay cả khi nhân viên được
-- chuyển sang rạp khác. Hai giá trị do server lấy từ phiên đăng nhập.
ALTER TABLE thanh_toan ADD COLUMN nhan_vien_id BIGINT NULL;
ALTER TABLE thanh_toan ADD COLUMN rap_id BIGINT NULL;

-- SHA-256 dạng 64 ký tự của suất chiếu và mã khuyến mãi trong yêu cầu.
-- Nếu cùng khóa gửi lặp được dùng cho nội dung khác, API từ chối yêu cầu.
ALTER TABLE thanh_toan ADD COLUMN request_hash VARCHAR(64) NULL;

-- Ảnh chụp ID lượt giữ ghế và giá từng lượt, ví dụ 123:50000,124:65000.
-- Dùng để kiểm tra đúng lượt giữ và đúng giá khi xác nhận. Ghế được giữ
-- lại sau khi hết hạn có thể có ID mới dù vẫn là cùng một ghế.
-- Không cần thêm cột ID ghế giữ riêng vì ID đã nằm trong dữ liệu này.
ALTER TABLE thanh_toan ADD COLUMN hold_prices VARCHAR(2000) NULL;

-- Hạn xác nhận lấy theo thời điểm sớm hơn giữa hạn giữ ghế và giờ bắt đầu
-- suất chiếu. Lưu riêng để vẫn tra cứu được sau khi bản ghi giữ ghế bị xóa.
ALTER TABLE thanh_toan ADD COLUMN het_han DATETIME NULL;

-- Mã tham chiếu QR dùng lại ma_giao_dich. Cột sinh ảo chỉ trả mã này
-- cho BANK_TRANSFER, còn phương thức khác trả NULL. Nhờ đó có thể đặt
-- UNIQUE riêng cho chuyển khoản mà không áp thêm tính duy nhất lên
-- mã PayPal, VNPAY hoặc tiền mặt đã tồn tại.
ALTER TABLE thanh_toan ADD COLUMN transfer_reference VARCHAR(100) GENERATED ALWAYS AS
    (CASE WHEN phuong_thuc = 'BANK_TRANSFER' THEN ma_giao_dich ELSE NULL END);

-- Lưu ngân hàng và tài khoản nhận từ cấu hình tại lúc tạo giao dịch.
-- Khi gửi lại yêu cầu, QR vẫn dùng đúng tài khoản ban đầu dù cấu hình đổi.
-- Không ghi số tài khoản thật trong migration hoặc mã nguồn.
ALTER TABLE thanh_toan ADD COLUMN transfer_bank VARCHAR(20) NULL;
ALTER TABLE thanh_toan ADD COLUMN transfer_account VARCHAR(30) NULL;

-- Chặn hai giao dịch dùng cùng khóa của một nhân viên. Các bản ghi cũ
-- không có khóa nên vẫn được giữ nguyên.
ALTER TABLE thanh_toan ADD CONSTRAINT uq_transfer_key UNIQUE (nhan_vien_id, khoa_lap_lai);

-- Chặn trùng mã tham chiếu giữa các giao dịch chuyển khoản. MySQL cho
-- phép nhiều giá trị NULL trong khóa UNIQUE nên các phương thức khác
-- không bị ảnh hưởng.
ALTER TABLE thanh_toan ADD CONSTRAINT uq_transfer_reference UNIQUE (transfer_reference);
