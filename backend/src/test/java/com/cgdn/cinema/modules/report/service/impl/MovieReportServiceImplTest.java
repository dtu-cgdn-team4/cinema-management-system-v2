package com.cgdn.cinema.modules.report.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.cgdn.cinema.modules.report.dto.request.MovieStatisticsRequest;
import com.cgdn.cinema.modules.report.repository.MovieReportRepository;
import com.cgdn.cinema.modules.report.repository.MovieReportRepository.FilterOptionProjection;
import com.cgdn.cinema.modules.report.repository.MovieReportRepository.MoviePerformanceProjection;
import com.cgdn.cinema.modules.report.repository.MovieReportRepository.TopMovieTicketProjection;
import com.cgdn.cinema.modules.report.repository.MovieReportRepository.TopRevenueMovieProjection;
import com.cgdn.cinema.modules.report.repository.MovieReportRepository.TopTicketMovieProjection;
import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.xssf.usermodel.XSSFSheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

class MovieReportServiceImplTest {

    @Test
    void exportMovieReportExcelGeneratesStyledWorkbookWithSummaryRankingsAndFormulas() throws Exception {
        MovieReportRepository repository = mock(MovieReportRepository.class);
        LocalDate fromDate = LocalDate.of(2026, 10, 1);
        LocalDate toDate = LocalDate.of(2026, 11, 30);
        LocalDateTime curStart = fromDate.atStartOfDay();
        LocalDateTime curEnd = toDate.atTime(LocalTime.MAX);

        // Kỳ trước cùng độ dài 61 ngày: 2026-08-01 .. 2026-09-30
        LocalDateTime prevStart = LocalDate.of(2026, 8, 1).atStartOfDay();
        LocalDateTime prevEnd = LocalDate.of(2026, 9, 30).atTime(LocalTime.MAX);

        when(repository.getNetRevenue(curStart, curEnd, 1L, null)).thenReturn(new BigDecimal("1785000"));
        when(repository.getTotalTickets(curStart, curEnd, 1L, null)).thenReturn(15L);
        when(repository.getMoviesWithSalesCount(curStart, curEnd, 1L, null)).thenReturn(2L);
        when(repository.getTopMovieByTickets(curStart, curEnd, 1L, null)).thenReturn(List.of(
                topMovieTicket("Deadpool & Wolverine", 8L)
        ));

        when(repository.getNetRevenue(prevStart, prevEnd, 1L, null)).thenReturn(new BigDecimal("1000000"));
        when(repository.getTotalTickets(prevStart, prevEnd, 1L, null)).thenReturn(20L);

        when(repository.getTopRevenueMovies(curStart, curEnd, 1L, null)).thenReturn(List.of(
                topRevenue(2L, "Deadpool & Wolverine", new BigDecimal("980000")),
                topRevenue(3L, "Mai (2024)", new BigDecimal("805000"))
        ));
        when(repository.getTopTicketMovies(curStart, curEnd, 1L, null)).thenReturn(List.of(
                topTicket(2L, "Deadpool & Wolverine", 8L),
                topTicket(3L, "Mai (2024)", 7L)
        ));
        when(repository.getMoviePerformances(curStart, curEnd, 1L, null)).thenReturn(List.of(
                performance(2L, "Deadpool & Wolverine", 8L, new BigDecimal("980000"), 3L, 120L),
                performance(3L, "Mai (2024)", 7L, new BigDecimal("805000"), 3L, 120L)
        ));
        when(repository.findAllCinemasFilter()).thenReturn(List.of(
                filterOption(1L, "Lumière Landmark 81")
        ));

        MovieReportServiceImpl service = new MovieReportServiceImpl(repository);
        MovieStatisticsRequest request = MovieStatisticsRequest.builder()
                .fromDate(fromDate)
                .toDate(toDate)
                .cinemaId(1L)
                .build();

        byte[] xlsxBytes = service.exportMovieReportExcel(request);
        assertThat(xlsxBytes).isNotEmpty();

        try (XSSFWorkbook workbook = new XSSFWorkbook(new ByteArrayInputStream(xlsxBytes))) {
            assertThat(workbook.getNumberOfSheets()).isEqualTo(2);

            XSSFSheet summarySheet = workbook.getSheetAt(0);
            assertThat(summarySheet.getSheetName()).isEqualTo("Báo cáo tổng hợp");
            assertThat(summarySheet.getRow(0).getCell(0).getStringCellValue())
                    .contains("GALAXY LUMIÈRE CINEMA");
            assertThat(summarySheet.getRow(2).getCell(0).getStringCellValue())
                    .contains("01/10/2026 - 30/11/2026");
            assertThat(summarySheet.getRow(2).getCell(3).getStringCellValue())
                    .contains("Lumière Landmark 81");
            assertThat(summarySheet.getRow(3).getCell(3).getStringCellValue())
                    .contains("Tất cả phim");

            // KPI rows: Row 7 = tickets (negative growth), Row 8 = revenue (positive growth)
            assertThat(summarySheet.getRow(7).getCell(3).getNumericCellValue()).isEqualTo(15.0);
            assertThat(summarySheet.getRow(7).getCell(4).getStringCellValue()).contains("-25.0%");
            assertThat(summarySheet.getRow(8).getCell(3).getNumericCellValue()).isEqualTo(1_785_000.0);
            assertThat(summarySheet.getRow(8).getCell(4).getStringCellValue()).contains("+78.5%");

            // Performance table header row 13, data rows 14..15, total row 16
            assertThat(summarySheet.getRow(14).getCell(1).getStringCellValue())
                    .isEqualTo("Deadpool & Wolverine");
            assertThat(summarySheet.getRow(14).getCell(5).getNumericCellValue()).isEqualTo(0.067);

            Cell totalTicketsCell = summarySheet.getRow(16).getCell(2);
            Cell totalRevenueCell = summarySheet.getRow(16).getCell(3);
            Cell totalShowtimesCell = summarySheet.getRow(16).getCell(4);
            Cell avgOccupancyCell = summarySheet.getRow(16).getCell(5);

            assertThat(totalTicketsCell.getCellType()).isEqualTo(CellType.FORMULA);
            assertThat(totalTicketsCell.getCellFormula()).isEqualTo("SUM(C15:C16)");
            assertThat(totalTicketsCell.getNumericCellValue()).isEqualTo(15.0);
            assertThat(totalRevenueCell.getNumericCellValue()).isEqualTo(1_785_000.0);
            assertThat(totalShowtimesCell.getNumericCellValue()).isEqualTo(6.0);
            assertThat(avgOccupancyCell.getNumericCellValue()).isCloseTo(0.0625, org.assertj.core.data.Offset.offset(0.0001));

            XSSFSheet rankingsSheet = workbook.getSheetAt(1);
            assertThat(rankingsSheet.getSheetName()).isEqualTo("Top 5 xếp hạng");
            assertThat(rankingsSheet.getRow(5).getCell(1).getStringCellValue())
                    .isEqualTo("Deadpool & Wolverine");
            assertThat(rankingsSheet.getRow(5).getCell(2).getNumericCellValue()).isEqualTo(980_000.0);
            assertThat(rankingsSheet.getRow(5).getCell(3).getNumericCellValue()).isEqualTo(1.0);
        }
    }

    @Test
    void exportMovieReportExcelHandlesEmptyDataWithoutFormulaErrors() throws Exception {
        MovieReportRepository repository = mock(MovieReportRepository.class);
        when(repository.getNetRevenue(any(), any(), any(), any())).thenReturn(BigDecimal.ZERO);
        when(repository.getTotalTickets(any(), any(), any(), any())).thenReturn(0L);
        when(repository.getMoviesWithSalesCount(any(), any(), any(), any())).thenReturn(0L);
        when(repository.getTopMovieByTickets(any(), any(), any(), any())).thenReturn(List.of());
        when(repository.getTopRevenueMovies(any(), any(), any(), any())).thenReturn(List.of());
        when(repository.getTopTicketMovies(any(), any(), any(), any())).thenReturn(List.of());
        when(repository.getMoviePerformances(any(), any(), any(), any())).thenReturn(List.of());

        MovieReportServiceImpl service = new MovieReportServiceImpl(repository);
        byte[] xlsxBytes = service.exportMovieReportExcel(MovieStatisticsRequest.builder()
                .timeType("NAM")
                .build());

        try (XSSFWorkbook workbook = new XSSFWorkbook(new ByteArrayInputStream(xlsxBytes))) {
            XSSFSheet summarySheet = workbook.getSheetAt(0);
            int currentYear = LocalDate.now().getYear();
            assertThat(summarySheet.getRow(2).getCell(0).getStringCellValue())
                    .contains("01/01/" + currentYear + " - 31/12/" + currentYear)
                    .contains("Theo năm");
            assertThat(summarySheet.getRow(14).getCell(0).getStringCellValue())
                    .contains("Không có dữ liệu phim");
        }
    }

    @Test
    void exportMovieReportCsvStillProducesUtf8BomCsv() {
        MovieReportRepository repository = mock(MovieReportRepository.class);
        when(repository.getNetRevenue(any(), any(), any(), any())).thenReturn(BigDecimal.ZERO);
        when(repository.getTotalTickets(any(), any(), any(), any())).thenReturn(0L);
        when(repository.getMoviesWithSalesCount(any(), any(), any(), any())).thenReturn(0L);
        when(repository.getTopMovieByTickets(any(), any(), any(), any())).thenReturn(List.of());
        when(repository.getTopRevenueMovies(any(), any(), any(), any())).thenReturn(List.of());
        when(repository.getTopTicketMovies(any(), any(), any(), any())).thenReturn(List.of());
        when(repository.getMoviePerformances(any(), any(), any(), any())).thenReturn(List.of());

        MovieReportServiceImpl service = new MovieReportServiceImpl(repository);
        byte[] csvBytes = service.exportMovieReportCsv(MovieStatisticsRequest.builder().timeType("THANG").build());

        assertThat(csvBytes.length).isGreaterThan(3);
        assertThat(csvBytes[0]).isEqualTo((byte) 0xEF);
        assertThat(csvBytes[1]).isEqualTo((byte) 0xBB);
        assertThat(csvBytes[2]).isEqualTo((byte) 0xBF);
        String csvText = new String(csvBytes, 3, csvBytes.length - 3, StandardCharsets.UTF_8);
        assertThat(csvText).contains("BÁO CÁO THỐNG KÊ PHIM VÀ DOANH THU");
    }

    @Test
    void timeTypeNamQueriesFullCalendarYear() {
        MovieReportRepository repository = mock(MovieReportRepository.class);
        int year = LocalDate.now().getYear();
        LocalDateTime expectedStart = LocalDate.of(year, 1, 1).atStartOfDay();
        LocalDateTime expectedEnd = LocalDate.of(year, 12, 31).atTime(LocalTime.MAX);
        when(repository.getNetRevenue(eq(expectedStart), eq(expectedEnd), eq(null), eq(null)))
                .thenReturn(new BigDecimal("500000"));
        when(repository.getTotalTickets(any(), any(), any(), any())).thenReturn(5L);
        when(repository.getMoviesWithSalesCount(any(), any(), any(), any())).thenReturn(1L);
        when(repository.getTopMovieByTickets(any(), any(), any(), any())).thenReturn(List.of());
        when(repository.getTopRevenueMovies(any(), any(), any(), any())).thenReturn(List.of());
        when(repository.getTopTicketMovies(any(), any(), any(), any())).thenReturn(List.of());
        when(repository.getMoviePerformances(any(), any(), any(), any())).thenReturn(List.of());

        MovieReportServiceImpl service = new MovieReportServiceImpl(repository);
        var stats = service.getMovieStatistics(MovieStatisticsRequest.builder().timeType("NAM").build());

        assertThat(stats.getSummary().getNetRevenue()).isEqualByComparingTo("500000");
    }

    private static TopMovieTicketProjection topMovieTicket(String title, Long count) {
        return new TopMovieTicketProjection() {
            @Override
            public String getMovieTitle() {
                return title;
            }

            @Override
            public Long getTicketCount() {
                return count;
            }
        };
    }

    private static TopRevenueMovieProjection topRevenue(Long id, String title, BigDecimal revenue) {
        return new TopRevenueMovieProjection() {
            @Override
            public Long getMovieId() {
                return id;
            }

            @Override
            public String getMovieTitle() {
                return title;
            }

            @Override
            public String getPosterUrl() {
                return null;
            }

            @Override
            public BigDecimal getRevenue() {
                return revenue;
            }
        };
    }

    private static TopTicketMovieProjection topTicket(Long id, String title, Long count) {
        return new TopTicketMovieProjection() {
            @Override
            public Long getMovieId() {
                return id;
            }

            @Override
            public String getMovieTitle() {
                return title;
            }

            @Override
            public String getPosterUrl() {
                return null;
            }

            @Override
            public Long getTicketCount() {
                return count;
            }
        };
    }

    private static MoviePerformanceProjection performance(
            Long id,
            String title,
            Long ticketsSold,
            BigDecimal netRevenue,
            Long showtimeCount,
            Long totalCapacity
    ) {
        return new MoviePerformanceProjection() {
            @Override
            public Long getMovieId() {
                return id;
            }

            @Override
            public String getMovieTitle() {
                return title;
            }

            @Override
            public String getPosterUrl() {
                return null;
            }

            @Override
            public Long getTicketsSold() {
                return ticketsSold;
            }

            @Override
            public BigDecimal getNetRevenue() {
                return netRevenue;
            }

            @Override
            public Long getShowtimeCount() {
                return showtimeCount;
            }

            @Override
            public Long getTotalCapacity() {
                return totalCapacity;
            }
        };
    }

    private static FilterOptionProjection filterOption(Long id, String name) {
        return new FilterOptionProjection() {
            @Override
            public Long getId() {
                return id;
            }

            @Override
            public String getName() {
                return name;
            }
        };
    }
}
