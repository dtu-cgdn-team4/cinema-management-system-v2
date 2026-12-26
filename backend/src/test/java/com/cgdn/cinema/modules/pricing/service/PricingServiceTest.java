package com.cgdn.cinema.modules.pricing.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cgdn.cinema.common.enums.SeatType;
import com.cgdn.cinema.modules.pricing.dto.response.TicketPriceListResponse;
import com.cgdn.cinema.modules.pricing.entity.TicketPrice;
import com.cgdn.cinema.modules.pricing.repository.TicketPriceRepository;
import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class PricingServiceTest {

    @Mock
    private TicketPriceRepository ticketPriceRepository;

    @InjectMocks
    private PricingService pricingService;

    @Test
    void getPricesForDay_returnsConfiguredStandardAndVipPrices() {
        when(ticketPriceRepository.findByDayOfWeek(1)).thenReturn(List.of(
                priceRow(1, SeatType.THUONG, 50000),
                priceRow(1, SeatType.VIP, 70000),
                priceRow(1, SeatType.GHE_DOI, 120000)
        ));
        when(ticketPriceRepository.findByDayOfWeek(2)).thenReturn(List.of(
                priceRow(2, SeatType.THUONG, 45000),
                priceRow(2, SeatType.VIP, 65000),
                priceRow(2, SeatType.GHE_DOI, 120000)
        ));

        Map<SeatType, Long> monday = pricingService.getPricesForDay(DayOfWeek.MONDAY);
        Map<SeatType, Long> tuesday = pricingService.getPricesForDay(DayOfWeek.TUESDAY);

        assertThat(monday).containsEntry(SeatType.THUONG, 50000L).containsEntry(SeatType.VIP, 70000L);
        assertThat(tuesday).containsEntry(SeatType.THUONG, 45000L).containsEntry(SeatType.VIP, 65000L);
    }

    @Test
    void getPricesForDay_throwsWhenVipPriceMissingInsteadOfSilentFallback() {
        when(ticketPriceRepository.findByDayOfWeek(1)).thenReturn(List.of(
                priceRow(1, SeatType.THUONG, 50000)
        ));

        assertThatThrownBy(() -> pricingService.getPricesForDay(DayOfWeek.MONDAY))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("VIP")
                .hasMessageContaining("1");
    }

    @Test
    void getTicketPriceList_returnsAllSevenDaysWithThreeSeatTypes() {
        List<TicketPrice> rows = List.of(
                priceRow(1, SeatType.THUONG, 50000), priceRow(1, SeatType.VIP, 70000), priceRow(1, SeatType.GHE_DOI, 120000),
                priceRow(2, SeatType.THUONG, 45000), priceRow(2, SeatType.VIP, 65000), priceRow(2, SeatType.GHE_DOI, 120000),
                priceRow(3, SeatType.THUONG, 50000), priceRow(3, SeatType.VIP, 70000), priceRow(3, SeatType.GHE_DOI, 120000),
                priceRow(4, SeatType.THUONG, 50000), priceRow(4, SeatType.VIP, 70000), priceRow(4, SeatType.GHE_DOI, 120000),
                priceRow(5, SeatType.THUONG, 65000), priceRow(5, SeatType.VIP, 85000), priceRow(5, SeatType.GHE_DOI, 120000),
                priceRow(6, SeatType.THUONG, 65000), priceRow(6, SeatType.VIP, 85000), priceRow(6, SeatType.GHE_DOI, 120000),
                priceRow(7, SeatType.THUONG, 65000), priceRow(7, SeatType.VIP, 85000), priceRow(7, SeatType.GHE_DOI, 120000)
        );
        when(ticketPriceRepository.findAll()).thenReturn(rows);

        TicketPriceListResponse response = pricingService.getTicketPriceList();

        assertThat(response.days()).hasSize(7).allSatisfy(day ->
                assertThat(day.prices()).containsEntry(SeatType.GHE_DOI, 120000L));
        assertThat(response.days().get(0).dayName()).isEqualTo("Thứ hai");
        assertThat(response.days().get(0).prices())
                .containsEntry(SeatType.THUONG, 50000L)
                .containsEntry(SeatType.VIP, 70000L);
        assertThat(response.days().get(6).dayName()).isEqualTo("Chủ nhật");
        assertThat(response.days().get(6).prices())
                .containsEntry(SeatType.THUONG, 65000L)
                .containsEntry(SeatType.VIP, 85000L);
        verify(ticketPriceRepository, times(1)).findAll();
    }

    private TicketPrice priceRow(int dayOfWeek, SeatType seatType, long price) {
        TicketPrice row = new TicketPrice();
        row.setDayOfWeek(dayOfWeek);
        row.setSeatType(seatType);
        row.setPrice(BigDecimal.valueOf(price));
        return row;
    }
}
