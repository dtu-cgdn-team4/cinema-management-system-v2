package com.cgdn.cinema.modules.room.service;

import com.cgdn.cinema.common.constants.AppConstants;
import com.cgdn.cinema.common.enums.SeatType;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.cinema.entity.Cinema;
import com.cgdn.cinema.modules.cinema.service.CinemaService;
import com.cgdn.cinema.modules.room.dto.request.RoomCreateRequest;
import com.cgdn.cinema.modules.room.dto.request.SeatTypeUpdateRequest;
import com.cgdn.cinema.modules.room.dto.response.RoomListItemResponse;
import com.cgdn.cinema.modules.room.dto.response.RoomSeatsResponse;
import com.cgdn.cinema.modules.room.entity.Room;
import com.cgdn.cinema.modules.room.entity.Seat;
import com.cgdn.cinema.modules.room.repository.RoomRepository;
import com.cgdn.cinema.modules.room.repository.SeatRepository;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Quản lý phòng chiếu cho Admin (SRS 6.12). Tách khỏi RoomService vì CinemaService đã phụ thuộc
 * RoomService; service này gọi ngược sang CinemaService nên đặt riêng để tránh vòng phụ thuộc.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RoomAdminService {

    static final int MAX_KEYWORD_LENGTH = 28;
    private static final String CODE_PREFIX = "PC";
    private static final char LIKE_ESCAPE = '!';

    private final RoomRepository roomRepository;
    private final SeatRepository seatRepository;
    private final CinemaService cinemaService;

    /** 6.12.1: phòng đang hoạt động, lọc theo từ khóa (tên hoặc mã phòng) và rạp. */
    public List<RoomListItemResponse> search(String keyword, Long cinemaId) {
        List<Room> rooms = roomRepository.search(AppConstants.STATUS_ACTIVE, cinemaId, toLikePattern(keyword));
        Map<Long, Integer> seatCounts = countSeats(rooms.stream().map(Room::getId).toList());
        return rooms.stream()
                .map(r -> toListItem(r, r.getCinema(), seatCounts.getOrDefault(r.getId(), 0)))
                .toList();
    }

    /** 6.12.2: thông tin phòng và các ghế đang dùng. */
    public RoomSeatsResponse getSeats(Long roomId) {
        Room room = requireActiveRoom(roomId);
        List<RoomSeatsResponse.SeatItem> seats = seatRepository
                .findByRoomIdAndStatusOrderByRowNameAscGridColumnAsc(roomId, AppConstants.STATUS_ACTIVE).stream()
                .map(s -> new RoomSeatsResponse.SeatItem(
                        s.getId(), s.getRowName(), s.getNumber(), s.getGridColumn(), s.getType()))
                .toList();
        return new RoomSeatsResponse(room.getId(), displayCode(room), room.getName(),
                room.getRowCount(), room.getColumnCount(), seats);
    }

    /**
     * 6.12.2: đổi loại ghế trong một transaction; chỉ đổi cột loai_ghe nên giá đã chốt ở
     * ghe_suat_chieu.gia của vé/suất chiếu hiện có không bị ảnh hưởng.
     */
    @Transactional
    public RoomSeatsResponse updateSeatTypes(Long roomId, SeatTypeUpdateRequest request) {
        requireActiveRoom(roomId);
        Map<Long, SeatType> wanted = new LinkedHashMap<>();
        for (SeatTypeUpdateRequest.Item item : request.seats()) {
            if (wanted.put(item.id(), item.loaiGhe()) != null) {
                throw new BusinessException(ErrorCode.VALIDATION_ERROR, "seats", "Danh sách ghế bị trùng.");
            }
        }
        List<Seat> seats = seatRepository.findByRoomIdAndIdIn(roomId, wanted.keySet()).stream()
                .filter(s -> Integer.valueOf(AppConstants.STATUS_ACTIVE).equals(s.getStatus()))
                .toList();
        if (seats.size() != wanted.size()) {
            throw new BusinessException(ErrorCode.ROOM_SEAT_NOT_FOUND, "seats",
                    ErrorCode.ROOM_SEAT_NOT_FOUND.getDefaultMessage());
        }
        seats.forEach(s -> s.setType(wanted.get(s.getId())));
        seatRepository.saveAll(seats);
        return getSeats(roomId);
    }

    /**
     * 6.12.3: tạo phòng và toàn bộ ghế thường trong một transaction. Mọi lỗi lưu hoặc thiếu ghế đều
     * ném BusinessException (RuntimeException) nên toàn bộ thay đổi bị rollback.
     */
    @Transactional
    public RoomListItemResponse create(RoomCreateRequest request) {
        Cinema cinema = requireActiveCinema(request.rapId());
        if (roomRepository.existsNameIgnoreCase(cinema.getId(), request.tenPhong())) {
            throw nameExists();
        }
        int rows = request.soHang();
        int columns = request.soGheMoiHang();
        try {
            Room room = saveRoom(cinema, request.tenPhong(), rows, columns);
            int expected = rows * columns;
            List<Seat> saved = seatRepository.saveAllAndFlush(buildSeats(room.getId(), rows, columns));
            if (saved.size() != expected) {
                throw new BusinessException(ErrorCode.ROOM_CREATE_FAILED);
            }
            return toListItem(room, cinema, expected);
        } catch (BusinessException e) {
            throw e;
        } catch (RuntimeException e) {
            log.error("Không thể tạo phòng chiếu {} cho rạp {}", request.tenPhong(), cinema.getId(), e);
            throw new BusinessException(ErrorCode.ROOM_CREATE_FAILED);
        }
    }

    private Room saveRoom(Cinema cinema, String name, int rows, int columns) {
        Room room = new Room();
        room.setCinema(cinema);
        room.setName(name);
        room.setRowCount(rows);
        room.setColumnCount(columns);
        room.setStatus(AppConstants.STATUS_ACTIVE);
        try {
            room = roomRepository.saveAndFlush(room);
        } catch (DataIntegrityViolationException e) {
            // Hai yêu cầu cùng tên gửi đồng thời: UNIQUE (rap_id, ten_phong) của DB chặn yêu cầu sau.
            throw nameExists();
        }
        room.setCode("%s%04d".formatted(CODE_PREFIX, room.getId()));
        return roomRepository.saveAndFlush(room);
    }

    private List<Seat> buildSeats(Long roomId, int rows, int columns) {
        List<Seat> seats = new ArrayList<>(rows * columns);
        for (int r = 0; r < rows; r++) {
            String rowName = String.valueOf((char) ('A' + r));
            for (int c = 1; c <= columns; c++) {
                Seat seat = new Seat();
                seat.setRoomId(roomId);
                seat.setRowName(rowName);
                seat.setNumber(c);
                seat.setGridColumn(c);
                seat.setType(SeatType.THUONG);
                seat.setStatus(AppConstants.STATUS_ACTIVE);
                seats.add(seat);
            }
        }
        return seats;
    }

    private Cinema requireActiveCinema(Long cinemaId) {
        try {
            return cinemaService.requireActiveCinema(cinemaId);
        } catch (BusinessException e) {
            // CinemaService báo lỗi ở trường cinemaId; API phòng chiếu gọi trường này là rapId.
            throw new BusinessException(e.getErrorCode(), "rapId", e.getMessage());
        }
    }

    private Room requireActiveRoom(Long roomId) {
        return roomRepository.findByIdAndStatus(roomId, AppConstants.STATUS_ACTIVE)
                .orElseThrow(() -> new BusinessException(ErrorCode.ROOM_NOT_FOUND));
    }

    private Map<Long, Integer> countSeats(List<Long> roomIds) {
        if (roomIds.isEmpty()) {
            return Map.of();
        }
        return seatRepository.countByRoom(roomIds, AppConstants.STATUS_ACTIVE).stream()
                .collect(Collectors.toMap(r -> (Long) r[0], r -> ((Long) r[1]).intValue(),
                        Integer::sum, LinkedHashMap::new));
    }

    private RoomListItemResponse toListItem(Room room, Cinema cinema, int seatCount) {
        return new RoomListItemResponse(room.getId(), displayCode(room), room.getName(), cinema.getId(),
                cinema.getName(), room.getRowCount(), room.getColumnCount(), seatCount);
    }

    private String displayCode(Room room) {
        String code = room.getCode();
        if (code != null && !code.isBlank()) {
            return code;
        }
        return "%s%04d".formatted(CODE_PREFIX, room.getId());
    }

    private BusinessException nameExists() {
        return new BusinessException(ErrorCode.ROOM_NAME_EXISTS, "tenPhong",
                ErrorCode.ROOM_NAME_EXISTS.getDefaultMessage());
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
