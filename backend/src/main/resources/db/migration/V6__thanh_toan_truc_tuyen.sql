-- Giao dịch PayPal, VNPAY lưu từ lúc khách bấm thanh toán (CHO_THANH_TOAN), khi đó chưa có đơn nên dat_ve_id null
-- tới lúc cổng báo thành công. Giữ thêm khách, suất, khuyến mãi và tổng tiền vé đã chốt (#25) để tạo đơn
-- (database.md, "Việc cần chốt"). Chạy được trên cả MySQL 8 và H2 chế độ MySQL.
ALTER TABLE thanh_toan MODIFY COLUMN dat_ve_id BIGINT NULL;
ALTER TABLE thanh_toan ADD COLUMN nguoi_dung_id BIGINT NULL;
ALTER TABLE thanh_toan ADD COLUMN suat_chieu_id BIGINT NULL;
ALTER TABLE thanh_toan ADD COLUMN khuyen_mai_id BIGINT NULL;
ALTER TABLE thanh_toan ADD COLUMN tong_tien DECIMAL(12, 0) NULL;
ALTER TABLE thanh_toan ADD CONSTRAINT fk_thanh_toan_nguoi_dung FOREIGN KEY (nguoi_dung_id) REFERENCES nguoi_dung (id);
ALTER TABLE thanh_toan ADD CONSTRAINT fk_thanh_toan_suat_chieu FOREIGN KEY (suat_chieu_id) REFERENCES suat_chieu (id);
ALTER TABLE thanh_toan ADD CONSTRAINT fk_thanh_toan_khuyen_mai FOREIGN KEY (khuyen_mai_id) REFERENCES khuyen_mai (id);
CREATE INDEX idx_thanh_toan_ma_giao_dich ON thanh_toan (ma_giao_dich);
