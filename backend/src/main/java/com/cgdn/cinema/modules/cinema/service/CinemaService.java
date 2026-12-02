package com.cgdn.cinema.modules.cinema.service;

import java.util.List;
import java.util.Map;
import com.cgdn.cinema.common.constants.AppConstants;
import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.cinema.dto.response.CinemaResponse;
import com.cgdn.cinema.modules.cinema.entity.Cinema;
import com.cgdn.cinema.modules.cinema.mapper.CinemaMapper;
import com.cgdn.cinema.modules.cinema.repository.CinemaRepository;
import com.cgdn.cinema.modules.room.service.RoomService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CinemaService {

    private final CinemaRepository cinemaRepository;
    private final RoomService roomService;

    /** Rạp đang hoạt động kèm số phòng chiếu, xếp theo thành phố (màn chọn rạp). */
    public List<CinemaResponse> getCinemas() {
        Map<Long, Integer> roomCounts = roomService.countRoomsByCinema();
        return cinemaRepository.findByStatusOrderByCityAscIdAsc(AppConstants.STATUS_ACTIVE).stream()
                .map(c -> CinemaMapper.toResponse(c, roomCounts.getOrDefault(c.getId(), 0)))
                .toList();
    }

    /** Lấy rạp theo ID và bảo đảm rạp đang hoạt động; dùng giữa các module theo quy ước. */
    public Cinema requireActiveCinema(Long cinemaId) {
        if (cinemaId == null) {
            throw BusinessException.forField(ErrorCode.VALIDATION_ERROR, "cinemaId");
        }
        Cinema cinema = cinemaRepository.findById(cinemaId)
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.CINEMA_NOT_FOUND, "cinemaId", ErrorCode.CINEMA_NOT_FOUND.getDefaultMessage()));
        if (!Integer.valueOf(RecordStatus.ACTIVE.getCode()).equals(cinema.getStatus())) {
            throw new BusinessException(
                    ErrorCode.CINEMA_INACTIVE, "cinemaId", ErrorCode.CINEMA_INACTIVE.getDefaultMessage());
        }
        return cinema;
    }

    /** Tra cứu tên rạp để hiển thị; trả null nếu ID null hoặc không còn tồn tại. */
    public String findCinemaName(Long cinemaId) {
        if (cinemaId == null) {
            return null;
        }
        return cinemaRepository.findById(cinemaId)
                .map(Cinema::getName)
                .orElse(null);
    }
}
