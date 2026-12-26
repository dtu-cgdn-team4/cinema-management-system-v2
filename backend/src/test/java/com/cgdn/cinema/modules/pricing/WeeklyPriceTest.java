package com.cgdn.cinema.modules.pricing;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.util.List;
import com.cgdn.cinema.common.enums.SeatType;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.modules.pricing.dto.request.TicketPriceRequest;
import com.cgdn.cinema.modules.pricing.service.PricingService;
import com.cgdn.cinema.modules.pricing.service.TicketPriceAdminService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest(properties = {"spring.flyway.enabled=true", "spring.jpa.hibernate.ddl-auto=validate",
        "spring.flyway.locations=classpath:db/migration",
        "spring.datasource.url=jdbc:h2:mem:price_week;MODE=MySQL;DATABASE_TO_LOWER=TRUE"})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({PricingService.class, TicketPriceAdminService.class})
class WeeklyPriceTest {
    @Autowired TicketPriceAdminService admin;
    @Autowired PricingService pricing;

    @Test
    void weeklyPricesPreserveBaseRatesAndOnlyChangeOneCell() {
        var before = admin.getTicketPrices();
        assertThat(before).hasSize(21);
        for (DayOfWeek day : DayOfWeek.values()) {
            assertThat(pricing.getPricesForDay(day)).containsOnlyKeys(SeatType.THUONG, SeatType.VIP, SeatType.GHE_DOI);
        }
        assertThat(pricing.getPricesForDay(DayOfWeek.TUESDAY)).containsEntry(SeatType.THUONG, 45000L);
        var pair = before.stream().filter(r -> r.seatType() == SeatType.GHE_DOI
                && r.applicableDays().equals(List.of(7))).findFirst().orElseThrow();
        assertThatThrownBy(() -> admin.update(pair.id(), new TicketPriceRequest(BigDecimal.valueOf(1501))))
                .isInstanceOf(BusinessException.class);
        admin.update(pair.id(), new TicketPriceRequest(BigDecimal.valueOf(180000)));
        assertThat(pricing.getPricesForDay(DayOfWeek.SUNDAY)).containsEntry(SeatType.GHE_DOI, 180000L);
        assertThat(pricing.getTicketPriceList().days().get(6).prices()).containsEntry(SeatType.GHE_DOI, 180000L);
        assertThat(admin.getTicketPrices()).filteredOn(r -> !r.id().equals(pair.id()))
                .containsExactlyElementsOf(before.stream().filter(r -> !r.id().equals(pair.id())).toList());
    }
}
