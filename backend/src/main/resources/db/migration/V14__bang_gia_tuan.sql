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

-- V12 on develop keeps one base price per weekday and seat type.
UPDATE bang_gia_tuan t
SET gia = COALESCE((
    SELECT b.gia FROM bang_gia b
    WHERE b.loai_ghe = t.loai_ghe AND b.thu_trong_tuan = t.thu_trong_tuan
      AND b.gia >= 1000 AND MOD(b.gia, 1000) = 0
), t.gia);
