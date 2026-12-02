-- Quản lý nhân viên: nguồn ảnh đại diện, public_id lưu trữ, ràng buộc duy nhất CCCD và nhật ký quản trị nhân viên.
-- Tương thích cả MySQL 8 và H2 chế độ MySQL.

ALTER TABLE nguoi_dung ADD COLUMN avatar_source VARCHAR(20) NULL;
ALTER TABLE nguoi_dung ADD COLUMN avatar_public_id VARCHAR(255) NULL;

-- Gán nguồn ảnh GOOGLE cho các tài khoản đã có avatar từ Google trước khi nâng cấp schema.
UPDATE nguoi_dung
SET avatar_source = 'GOOGLE'
WHERE avatar_url IS NOT NULL
  AND TRIM(avatar_url) <> ''
  AND google_id IS NOT NULL
  AND avatar_source IS NULL;

-- Chuẩn hóa CCCD rỗng thành NULL để không vướng ràng buộc UNIQUE.
UPDATE nguoi_dung
SET cccd = NULL
WHERE cccd IS NOT NULL
  AND TRIM(cccd) = '';

-- Nếu dữ liệu cũ có CCCD trùng nhau, giữ lại bản ghi ưu tiên (NHAN_VIEN đang hoạt động, sau đó id nhỏ nhất)
-- và đặt NULL cho bản ghi trùng thay vì xóa tài khoản hay làm gãy migration.
UPDATE nguoi_dung
SET cccd = NULL
WHERE id IN (
    SELECT dup_id FROM (
        SELECT n1.id AS dup_id
        FROM nguoi_dung n1
        JOIN nguoi_dung n2
          ON n1.cccd = n2.cccd
         AND (
               (CASE WHEN n1.vai_tro = 'NHAN_VIEN' AND n1.trang_thai = 1 THEN 0 ELSE 1 END)
               > (CASE WHEN n2.vai_tro = 'NHAN_VIEN' AND n2.trang_thai = 1 THEN 0 ELSE 1 END)
            OR (
               (CASE WHEN n1.vai_tro = 'NHAN_VIEN' AND n1.trang_thai = 1 THEN 0 ELSE 1 END)
               = (CASE WHEN n2.vai_tro = 'NHAN_VIEN' AND n2.trang_thai = 1 THEN 0 ELSE 1 END)
               AND n1.id > n2.id
            )
         )
    ) AS duplicate_cccd_rows
);

ALTER TABLE nguoi_dung ADD CONSTRAINT uq_nguoi_dung_cccd UNIQUE (cccd);

CREATE TABLE lich_su_nhan_vien (
    id                         BIGINT AUTO_INCREMENT PRIMARY KEY,
    hanh_dong                  VARCHAR(30) NOT NULL,
    nhan_vien_id               BIGINT NOT NULL,
    nguoi_thuc_hien_id         BIGINT NULL,
    nguoi_thuc_hien_tai_khoan  VARCHAR(100) NULL,
    rap_cu_id                  BIGINT NULL,
    rap_moi_id                 BIGINT NULL,
    chi_tiet                   VARCHAR(500) NULL,
    thoi_diem                  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_lsnv_nhan_vien
        FOREIGN KEY (nhan_vien_id) REFERENCES nguoi_dung (id) ON DELETE CASCADE,
    CONSTRAINT fk_lsnv_nguoi_thuc_hien
        FOREIGN KEY (nguoi_thuc_hien_id) REFERENCES nguoi_dung (id) ON DELETE SET NULL
);

CREATE INDEX idx_lsnv_nhan_vien ON lich_su_nhan_vien (nhan_vien_id, thoi_diem);
CREATE INDEX idx_lsnv_nguoi_thuc_hien ON lich_su_nhan_vien (nguoi_thuc_hien_id, thoi_diem);
