package com.cgdn.cinema.modules.room.repository;

import java.util.List;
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
}
