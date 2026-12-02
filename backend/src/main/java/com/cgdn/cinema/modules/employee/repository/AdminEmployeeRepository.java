package com.cgdn.cinema.modules.employee.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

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

    public Page<EmployeeListRow> findPage(String keyword, com.cgdn.cinema.modules.employee.dto.request.EmployeeTab tab,
                                          Pageable pageable) {
        EmployeeSpecification.Filter filter = EmployeeSpecification.forTab(tab, keyword);
        String sql = "SELECT " + USER_COLUMNS + USER_FROM + "WHERE " + filter.whereClause()
                + " ORDER BY u.id DESC LIMIT :limit OFFSET :offset";
        MapSqlParameterSource parameters = filter.parameters()
                .addValue("limit", pageable.getPageSize()).addValue("offset", pageable.getOffset());
        var rows = jdbcTemplate.query(sql, parameters, (resultSet, rowNum) -> new EmployeeListRow(
                resultSet.getLong("id"), resultSet.getString("avatar_url"),
                resultSet.getString("ho_ten"), resultSet.getString("tai_khoan"),
                resultSet.getString("email"), resultSet.getString("so_dien_thoai"),
                resultSet.getString("vai_tro"), resultSet.getInt("trang_thai"),
                resultSet.getBoolean("bi_khoa")));
        return new PageImpl<>(rows, pageable, count(keyword, tab));
    }

    public long count(String keyword, com.cgdn.cinema.modules.employee.dto.request.EmployeeTab tab) {
        EmployeeSpecification.Filter filter = EmployeeSpecification.forTab(tab, keyword);
        Long count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*)" + USER_FROM + "WHERE " + filter.whereClause(),
                filter.parameters(), Long.class);
        return count == null ? 0L : count;
    }
}
