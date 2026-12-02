package com.cgdn.cinema.modules.user;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class V6MigrationIntegrationTest {

    @Test
    void v6Migration_sanitizesLegacyBlankAndDuplicateCccdWithoutDestroyingUsersOrNineDigitCustomerCccd() {
        DriverManagerDataSource dataSource = new DriverManagerDataSource(
                "jdbc:h2:mem:v6_legacy_migration_test;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE;DB_CLOSE_DELAY=-1",
                "sa",
                "");
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);

        Flyway preV6 = Flyway.configure()
                .dataSource(dataSource)
                .locations("classpath:db/migration")
                .target("5")
                .load();
        preV6.migrate();

        jdbc.update(
                "INSERT INTO rap (id, ten_rap, thanh_pho, dia_chi, so_dien_thoai, gio_mo_cua, gio_dong_cua, hinh_anh_url, trang_thai) "
                        + "VALUES (1, 'Legacy Cinema', 'Da Nang', '123 Street', '0236000000', '08:00:00', '23:00:00', 'https://example.test/c.jpg', 1)");
        jdbc.update(
                "INSERT INTO nguoi_dung (id, tai_khoan, ho_ten, email, cccd, vai_tro, rap_id, google_id, avatar_url, trang_thai) VALUES "
                        + "(1, 'cust_blank1', 'Blank 1', 'b1@test.vn', '', 'KHACH_HANG', NULL, NULL, NULL, 1), "
                        + "(2, 'cust_blank2', 'Blank 2', 'b2@test.vn', '   ', 'KHACH_HANG', NULL, NULL, NULL, 1), "
                        + "(3, 'cust_dup', 'Dup Customer', 'dup1@test.vn', '048099111222', 'KHACH_HANG', NULL, NULL, NULL, 1), "
                        + "(4, 'staff_dup', 'Dup Staff', 'dup2@test.vn', '048099111222', 'NHAN_VIEN', 1, NULL, NULL, 1), "
                        + "(5, 'cust_9digit', 'Nine Digit', 'nine@test.vn', '123456789', 'KHACH_HANG', NULL, 'g-sub-5', 'https://lh3.googleusercontent.com/pic.jpg', 1)");

        Flyway full = Flyway.configure()
                .dataSource(dataSource)
                .locations("classpath:db/migration")
                .load();
        full.migrate();

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM nguoi_dung", Integer.class)).isEqualTo(5);
        assertThat(jdbc.queryForObject("SELECT cccd FROM nguoi_dung WHERE id = 1", String.class)).isNull();
        assertThat(jdbc.queryForObject("SELECT cccd FROM nguoi_dung WHERE id = 2", String.class)).isNull();
        assertThat(jdbc.queryForObject("SELECT cccd FROM nguoi_dung WHERE id = 3", String.class)).isNull();
        assertThat(jdbc.queryForObject("SELECT cccd FROM nguoi_dung WHERE id = 4", String.class)).isEqualTo("048099111222");
        assertThat(jdbc.queryForObject("SELECT cccd FROM nguoi_dung WHERE id = 5", String.class)).isEqualTo("123456789");
        assertThat(jdbc.queryForObject("SELECT avatar_source FROM nguoi_dung WHERE id = 5", String.class))
                .isEqualTo("GOOGLE");

        assertThatThrownBy(() -> jdbc.update(
                "INSERT INTO nguoi_dung (tai_khoan, ho_ten, email, cccd, vai_tro) VALUES ('dup_new', 'X', 'x@test.vn', '048099111222', 'KHACH_HANG')"))
                .hasMessageContaining("uq_nguoi_dung_cccd");
    }
}
