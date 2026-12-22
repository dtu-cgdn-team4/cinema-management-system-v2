package com.cgdn.cinema.modules.loyalty.service;

import com.cgdn.cinema.common.constants.AppConstants;
import com.cgdn.cinema.common.enums.PointType;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.loyalty.dto.response.PointHistoryResponse;
import com.cgdn.cinema.modules.loyalty.entity.PointHistory;
import com.cgdn.cinema.modules.loyalty.repository.PointHistoryRepository;
import com.cgdn.cinema.modules.user.service.AccountService;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Điểm tích lũy: cộng lúc đặt, không hết hạn (Q&A #36); quy đổi theo {@link AppConstants#VND_PER_POINT}. */
@Service
@RequiredArgsConstructor
public class LoyaltyService {

    private final PointHistoryRepository pointHistoryRepository;
    private final AccountService accountService;

    /** Cộng điểm cho đơn vừa thanh toán, trong cùng transaction tạo đơn. Đơn dưới 10.000đ không được điểm. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void earnForBooking(Long userId, Long bookingId, long paidAmount) {
        int points = Math.toIntExact(paidAmount / AppConstants.VND_PER_POINT);
        if (points == 0) {
            return;
        }
        PointHistory history = new PointHistory();
        history.setUserId(userId);
        history.setBookingId(bookingId);
        history.setPoints(points);
        history.setType(PointType.CONG);
        pointHistoryRepository.save(history);
        accountService.addLoyaltyPoints(userId, points);
    }

    /** Toàn bộ lịch sử một loại điểm của khách, tính cả ngày đầu và ngày cuối (SRS 6.4.3). */
    @Transactional(readOnly = true)
    public List<PointHistoryResponse> getHistories(Long userId, PointType type, LocalDate fromDate, LocalDate toDate) {
        if (fromDate.isAfter(toDate)) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST, "Từ ngày không được sau đến ngày");
        }
        return pointHistoryRepository.findHistories(userId, type, fromDate, toDate);
    }
}
