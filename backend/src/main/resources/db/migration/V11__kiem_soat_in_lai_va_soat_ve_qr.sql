-- Kiểm soát số lần in vé, lưu lịch sử in lại vé kèm cảnh báo và soát vé QR 1 lần dùng theo từng ghế

ALTER TABLE dat_ve
    ADD COLUMN so_lan_in_ve INT NOT NULL DEFAULT 0;

-- Backfill các đơn đã nhận vé hoặc bán tại quầy trước đó coi như đã in lần đầu để lần in tiếp theo bắt buộc nhập lý do
UPDATE dat_ve
SET so_lan_in_ve = 1
WHERE (nhan_ve_luc IS NOT NULL OR kenh = 'TAI_QUAY')
  AND so_lan_in_ve = 0;

ALTER TABLE ghe_suat_chieu
    ADD COLUMN soat_ve_luc DATETIME NULL;

ALTER TABLE ghe_suat_chieu
    ADD COLUMN soat_ve_boi_id BIGINT NULL;

ALTER TABLE ghe_suat_chieu
    ADD CONSTRAINT fk_gsc_soat_ve_boi FOREIGN KEY (soat_ve_boi_id) REFERENCES nguoi_dung (id);

CREATE TABLE lich_su_in_lai_ve (
    id                  BIGINT AUTO_INCREMENT PRIMARY KEY,
    dat_ve_id           BIGINT NOT NULL,
    nhan_vien_id        BIGINT NOT NULL,
    rap_id              BIGINT NOT NULL,
    lan_in_lai          INT NOT NULL,
    ma_ly_do            VARCHAR(50) NOT NULL,
    ly_do_chi_tiet      VARCHAR(500) NULL,
    thoi_diem_in_lai    DATETIME NOT NULL,
    canh_bao_bat_thuong BOOLEAN NOT NULL DEFAULT FALSE,
    loai_canh_bao       VARCHAR(50) NULL,
    da_xac_minh         BOOLEAN NOT NULL DEFAULT FALSE,
    xac_minh_boi_id     BIGINT NULL,
    xac_minh_luc        DATETIME NULL,
    ghi_chu_xac_minh    VARCHAR(500) NULL,
    ngay_tao            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_lsil_dat_ve_lan UNIQUE (dat_ve_id, lan_in_lai),
    CONSTRAINT fk_lsil_dat_ve FOREIGN KEY (dat_ve_id) REFERENCES dat_ve (id),
    CONSTRAINT fk_lsil_nhan_vien FOREIGN KEY (nhan_vien_id) REFERENCES nguoi_dung (id),
    CONSTRAINT fk_lsil_rap FOREIGN KEY (rap_id) REFERENCES rap (id),
    CONSTRAINT fk_lsil_xac_minh_boi FOREIGN KEY (xac_minh_boi_id) REFERENCES nguoi_dung (id)
);

CREATE INDEX idx_lsil_thoi_diem ON lich_su_in_lai_ve (thoi_diem_in_lai, id);
CREATE INDEX idx_lsil_rap_thoi_diem ON lich_su_in_lai_ve (rap_id, thoi_diem_in_lai);
CREATE INDEX idx_lsil_nv_thoi_diem ON lich_su_in_lai_ve (nhan_vien_id, thoi_diem_in_lai);
CREATE INDEX idx_lsil_dat_ve ON lich_su_in_lai_ve (dat_ve_id);
CREATE INDEX idx_lsil_canh_bao ON lich_su_in_lai_ve (canh_bao_bat_thuong, da_xac_minh);
