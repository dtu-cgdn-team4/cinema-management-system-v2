package com.cgdn.cinema.modules.showtime.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import com.cgdn.cinema.modules.showtime.entity.Showtime;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ShowtimeRepository extends JpaRepository<Showtime, Long> {

    @Query("""
            select s from Showtime s join fetch s.room r join fetch r.cinema c
            where s.movieId = :movieId and s.status = :status and r.status = :status and c.status = :status
              and s.startTime > :after
            order by s.startTime, r.name""")
    List<Showtime> findUpcomingByMovie(@Param("movieId") Long movieId,
                                       @Param("after") LocalDateTime after,
                                       @Param("status") int status);

    @Query("""
            select s from Showtime s join fetch s.room r join fetch r.cinema c
            where s.id = :id and s.status = :status and r.status = :status and c.status = :status
              and s.startTime > :after""")
    Optional<Showtime> findUpcomingById(@Param("id") Long id,
                                        @Param("after") LocalDateTime after,
                                        @Param("status") int status);

    /** Tìm các suất chiếu đang hoạt động bị giao khoảng [startTime, endTime) trong cùng phòng. */
    @Query("""
            SELECT s FROM Showtime s
            WHERE s.room.id = :roomId
              AND s.status = :status
              AND s.startTime < :endTime
              AND s.endTime > :startTime
            ORDER BY s.startTime ASC""")
    List<Showtime> findOverlappingShowtimes(@Param("roomId") Long roomId,
                                            @Param("startTime") LocalDateTime startTime,
                                            @Param("endTime") LocalDateTime endTime,
                                            @Param("status") int status);

    /** Lấy danh sách suất chiếu đang hoạt động của một phòng trong khoảng thời gian [from, to). */
    @Query("""
            SELECT s FROM Showtime s
            WHERE s.room.id = :roomId
              AND s.status = :status
              AND s.startTime >= :from
              AND s.startTime < :to
            ORDER BY s.startTime ASC""")
    List<Showtime> findActiveByRoomAndRange(@Param("roomId") Long roomId,
                                            @Param("from") LocalDateTime from,
                                            @Param("to") LocalDateTime to,
                                            @Param("status") int status);

    /** Lấy danh sách suất chiếu đang hoạt động của một phim, sắp xếp theo giờ bắt đầu. */
    List<Showtime> findByMovieIdAndStatusOrderByStartTimeAsc(Long movieId, Integer status);

    /** Lấy ID các suất chiếu của phim đã có đơn đặt vé hoặc đang có ghế được giữ/đã bán. */
    @Query(value = """
            SELECT DISTINCT s.id FROM suat_chieu s
            WHERE s.phim_id = :movieId
              AND (EXISTS (SELECT 1 FROM dat_ve d WHERE d.suat_chieu_id = s.id)
                   OR EXISTS (SELECT 1 FROM ghe_suat_chieu g WHERE g.suat_chieu_id = s.id))""",
            nativeQuery = true)
    List<Long> findReferencedShowtimeIdsByMovieId(@Param("movieId") Long movieId);
}
