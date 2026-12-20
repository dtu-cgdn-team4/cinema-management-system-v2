-- Lưu riêng hai khoản tiền của giao dịch tiền mặt tại quầy để đối chiếu và phát lại kết quả
-- khi request được gửi lại. so_tien vẫn là số tiền cần thu theo đơn, không phải tiền khách đưa.

-- tien_khach_dua là số tiền nhân viên thực nhận từ khách. Lưu cột riêng để biên lai và lịch sử
-- ghi đúng số đã thu, đồng thời response retry có thể trả lại chính xác số tiền của giao dịch.
-- Cho phép NULL vì các giao dịch PayPal/VNPAY hiện có không phát sinh khoản tiền mặt này.
ALTER TABLE thanh_toan
    ADD COLUMN tien_khach_dua DECIMAL(12, 0) NULL;

-- tien_thoi là khoản nhân viên trả lại khách, được tính từ tien_khach_dua trừ so_tien. Lưu lại
-- để nhân viên và hệ thống có thể đối chiếu số đã trả sau giao dịch, thay vì chỉ tính tạm trên UI.
-- Cho phép NULL vì thanh toán online không có nghiệp vụ trả tiền thối.
ALTER TABLE thanh_toan
    ADD COLUMN tien_thoi DECIMAL(12, 0) NULL;
