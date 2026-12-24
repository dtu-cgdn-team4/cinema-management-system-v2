ALTER TABLE bang_gia ADD COLUMN ten_cau_hinh VARCHAR(120) NULL;

UPDATE bang_gia
SET ten_cau_hinh = CONCAT(
        CASE thu_trong_tuan
            WHEN 1 THEN 'Thu hai'
            WHEN 2 THEN 'Thu ba'
            WHEN 3 THEN 'Thu tu'
            WHEN 4 THEN 'Thu nam'
            WHEN 5 THEN 'Thu sau'
            WHEN 6 THEN 'Thu bay'
            WHEN 7 THEN 'Chu nhat'
        END,
        ' - ',
        CASE loai_ghe
            WHEN 'THUONG' THEN 'Thuong'
            WHEN 'VIP' THEN 'VIP'
            ELSE loai_ghe
        END
    )
WHERE ten_cau_hinh IS NULL;

ALTER TABLE bang_gia MODIFY COLUMN ten_cau_hinh VARCHAR(120) NOT NULL;
