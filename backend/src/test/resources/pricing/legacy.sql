CREATE TABLE bang_gia (
    id BIGINT, thu_trong_tuan TINYINT, loai_ghe VARCHAR(10), gia DECIMAL(12,0),
    dinh_dang VARCHAR(2), trang_thai_cau_hinh VARCHAR(12), ngay_ap_dung VARCHAR(20),
    ngay_bat_dau DATE, ngay_ket_thuc DATE, gio_bat_dau TIME, gio_ket_thuc TIME,
    dieu_kien VARCHAR(1000), ngay_cap_nhat DATETIME
);
INSERT INTO bang_gia VALUES
(1, 2, 'THUONG', 45000, '2D', 'ACTIVE', '2', NULL, NULL, '00:00:00', '23:59:59', NULL, CURRENT_TIMESTAMP),
(2, 2, 'THUONG', 30000, '2D', 'PAUSED', '2', NULL, NULL, '00:00:00', '23:59:59', NULL, CURRENT_TIMESTAMP);
