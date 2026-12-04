package com.cgdn.cinema.modules.employee.service;

import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.modules.employee.dto.request.EmployeeTab;
import com.cgdn.cinema.modules.employee.dto.response.EmployeeListItemResponse;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class AdminEmployeeExportService {

    private static final String[] HEADERS = {
            "ID", "M\u00e3 nh\u00e2n vi\u00ean", "H\u1ecd v\u00e0 t\u00ean", "T\u00ean t\u00e0i kho\u1ea3n", "Email",
            "S\u1ed1 \u0111i\u1ec7n tho\u1ea1i", "Tr\u1ea1ng th\u00e1i l\u00e0m vi\u1ec7c", "Tr\u1ea1ng th\u00e1i t\u00e0i kho\u1ea3n", "Vai tr\u00f2"
    };

    private final AdminEmployeeQueryService queryService;

    public AdminEmployeeExportService(AdminEmployeeQueryService queryService) {
        this.queryService = queryService;
    }

    public byte[] export(String keyword, EmployeeTab tab) {
        List<EmployeeListItemResponse> employees = queryService.getEmployeesForExport(keyword, tab);
        try (XSSFWorkbook workbook = new XSSFWorkbook(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Nh\u00e2n vi\u00ean");
            writeHeader(workbook, sheet);
            writeEmployees(sheet, employees);
            sheet.createFreezePane(0, 1);
            sheet.setAutoFilter(new CellRangeAddress(0, Math.max(0, employees.size()), 0, HEADERS.length - 1));
            for (int column = 0; column < HEADERS.length; column++) {
                sheet.autoSizeColumn(column);
            }
            workbook.write(output);
            return output.toByteArray();
        } catch (IOException exception) {
            throw new IllegalStateException("Kh\u00f4ng th\u1ec3 t\u1ea1o file Excel danh s\u00e1ch nh\u00e2n vi\u00ean.", exception);
        }
    }

    private void writeHeader(XSSFWorkbook workbook, Sheet sheet) {
        Font font = workbook.createFont();
        font.setBold(true);
        CellStyle style = workbook.createCellStyle();
        style.setFont(font);
        Row header = sheet.createRow(0);
        for (int column = 0; column < HEADERS.length; column++) {
            header.createCell(column).setCellValue(HEADERS[column]);
            header.getCell(column).setCellStyle(style);
        }
    }

    private void writeEmployees(Sheet sheet, List<EmployeeListItemResponse> employees) {
        for (int index = 0; index < employees.size(); index++) {
            EmployeeListItemResponse employee = employees.get(index);
            Row row = sheet.createRow(index + 1);
            row.createCell(0).setCellValue(employee.id());
            setText(row, 1, employee.maNhanVien());
            setText(row, 2, employee.hoTen());
            setText(row, 3, employee.tenTaiKhoan());
            setText(row, 4, employee.email());
            setText(row, 5, employee.soDienThoai());
            setText(row, 6, employmentStatusLabel(employee.trangThaiLamViec()));
            setText(row, 7, accountStatusLabel(
                    employee.trangThaiTaiKhoan().trangThai(), employee.trangThaiTaiKhoan().biKhoa()));
            setText(row, 8, roleLabel(employee.vaiTro()));
        }
    }

    private String employmentStatusLabel(String status) {
        return switch (status) {
            case "WORKING" -> "\u0110ang l\u00e0m vi\u1ec7c";
            case "RESIGNED" -> "\u0110\u00e3 ngh\u1ec9 vi\u1ec7c";
            case "DISABLED" -> "V\u00f4 hi\u1ec7u h\u00f3a";
            default -> status;
        };
    }

    private String accountStatusLabel(int status, boolean locked) {
        if (status != RecordStatus.ACTIVE.getCode()) {
            return "V\u00f4 hi\u1ec7u h\u00f3a";
        }
        return locked ? "B\u1ecb kh\u00f3a" : "\u0110ang ho\u1ea1t \u0111\u1ed9ng";
    }

    private String roleLabel(String role) {
        return switch (role) {
            case "STAFF" -> "Nh\u00e2n vi\u00ean";
            case "USER" -> "Kh\u00e1ch h\u00e0ng";
            case "ADMIN" -> "Qu\u1ea3n tr\u1ecb vi\u00ean";
            default -> role;
        };
    }

    private void setText(Row row, int column, String value) {
        row.createCell(column).setCellValue(value == null ? "" : value);
    }
}
