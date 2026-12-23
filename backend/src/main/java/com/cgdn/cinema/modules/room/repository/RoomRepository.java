package com.cgdn.cinema.modules.room.repository;

import java.util.List;
import java.util.Optional;
import com.cgdn.cinema.modules.room.entity.Room;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RoomRepository extends JpaRepository<Room, Long> {

    /** Mỗi phần tử: [cinemaId, số phòng]. */
    @Query("select r.cinema.id, count(r) from Room r where r.status = :status group by r.cinema.id")
    List<Object[]> countByCinema(@Param("status") int status);

    /** Lấy danh sách phòng chiếu đang hoạt động kèm tên rạp cho dropdown Admin. */
    @Query("""
            SELECT r FROM Room r JOIN FETCH r.cinema c
            WHERE r.status = :status AND c.status = :status
            ORDER BY c.name ASC, r.name ASC""")
    List<Room> findAllActiveWithCinema(@Param("status") int status);

    @Query("""
            SELECT r FROM Room r JOIN FETCH r.cinema c
            WHERE r.id = :id AND r.status = :status AND c.status = :status""")
    Optional<Room> findActiveWithActiveCinema(@Param("id") Long id, @Param("status") int status);

    /**
     * Tìm phòng hoạt động của rạp hoạt động. keyword là mẫu LIKE đã viết thường và escape bằng '!'
     * (null nếu không lọc); cinemaId null nếu không lọc theo rạp.
     */
    @Query("""
            SELECT r FROM Room r JOIN FETCH r.cinema c
            WHERE r.status = :status AND c.status = :status
              AND (:cinemaId IS NULL OR c.id = :cinemaId)
              AND (:keyword IS NULL OR LOWER(r.name) LIKE :keyword ESCAPE '!'
                   OR LOWER(r.code) LIKE :keyword ESCAPE '!')
            ORDER BY c.name ASC, r.name ASC""")
    List<Room> search(@Param("status") int status, @Param("cinemaId") Long cinemaId,
                      @Param("keyword") String keyword);

    /** Tính cả phòng đã xóa mềm vì UNIQUE (rap_id, ten_phong) của DB vẫn áp dụng cho chúng. */
    @Query("SELECT COUNT(r) > 0 FROM Room r WHERE r.cinema.id = :cinemaId AND LOWER(r.name) = LOWER(:name)")
    boolean existsNameIgnoreCase(@Param("cinemaId") Long cinemaId, @Param("name") String name);
}
