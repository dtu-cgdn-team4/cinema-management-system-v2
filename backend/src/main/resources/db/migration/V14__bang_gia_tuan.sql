-- Keep bang_gia intact for historical schedules and rollback.
CREATE TABLE bang_gia_tuan (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    thu_trong_tuan TINYINT NOT NULL CHECK (thu_trong_tuan BETWEEN 1 AND 7),
    loai_ghe VARCHAR(10) NOT NULL CHECK (loai_ghe IN ('THUONG', 'VIP', 'GHE_DOI')),
    gia DECIMAL(12, 0) NOT NULL CHECK (gia >= 1000 AND MOD(gia, 1000) = 0),
    ngay_cap_nhat DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_gia_tuan UNIQUE (thu_trong_tuan, loai_ghe)
);

INSERT INTO bang_gia_tuan (thu_trong_tuan, loai_ghe, gia) VALUES
    (1, 'THUONG', 50000), (1, 'VIP', 70000), (1, 'GHE_DOI', 120000),
    (2, 'THUONG', 50000), (2, 'VIP', 70000), (2, 'GHE_DOI', 120000),
    (3, 'THUONG', 50000), (3, 'VIP', 70000), (3, 'GHE_DOI', 120000),
    (4, 'THUONG', 50000), (4, 'VIP', 70000), (4, 'GHE_DOI', 120000),
    (5, 'THUONG', 65000), (5, 'VIP', 85000), (5, 'GHE_DOI', 150000),
    (6, 'THUONG', 75000), (6, 'VIP', 95000), (6, 'GHE_DOI', 170000),
    (7, 'THUONG', 75000), (7, 'VIP', 95000), (7, 'GHE_DOI', 170000);

-- Prefer the latest permanent, all-day base rate. Legacy VIP seeds can have empty ngay_ap_dung.
UPDATE bang_gia_tuan t
SET gia = COALESCE((
    SELECT b.gia FROM bang_gia b
    WHERE b.loai_ghe = t.loai_ghe AND b.dinh_dang = '2D'
      AND b.trang_thai_cau_hinh = 'ACTIVE'
      AND b.ngay_bat_dau IS NULL AND b.ngay_ket_thuc IS NULL
      AND b.gio_bat_dau = '00:00:00' AND b.gio_ket_thuc >= '23:59:00'
      AND (b.dieu_kien IS NULL OR TRIM(b.dieu_kien) = '')
      AND b.gia >= 1000 AND MOD(b.gia, 1000) = 0
      AND ((b.ngay_ap_dung = '' AND b.thu_trong_tuan = t.thu_trong_tuan)
           OR CONCAT(',', b.ngay_ap_dung, ',') LIKE CONCAT('%,', t.thu_trong_tuan, ',%'))
    ORDER BY b.ngay_cap_nhat DESC, b.id DESC LIMIT 1
), t.gia);
