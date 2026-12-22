-- Mã phòng chiếu (SRS 6.12): hiển thị ở danh sách và dùng để tìm kiếm.
-- Cho phép NULL để các script seed/fixture hiện có (insert phong_chieu không kèm cột này) vẫn chạy;
-- phòng tạo qua API luôn được gán mã PC + id (đệm 0 tới 4 chữ số). UNIQUE vẫn cho nhiều giá trị NULL.
ALTER TABLE phong_chieu ADD COLUMN ma_phong VARCHAR(20) NULL;

-- Gán mã cho phòng đã có; giữ nguyên toàn bộ chữ số nếu id >= 10000.
UPDATE phong_chieu
SET ma_phong = CONCAT('PC', CASE WHEN id < 10000 THEN LPAD(id, 4, '0') ELSE CAST(id AS CHAR) END)
WHERE ma_phong IS NULL;

ALTER TABLE phong_chieu ADD CONSTRAINT uq_phong_chieu_ma UNIQUE (ma_phong);
