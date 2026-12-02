package com.cgdn.cinema.modules.employee.repository;

import com.cgdn.cinema.modules.employee.dto.request.EmployeeTab;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.util.StringUtils;

/** Builds the shared native SQL predicates used by list, counts, detail and export queries. */
public final class EmployeeSpecification {

    private static final String HAS_SALES =
            "EXISTS (SELECT 1 FROM dat_ve dv WHERE dv.nhan_vien_id = u.id)";
    private static final String EMPLOYEE_SCOPE =
            "(u.vai_tro = 'NHAN_VIEN' OR u.token_version > 0 OR " + HAS_SALES + ")";
    private static final String RESIGNED_EMPLOYEE =
            "u.vai_tro = 'KHACH_HANG' AND u.trang_thai = 1 AND (u.token_version > 0 OR " + HAS_SALES + ")";
    private EmployeeSpecification() {
    }

    public static Filter forTab(EmployeeTab tab, String keyword) {
        String statusPredicate = switch (tab) {
            case WORKING -> "u.vai_tro = 'NHAN_VIEN' AND u.trang_thai = 1";
            case RESIGNED -> RESIGNED_EMPLOYEE;
            case DISABLED -> EMPLOYEE_SCOPE + " AND u.trang_thai = 2";
            case ALL -> "((u.vai_tro = 'NHAN_VIEN' AND u.trang_thai = 1) OR "
                    + "(" + RESIGNED_EMPLOYEE + ") OR "
                    + "(" + EMPLOYEE_SCOPE + " AND u.trang_thai = 2))";
        };

        MapSqlParameterSource parameters = new MapSqlParameterSource();
        StringBuilder where = new StringBuilder(statusPredicate);
        if (StringUtils.hasText(keyword)) {
            String cleanKeyword = keyword.strip().toLowerCase();
            String escaped = cleanKeyword.replace("!", "!!").replace("%", "!%").replace("_", "!_");
            where.append(" AND (LOWER(u.ho_ten) LIKE :keyword ESCAPE '!' ")
                    .append("OR LOWER(u.tai_khoan) LIKE :keyword ESCAPE '!' ")
                    .append("OR LOWER(u.email) LIKE :keyword ESCAPE '!' ")
                    .append("OR LOWER(u.so_dien_thoai) LIKE :keyword ESCAPE '!' ")
                    .append("OR CAST(u.id AS CHAR) LIKE :keyword ESCAPE '!'");
            parameters.addValue("keyword", "%" + escaped + "%");

            Long employeeCodeId = parseEmployeeCodeId(keyword.strip());
            if (employeeCodeId != null) {
                parameters.addValue("employeeCodeId", employeeCodeId);
                where.append(" OR u.id = :employeeCodeId");
            }
            where.append(")");
        }
        return new Filter(where.toString(), parameters);
    }

    private static Long parseEmployeeCodeId(String value) {
        if (value.length() < 3 || !value.regionMatches(true, 0, "NV", 0, 2)) {
            return null;
        }
        int digitStart = 2;
        while (digitStart < value.length() && value.charAt(digitStart) == '0') {
            digitStart++;
        }
        if (digitStart == value.length()) {
            return 0L;
        }
        for (int index = digitStart; index < value.length(); index++) {
            char character = value.charAt(index);
            if (character < '0' || character > '9') {
                return null;
            }
        }
        try {
            return Long.parseLong(value.substring(digitStart));
        } catch (NumberFormatException ignored) {
            return null;
        }
    }

    public record Filter(String whereClause, MapSqlParameterSource parameters) {
    }
}
