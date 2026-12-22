package com.cgdn.cinema.modules.room.service;

import com.cgdn.cinema.common.constants.AppConstants;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.cinema.entity.Cinema;
import com.cgdn.cinema.modules.room.dto.response.RoomListItemResponse;
import com.cgdn.cinema.modules.room.entity.Room;
import com.cgdn.cinema.modules.room.repository.RoomRepository;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Quản lý phòng chiếu cho Admin (SRS 6.12). Tách khỏi RoomService để giữ gọn phần quản trị
 * (các thao tác 6.12.2 / 6.12.3 sẽ bổ sung ở các PR tiếp theo).
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RoomAdminService {

    static final int MAX_KEYWORD_LENGTH = 28;
    private static final String CODE_PREFIX = "PC";
    private static final char LIKE_ESCAPE = '!';

    private final RoomRepository roomRepository;
    private final RoomService roomService;

    /** 6.12.1: phòng đang hoạt động, lọc theo từ khóa (tên hoặc mã phòng) và rạp. */
    public List<RoomListItemResponse> search(String keyword, Long cinemaId) {
        List<Room> rooms = roomRepository.search(AppConstants.STATUS_ACTIVE, cinemaId, toLikePattern(keyword));
        Map<Long, Integer> seatCounts = roomService.countSeatsByRoom(rooms.stream().map(Room::getId).toList());
        return rooms.stream()
                .map(r -> toListItem(r, r.getCinema(), seatCounts.getOrDefault(r.getId(), 0)))
                .toList();
    }

    private RoomListItemResponse toListItem(Room room, Cinema cinema, int seatCount) {
        return new RoomListItemResponse(room.getId(), displayCode(room), room.getName(), cinema.getId(),
                cinema.getName(), room.getRowCount(), room.getColumnCount(), seatCount);
    }

    private String displayCode(Room room) {
        String code = room.getCode();
        return (code != null && !code.isBlank()) ? code : formatCode(room.getId());
    }

    private String formatCode(Long id) {
        return "%s%04d".formatted(CODE_PREFIX, id);
    }

    /** Từ khóa rỗng nghĩa là không lọc; ký tự đặc biệt của LIKE được escape để khớp đúng nghĩa đen. */
    private String toLikePattern(String keyword) {
        String trimmed = keyword == null ? "" : keyword.trim();
        if (trimmed.length() > MAX_KEYWORD_LENGTH) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "keyword",
                    "Từ khóa tìm kiếm tối đa " + MAX_KEYWORD_LENGTH + " ký tự.");
        }
        if (trimmed.isEmpty()) {
            return null;
        }
        String escaped = trimmed.toLowerCase(Locale.ROOT)
                .replace(String.valueOf(LIKE_ESCAPE), "" + LIKE_ESCAPE + LIKE_ESCAPE)
                .replace("%", LIKE_ESCAPE + "%")
                .replace("_", LIKE_ESCAPE + "_");
        return "%" + escaped + "%";
    }
}
