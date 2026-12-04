package com.cgdn.cinema.modules.employee.repository;

import com.cgdn.cinema.modules.employee.dto.request.EmployeeTab;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public class AdminEmployeeRepository {

    private static final String USER_COLUMNS = """
            u.id, u.avatar_url, u.ho_ten, u.tai_khoan, u.email, u.so_dien_thoai,
            u.vai_tro, u.trang_thai, u.bi_khoa
            """;
    private static final String USER_FROM = " FROM nguoi_dung u ";

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public AdminEmployeeRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public Page<EmployeeListRow> findPage(String keyword, EmployeeTab tab, Pageable pageable) {
        EmployeeSpecification.Filter filter = EmployeeSpecification.forTab(tab, keyword);
        String sql = "SELECT " + USER_COLUMNS + USER_FROM + "WHERE " + filter.whereClause()
                + " ORDER BY u.id DESC LIMIT :limit OFFSET :offset";
        MapSqlParameterSource parameters = withPaging(filter.parameters(), pageable);
        List<EmployeeListRow> rows = jdbcTemplate.query(sql, parameters, this::mapListRow);
        long total = count(keyword, tab);
        return new PageImpl<>(rows, pageable, total);
    }

    public List<EmployeeListRow> findForExport(String keyword, EmployeeTab tab) {
        EmployeeSpecification.Filter filter = EmployeeSpecification.forTab(tab, keyword);
        String sql = "SELECT " + USER_COLUMNS + USER_FROM + "WHERE " + filter.whereClause()
                + " ORDER BY u.id DESC";
        return jdbcTemplate.query(sql, filter.parameters(), this::mapListRow);
    }

    public long count(String keyword, EmployeeTab tab) {
        EmployeeSpecification.Filter filter = EmployeeSpecification.forTab(tab, keyword);
        Long count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*)" + USER_FROM + "WHERE " + filter.whereClause(),
                filter.parameters(), Long.class);
        return count == null ? 0L : count;
    }

    public Optional<EmployeeDetailRow> findEmployeeDetail(Long id) {
        String sql = """
                SELECT u.id, u.avatar_url, u.ho_ten, u.tai_khoan, u.email, u.so_dien_thoai,
                       u.ngay_sinh, u.gioi_tinh, u.cccd, u.dia_chi, u.rap_id,
                       c.ten_rap, u.diem_tich_luy, u.vai_tro, u.trang_thai, u.bi_khoa,
                       u.ngay_tao, u.ngay_cap_nhat
                FROM nguoi_dung u
                LEFT JOIN rap c ON c.id = u.rap_id
                WHERE u.id = :id
                  AND (u.vai_tro = 'NHAN_VIEN' OR EXISTS
                       (SELECT 1 FROM dat_ve dv WHERE dv.nhan_vien_id = u.id))
                """;
        List<EmployeeDetailRow> rows = jdbcTemplate.query(sql,
                new MapSqlParameterSource("id", id), this::mapDetailRow);
        return rows.stream().findFirst();
    }

    public boolean lockUser(Long id) {
        try {
            jdbcTemplate.queryForObject("SELECT id FROM nguoi_dung WHERE id = :id FOR UPDATE",
                    new MapSqlParameterSource("id", id), Long.class);
            return true;
        } catch (EmptyResultDataAccessException exception) {
            return false;
        }
    }

    public int revokeRefreshTokens(Long userId, LocalDateTime revokedAt) {
        return jdbcTemplate.update("""
                UPDATE auth_refresh_token
                SET revoked_at = :revokedAt
                WHERE user_id = :userId AND revoked_at IS NULL
                """, new MapSqlParameterSource()
                .addValue("revokedAt", revokedAt)
                .addValue("userId", userId));
    }

    private MapSqlParameterSource withPaging(
            MapSqlParameterSource parameters, Pageable pageable) {
        return parameters.addValue("limit", pageable.getPageSize())
                .addValue("offset", pageable.getOffset());
    }

    private EmployeeListRow mapListRow(ResultSet resultSet, int rowNum) throws SQLException {
        return new EmployeeListRow(
                resultSet.getLong("id"), resultSet.getString("avatar_url"),
                resultSet.getString("ho_ten"), resultSet.getString("tai_khoan"),
                resultSet.getString("email"), resultSet.getString("so_dien_thoai"),
                resultSet.getString("vai_tro"), resultSet.getInt("trang_thai"),
                resultSet.getBoolean("bi_khoa"));
    }

    private EmployeeDetailRow mapDetailRow(ResultSet resultSet, int rowNum) throws SQLException {
        long cinemaIdValue = resultSet.getLong("rap_id");
        Long cinemaId = resultSet.wasNull() ? null : cinemaIdValue;
        return new EmployeeDetailRow(
                resultSet.getLong("id"), resultSet.getString("avatar_url"),
                resultSet.getString("ho_ten"), resultSet.getString("tai_khoan"),
                resultSet.getString("email"), resultSet.getString("so_dien_thoai"),
                resultSet.getObject("ngay_sinh", LocalDate.class), resultSet.getString("gioi_tinh"),
                resultSet.getString("cccd"), resultSet.getString("dia_chi"), cinemaId,
                resultSet.getString("ten_rap"), resultSet.getInt("diem_tich_luy"),
                resultSet.getString("vai_tro"), resultSet.getInt("trang_thai"),
                resultSet.getBoolean("bi_khoa"), resultSet.getTimestamp("ngay_tao").toLocalDateTime(),
                resultSet.getTimestamp("ngay_cap_nhat").toLocalDateTime());
    }

    public record EmployeeDetailRow(
            Long id, String avatarUrl, String fullName, String username, String email,
            String phoneNumber, LocalDate dateOfBirth, String gender, String citizenId,
            String address, Long cinemaId, String cinemaName, Integer loyaltyPoints,
            String role, int accountStatus, boolean locked,
            LocalDateTime createdAt, LocalDateTime updatedAt) {
    }
}
