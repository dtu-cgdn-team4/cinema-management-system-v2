package com.cgdn.cinema.modules.promotion.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import com.cgdn.cinema.modules.promotion.entity.Promotion;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PromotionRepository extends JpaRepository<Promotion, Long> {

    /**
     * Khuyến mãi còn hoạt động, {@code now} nằm trong [bat_dau, ket_thuc] (#25) và áp dụng cho thứ {@code day}
     * (1–7 ISO) của ngày chiếu. Không có dòng khuyen_mai_thu nghĩa là mọi thứ (database.md).
     */
    String AVAILABLE = """
            select km.* from khuyen_mai km
            where km.trang_thai = 1 and km.bat_dau <= :now and km.ket_thuc >= :now
              and (not exists (select 1 from khuyen_mai_thu t where t.khuyen_mai_id = km.id)
                   or exists (select 1 from khuyen_mai_thu t
                              where t.khuyen_mai_id = km.id and t.thu_trong_tuan = :day))
            """;

    @Query(value = AVAILABLE + " and km.tu_dong_ap_dung = true", nativeQuery = true)
    List<Promotion> findAvailableAuto(@Param("now") LocalDateTime now, @Param("day") int day);

    @Query(value = AVAILABLE + " and km.ma = :code", nativeQuery = true)
    Optional<Promotion> findAvailableByCode(@Param("code") String code, @Param("now") LocalDateTime now,
                                            @Param("day") int day);

    /**
     * Khuyến mãi khách xem được (SRS 6.6): còn hoạt động và {@code now} nằm trong [bat_dau, ket_thuc].
     * Không lọc theo thứ: khuyến mãi theo thứ vẫn hiện mọi ngày, thứ áp dụng nằm trong daysOfWeek.
     */
    String ONGOING = "select p from Promotion p where p.status = 1 and p.startTime <= :now and p.endTime >= :now";

    @EntityGraph(attributePaths = "daysOfWeek")
    @Query(ONGOING + " order by p.startTime desc, p.id desc")
    List<Promotion> findOngoing(@Param("now") LocalDateTime now);

    @EntityGraph(attributePaths = "daysOfWeek")
    @Query(ONGOING + " and p.id = :id")
    Optional<Promotion> findOngoingById(@Param("id") Long id, @Param("now") LocalDateTime now);

    /** Lấy khuyến mãi theo ID kèm danh sách thứ áp dụng cho màn hình Admin. */
    @EntityGraph(attributePaths = "daysOfWeek")
    @Query("select p from Promotion p where p.id = :id")
    Optional<Promotion> findAdminById(@Param("id") Long id);

    /** Lấy toàn bộ khuyến mãi kèm thứ áp dụng để lọc, phân trang và thống kê tab trạng thái trên Admin. */
    @EntityGraph(attributePaths = "daysOfWeek")
    @Query("select p from Promotion p order by p.id desc")
    List<Promotion> findAllForAdmin();

    boolean existsByCodeIgnoreCase(String code);

    boolean existsByCodeIgnoreCaseAndIdNot(String code, Long id);

    /** Đếm số đơn đặt vé đã sử dụng một khuyến mãi. */
    @Query(value = "SELECT COUNT(*) FROM dat_ve WHERE khuyen_mai_id = :promotionId", nativeQuery = true)
    long countUsageByPromotionId(@Param("promotionId") Long promotionId);

    /** Thống kê số lượng đơn đặt vé đã dùng theo từng khuyen_mai_id. */
    @Query(value = """
            SELECT khuyen_mai_id AS promotionId, COUNT(*) AS usageCount
            FROM dat_ve
            WHERE khuyen_mai_id IS NOT NULL
            GROUP BY khuyen_mai_id
            """, nativeQuery = true)
    List<PromotionUsageCount> countUsageGroupByPromotionId();

    interface PromotionUsageCount {
        Long getPromotionId();
        Long getUsageCount();
    }
}
