package com.cgdn.cinema.modules.room;

import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.cinema.entity.Cinema;
import com.cgdn.cinema.modules.room.dto.response.RoomListItemResponse;
import com.cgdn.cinema.modules.room.entity.Room;
import com.cgdn.cinema.modules.room.repository.RoomRepository;
import com.cgdn.cinema.modules.room.service.RoomAdminService;
import com.cgdn.cinema.modules.room.service.RoomService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RoomAdminServiceTest {

    @Mock
    private RoomRepository roomRepository;
    @Mock
    private RoomService roomService;

    private RoomAdminService service;
    private Cinema cinema;

    @BeforeEach
    void setUp() {
        service = new RoomAdminService(roomRepository, roomService);
        cinema = new Cinema();
        cinema.setId(3L);
        cinema.setName("Galaxy Test");
        cinema.setStatus(1);
    }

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

    @Test
    void search_returnsMappedRoomWithFallbackCodeAndSeatCount() {
        Room room = new Room();
        room.setId(10L);
        room.setCinema(cinema);
        room.setName("Phòng 1");
        room.setRowCount(2);
        room.setColumnCount(3);
        room.setStatus(1);
        when(roomRepository.search(eq(1), eq(null), eq(null))).thenReturn(List.of(room));
        when(roomService.countSeatsByRoom(List.of(10L))).thenReturn(Map.of(10L, 6));

        List<RoomListItemResponse> result = service.search(null, null);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).maPhong()).isEqualTo("PC0010");
        assertThat(result.get(0).tongSoGhe()).isEqualTo(6);
    }

    private static int anyInt() {
        return org.mockito.ArgumentMatchers.anyInt();
    }
}
