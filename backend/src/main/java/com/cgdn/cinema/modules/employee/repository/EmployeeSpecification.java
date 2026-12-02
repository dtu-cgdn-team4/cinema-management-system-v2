package com.cgdn.cinema.modules.employee.repository;

import com.cgdn.cinema.modules.employee.dto.request.EmployeeTab;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.util.StringUtils;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Builds SQL predicates for employee list filters and keyword search. */
public final class EmployeeSpecification {

    private static final String HAS_SALES =
            "EXISTS (SELECT 1 FROM dat_ve dv WHERE dv.nhan_vien_id = u.id)";
    private static final String EMPLOYEE_SCOPE = "(u.vai_tro = 'NHAN_VIEN' OR " + HAS_SALES + ")";
    private static final Pattern EMPLOYEE_CODE = Pattern.compile("(?i)^NV0*(\\d+)$");

    private EmployeeSpecification() {
    }

    public static Filter forTab(EmployeeTab tab, String keyword) {
        String statusPredicate = switch (tab) {
            case WORKING -> "u.vai_tro = 'NHAN_VIEN' AND u.trang_thai = 1";
            case RESIGNED -> "u.vai_tro = 'KHACH_HANG' AND u.trang_thai = 1 AND " + HAS_SALES;
            case DISABLED -> EMPLOYEE_SCOPE + " AND u.trang_thai = 2";
            case ALL -> "((u.vai_tro = 'NHAN_VIEN' AND u.trang_thai = 1) OR "
                    + "(u.vai_tro = 'KHACH_HANG' AND u.trang_thai = 1 AND " + HAS_SALES + ") OR "
                    + "(" + EMPLOYEE_SCOPE + " AND u.trang_thai = 2))";
        };

        MapSqlParameterSource parameters = new MapSqlParameterSource();
        StringBuilder where = new StringBuilder(statusPredicate);
        if (StringUtils.hasText(keyword)) {
            String escaped = keyword.strip().toLowerCase()
                    .replace("!", "!!").replace("%", "!%").replace("_", "!_");
            where.append(" AND (LOWER(u.ho_ten) LIKE :keyword ESCAPE '!' ")
                    .append("OR LOWER(u.tai_khoan) LIKE :keyword ESCAPE '!' ")
                    .append("OR LOWER(u.email) LIKE :keyword ESCAPE '!' ")
                    .append("OR LOWER(u.so_dien_thoai) LIKE :keyword ESCAPE '!' ")
                    .append("OR CAST(u.id AS CHAR) LIKE :keyword ESCAPE '!'");
            parameters.addValue("keyword", "%" + escaped + "%");

            Matcher codeMatcher = EMPLOYEE_CODE.matcher(keyword.strip());
            if (codeMatcher.matches()) {
                try {
                    parameters.addValue("employeeCodeId", Long.parseLong(codeMatcher.group(1)));
                    where.append(" OR u.id = :employeeCodeId");
                } catch (NumberFormatException ignored) {
                    // An oversized numeric code contributes no ID match.
                }
            }
            where.append(")");
        }
        return new Filter(where.toString(), parameters);
    }

    public record Filter(String whereClause, MapSqlParameterSource parameters) {
    }
}
