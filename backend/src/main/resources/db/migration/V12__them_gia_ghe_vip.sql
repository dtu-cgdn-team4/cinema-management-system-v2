-- Thêm 7 mức giá ghế VIP (+20.000đ so với ghế thường cùng thứ).
-- Dùng WHERE NOT EXISTS để tương thích cả MySQL 8 lẫn H2 và chạy an toàn trên DB local
-- đã từng chạy R__sample_data.sql (không dùng INSERT IGNORE để tránh che lỗi schema/constraint khác).
INSERT INTO bang_gia (thu_trong_tuan, loai_ghe, gia)
SELECT v.thu_trong_tuan, v.loai_ghe, v.gia
FROM (
    SELECT 1 AS thu_trong_tuan, 'VIP' AS loai_ghe, 70000 AS gia
    UNION ALL SELECT 2, 'VIP', 65000
    UNION ALL SELECT 3, 'VIP', 70000
    UNION ALL SELECT 4, 'VIP', 70000
    UNION ALL SELECT 5, 'VIP', 85000
    UNION ALL SELECT 6, 'VIP', 85000
    UNION ALL SELECT 7, 'VIP', 85000
) v
WHERE NOT EXISTS (
    SELECT 1 FROM bang_gia b
    WHERE b.thu_trong_tuan = v.thu_trong_tuan AND b.loai_ghe = v.loai_ghe
);
