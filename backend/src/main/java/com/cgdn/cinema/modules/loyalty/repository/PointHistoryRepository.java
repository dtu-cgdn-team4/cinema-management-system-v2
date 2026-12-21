package com.cgdn.cinema.modules.loyalty.repository;

import com.cgdn.cinema.common.enums.PointType;
import com.cgdn.cinema.modules.loyalty.dto.response.PointHistoryResponse;
import com.cgdn.cinema.modules.loyalty.entity.PointHistory;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface PointHistoryRepository extends JpaRepository<PointHistory, Long> {

    /** Tính cả ngày đầu và ngày cuối, mới nhất trước. Không lọc trang_thai của phim, suất để giữ đủ lịch sử. */
    @Query("""
            select new com.cgdn.cinema.modules.loyalty.dto.response.PointHistoryResponse(
                h.id, h.createdAt, m.title, h.points)
            from PointHistory h
            join Booking b on b.id = h.bookingId
            join Showtime s on s.id = b.showtimeId
            join Movie m on m.id = s.movieId
            where h.userId = :userId and h.type = :type
              and cast(h.createdAt as LocalDate) between :fromDate and :toDate
            order by h.createdAt desc, h.id desc
            """)
    List<PointHistoryResponse> findHistories(Long userId, PointType type, LocalDate fromDate, LocalDate toDate);
}
