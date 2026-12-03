package com.cgdn.cinema.modules.report.service.impl;

import com.cgdn.cinema.modules.report.dto.response.MovieStatisticsResponse;
import com.cgdn.cinema.modules.report.dto.response.MovieStatisticsResponse.MoviePerformanceItem;
import com.cgdn.cinema.modules.report.dto.response.MovieStatisticsResponse.SummaryCard;
import com.cgdn.cinema.modules.report.dto.response.MovieStatisticsResponse.TopRevenueMovieItem;
import com.cgdn.cinema.modules.report.dto.response.MovieStatisticsResponse.TopTicketMovieItem;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import org.apache.poi.ss.usermodel.BorderStyle;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.HorizontalAlignment;
import org.apache.poi.ss.usermodel.PrintSetup;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.VerticalAlignment;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.XSSFCellStyle;
import org.apache.poi.xssf.usermodel.XSSFColor;
import org.apache.poi.xssf.usermodel.XSSFFont;
import org.apache.poi.xssf.usermodel.XSSFSheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

/**
 * Tạo workbook Excel (.xlsx) định dạng chuẩn cho báo cáo Thống kê phim & Doanh thu.
 */
final class MovieReportExcelExporter {

    private static final String FONT_FAMILY = "Arial";
    private static final DateTimeFormatter EXPORT_TIME_FORMAT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    private MovieReportExcelExporter() {
    }

    static byte[] export(
            MovieStatisticsResponse stats,
            String periodLabel,
            String timeModeLabel,
            String cinemaName,
            String movieName,
            LocalDateTime exportedAt
    ) {
        try (XSSFWorkbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            Objects.requireNonNull(stats, "stats must not be null");
            StylePalette styles = new StylePalette(workbook);
            buildSummarySheet(workbook, styles, stats, periodLabel, timeModeLabel, cinemaName, movieName, exportedAt);
            buildTopRankingsSheet(workbook, styles, stats, periodLabel, cinemaName, movieName);

            workbook.getCreationHelper().createFormulaEvaluator().evaluateAll();
            workbook.write(out);
            return out.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Lỗi khi khởi tạo file báo cáo Excel (.xlsx)", ex);
        }
    }

    private static void buildSummarySheet(
            XSSFWorkbook workbook,
            StylePalette styles,
            MovieStatisticsResponse stats,
            String periodLabel,
            String timeModeLabel,
            String cinemaName,
            String movieName,
            LocalDateTime exportedAt
    ) {
        XSSFSheet sheet = workbook.createSheet("Báo cáo tổng hợp");
        configureSheet(sheet, new int[]{8, 38, 16, 22, 16, 18});

        int rowIdx = 0;
        rowIdx = writeMergedBanner(
                sheet, rowIdx, 5, 34f,
                "GALAXY LUMIÈRE CINEMA — BÁO CÁO THỐNG KÊ PHIM & DOANH THU",
                styles.titleBanner);
        rowIdx = writeMergedBanner(
                sheet, rowIdx, 5, 20f,
                "Chỉ tổng hợp các giao dịch đã thanh toán thành công (DA_THANH_TOAN)",
                styles.subtitleBanner);

        rowIdx = writeMetadataRow(
                sheet, rowIdx,
                "Kỳ thống kê: " + periodLabel + " (" + timeModeLabel + ")",
                "Cụm rạp: " + cinemaName,
                styles.metaCell);
        rowIdx = writeMetadataRow(
                sheet, rowIdx,
                "Ngày xuất báo cáo: " + exportedAt.format(EXPORT_TIME_FORMAT),
                "Phim lọc: " + movieName,
                styles.metaCell);

        rowIdx = writeBlankRow(sheet, rowIdx, 10f);
        rowIdx = writeKpiSection(sheet, rowIdx, stats.getSummary(), styles);
        rowIdx = writeBlankRow(sheet, rowIdx, 12f);
        writePerformanceSection(sheet, rowIdx, stats.getMoviePerformances(), styles);
    }

    private static void buildTopRankingsSheet(
            XSSFWorkbook workbook,
            StylePalette styles,
            MovieStatisticsResponse stats,
            String periodLabel,
            String cinemaName,
            String movieName
    ) {
        XSSFSheet sheet = workbook.createSheet("Top 5 xếp hạng");
        configureSheet(sheet, new int[]{10, 42, 24, 22});

        int rowIdx = 0;
        rowIdx = writeMergedBanner(
                sheet, rowIdx, 3, 32f,
                "BẢNG XẾP HẠNG TOP 5 PHIM NỔI BẬT",
                styles.titleBanner);
        rowIdx = writeMergedBanner(
                sheet, rowIdx, 3, 20f,
                "Kỳ: " + periodLabel + "  |  Rạp: " + cinemaName + "  |  Phim: " + movieName,
                styles.subtitleBanner);

        rowIdx = writeBlankRow(sheet, rowIdx, 10f);
        rowIdx = writeTopRevenueSection(sheet, rowIdx, stats.getTopRevenueMovies(), styles);
        rowIdx = writeBlankRow(sheet, rowIdx, 14f);
        writeTopTicketSection(sheet, rowIdx, stats.getTopTicketMovies(), styles);
    }

    private static int writeKpiSection(
            XSSFSheet sheet,
            int startRow,
            SummaryCard summary,
            StylePalette styles
    ) {
        int rowIdx = writeMergedBanner(
                sheet, startRow, 5, 24f,
                "I. CHỈ SỐ TỔNG QUAN (SO SÁNH CÙNG KỲ TRƯỚC)",
                styles.sectionHeader);

        Row headerRow = sheet.createRow(rowIdx++);
        headerRow.setHeightInPoints(24f);
        writeMergedCell(sheet, headerRow, 0, 2, "Chỉ tiêu tổng hợp", styles.subHeaderLeft);
        writeStringCell(headerRow, 3, "Giá trị kỳ này", styles.subHeaderRight);
        writeMergedCell(sheet, headerRow, 4, 5, "Tăng trưởng / Ghi chú", styles.subHeaderLeft);

        SummaryCard safeSummary = summary != null ? summary : SummaryCard.builder()
                .netRevenue(BigDecimal.ZERO)
                .topMovieTitle("Chưa có")
                .build();

        // Dòng 1: Tổng số vé
        Row ticketRow = sheet.createRow(rowIdx++);
        ticketRow.setHeightInPoints(22f);
        writeMergedCell(sheet, ticketRow, 0, 2, "Tổng số vé đã thanh toán", styles.cellText(false));
        writeNumberCell(ticketRow, 3, safeSummary.getTotalTickets(), styles.cellInt(false));
        writeGrowthCell(sheet, ticketRow, 4, 5, safeSummary.getTicketGrowthRate(), false, styles);

        // Dòng 2: Doanh thu thuần
        Row revenueRow = sheet.createRow(rowIdx++);
        revenueRow.setHeightInPoints(22f);
        writeMergedCell(sheet, revenueRow, 0, 2, "Doanh thu thuần (sau giảm giá)", styles.cellText(true));
        double netRev = safeSummary.getNetRevenue() != null ? safeSummary.getNetRevenue().doubleValue() : 0.0;
        writeNumberCell(revenueRow, 3, netRev, styles.cellCurrencyBold());
        writeGrowthCell(sheet, revenueRow, 4, 5, safeSummary.getRevenueGrowthRate(), true, styles);

        // Dòng 3: Số phim có vé bán ra
        Row moviesCountRow = sheet.createRow(rowIdx++);
        moviesCountRow.setHeightInPoints(22f);
        writeMergedCell(sheet, moviesCountRow, 0, 2, "Số phim có phát sinh bán vé", styles.cellText(false));
        writeNumberCell(moviesCountRow, 3, safeSummary.getMoviesWithSalesCount(), styles.cellInt(false));
        writeMergedCell(sheet, moviesCountRow, 4, 5, "Phim có tối thiểu 1 vé thanh toán thành công", styles.cellMuted());

        // Dòng 4: Phim ăn khách nhất
        Row topMovieRow = sheet.createRow(rowIdx++);
        topMovieRow.setHeightInPoints(22f);
        writeMergedCell(sheet, topMovieRow, 0, 2, "Phim bán nhiều vé nhất kỳ", styles.cellText(true));
        writeNumberCell(topMovieRow, 3, safeSummary.getTopMovieTicketCount(), styles.cellTicketBadge());
        String topTitle = safeSummary.getTopMovieTitle() != null ? safeSummary.getTopMovieTitle() : "Chưa có";
        writeMergedCell(sheet, topMovieRow, 4, 5, topTitle, styles.cellTextBold());

        return rowIdx;
    }

    private static void writePerformanceSection(
            XSSFSheet sheet,
            int startRow,
            List<MoviePerformanceItem> items,
            StylePalette styles
    ) {
        int rowIdx = writeMergedBanner(
                sheet, startRow, 5, 24f,
                "II. HIỆU QUẢ KINH DOANH CHI TIẾT THEO PHIM",
                styles.sectionHeader);

        int headerRowIdx = rowIdx;
        Row headerRow = sheet.createRow(rowIdx++);
        headerRow.setHeightInPoints(26f);
        String[] headers = {
                "STT", "Tên phim", "Vé đã bán", "Doanh thu thuần (VNĐ)", "Số suất chiếu", "Tỷ lệ lấp đầy"
        };
        for (int col = 0; col < headers.length; col++) {
            writeStringCell(headerRow, col, headers[col], styles.tableHeader);
        }

        List<MoviePerformanceItem> safeItems = items != null ? items : Collections.emptyList();
        if (safeItems.isEmpty()) {
            writeEmptyRow(sheet, rowIdx, 5, "Không có dữ liệu phim trong kỳ thống kê đã chọn.", styles.emptyRow);
            return;
        }

        int firstDataRowIdx = rowIdx;
        for (int i = 0; i < safeItems.size(); i++) {
            MoviePerformanceItem item = safeItems.get(i);
            boolean oddRow = i % 2 == 1;
            Row row = sheet.createRow(rowIdx++);
            String title = item.getMovieTitle() != null ? item.getMovieTitle() : "";
            row.setHeightInPoints(estimateRowHeight(title, 36));

            writeNumberCell(row, 0, i + 1, styles.cellCenter(oddRow));
            writeStringCell(row, 1, title, styles.cellText(oddRow));
            writeNumberCell(row, 2, item.getTicketsSold(), styles.cellInt(oddRow));
            double revenue = item.getNetRevenue() != null ? item.getNetRevenue().doubleValue() : 0.0;
            writeNumberCell(row, 3, revenue, styles.cellCurrency(oddRow));
            writeNumberCell(row, 4, item.getShowtimeCount(), styles.cellInt(oddRow));
            writeNumberCell(row, 5, item.getOccupancyRate() / 100.0, styles.cellPercent(oddRow));
        }
        int lastDataRowIdx = rowIdx - 1;

        // Hàng tổng cộng dùng công thức Excel thật (1-based row reference)
        int firstExcelRow = firstDataRowIdx + 1;
        int lastExcelRow = lastDataRowIdx + 1;

        Row totalRow = sheet.createRow(rowIdx);
        totalRow.setHeightInPoints(24f);
        writeMergedCell(sheet, totalRow, 0, 1, "TỔNG CỘNG / TRUNG BÌNH", styles.totalLabel);
        writeFormulaCell(totalRow, 2, "SUM(C" + firstExcelRow + ":C" + lastExcelRow + ")", styles.totalInt);
        writeFormulaCell(totalRow, 3, "SUM(D" + firstExcelRow + ":D" + lastExcelRow + ")", styles.totalCurrency);
        writeFormulaCell(totalRow, 4, "SUM(E" + firstExcelRow + ":E" + lastExcelRow + ")", styles.totalInt);
        writeFormulaCell(totalRow, 5, "AVERAGE(F" + firstExcelRow + ":F" + lastExcelRow + ")", styles.totalPercent);

        sheet.setAutoFilter(new CellRangeAddress(headerRowIdx, lastDataRowIdx, 0, 5));
    }

    private static int writeTopRevenueSection(
            XSSFSheet sheet,
            int startRow,
            List<TopRevenueMovieItem> items,
            StylePalette styles
    ) {
        int rowIdx = writeMergedBanner(
                sheet, startRow, 3, 24f,
                "1. TOP 5 PHIM DOANH THU THUẦN CAO NHẤT",
                styles.sectionHeader);

        Row headerRow = sheet.createRow(rowIdx++);
        headerRow.setHeightInPoints(25f);
        writeStringCell(headerRow, 0, "Hạng", styles.tableHeader);
        writeStringCell(headerRow, 1, "Tên phim", styles.tableHeader);
        writeStringCell(headerRow, 2, "Doanh thu thuần (VNĐ)", styles.tableHeader);
        writeStringCell(headerRow, 3, "Tỷ lệ so với Top 1", styles.tableHeader);

        List<TopRevenueMovieItem> safeItems = items != null ? items : Collections.emptyList();
        if (safeItems.isEmpty()) {
            return writeEmptyRow(sheet, rowIdx, 3, "Chưa có dữ liệu doanh thu trong kỳ.", styles.emptyRow);
        }

        for (int i = 0; i < safeItems.size(); i++) {
            TopRevenueMovieItem item = safeItems.get(i);
            boolean isTop1 = i == 0;
            boolean oddRow = i % 2 == 1;
            Row row = sheet.createRow(rowIdx++);
            String title = item.getMovieTitle() != null ? item.getMovieTitle() : "";
            row.setHeightInPoints(estimateRowHeight(title, 40));

            writeNumberCell(row, 0, i + 1, isTop1 ? styles.topRankCenter : styles.cellCenter(oddRow));
            writeStringCell(row, 1, title, isTop1 ? styles.topRankText : styles.cellText(oddRow));
            double revenue = item.getRevenue() != null ? item.getRevenue().doubleValue() : 0.0;
            writeNumberCell(row, 2, revenue, isTop1 ? styles.topRankCurrency : styles.cellCurrency(oddRow));
            writeNumberCell(row, 3, item.getPercentage() / 100.0, isTop1 ? styles.topRankPercent : styles.cellPercent(oddRow));
        }

        return rowIdx;
    }

    private static void writeTopTicketSection(
            XSSFSheet sheet,
            int startRow,
            List<TopTicketMovieItem> items,
            StylePalette styles
    ) {
        int rowIdx = writeMergedBanner(
                sheet, startRow, 3, 24f,
                "2. TOP 5 PHIM BÁN NHIỀU VÉ NHẤT",
                styles.sectionHeader);

        Row headerRow = sheet.createRow(rowIdx++);
        headerRow.setHeightInPoints(25f);
        writeStringCell(headerRow, 0, "Hạng", styles.tableHeader);
        writeStringCell(headerRow, 1, "Tên phim", styles.tableHeader);
        writeStringCell(headerRow, 2, "Số vé đã bán", styles.tableHeader);
        writeStringCell(headerRow, 3, "Tỷ lệ so với Top 1", styles.tableHeader);

        List<TopTicketMovieItem> safeItems = items != null ? items : Collections.emptyList();
        if (safeItems.isEmpty()) {
            writeEmptyRow(sheet, rowIdx, 3, "Chưa có dữ liệu vé bán ra trong kỳ.", styles.emptyRow);
            return;
        }

        for (int i = 0; i < safeItems.size(); i++) {
            TopTicketMovieItem item = safeItems.get(i);
            boolean isTop1 = i == 0;
            boolean oddRow = i % 2 == 1;
            Row row = sheet.createRow(rowIdx++);
            String title = item.getMovieTitle() != null ? item.getMovieTitle() : "";
            row.setHeightInPoints(estimateRowHeight(title, 40));

            writeNumberCell(row, 0, i + 1, isTop1 ? styles.topRankCenter : styles.cellCenter(oddRow));
            writeStringCell(row, 1, title, isTop1 ? styles.topRankText : styles.cellText(oddRow));
            writeNumberCell(row, 2, item.getTicketCount(), isTop1 ? styles.topRankInt : styles.cellInt(oddRow));
            writeNumberCell(row, 3, item.getPercentage() / 100.0, isTop1 ? styles.topRankPercent : styles.cellPercent(oddRow));
        }
    }

    private static void configureSheet(XSSFSheet sheet, int[] columnWidths) {
        sheet.setDisplayGridlines(true);
        for (int col = 0; col < columnWidths.length; col++) {
            sheet.setColumnWidth(col, columnWidths[col] * 256);
        }
        PrintSetup printSetup = sheet.getPrintSetup();
        printSetup.setPaperSize(PrintSetup.A4_PAPERSIZE);
        printSetup.setLandscape(true);
        sheet.setFitToPage(true);
        printSetup.setFitWidth((short) 1);
        printSetup.setFitHeight((short) 0);
    }

    private static int writeMergedBanner(
            XSSFSheet sheet,
            int rowIdx,
            int lastCol,
            float heightPt,
            String text,
            XSSFCellStyle style
    ) {
        Row row = sheet.createRow(rowIdx);
        row.setHeightInPoints(heightPt);
        writeMergedCell(sheet, row, 0, lastCol, text, style);
        return rowIdx + 1;
    }

    private static int writeMetadataRow(
            XSSFSheet sheet,
            int rowIdx,
            String leftText,
            String rightText,
            XSSFCellStyle style
    ) {
        Row row = sheet.createRow(rowIdx);
        row.setHeightInPoints(20f);
        writeMergedCell(sheet, row, 0, 2, leftText, style);
        writeMergedCell(sheet, row, 3, 5, rightText, style);
        return rowIdx + 1;
    }

    private static int writeBlankRow(XSSFSheet sheet, int rowIdx, float heightPt) {
        Row row = sheet.createRow(rowIdx);
        row.setHeightInPoints(heightPt);
        return rowIdx + 1;
    }

    private static int writeEmptyRow(
            XSSFSheet sheet,
            int rowIdx,
            int lastCol,
            String message,
            XSSFCellStyle style
    ) {
        Row row = sheet.createRow(rowIdx);
        row.setHeightInPoints(24f);
        writeMergedCell(sheet, row, 0, lastCol, message, style);
        return rowIdx + 1;
    }

    private static void writeGrowthCell(
            XSSFSheet sheet,
            Row row,
            int firstCol,
            int lastCol,
            Double rate,
            boolean oddRow,
            StylePalette styles
    ) {
        double value = rate != null ? rate : 0.0;
        String prefix = value > 0 ? "▲ +" : (value < 0 ? "▼ " : "• ");
        String label = prefix + String.format(Locale.ROOT, "%.1f%% so với kỳ trước", value);
        XSSFCellStyle style = styles.growthStyle(value >= 0, oddRow);
        writeMergedCell(sheet, row, firstCol, lastCol, label, style);
    }

    private static void writeMergedCell(
            XSSFSheet sheet,
            Row row,
            int firstCol,
            int lastCol,
            String value,
            XSSFCellStyle style
    ) {
        for (int col = firstCol; col <= lastCol; col++) {
            Cell cell = row.createCell(col);
            cell.setCellStyle(style);
            if (col == firstCol) {
                cell.setCellValue(value);
            }
        }
        sheet.addMergedRegion(new CellRangeAddress(row.getRowNum(), row.getRowNum(), firstCol, lastCol));
    }

    private static void writeStringCell(Row row, int col, String value, XSSFCellStyle style) {
        Cell cell = row.createCell(col);
        cell.setCellValue(value);
        cell.setCellStyle(style);
    }

    private static void writeNumberCell(Row row, int col, double value, XSSFCellStyle style) {
        Cell cell = row.createCell(col);
        cell.setCellValue(value);
        cell.setCellStyle(style);
    }

    private static void writeFormulaCell(Row row, int col, String formula, XSSFCellStyle style) {
        Cell cell = row.createCell(col);
        cell.setCellFormula(formula);
        cell.setCellStyle(style);
    }

    private static float estimateRowHeight(String text, int maxCharsPerLine) {
        if (text.isEmpty()) {
            return 22f;
        }
        int lines = Math.max(1, (int) Math.ceil((double) text.length() / maxCharsPerLine));
        return Math.max(22f, lines * 16f + 6f);
    }

    /**
     * Bảng màu và style tập trung (mỗi Workbook tạo 1 lần để tránh vượt giới hạn style của Excel).
     */
    private static final class StylePalette {

        private static final short NO_DATA_FORMAT = -1;

        private static final XSSFColor NAVY_DARK = rgb(30, 41, 59);
        private static final XSSFColor CINEMA_BLUE = rgb(15, 76, 129);
        private static final XSSFColor NAVY_ACCENT = rgb(30, 58, 138);
        private static final XSSFColor SOFT_INDIGO_BG = rgb(238, 242, 255);
        private static final XSSFColor INDIGO_TEXT = rgb(55, 48, 163);
        private static final XSSFColor SLATE_BG = rgb(248, 250, 252);
        private static final XSSFColor SUBHEADER_BG = rgb(226, 232, 240);
        private static final XSSFColor TOTAL_BG = rgb(219, 234, 254);
        private static final XSSFColor TOP1_BG = rgb(254, 243, 199);
        private static final XSSFColor TOP1_TEXT = rgb(146, 64, 14);
        private static final XSSFColor BORDER_GREY = rgb(203, 213, 225);
        private static final XSSFColor TEXT_DARK = rgb(15, 23, 42);
        private static final XSSFColor TEXT_MUTED = rgb(71, 85, 105);
        private static final XSSFColor GREEN_TEXT = rgb(21, 128, 61);
        private static final XSSFColor RED_TEXT = rgb(185, 28, 28);
        private static final XSSFColor WHITE = rgb(255, 255, 255);

        private final XSSFCellStyle titleBanner;
        private final XSSFCellStyle subtitleBanner;
        private final XSSFCellStyle metaCell;
        private final XSSFCellStyle sectionHeader;
        private final XSSFCellStyle subHeaderLeft;
        private final XSSFCellStyle subHeaderRight;
        private final XSSFCellStyle tableHeader;
        private final XSSFCellStyle emptyRow;

        private final XSSFCellStyle centerEven;
        private final XSSFCellStyle centerOdd;
        private final XSSFCellStyle textEven;
        private final XSSFCellStyle textOdd;
        private final XSSFCellStyle textBoldOdd;
        private final XSSFCellStyle mutedEven;
        private final XSSFCellStyle intEven;
        private final XSSFCellStyle intOdd;
        private final XSSFCellStyle currencyEven;
        private final XSSFCellStyle currencyOdd;
        private final XSSFCellStyle currencyBoldOdd;
        private final XSSFCellStyle percentEven;
        private final XSSFCellStyle percentOdd;
        private final XSSFCellStyle ticketBadgeOdd;

        private final XSSFCellStyle growthPositiveEven;
        private final XSSFCellStyle growthPositiveOdd;
        private final XSSFCellStyle growthNegativeEven;
        private final XSSFCellStyle growthNegativeOdd;

        private final XSSFCellStyle totalLabel;
        private final XSSFCellStyle totalInt;
        private final XSSFCellStyle totalCurrency;
        private final XSSFCellStyle totalPercent;

        private final XSSFCellStyle topRankCenter;
        private final XSSFCellStyle topRankText;
        private final XSSFCellStyle topRankInt;
        private final XSSFCellStyle topRankCurrency;
        private final XSSFCellStyle topRankPercent;

        StylePalette(XSSFWorkbook wb) {
            short intFormat = wb.createDataFormat().getFormat("#,##0");
            short currencyFormat = wb.createDataFormat().getFormat("#,##0 \"₫\"");
            short percentFormat = wb.createDataFormat().getFormat("0.0%");
            short ticketBadgeFormat = wb.createDataFormat().getFormat("#,##0 \"vé\"");

            XSSFFont titleFont = createFont(wb, 14, true, false, WHITE);
            XSSFFont subtitleFont = createFont(wb, 9, false, true, INDIGO_TEXT);
            XSSFFont sectionFont = createFont(wb, 11, true, false, WHITE);
            XSSFFont headerFont = createFont(wb, 10, true, false, WHITE);
            XSSFFont subHeaderFont = createFont(wb, 10, true, false, TEXT_DARK);
            XSSFFont bodyFont = createFont(wb, 10, false, false, TEXT_DARK);
            XSSFFont bodyBoldFont = createFont(wb, 10, true, false, TEXT_DARK);
            XSSFFont mutedFont = createFont(wb, 9, true, false, TEXT_MUTED);
            XSSFFont mutedItalicFont = createFont(wb, 10, false, true, TEXT_MUTED);
            XSSFFont greenFont = createFont(wb, 10, true, false, GREEN_TEXT);
            XSSFFont redFont = createFont(wb, 10, true, false, RED_TEXT);
            XSSFFont totalFont = createFont(wb, 10, true, false, NAVY_ACCENT);
            XSSFFont top1Font = createFont(wb, 10, true, false, TOP1_TEXT);

            this.titleBanner = buildStyle(wb, titleFont, NAVY_DARK, HorizontalAlignment.CENTER, false, false, NO_DATA_FORMAT);
            this.subtitleBanner = buildStyle(wb, subtitleFont, SOFT_INDIGO_BG, HorizontalAlignment.CENTER, false, false, NO_DATA_FORMAT);
            this.metaCell = buildStyle(wb, bodyFont, SLATE_BG, HorizontalAlignment.LEFT, false, true, NO_DATA_FORMAT);
            this.sectionHeader = buildStyle(wb, sectionFont, CINEMA_BLUE, HorizontalAlignment.LEFT, false, false, NO_DATA_FORMAT);
            this.sectionHeader.setIndention((short) 1);

            this.subHeaderLeft = buildStyle(wb, subHeaderFont, SUBHEADER_BG, HorizontalAlignment.LEFT, true, true, NO_DATA_FORMAT);
            this.subHeaderRight = buildStyle(wb, subHeaderFont, SUBHEADER_BG, HorizontalAlignment.RIGHT, true, true, NO_DATA_FORMAT);
            this.tableHeader = buildStyle(wb, headerFont, NAVY_DARK, HorizontalAlignment.CENTER, true, true, NO_DATA_FORMAT);
            this.emptyRow = buildStyle(wb, mutedItalicFont, WHITE, HorizontalAlignment.CENTER, true, true, NO_DATA_FORMAT);

            this.centerEven = buildStyle(wb, bodyFont, WHITE, HorizontalAlignment.CENTER, false, true, NO_DATA_FORMAT);
            this.centerOdd = buildStyle(wb, bodyFont, SLATE_BG, HorizontalAlignment.CENTER, false, true, NO_DATA_FORMAT);
            this.textEven = buildStyle(wb, bodyFont, WHITE, HorizontalAlignment.LEFT, true, true, NO_DATA_FORMAT);
            this.textOdd = buildStyle(wb, bodyFont, SLATE_BG, HorizontalAlignment.LEFT, true, true, NO_DATA_FORMAT);
            this.textBoldOdd = buildStyle(wb, bodyBoldFont, SLATE_BG, HorizontalAlignment.LEFT, true, true, NO_DATA_FORMAT);
            this.mutedEven = buildStyle(wb, mutedFont, WHITE, HorizontalAlignment.LEFT, true, true, NO_DATA_FORMAT);

            this.intEven = buildStyle(wb, bodyFont, WHITE, HorizontalAlignment.RIGHT, false, true, intFormat);
            this.intOdd = buildStyle(wb, bodyFont, SLATE_BG, HorizontalAlignment.RIGHT, false, true, intFormat);
            this.currencyEven = buildStyle(wb, bodyFont, WHITE, HorizontalAlignment.RIGHT, false, true, currencyFormat);
            this.currencyOdd = buildStyle(wb, bodyFont, SLATE_BG, HorizontalAlignment.RIGHT, false, true, currencyFormat);
            this.currencyBoldOdd = buildStyle(wb, bodyBoldFont, SLATE_BG, HorizontalAlignment.RIGHT, false, true, currencyFormat);
            this.percentEven = buildStyle(wb, bodyFont, WHITE, HorizontalAlignment.RIGHT, false, true, percentFormat);
            this.percentOdd = buildStyle(wb, bodyFont, SLATE_BG, HorizontalAlignment.RIGHT, false, true, percentFormat);
            this.ticketBadgeOdd = buildStyle(wb, bodyBoldFont, SLATE_BG, HorizontalAlignment.RIGHT, false, true, ticketBadgeFormat);

            this.growthPositiveEven = buildStyle(wb, greenFont, WHITE, HorizontalAlignment.LEFT, true, true, NO_DATA_FORMAT);
            this.growthPositiveOdd = buildStyle(wb, greenFont, SLATE_BG, HorizontalAlignment.LEFT, true, true, NO_DATA_FORMAT);
            this.growthNegativeEven = buildStyle(wb, redFont, WHITE, HorizontalAlignment.LEFT, true, true, NO_DATA_FORMAT);
            this.growthNegativeOdd = buildStyle(wb, redFont, SLATE_BG, HorizontalAlignment.LEFT, true, true, NO_DATA_FORMAT);

            this.totalLabel = buildTotalStyle(wb, totalFont, HorizontalAlignment.CENTER, NO_DATA_FORMAT);
            this.totalInt = buildTotalStyle(wb, totalFont, HorizontalAlignment.RIGHT, intFormat);
            this.totalCurrency = buildTotalStyle(wb, totalFont, HorizontalAlignment.RIGHT, currencyFormat);
            this.totalPercent = buildTotalStyle(wb, totalFont, HorizontalAlignment.RIGHT, percentFormat);

            this.topRankCenter = buildStyle(wb, top1Font, TOP1_BG, HorizontalAlignment.CENTER, false, true, NO_DATA_FORMAT);
            this.topRankText = buildStyle(wb, top1Font, TOP1_BG, HorizontalAlignment.LEFT, true, true, NO_DATA_FORMAT);
            this.topRankInt = buildStyle(wb, top1Font, TOP1_BG, HorizontalAlignment.RIGHT, false, true, intFormat);
            this.topRankCurrency = buildStyle(wb, top1Font, TOP1_BG, HorizontalAlignment.RIGHT, false, true, currencyFormat);
            this.topRankPercent = buildStyle(wb, top1Font, TOP1_BG, HorizontalAlignment.RIGHT, false, true, percentFormat);
        }

        XSSFCellStyle cellCenter(boolean odd) {
            return odd ? centerOdd : centerEven;
        }

        XSSFCellStyle cellText(boolean odd) {
            return odd ? textOdd : textEven;
        }

        XSSFCellStyle cellTextBold() {
            return textBoldOdd;
        }

        XSSFCellStyle cellMuted() {
            return mutedEven;
        }

        XSSFCellStyle cellInt(boolean odd) {
            return odd ? intOdd : intEven;
        }

        XSSFCellStyle cellCurrency(boolean odd) {
            return odd ? currencyOdd : currencyEven;
        }

        XSSFCellStyle cellCurrencyBold() {
            return currencyBoldOdd;
        }

        XSSFCellStyle cellPercent(boolean odd) {
            return odd ? percentOdd : percentEven;
        }

        XSSFCellStyle cellTicketBadge() {
            return ticketBadgeOdd;
        }

        XSSFCellStyle growthStyle(boolean positive, boolean odd) {
            if (positive) {
                return odd ? growthPositiveOdd : growthPositiveEven;
            }
            return odd ? growthNegativeOdd : growthNegativeEven;
        }

        private static XSSFColor rgb(int r, int g, int b) {
            return new XSSFColor(new byte[]{(byte) r, (byte) g, (byte) b}, null);
        }

        private static XSSFFont createFont(
                XSSFWorkbook wb,
                int sizePt,
                boolean bold,
                boolean italic,
                XSSFColor color
        ) {
            XSSFFont font = wb.createFont();
            font.setFontName(FONT_FAMILY);
            font.setFontHeightInPoints((short) sizePt);
            font.setBold(bold);
            font.setItalic(italic);
            font.setColor(color);
            return font;
        }

        private static XSSFCellStyle buildStyle(
                XSSFWorkbook wb,
                XSSFFont font,
                XSSFColor bg,
                HorizontalAlignment align,
                boolean wrapText,
                boolean bordered,
                short dataFormat
        ) {
            XSSFCellStyle style = wb.createCellStyle();
            style.setFont(font);
            style.setFillForegroundColor(bg);
            style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            style.setAlignment(align);
            style.setVerticalAlignment(VerticalAlignment.CENTER);
            style.setWrapText(wrapText);
            if (bordered) {
                applyBorders(style, BorderStyle.THIN, BORDER_GREY);
            }
            if (dataFormat != NO_DATA_FORMAT) {
                style.setDataFormat(dataFormat);
            }
            return style;
        }

        private static XSSFCellStyle buildTotalStyle(
                XSSFWorkbook wb,
                XSSFFont font,
                HorizontalAlignment align,
                short dataFormat
        ) {
            XSSFCellStyle style = buildStyle(wb, font, TOTAL_BG, align, false, true, dataFormat);
            style.setBorderTop(BorderStyle.MEDIUM);
            style.setTopBorderColor(NAVY_ACCENT);
            return style;
        }

        private static void applyBorders(XSSFCellStyle style, BorderStyle borderStyle, XSSFColor color) {
            style.setBorderTop(borderStyle);
            style.setBorderBottom(borderStyle);
            style.setBorderLeft(borderStyle);
            style.setBorderRight(borderStyle);
            style.setTopBorderColor(color);
            style.setBottomBorderColor(color);
            style.setLeftBorderColor(color);
            style.setRightBorderColor(color);
        }
    }
}
