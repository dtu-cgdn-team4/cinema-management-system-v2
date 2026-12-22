-- Mã phòng chiếu (SRS 6.12): hiển thị ở danh sách và dùng để tìm kiếm.
-- Cho phép NULL để các script seed/fixture hiện có (insert phong_chieu không kèm cột này) vẫn chạy;
-- phòng tạo qua API luôn được gán mã PC + id (đệm 0 tới 4 chữ số). UNIQUE vẫn cho nhiều giá trị NULL.
ALTER TABLE phong_chieu ADD COLUMN ma_phong VARCHAR(20) NULL;

-- Gán mã cho phòng đã có. Id lớn hơn 9999 sẽ bị LPAD của MySQL cắt ngắn; hiện số phòng còn rất nhỏ.
UPDATE phong_chieu SET ma_phong = CONCAT('PC', LPAD(id, 4, '0')) WHERE ma_phong IS NULL;

ALTER TABLE phong_chieu ADD CONSTRAINT uq_phong_chieu_ma UNIQUE (ma_phong);
