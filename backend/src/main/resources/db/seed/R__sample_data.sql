-- ==============================================================================
-- DỮ LIỆU MẪU HỆ THỐNG RẠP CHIẾU PHIM (Galaxy CINEMA)
-- Khớp 100% với sơ đồ ERD, tài liệu docs/database/database.md và giao diện Figma.
-- Dữ liệu thực tế tại thị trường Việt Nam (TP. Hồ Chí Minh & TP. Đà Nẵng).
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. THỂ LOẠI PHIM (the_loai)
-- ------------------------------------------------------------------------------
INSERT IGNORE INTO the_loai (id, ten) VALUES
    (1, 'Hành động'),
    (2, 'Khoa học viễn tưởng'),
    (3, 'Hài hước'),
    (4, 'Tâm lý'),
    (5, 'Kinh dị'),
    (6, 'Hoạt hình'),
    (7, 'Tình cảm'),
    (8, 'Phiêu lưu');

-- ------------------------------------------------------------------------------
-- 2. HỆ THỐNG CỤM RẠP (rap) - Chuẩn Figma & Thực tế tại Việt Nam
-- ------------------------------------------------------------------------------
INSERT IGNORE INTO rap (id, ten_rap, thanh_pho, dia_chi, so_dien_thoai, gio_mo_cua, gio_dong_cua, hinh_anh_url, trang_thai) VALUES
    (1, 'Galaxy Landmark 81', 'TP. Hồ Chí Minh', 'Tầng B1, TTTM Vincom Center Landmark 81, 720A Điện Biên Phủ, Phường 22, Quận Bình Thạnh, TP. Hồ Chí Minh', '02873002222', '08:00:00', '23:30:00', 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=1000', 1),
    (2, 'Galaxy Nguyễn Du', 'TP. Hồ Chí Minh', '116 Nguyễn Du, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh', '02838234567', '08:30:00', '23:30:00', 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1000', 1),
    (3, 'Galaxy Đà Nẵng Center', 'Đà Nẵng', 'Tầng 3, TTTM Vincom Plaza Ngô Quyền, 910A Ngô Quyền, Phường An Hải Bắc, Quận Sơn Trà, TP. Đà Nẵng', '02363996688', '08:30:00', '23:00:00', 'https://images.unsplash.com/photo-1595769816263-9b910be24d5f?w=1000', 1),
    (4, 'Galaxy Quang Trung', 'TP. Hồ Chí Minh', '190 Quang Trung, Phường 10, Quận Gò Vấp, TP. Hồ Chí Minh', '02838941234', '08:00:00', '23:00:00', 'https://images.unsplash.com/photo-1574267432553-4b4628081c31?w=1000', 1);

-- ------------------------------------------------------------------------------
-- 3. DANH SÁCH PHIM (phim) - Các phim chiếu rạp đình đám thực tế trên Figma
-- ------------------------------------------------------------------------------
INSERT IGNORE INTO phim (id, ten_phim, thoi_luong, nhan_tuoi, ngay_khoi_chieu, ngay_ket_thuc, dao_dien, dien_vien, hang_san_xuat, trailer_url, poster_url, noi_dung, trang_thai) VALUES
    (1, 'Dune: Hành Tinh Cát — Phần 2', 166, 'T16', '2026-03-01', '2026-12-31', 'Denis Villeneuve', 'Timothée Chalamet, Zendaya, Rebecca Ferguson, Javier Bardem, Austin Butler', 'Warner Bros. Pictures', 'https://www.youtube.com/watch?v=Way9Dexny3w', 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=800', 'Paul Atreides hợp lực cùng Chani và tộc người Fremen để trả thù những kẻ đã hủy hoại gia đình mình, đồng thời đối mặt với lựa chọn giữa tình yêu và số phận vũ trụ.', 1),
    (2, 'Deadpool & Wolverine', 128, 'T18', '2026-07-26', '2026-12-31', 'Shawn Levy', 'Ryan Reynolds, Hugh Jackman, Emma Corrin, Matthew Macfadyen', 'Marvel Studios', 'https://www.youtube.com/watch?v=73_1biulkYk', 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=800', 'Wade Wilson tái xuất trong bộ đồ Deadpool và buộc phải thuyết phục Wolverine hợp tác để bảo vệ dòng thời gian và cứu lấy thế giới của anh.', 1),
    (3, 'Mai (2024)', 131, 'T18', '2026-02-10', '2026-12-31', 'Trấn Thành', 'Phương Anh Đào, Tuấn Trần, Trấn Thành, Hồng Đào, Uyển Ân', 'CJ HK Entertainment', 'https://www.youtube.com/watch?v=EX6clvId19s', 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQcyh7v0jngN0gOCGhWiEsbcTpDERp3-n5FZQ3dtSnbpA&s=10', 'Mai là một phụ nữ ngoài 30 tuổi làm nghề mát-xa chịu nhiều định kiến xã hội. Cuộc đời cô rẽ sang trang mới khi gặp Dương, chàng trai trẻ phong lưu hết lòng theo đuổi cô.', 1),
    (4, 'Quật Mộ Trùng Ma', 134, 'T18', '2026-03-15', '2026-12-31', 'Jang Jae-hyun', 'Choi Min-sik, Kim Go-eun, Yoo Hae-jin, Lee Do-hyun', 'Showbox', 'https://www.youtube.com/watch?v=kYJ0i-f5r-Y', 'https://images.unsplash.com/photo-1509281373149-e957c6296406?w=800', 'Hai pháp sư, một thầy phong thủy và một chuyên gia tang lễ nhận lời khai quật một ngôi mộ cổ bí ẩn tại vùng hẻo lánh, vô tình giải phóng một thế lực tà ác cổ xưa.', 1),
    (5, 'Oppenheimer: Kẻ Huỷ Diệt', 180, 'T18', '2026-08-11', '2026-12-31', 'Christopher Nolan', 'Cillian Murphy, Emily Blunt, Matt Damon, Robert Downey Jr., Florence Pugh', 'Universal Pictures', 'https://www.youtube.com/watch?v=uYPbbksJxIg', 'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=800', 'Câu chuyện chân thực về nhà vật lý lý thuyết J. Robert Oppenheimer, người đứng đầu Dự án Manhattan khai sinh ra quả bom nguyên tử đầu tiên trong lịch sử nhân loại.', 1),
    (6, 'Lật Mặt 7: Một Điều Ước', 138, 'K', '2026-04-26', '2026-12-31', 'Lý Hải', 'Thanh Hiền, Trương Minh Cường, Đinh Y Nhung, Quách Ngọc Tuyên, Trâm Anh', 'Lý Hải Production', 'https://www.youtube.com/watch?v=QfV7b_5sXbE', 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=800', 'Bà Hai 73 tuổi sống một mình tại làng quê Lâm Đồng. Biến cố xảy ra khi bà bị tai nạn gãy chân, đặt 5 người con trưởng thành vào bài toán ai sẽ là người chăm sóc mẹ già.', 1);

-- PHIM SAP CHIEU DEMO
-- Lịch chiếu giả lập để test danh sách/tìm kiếm, không phải lịch phát hành thực tế.
-- INSERT IGNORE giữ nguyên dữ liệu đã có, ngày chỉ được đặt lúc thêm lần đầu.
INSERT IGNORE INTO phim (id, ten_phim, thoi_luong, nhan_tuoi, ngay_khoi_chieu, ngay_ket_thuc, dao_dien, dien_vien, hang_san_xuat, trailer_url, poster_url, noi_dung, trang_thai) VALUES
    (7, 'Interstellar (Demo)', 169, 'T13', DATE_ADD(CURRENT_DATE(), INTERVAL 7 DAY), DATE_ADD(CURRENT_DATE(), INTERVAL 90 DAY), 'Christopher Nolan', 'Matthew McConaughey, Anne Hathaway, Jessica Chastain', 'Paramount Pictures', 'https://www.youtube.com/watch?v=zSWdZVtXT7E', 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=800', 'Dữ liệu demo cho danh sách phim sắp chiếu. Một nhóm phi hành gia tìm kiếm ngôi nhà mới cho nhân loại. Ngày chiếu và nhãn tuổi chỉ phục vụ kiểm thử.', 1),
    (8, 'Inception (Demo)', 148, 'T13', DATE_ADD(CURRENT_DATE(), INTERVAL 14 DAY), DATE_ADD(CURRENT_DATE(), INTERVAL 100 DAY), 'Christopher Nolan', 'Leonardo DiCaprio, Joseph Gordon-Levitt, Cillian Murphy', 'Warner Bros. Pictures', 'https://www.youtube.com/watch?v=YoHD9XEInc0', 'https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?w=800', 'Dữ liệu demo cho tìm kiếm theo đạo diễn và diễn viên. Một nhóm chuyên gia xâm nhập giấc mơ để thực hiện nhiệm vụ đặc biệt. Ngày chiếu và nhãn tuổi chỉ phục vụ kiểm thử.', 1),
    (9, 'Arrival (Demo)', 116, 'T13', DATE_ADD(CURRENT_DATE(), INTERVAL 21 DAY), DATE_ADD(CURRENT_DATE(), INTERVAL 110 DAY), 'Denis Villeneuve', 'Amy Adams, Jeremy Renner, Forest Whitaker', 'Paramount Pictures', 'https://www.youtube.com/watch?v=tFMo3UJ4B4g', 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=800', 'Dữ liệu demo cho lọc thể loại và phân trang. Một nhà ngôn ngữ học tìm cách giao tiếp với những vị khách ngoài hành tinh. Ngày chiếu và nhãn tuổi chỉ phục vụ kiểm thử.', 1);

-- ------------------------------------------------------------------------------
-- 4. LIÊN KẾT PHIM - THỂ LOẠI (phim_the_loai)
-- ------------------------------------------------------------------------------
INSERT IGNORE INTO phim_the_loai (phim_id, the_loai_id) VALUES
    (1, 1), (1, 2), -- Dune 2: Hành động, Khoa học viễn tưởng
    (2, 1), (2, 3), -- Deadpool & Wolverine: Hành động, Hài hước
    (3, 4), (3, 7), -- Mai: Tâm lý, Tình cảm
    (4, 5), (4, 1), -- Quật Mộ Trùng Ma: Kinh dị, Hành động
    (5, 4), (5, 2), -- Oppenheimer: Tâm lý, Khoa học viễn tưởng
    (6, 4), (6, 3), -- Lật Mặt 7: Tâm lý, Hài hước
    (7, 2), (7, 8),
    (8, 1), (8, 2),
    (9, 2), (9, 4);

-- ------------------------------------------------------------------------------
-- 5. BỔ SUNG BẢNG GIÁ GHẾ VIP (bang_gia)
-- Lưu ý: Ghế THUONG đã có ở V1 (T2-T5: 50k, T3: 45k, T6-CN: 65k).
-- Ở đây chỉ bổ sung loại ghế VIP (thực tế chênh lệch +20.000đ tại rạp VN).
-- ------------------------------------------------------------------------------
INSERT IGNORE INTO bang_gia (thu_trong_tuan, loai_ghe, gia) VALUES
    (1, 'VIP', 70000), -- Thứ 2
    (2, 'VIP', 65000), -- Thứ 3 (Ngày hội giá vé rẻ)
    (3, 'VIP', 70000), -- Thứ 4
    (4, 'VIP', 70000), -- Thứ 5
    (5, 'VIP', 85000), -- Thứ 6
    (6, 'VIP', 85000), -- Thứ 7 (Cuối tuần)
    (7, 'VIP', 85000); -- Chủ nhật (Cuối tuần)

-- ------------------------------------------------------------------------------
-- 6. CHƯƠNG TRÌNH KHUYẾN MÃI (khuyen_mai & khuyen_mai_thu)
-- ------------------------------------------------------------------------------
INSERT IGNORE INTO khuyen_mai (id, ma, tieu_de, noi_dung, hinh_anh_url, loai_giam, muc_giam, bat_dau, ket_thuc, tu_dong_ap_dung, trang_thai) VALUES
    (1, NULL, 'Thứ 3 Vui Vẻ — Giảm 10.000 đ/vé', 'Mỗi thứ Ba hằng tuần, mọi suất chiếu được giảm 10.000 đ/vé, trừ thẳng vào tiền vé khi đặt online hoặc mua tại quầy.', 'https://images.unsplash.com/photo-1513151233558-d860c5398176?w=800', 'SO_TIEN', 10000, '2026-01-01 00:00:00', '2026-12-31 23:59:59', TRUE, 1),
    (2, 'MEMBER15', 'Thành viên nhập mã giảm 15.000 đ/vé', 'Dành riêng cho khách hàng thành viên có tài khoản Galaxy Cinema khi đặt vé xem phim trực tuyến.', 'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=800', 'SO_TIEN', 15000, '2026-01-01 00:00:00', '2026-12-31 23:59:59', FALSE, 1),
    (3, 'HSSV20', 'Học sinh sinh viên giảm 20% tiền vé', 'Ưu đãi 20% trên tổng hóa đơn vé xem phim cho học sinh, sinh viên xuất trình thẻ sinh viên hợp lệ.', 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=800', 'PHAN_TRAM', 20, '2026-01-01 00:00:00', '2026-12-31 23:59:59', FALSE, 1),
    (4, 'WEEKEND5', 'Cuối tuần nhập mã giảm 5.000 đ/vé', 'Nhập mã WEEKEND5 giảm ngay 5.000 đ/vé cho các suất chiếu Thứ 6, Thứ 7 và Chủ nhật.', 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800', 'SO_TIEN', 5000, '2026-01-01 00:00:00', '2026-12-31 23:59:59', FALSE, 1),
    (5, 'PAYPAL10', 'Thanh toán ví PayPal giảm 10.000 đ', 'Giảm trực tiếp 10.000 đ cho khách hàng hoàn tất thanh toán vé trực tuyến qua cổng PayPal.', 'https://images.unsplash.com/photo-1556742049-0a67c5574f73?w=800', 'SO_TIEN', 10000, '2026-01-01 00:00:00', '2026-12-31 23:59:59', FALSE, 1);

-- Áp dụng thứ cho khuyến mãi:
INSERT IGNORE INTO khuyen_mai_thu (khuyen_mai_id, thu_trong_tuan) VALUES
    (1, 2),          -- KM Thứ 3 vui vẻ: chỉ áp dụng Thứ 3 (giá trị 2)
    (4, 5), (4, 6), (4, 7); -- KM Cuối tuần: Thứ 6, Thứ 7, Chủ nhật

-- ------------------------------------------------------------------------------
-- 7. TÀI KHOẢN NGƯỜI DÙNG (nguoi_dung) - Mật khẩu mặc định: 123456
-- Chuẩn BCrypt hash của '123456': $2a$10$S/TmQQBk61EmbX03Rq2B.OdkRjVPjjFLWBodfyNRov1sAsP399wxe
-- ------------------------------------------------------------------------------
INSERT IGNORE INTO nguoi_dung (id, tai_khoan, mat_khau, ho_ten, email, so_dien_thoai, ngay_sinh, gioi_tinh, cccd, dia_chi, vai_tro, rap_id, diem_tich_luy, trang_thai) VALUES
    -- Quản trị viên hệ thống (rap_id bắt buộc NULL theo CHECK constraint)
    (1, 'admin', '$2a$10$S/TmQQBk61EmbX03Rq2B.OdkRjVPjjFLWBodfyNRov1sAsP399wxe', 'Nguyễn Minh Nguyên', 'admin@Galaxy.vn', '0905111222', '2002-05-15', 'Nam', '048099001122', 'Hải Châu, TP. Đà Nẵng', 'ADMIN', NULL, 0, 1),
    (8, 'admin123', '$2a$10$S/TmQQBk61EmbX03Rq2B.OdkRjVPjjFLWBodfyNRov1sAsP399wxe', 'Quản Trị Viên 123', 'admin123@Galaxy.vn', '0905999888', '2000-01-01', 'Nam', '048099888999', 'Hải Châu, TP. Đà Nẵng', 'ADMIN', NULL, 0, 1),

    -- Nhân viên rạp Galaxy Landmark 81 (rap_id bắt buộc = 1 theo CHECK constraint)
    (2, 'staff_landmark', '$2a$10$S/TmQQBk61EmbX03Rq2B.OdkRjVPjjFLWBodfyNRov1sAsP399wxe', 'Trần Văn Long', 'longtv@Galaxy.vn', '0905222333', '2003-08-20', 'Nam', '048099002233', 'Bình Thạnh, TP. Hồ Chí Minh', 'NHAN_VIEN', 1, 0, 1),

    -- Nhân viên rạp Galaxy Đà Nẵng Center (rap_id bắt buộc = 3 theo CHECK constraint)
    (3, 'staff_danang', '$2a$10$S/TmQQBk61EmbX03Rq2B.OdkRjVPjjFLWBodfyNRov1sAsP399wxe', 'Nguyễn Vinh Hà', 'hanv@Galaxy.vn', '0905333444', '2003-11-10', 'Nam', '048099003344', 'Sơn Trà, TP. Đà Nẵng', 'NHAN_VIEN', 3, 0, 1),

    -- Khách hàng mẫu 1 (rap_id bắt buộc NULL theo CHECK constraint)
    (4, 'hoangnam', '$2a$10$S/TmQQBk61EmbX03Rq2B.OdkRjVPjjFLWBodfyNRov1sAsP399wxe', 'Lê Hoàng Nam', 'hoangnam@gmail.com', '0914555666', '2001-03-25', 'Nam', '048099004455', 'Quận 1, TP. Hồ Chí Minh', 'KHACH_HANG', NULL, 150, 1),

    -- Khách hàng mẫu 2 (rap_id bắt buộc NULL theo CHECK constraint)
    (5, 'thanhhang', '$2a$10$S/TmQQBk61EmbX03Rq2B.OdkRjVPjjFLWBodfyNRov1sAsP399wxe', 'Nguyễn Thị Thanh Hằng', 'thanhhang@gmail.com', '0988777888', '2004-09-12', 'Nữ', '048099005566', 'Hải Châu, TP. Đà Nẵng', 'KHACH_HANG', NULL, 50, 1),

    -- Khách hàng mẫu 3 (Tâm Dũ - TV0000006)
    (6, 'tamdu', '$2a$10$S/TmQQBk61EmbX03Rq2B.OdkRjVPjjFLWBodfyNRov1sAsP399wxe', 'Tâm Dũ', 'tamdu@gmail.com', '0905666777', '2000-01-01', 'Nam', '048099006677', 'Đà Nẵng', 'KHACH_HANG', NULL, 1250, 1);

-- ------------------------------------------------------------------------------
-- 8. PHÒNG CHIẾU (phong_chieu)
-- ------------------------------------------------------------------------------
INSERT IGNORE INTO phong_chieu (id, rap_id, ten_phong, so_hang, so_cot, trang_thai) VALUES
    (1, 1, 'Cinema 01 (2D Standard)', 5, 8, 1), -- Rạp Landmark 81: 5 hàng x 8 cột = 40 ghế
    (2, 1, 'Cinema 02 (VIP Premiere)', 6, 10, 1), -- Rạp Landmark 81: 6 hàng x 10 cột = 60 ghế
    (3, 2, 'Cinema 01', 5, 8, 1),                -- Rạp Nguyễn Du
    (4, 3, 'Cinema 01 (2D Dragon)', 5, 8, 1);    -- Rạp Đà Nẵng Center

-- ------------------------------------------------------------------------------
-- 9. MA TRẬN GHẾ (ghe) - Tạo 40 ghế cho Phòng 1 (Landmark 81)
-- Hàng A, B, C: Ghế THUONG. Hàng D, E: Ghế VIP
-- ------------------------------------------------------------------------------
INSERT IGNORE INTO ghe (phong_chieu_id, ten_hang, so_ghe, vi_tri_cot, loai_ghe, trang_thai) VALUES
    -- Hàng A (Ghế thường)
    (1, 'A', 1, 1, 'THUONG', 1), (1, 'A', 2, 2, 'THUONG', 1), (1, 'A', 3, 3, 'THUONG', 1), (1, 'A', 4, 4, 'THUONG', 1),
    (1, 'A', 5, 5, 'THUONG', 1), (1, 'A', 6, 6, 'THUONG', 1), (1, 'A', 7, 7, 'THUONG', 1), (1, 'A', 8, 8, 'THUONG', 1),
    -- Hàng B (Ghế thường)
    (1, 'B', 1, 1, 'THUONG', 1), (1, 'B', 2, 2, 'THUONG', 1), (1, 'B', 3, 3, 'THUONG', 1), (1, 'B', 4, 4, 'THUONG', 1),
    (1, 'B', 5, 5, 'THUONG', 1), (1, 'B', 6, 6, 'THUONG', 1), (1, 'B', 7, 7, 'THUONG', 1), (1, 'B', 8, 8, 'THUONG', 1),
    -- Hàng C (Ghế thường)
    (1, 'C', 1, 1, 'THUONG', 1), (1, 'C', 2, 2, 'THUONG', 1), (1, 'C', 3, 3, 'THUONG', 1), (1, 'C', 4, 4, 'THUONG', 1),
    (1, 'C', 5, 5, 'THUONG', 1), (1, 'C', 6, 6, 'THUONG', 1), (1, 'C', 7, 7, 'THUONG', 1), (1, 'C', 8, 8, 'THUONG', 1),
    -- Hàng D (Ghế VIP)
    (1, 'D', 1, 1, 'VIP', 1), (1, 'D', 2, 2, 'VIP', 1), (1, 'D', 3, 3, 'VIP', 1), (1, 'D', 4, 4, 'VIP', 1),
    (1, 'D', 5, 5, 'VIP', 1), (1, 'D', 6, 6, 'VIP', 1), (1, 'D', 7, 7, 'VIP', 1), (1, 'D', 8, 8, 'VIP', 1),
    -- Hàng E (Ghế VIP)
    (1, 'E', 1, 1, 'VIP', 1), (1, 'E', 2, 2, 'VIP', 1), (1, 'E', 3, 3, 'VIP', 1), (1, 'E', 4, 4, 'VIP', 1),
    (1, 'E', 5, 5, 'VIP', 1), (1, 'E', 6, 6, 'VIP', 1), (1, 'E', 7, 7, 'VIP', 1), (1, 'E', 8, 8, 'VIP', 1);

-- ------------------------------------------------------------------------------
-- 10. SUẤT CHIẾU MẪU (suat_chieu) - Các khung giờ chiếu sáng, chiều, tối
-- Dùng hàm DATE_ADD để luôn có lịch chiếu từ hôm nay đến 2 ngày tới
-- ------------------------------------------------------------------------------
INSERT IGNORE INTO suat_chieu (id, phim_id, phong_chieu_id, bat_dau, ket_thuc, trang_thai) VALUES
    -- Hôm nay: Phim Dune 2 tại Phòng 1 (Landmark 81)
    (1, 1, 1, CONCAT(CURRENT_DATE(), ' 09:30:00'), CONCAT(CURRENT_DATE(), ' 12:30:00'), 1),
    -- Hôm nay: Phim Deadpool & Wolverine tại Phòng 1
    (2, 2, 1, CONCAT(CURRENT_DATE(), ' 13:30:00'), CONCAT(CURRENT_DATE(), ' 16:00:00'), 1),
    -- Hôm nay: Phim Mai tại Phòng 1 (Khung giờ vàng tối)
    (3, 3, 1, CONCAT(CURRENT_DATE(), ' 17:00:00'), CONCAT(CURRENT_DATE(), ' 19:30:00'), 1),
    -- Hôm nay: Phim Quật Mộ Trùng Ma tại Phòng 1 (Suất tối muộn)
    (4, 4, 1, CONCAT(CURRENT_DATE(), ' 20:30:00'), CONCAT(CURRENT_DATE(), ' 23:00:00'), 1),

    -- Ngày mai: Lịch chiếu tiếp theo
    (5, 1, 1, CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 10:00:00'), CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 13:00:00'), 1),
    (6, 6, 1, CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 14:00:00'), CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 16:40:00'), 1),
    (7, 2, 1, CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 19:00:00'), CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 21:30:00'), 1),

    -- Phim 5 (Oppenheimer) - Hôm nay tại Phòng 1 & Phòng 2 (Landmark 81)
    (8,  5, 1, CONCAT(CURRENT_DATE(), ' 10:30:00'), CONCAT(CURRENT_DATE(), ' 13:30:00'), 1),
    (9,  5, 2, CONCAT(CURRENT_DATE(), ' 14:30:00'), CONCAT(CURRENT_DATE(), ' 17:30:00'), 1),
    (10, 5, 1, CONCAT(CURRENT_DATE(), ' 19:30:00'), CONCAT(CURRENT_DATE(), ' 22:30:00'), 1),
    -- Phim 5 - Ngày mai
    (11, 5, 1, CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 09:30:00'), CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 12:30:00'), 1),
    (12, 5, 2, CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 15:00:00'), CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 18:00:00'), 1),
    (13, 5, 1, CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 20:00:00'), CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 23:00:00'), 1),
    -- Phim 5 - Ngày kia
    (14, 5, 2, CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 2 DAY), ' 11:00:00'), CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 2 DAY), ' 14:00:00'), 1),
    (15, 5, 1, CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 2 DAY), ' 18:30:00'), CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 2 DAY), ' 21:30:00'), 1),

    -- Phim 6 (Lật Mặt 7) - Hôm nay tại Phòng 2 & Phòng 3
    (16, 6, 2, CONCAT(CURRENT_DATE(), ' 10:00:00'), CONCAT(CURRENT_DATE(), ' 12:40:00'), 1),
    (17, 6, 3, CONCAT(CURRENT_DATE(), ' 15:00:00'), CONCAT(CURRENT_DATE(), ' 17:40:00'), 1),
    (18, 6, 2, CONCAT(CURRENT_DATE(), ' 20:00:00'), CONCAT(CURRENT_DATE(), ' 22:40:00'), 1),
    -- Phim 6 - Ngày mai (thêm phòng 4 Đà Nẵng)
    (19, 6, 4, CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 10:30:00'), CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 13:10:00'), 1),
    (20, 6, 2, CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 16:00:00'), CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 18:40:00'), 1),
    (21, 6, 3, CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 20:30:00'), CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY), ' 23:10:00'), 1),

    -- Phim 3 (Mai) & Phim 4 (Quật Mộ Trùng Ma) - Ngày kia bổ sung
    (22, 3, 3, CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 2 DAY), ' 13:00:00'), CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 2 DAY), ' 15:30:00'), 1),
    (23, 4, 4, CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 2 DAY), ' 19:00:00'), CONCAT(DATE_ADD(CURRENT_DATE(), INTERVAL 2 DAY), ' 21:30:00'), 1);

-- ------------------------------------------------------------------------------
-- 11. ĐƠN ĐẶT VÉ MẪU (dat_ve, ghe_suat_chieu, thanh_toan)
-- Phục vụ màn hình Quản lý vé thành viên (Figma: GLX-0411-2826, GLX-0211-1940, GLX-2810-0715)
-- ------------------------------------------------------------------------------
INSERT IGNORE INTO dat_ve (id, ma_dat_ve, nguoi_dung_id, suat_chieu_id, kenh, nhan_vien_id, ten_nguoi_nhan, sdt_nguoi_nhan, email_nguoi_nhan, khuyen_mai_id, tong_tien, tien_giam, thanh_tien, trang_thai_dat_ve, thanh_toan_luc, nhan_ve_luc, ngay_tao) VALUES
    -- Đơn 1: Dune 2 (Đã thanh toán) cho user 6
    (1, 'GLX-0411-2826', 6, 1, 'ONLINE', NULL, 'Tâm Dũ', '0867004248', 'tamdu11111@gmail.com', NULL, 320000, 0, 320000, 'DA_THANH_TOAN', '2026-11-04 14:30:00', NULL, '2026-11-04 14:25:00'),
    -- Đơn 2: Mai (Đã thanh toán) cho user 6
    (2, 'GLX-0211-1940', 6, 3, 'ONLINE', NULL, 'Tâm Dũ', '0867004248', 'tamdu11111@gmail.com', NULL, 190000, 0, 190000, 'DA_THANH_TOAN', '2026-11-02 19:00:00', NULL, '2026-11-02 18:55:00'),
    -- Đơn 3: Deadpool & Wolverine (Đã nhận vé) cho user 6
    (3, 'GLX-2810-0715', 6, 2, 'ONLINE', NULL, 'Tâm Dũ', '0867004248', 'tamdu11111@gmail.com', NULL, 255000, 0, 255000, 'DA_THANH_TOAN', '2026-10-27 20:10:00', '2026-10-28 20:10:00', '2026-10-27 20:00:00'),

    -- Đơn mẫu cho user 4 (Lê Hoàng Nam)
    (4, 'GLX-0411-2827', 4, 1, 'ONLINE', NULL, 'Lê Hoàng Nam', '0914555666', 'hoangnam@gmail.com', NULL, 320000, 0, 320000, 'DA_THANH_TOAN', '2026-11-04 14:30:00', NULL, '2026-11-04 14:25:00'),
    (5, 'GLX-0211-1941', 4, 3, 'ONLINE', NULL, 'Lê Hoàng Nam', '0914555666', 'hoangnam@gmail.com', NULL, 190000, 0, 190000, 'DA_THANH_TOAN', '2026-11-02 19:00:00', NULL, '2026-11-02 18:55:00'),
    (6, 'GLX-2810-0716', 4, 2, 'ONLINE', NULL, 'Lê Hoàng Nam', '0914555666', 'hoangnam@gmail.com', NULL, 255000, 0, 255000, 'DA_THANH_TOAN', '2026-10-27 20:10:00', '2026-10-28 20:10:00', '2026-10-27 20:00:00');

-- Ghế cho các đơn đặt vé (Đảm bảo không trùng uq_ghe_suat_chieu)
INSERT IGNORE INTO ghe_suat_chieu (suat_chieu_id, ghe_id, nguoi_dung_id, dat_ve_id, gia, trang_thai_ghe) VALUES
    (1, 1, 6, 1, 160000, 'DA_THANH_TOAN'),
    (1, 2, 6, 1, 160000, 'DA_THANH_TOAN'),
    (3, 3, 6, 2, 190000, 'DA_THANH_TOAN'),
    (2, 4, 6, 3, 255000, 'DA_THANH_TOAN'),
    (1, 5, 4, 4, 160000, 'DA_THANH_TOAN'),
    (1, 6, 4, 4, 160000, 'DA_THANH_TOAN'),
    (3, 7, 4, 5, 190000, 'DA_THANH_TOAN'),
    (2, 8, 4, 6, 255000, 'DA_THANH_TOAN');

-- Giao dịch thanh toán
INSERT IGNORE INTO thanh_toan (id, dat_ve_id, phuong_thuc, so_tien, ma_giao_dich, trang_thai_thanh_toan, thoi_diem) VALUES
    (1, 1, 'VNPAY', 320000, 'TXN_20261104_001', 'THANH_CONG', '2026-11-04 14:30:00'),
    (2, 2, 'MOMO', 190000, 'TXN_20261102_002', 'THANH_CONG', '2026-11-02 19:00:00'),
    (3, 3, 'ZALOPAY', 255000, 'TXN_20261027_003', 'THANH_CONG', '2026-10-27 20:10:00'),
    (4, 4, 'VNPAY', 320000, 'TXN_20261104_004', 'THANH_CONG', '2026-11-04 14:30:00'),
    (5, 5, 'MOMO', 190000, 'TXN_20261102_005', 'THANH_CONG', '2026-11-02 19:00:00'),
    (6, 6, 'ZALOPAY', 255000, 'TXN_20261027_006', 'THANH_CONG', '2026-10-27 20:10:00');

-- Extra paid bookings for the seeded Tâm Dũ account (user 6), for the member tickets page.
INSERT IGNORE INTO dat_ve (id, ma_dat_ve, nguoi_dung_id, suat_chieu_id, kenh, nhan_vien_id, ten_nguoi_nhan, sdt_nguoi_nhan, email_nguoi_nhan, khuyen_mai_id, tong_tien, tien_giam, thanh_tien, trang_thai_dat_ve, thanh_toan_luc, nhan_ve_luc, ngay_tao) VALUES
    (7, 'GLX-DEMO-20261118-01', 6, 5, 'ONLINE', NULL, 'Tam Du', '0905666777', 'tamdu@gmail.com', NULL, 100000, 0, 100000, 'DA_THANH_TOAN', CURRENT_TIMESTAMP, NULL, CURRENT_TIMESTAMP),
    (8, 'GLX-DEMO-20261118-02', 6, 6, 'ONLINE', NULL, 'Tam Du', '0905666777', 'tamdu@gmail.com', NULL, 130000, 0, 130000, 'DA_THANH_TOAN', CURRENT_TIMESTAMP, NULL, CURRENT_TIMESTAMP),
    (9, 'GLX-DEMO-20261118-03', 6, 7, 'ONLINE', NULL, 'Tam Du', '0905666777', 'tamdu@gmail.com', NULL, 130000, 0, 130000, 'DA_THANH_TOAN', CURRENT_TIMESTAMP, NULL, CURRENT_TIMESTAMP);

INSERT IGNORE INTO ghe_suat_chieu (suat_chieu_id, ghe_id, nguoi_dung_id, dat_ve_id, gia, trang_thai_ghe) VALUES
    (5, 9, 6, 7, 50000, 'DA_THANH_TOAN'),
    (5, 10, 6, 7, 50000, 'DA_THANH_TOAN'),
    (6, 11, 6, 8, 65000, 'DA_THANH_TOAN'),
    (6, 12, 6, 8, 65000, 'DA_THANH_TOAN'),
    (7, 13, 6, 9, 65000, 'DA_THANH_TOAN'),
    (7, 14, 6, 9, 65000, 'DA_THANH_TOAN');

INSERT IGNORE INTO thanh_toan (id, dat_ve_id, phuong_thuc, so_tien, ma_giao_dich, trang_thai_thanh_toan, thoi_diem) VALUES
    (7, 7, 'VNPAY', 100000, 'TXN_DEMO_TAMDU_007', 'THANH_CONG', CURRENT_TIMESTAMP),
    (8, 8, 'MOMO', 130000, 'TXN_DEMO_TAMDU_008', 'THANH_CONG', CURRENT_TIMESTAMP),
    (9, 9, 'ZALOPAY', 130000, 'TXN_DEMO_TAMDU_009', 'THANH_CONG', CURRENT_TIMESTAMP);
-- 12. LOCAL UPCOMING SHOWTIMES: 7 days, room 1, only future non-overlapping slots.
-- Added on seed execution; existing showtimes and bookings are never rescheduled.
INSERT INTO suat_chieu (phim_id, phong_chieu_id, bat_dau, ket_thuc, trang_thai)
SELECT p.id, r.id, TIMESTAMP(DATE_ADD(CURRENT_DATE(), INTERVAL days.n DAY), slots.at_time),
       DATE_ADD(TIMESTAMP(DATE_ADD(CURRENT_DATE(), INTERVAL days.n DAY), slots.at_time), INTERVAL (p.thoi_luong + 20) MINUTE), 1
FROM (SELECT 0 n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6) days
CROSS JOIN (SELECT 1 movie_id, '09:00:00' at_time UNION ALL SELECT 2, '12:30:00' UNION ALL SELECT 5, '16:00:00' UNION ALL SELECT 3, '19:30:00') slots
JOIN phim p ON p.id = slots.movie_id AND p.trang_thai = 1
JOIN phong_chieu r ON r.id = 1 AND r.trang_thai = 1
WHERE DATE_ADD(CURRENT_DATE(), INTERVAL days.n DAY) BETWEEN p.ngay_khoi_chieu AND p.ngay_ket_thuc
  AND TIMESTAMP(DATE_ADD(CURRENT_DATE(), INTERVAL days.n DAY), slots.at_time) > NOW()
  AND EXISTS (SELECT 1 FROM ghe g WHERE g.phong_chieu_id = r.id AND g.trang_thai = 1)
  AND NOT EXISTS (
    SELECT 1 FROM suat_chieu existing
    WHERE existing.phong_chieu_id = r.id AND existing.trang_thai = 1
      AND existing.bat_dau < DATE_ADD(TIMESTAMP(DATE_ADD(CURRENT_DATE(), INTERVAL days.n DAY), slots.at_time), INTERVAL (p.thoi_luong + 20) MINUTE)
      AND existing.ket_thuc > TIMESTAMP(DATE_ADD(CURRENT_DATE(), INTERVAL days.n DAY), slots.at_time)
  );
-- Thông tin media được đối chiếu ngày 2026-11-18 với CGV và các kênh trailer.
-- Chạy sau R__sample_data.sql để cập nhật cả database đã seed từ trước.
-- thu_tu_noi_bat là lựa chọn biên tập, không phải thống kê lượt xem/doanh thu.
-- Lịch chiếu trong dự án vẫn là lịch local giả lập, không phải lịch rạp ngoài đời.

UPDATE phim SET ten_phim = 'Dune: Hành Tinh Cát — Phần 2', poster_url = '/images/movies/1.jpg', trailer_url = 'https://www.youtube.com/watch?v=Way9Dexny3w', thu_tu_noi_bat = 2 WHERE id = 1;
UPDATE phim SET ten_phim = 'Deadpool & Wolverine', poster_url = '/images/movies/2.jpg', trailer_url = 'https://www.youtube.com/watch?v=73_1biulkYk', thu_tu_noi_bat = 3 WHERE id = 2;
UPDATE phim SET ten_phim = 'Mai (2024)', poster_url = '/images/movies/3.jpg', trailer_url = 'https://www.youtube.com/watch?v=HXWRTGbhb4U', thu_tu_noi_bat = 1 WHERE id = 3;
UPDATE phim SET ten_phim = 'Quật Mộ Trùng Ma', poster_url = '/images/movies/4.jpg', trailer_url = 'https://www.youtube.com/watch?v=7LH-TIcPqks', thu_tu_noi_bat = 6 WHERE id = 4;
UPDATE phim SET ten_phim = 'Oppenheimer: Kẻ Huỷ Diệt', poster_url = '/images/movies/5.jpg', trailer_url = 'https://www.youtube.com/watch?v=uYPbbksJxIg', thu_tu_noi_bat = 4 WHERE id = 5;
UPDATE phim SET ten_phim = 'Lật Mặt 7: Một Điều Ước', poster_url = '/images/movies/6.jpg', trailer_url = 'https://www.youtube.com/watch?v=d1ZHdosjNX8', thu_tu_noi_bat = 5 WHERE id = 6;
UPDATE phim SET ten_phim = 'Interstellar', poster_url = '/images/movies/7.jpg', trailer_url = 'https://www.youtube.com/watch?v=zSWdZVtXT7E', thu_tu_noi_bat = 7 WHERE id = 7;
UPDATE phim SET ten_phim = 'Inception', poster_url = '/images/movies/8.jpg', trailer_url = 'https://www.youtube.com/watch?v=YoHD9XEInc0', thu_tu_noi_bat = 8 WHERE id = 8;
UPDATE phim SET ten_phim = 'Arrival', poster_url = '/images/movies/9.jpg', trailer_url = 'https://www.youtube.com/watch?v=tFMo3UJ4B4g', thu_tu_noi_bat = NULL WHERE id = 9;

-- Hai phim đã phát hành được đưa vào chương trình chiếu lại local để đủ 8 phim nổi bật.
UPDATE phim SET ngay_khoi_chieu = '2014-11-07', ngay_ket_thuc = '2026-12-31', noi_dung = 'Một nhóm phi hành gia đi qua hố sâu vũ trụ để tìm nơi sinh sống mới cho loài người.' WHERE id = 7;
UPDATE phim SET ngay_khoi_chieu = '2010-07-16', ngay_ket_thuc = '2026-12-31', noi_dung = 'Dom Cobb cùng đồng đội xâm nhập giấc mơ để gieo một ý tưởng vào tiềm thức của mục tiêu.' WHERE id = 8;
UPDATE phim SET noi_dung = 'Nhà ngôn ngữ học Louise Banks tìm cách giao tiếp với những vị khách ngoài hành tinh, qua đó thay đổi cách nhìn về ngôn ngữ và thời gian.' WHERE id = 9;

-- Đồng bộ tên rạp đã tồn tại; không thay ID hoặc liên kết vé/suất chiếu.
UPDATE rap SET ten_rap = REPLACE(REPLACE(ten_rap, 'Lumière', 'Galaxy'), 'Lumiere', 'Galaxy')
WHERE ten_rap LIKE '%Lumière%' OR ten_rap LIKE '%Lumiere%';

-- Bổ sung ghế cho các phòng mẫu còn trống để các suất chiếu mới có ghế khả dụng.
-- Sao chép cấu hình ghế phòng 1; INSERT IGNORE giúp chạy seed nhiều lần an toàn.
INSERT IGNORE INTO ghe (phong_chieu_id, ten_hang, so_ghe, vi_tri_cot, loai_ghe, trang_thai)
SELECT target.id, template.ten_hang, template.so_ghe, template.vi_tri_cot, template.loai_ghe, template.trang_thai
FROM phong_chieu target
JOIN ghe template ON template.phong_chieu_id = 1
WHERE target.id <> 1 AND target.trang_thai = 1;

-- Tạo lịch 7 ngày cho toàn bộ 8 phim chiếu lại/đang chiếu mẫu ở tất cả phòng đang hoạt động.
-- Mỗi phòng/ngày có tối đa 4 khung giờ, cách nhau 3,5 giờ để tránh chồng suất.
-- Không đụng vào suất đã có hoặc suất đã bán vé.
INSERT INTO suat_chieu (phim_id, phong_chieu_id, bat_dau, ket_thuc, trang_thai)
SELECT p.id,
       r.id,
       TIMESTAMP(DATE_ADD(CURRENT_DATE(), INTERVAL days.n DAY), slots.at_time),
       DATE_ADD(TIMESTAMP(DATE_ADD(CURRENT_DATE(), INTERVAL days.n DAY), slots.at_time),
                INTERVAL (p.thoi_luong + 20) MINUTE),
       1
FROM (SELECT 0 n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3
      UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6) days
CROSS JOIN (SELECT 0 slot_no, '09:00:00' at_time
            UNION ALL SELECT 1, '12:30:00'
            UNION ALL SELECT 2, '16:00:00'
            UNION ALL SELECT 3, '19:30:00') slots
JOIN phong_chieu r ON r.trang_thai = 1
JOIN phim p ON p.id = MOD(days.n * 4 + slots.slot_no + r.id - 1, 8) + 1
            AND p.trang_thai = 1
WHERE DATE_ADD(CURRENT_DATE(), INTERVAL days.n DAY) BETWEEN p.ngay_khoi_chieu AND p.ngay_ket_thuc
  AND TIMESTAMP(DATE_ADD(CURRENT_DATE(), INTERVAL days.n DAY), slots.at_time) > NOW()
  AND EXISTS (SELECT 1 FROM ghe g WHERE g.phong_chieu_id = r.id AND g.trang_thai = 1)
  AND NOT EXISTS (
      SELECT 1
      FROM suat_chieu existing
      WHERE existing.phong_chieu_id = r.id
        AND existing.trang_thai = 1
        AND existing.bat_dau < DATE_ADD(
            TIMESTAMP(DATE_ADD(CURRENT_DATE(), INTERVAL days.n DAY), slots.at_time),
            INTERVAL (p.thoi_luong + 20) MINUTE)
        AND existing.ket_thuc > TIMESTAMP(DATE_ADD(CURRENT_DATE(), INTERVAL days.n DAY), slots.at_time)
  );

UPDATE khuyen_mai SET noi_dung = REPLACE(REPLACE(noi_dung, 'Lumière', 'Galaxy'), 'Lumiere', 'Galaxy')
WHERE noi_dung LIKE '%Lumière%' OR noi_dung LIKE '%Lumiere%';
