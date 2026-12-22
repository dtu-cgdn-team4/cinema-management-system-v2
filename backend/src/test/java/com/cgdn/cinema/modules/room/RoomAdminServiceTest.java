package com.cgdn.cinema.modules.room;

import com.cgdn.cinema.common.enums.SeatType;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.cinema.entity.Cinema;
import com.cgdn.cinema.modules.cinema.service.CinemaService;
import com.cgdn.cinema.modules.room.dto.request.RoomCreateRequest;
import com.cgdn.cinema.modules.room.dto.request.SeatTypeUpdateRequest;
import com.cgdn.cinema.modules.room.dto.response.RoomListItemResponse;
import com.cgdn.cinema.modules.room.entity.Room;
import com.cgdn.cinema.modules.room.entity.Seat;
import com.cgdn.cinema.modules.room.repository.RoomRepository;
import com.cgdn.cinema.modules.room.repository.SeatRepository;
import com.cgdn.cinema.modules.room.service.RoomAdminService;
import com.cgdn.cinema.modules.room.service.RoomService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RoomAdminServiceTest {

    @Mock
    private RoomRepository roomRepository;
    @Mock
    private SeatRepository seatRepository;
    @Mock
    private RoomService roomService;
    @Mock
    private CinemaService cinemaService;

    private RoomAdminService service;
    private Cinema cinema;

    @BeforeEach
    void setUp() {
        service = new RoomAdminService(roomRepository, seatRepository, roomService, cinemaService);
        cinema = new Cinema();
        cinema.setId(3L);
        cinema.setName("Galaxy Test");
        cinema.setStatus(1);
    }

    // ---- create ----

    @Test
    void create_generatesRowsAToLetterAndColumnsFromOneAllRegularSeats() {
        stubCreate();
        when(seatRepository.saveAllAndFlush(anyList())).thenAnswer(inv -> new ArrayList<>(
                (List<Seat>) inv.getArgument(0)));

        RoomListItemResponse response = service.create(new RoomCreateRequest(3L, "  Phòng 9 ", 3, 4));

        ArgumentCaptor<List<Seat>> captor = ArgumentCaptor.forClass(List.class);
        verify(seatRepository).saveAllAndFlush(captor.capture());
        List<Seat> seats = captor.getValue();
        assertThat(seats).hasSize(12);
        assertThat(seats).allSatisfy(s -> {
            assertThat(s.getType()).isEqualTo(SeatType.THUONG);
            assertThat(s.getStatus()).isEqualTo(1);
            assertThat(s.getRoomId()).isEqualTo(10L);
            assertThat(s.getGridColumn()).isEqualTo(s.getNumber());
        });
        assertThat(seats.get(0).getLabel()).isEqualTo("A01");
        assertThat(seats.get(11).getLabel()).isEqualTo("C04");
        assertThat(response.maPhong()).isEqualTo("PC0010");
        assertThat(response.tenPhong()).isEqualTo("Phòng 9");
        assertThat(response.tenRap()).isEqualTo("Galaxy Test");
        assertThat(response.tongSoGhe()).isEqualTo(12);
    }

    @Test
    void create_requestTrimsRoomName() {
        assertThat(new RoomCreateRequest(1L, "  A  ", 1, 1).tenPhong()).isEqualTo("A");
    }

    @Test
    void create_duplicateNameIgnoringCase_isRejectedBeforeSaving() {
        when(cinemaService.requireActiveCinema(3L)).thenReturn(cinema);
        when(roomRepository.existsNameIgnoreCase(3L, "Phòng 9")).thenReturn(true);

        assertThatThrownBy(() -> service.create(new RoomCreateRequest(3L, "Phòng 9", 2, 2)))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getErrorCode()).isEqualTo(ErrorCode.ROOM_NAME_EXISTS);
                    assertThat(e.field()).isEqualTo("tenPhong");
                });
        verify(roomRepository, never()).saveAndFlush(any());
    }

    @Test
    void create_concurrentDuplicate_isMappedToNameExists() {
        when(cinemaService.requireActiveCinema(3L)).thenReturn(cinema);
        when(roomRepository.existsNameIgnoreCase(3L, "Phòng 9")).thenReturn(false, true);
        when(roomRepository.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("uq_phong_chieu"));

        assertThatThrownBy(() -> service.create(new RoomCreateRequest(3L, "Phòng 9", 2, 2)))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.ROOM_NAME_EXISTS));
    }

    @Test
    void create_nonDuplicateIntegrityError_becomesCreateFailed() {
        when(cinemaService.requireActiveCinema(3L)).thenReturn(cinema);
        when(roomRepository.existsNameIgnoreCase(3L, "Phòng 9")).thenReturn(false);
        when(roomRepository.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("fk_phong_rap"));

        assertThatThrownBy(() -> service.create(new RoomCreateRequest(3L, "Phòng 9", 2, 2)))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.ROOM_CREATE_FAILED));
    }

    @Test
    void create_seatSaveFailure_becomesGenericCreateFailed() {
        stubCreate();
        when(seatRepository.saveAllAndFlush(anyList())).thenThrow(new IllegalStateException("boom"));

        assertThatThrownBy(() -> service.create(new RoomCreateRequest(3L, "Phòng 9", 2, 2)))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getErrorCode()).isEqualTo(ErrorCode.ROOM_CREATE_FAILED);
                    assertThat(e.getMessage()).isEqualTo("Không thể tạo phòng chiếu. Vui lòng thử lại.");
                });
    }

    @Test
    void create_fewerSeatsSavedThanExpected_failsSoTransactionRollsBack() {
        stubCreate();
        when(seatRepository.saveAllAndFlush(anyList())).thenReturn(List.of(new Seat()));

        assertThatThrownBy(() -> service.create(new RoomCreateRequest(3L, "Phòng 9", 2, 2)))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.ROOM_CREATE_FAILED));
    }

    // ---- search ----

    @Test
    void search_keywordOver28Characters_isRejectedWithFieldError() {
        assertThatThrownBy(() -> service.search("a".repeat(29), null))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR);
                    assertThat(e.field()).isEqualTo("keyword");
                });
        verify(roomRepository, never()).search(anyInt(), any(), any());
    }

    @Test
    void search_blankKeywordMeansNoFilter_andWildcardsAreEscaped() {
        when(roomRepository.search(eq(1), eq(null), eq(null))).thenReturn(List.of());
        when(roomRepository.search(eq(1), eq(5L), eq("%50!%!_a!!%"))).thenReturn(List.of());

        assertThat(service.search("   ", null)).isEmpty();
        assertThat(service.search(" 50%_A! ", 5L)).isEmpty();
    }

    // ---- update seat types ----

    @Test
    void updateSeatTypes_duplicateIds_areRejected() {
        var request = new SeatTypeUpdateRequest(List.of(
                new SeatTypeUpdateRequest.Item(1L, SeatType.VIP), new SeatTypeUpdateRequest.Item(1L, SeatType.THUONG)));
        when(roomRepository.findActiveWithActiveCinema(10L, 1)).thenReturn(Optional.of(room()));

        assertThatThrownBy(() -> service.updateSeatTypes(10L, request))
                .isInstanceOfSatisfying(BusinessException.class, e -> assertThat(e.field()).isEqualTo("seats"));
    }

    @Test
    void updateSeatTypes_seatOutsideRoom_isRejectedAndNothingChanges() {
        var request = new SeatTypeUpdateRequest(List.of(
                new SeatTypeUpdateRequest.Item(1L, SeatType.VIP), new SeatTypeUpdateRequest.Item(2L, SeatType.VIP)));
        Seat only = seat(1L, "A", 1, SeatType.THUONG);
        when(roomRepository.findActiveWithActiveCinema(10L, 1)).thenReturn(Optional.of(room()));
        when(seatRepository.findByRoomIdAndStatusAndIdIn(eq(10L), eq(1), any())).thenReturn(List.of(only));

        assertThatThrownBy(() -> service.updateSeatTypes(10L, request))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.ROOM_SEAT_NOT_FOUND));
        assertThat(only.getType()).isEqualTo(SeatType.THUONG);
    }

    @Test
    void getSeats_unknownRoom_throwsRoomNotFound() {
        when(roomRepository.findActiveWithActiveCinema(99L, 1)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getSeats(99L))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.ROOM_NOT_FOUND));
    }

    // ---- helpers ----

    private void stubCreate() {
        when(cinemaService.requireActiveCinema(3L)).thenReturn(cinema);
        when(roomRepository.existsNameIgnoreCase(eq(3L), any())).thenReturn(false);
        when(roomRepository.saveAndFlush(any(Room.class))).thenAnswer(inv -> {
            Room r = inv.getArgument(0);
            r.setId(10L);
            return r;
        });
    }

    private Room room() {
        Room room = new Room();
        room.setId(10L);
        room.setCinema(cinema);
        room.setName("Phòng 1");
        room.setCode("PC0010");
        room.setRowCount(1);
        room.setColumnCount(2);
        room.setStatus(1);
        return room;
    }

    private Seat seat(Long id, String row, int number, SeatType type) {
        Seat seat = new Seat();
        seat.setId(id);
        seat.setRoomId(10L);
        seat.setRowName(row);
        seat.setNumber(number);
        seat.setGridColumn(number);
        seat.setType(type);
        seat.setStatus(1);
        return seat;
    }

    private static int anyInt() {
        return org.mockito.ArgumentMatchers.anyInt();
    }
}
