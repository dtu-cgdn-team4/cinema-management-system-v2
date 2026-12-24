ALTER TABLE bang_gia DROP INDEX uq_bang_gia;

ALTER TABLE bang_gia
    ADD COLUMN dinh_dang VARCHAR(2) NOT NULL DEFAULT '2D',
    ADD COLUMN ngay_ap_dung VARCHAR(20) NULL,
    ADD COLUMN gio_bat_dau TIME NOT NULL DEFAULT '00:00:00',
    ADD COLUMN gio_ket_thuc TIME NOT NULL DEFAULT '23:59:59',
    ADD COLUMN ngay_bat_dau DATE NULL,
    ADD COLUMN ngay_ket_thuc DATE NULL,
    ADD COLUMN dieu_kien VARCHAR(1000) NULL,
    ADD COLUMN trang_thai_cau_hinh VARCHAR(12) NOT NULL DEFAULT 'ACTIVE';

UPDATE bang_gia
SET ngay_ap_dung = CAST(thu_trong_tuan AS CHAR)
WHERE ngay_ap_dung IS NULL;

ALTER TABLE bang_gia MODIFY COLUMN ngay_ap_dung VARCHAR(20) NOT NULL;
