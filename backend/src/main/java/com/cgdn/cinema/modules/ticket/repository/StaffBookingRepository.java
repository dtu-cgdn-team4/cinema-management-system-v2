package com.cgdn.cinema.modules.ticket.repository;

import com.cgdn.cinema.modules.ticket.dto.response.AdminReprintListResponse.AdminReprintItem;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.Counts;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.Detail;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.PaymentItem;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.PickupStatusFilter;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.ReprintSummaryCounts;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.SeatItem;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.Summary;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.Assert;

/**
 * Truy vấn và cập nhật nhận vé cho nhân viên rạp / quản trị viên bằng NamedParameterJdbcTemplate.
 */
@Repository
public class StaffBookingRepository {

    private static final String PAID_STATUS = "DA_THANH_TOAN";

    private static final String SUMMARY_COLUMNS = """
            b.id as booking_id, b.ma_dat_ve as booking_code, b.kenh as channel,
            coalesce(b.ten_nguoi_nhan, customer.ho_ten) as customer_name,
            coalesce(b.sdt_nguoi_nhan, customer.so_dien_thoai) as customer_phone,
            movie.id as movie_id, movie.ten_phim as movie_title,
            showtime.id as showtime_id, showtime.bat_dau as starts_at,
            showtime.ket_thuc as ends_at,
            room.id as room_id, room.ten_phong as room_name,
            cinema.id as cinema_id, cinema.ten_rap as cinema_name,
            cinema.dia_chi as cinema_address,
            b.thanh_tien as total_amount, b.thanh_toan_luc as paid_at,
            b.nhan_ve_luc as collected_at, b.so_lan_in_ve as print_count
            """;

    private static final String BASE_FROM = """
            from dat_ve b
            join suat_chieu showtime on showtime.id = b.suat_chieu_id
            join phim movie on movie.id = showtime.phim_id
            join phong_chieu room on room.id = showtime.phong_chieu_id
            join rap cinema on cinema.id = room.rap_id
            left join nguoi_dung customer on customer.id = b.nguoi_dung_id
            where b.trang_thai_dat_ve = :paidStatus
            """;

    private static final String PAGINATION = """
            order by b.ngay_tao desc, b.id desc
            limit :limit offset :offset
            """;

    private static final String COUNT_BADGES = """
            select count(*) as all_count,
                   coalesce(sum(case when b.nhan_ve_luc is null and showtime.ket_thuc >= :now then 1 else 0 end), 0) as pending_count,
                   coalesce(sum(case when b.nhan_ve_luc is not null then 1 else 0 end), 0) as collected_count,
                   coalesce(sum(case when b.nhan_ve_luc is null and showtime.ket_thuc < :now then 1 else 0 end), 0) as expired_count,
                   coalesce(sum(case when showtime.bat_dau >= :dayStart and showtime.bat_dau < :dayEnd then 1 else 0 end), 0) as today_count
            """ + BASE_FROM;

    private static final String FIND_SEATS_BY_BOOKING_IDS = """
            select gsc.dat_ve_id as booking_id, seat.ten_hang as row_name, seat.so_ghe as seat_number
            from ghe_suat_chieu gsc
            join ghe seat on seat.id = gsc.ghe_id
            where gsc.dat_ve_id in (:bookingIds)
            order by gsc.dat_ve_id, seat.ten_hang, seat.so_ghe, seat.id
            """;

    private static final String FIND_DETAIL_SEATS = """
            select gsc.id as showtime_seat_id, seat.id as seat_id,
                   seat.ten_hang as row_name, seat.so_ghe as seat_number,
                   seat.loai_ghe as seat_type, gsc.gia as seat_price,
                   gsc.soat_ve_luc as checked_in_at,
                   coalesce(checker.ho_ten, checker.tai_khoan) as checked_in_by_name
            from ghe_suat_chieu gsc
            join ghe seat on seat.id = gsc.ghe_id
            left join nguoi_dung checker on checker.id = gsc.soat_ve_boi_id
            where gsc.dat_ve_id = :bookingId
            order by seat.ten_hang, seat.so_ghe, seat.id
            """;

    private static final String FIND_PAYMENTS = """
            select payment.phuong_thuc, payment.so_tien, payment.ma_giao_dich,
                   payment.trang_thai_thanh_toan, payment.thoi_diem
            from thanh_toan payment
            where payment.dat_ve_id = :bookingId
            order by payment.thoi_diem, payment.id
            """;

    private static final String MARK_COLLECTED = """
            update dat_ve
            set nhan_ve_luc = :now, ngay_cap_nhat = :now
            where id = :bookingId
              and trang_thai_dat_ve = :paidStatus
              and nhan_ve_luc is null
            """;

    private static final String MARK_FIRST_PRINT = """
            update dat_ve
            set so_lan_in_ve = 1, ngay_cap_nhat = :now
            where id = :bookingId
              and trang_thai_dat_ve = :paidStatus
              and so_lan_in_ve = 0
            """;

    private static final String INCREMENT_PRINT_COUNT = """
            update dat_ve
            set so_lan_in_ve = so_lan_in_ve + 1, ngay_cap_nhat = :now
            where id = :bookingId
              and trang_thai_dat_ve = :paidStatus
              and so_lan_in_ve >= 1
            """;

    private static final String CHECKIN_SEAT = """
            update ghe_suat_chieu
            set soat_ve_luc = :now, soat_ve_boi_id = :staffId, ngay_cap_nhat = :now
            where id = :showtimeSeatId
              and dat_ve_id = :bookingId
              and soat_ve_luc is null
            """;

    private static final String REPRINT_LOG_COLUMNS = """
            r.id as reprint_id, r.dat_ve_id as booking_id, b.ma_dat_ve as booking_code,
            movie.ten_phim as movie_title, showtime.bat_dau as showtime_starts_at,
            room.ten_phong as room_name, cinema.id as cinema_id, cinema.ten_rap as cinema_name,
            coalesce(b.ten_nguoi_nhan, customer.ho_ten) as customer_name,
            coalesce(b.sdt_nguoi_nhan, customer.so_dien_thoai) as customer_phone,
            coalesce(b.email_nguoi_nhan, customer.email) as customer_email,
            r.nhan_vien_id as staff_id, staff.tai_khoan as staff_username,
            coalesce(staff.ho_ten, staff.tai_khoan) as staff_full_name,
            r.lan_in_lai as reprint_number, r.ma_ly_do as reason_code,
            r.ly_do_chi_tiet as reason_detail, r.thoi_diem_in_lai as reprinted_at,
            r.canh_bao_bat_thuong as abnormal_alert, r.loai_canh_bao as alert_type,
            r.da_xac_minh as verified,
            coalesce(verifier.ho_ten, verifier.tai_khoan) as verified_by_name,
            r.xac_minh_luc as verified_at, r.ghi_chu_xac_minh as verify_note
            """;

    private static final String REPRINT_LOG_FROM = """
            from lich_su_in_lai_ve r
            join dat_ve b on b.id = r.dat_ve_id
            join suat_chieu showtime on showtime.id = b.suat_chieu_id
            join phim movie on movie.id = showtime.phim_id
            join phong_chieu room on room.id = showtime.phong_chieu_id
            join rap cinema on cinema.id = r.rap_id
            join nguoi_dung staff on staff.id = r.nhan_vien_id
            left join nguoi_dung customer on customer.id = b.nguoi_dung_id
            left join nguoi_dung verifier on verifier.id = r.xac_minh_boi_id
            where 1 = 1
            """;

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public StaffBookingRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional(readOnly = true)
    public Page<Summary> findBookings(
            Long cinemaId,
            String keyword,
            PickupStatusFilter status,
            LocalDateTime now,
            int pageNumber,
            int pageSize) {
        return findBookings(cinemaId, keyword, status, now, null, null, pageNumber, pageSize);
    }

    @Transactional(readOnly = true)
    public Page<Summary> findBookings(
            Long cinemaId,
            String keyword,
            PickupStatusFilter status,
            LocalDateTime now,
            LocalDate paidDate,
            LocalDate showtimeDate,
            int pageNumber,
            int pageSize) {
        Assert.notNull(status, "status must not be null");
        Assert.notNull(now, "now must not be null");

        MapSqlParameterSource params = baseParameters(cinemaId);
        StringBuilder filterSql = new StringBuilder();
        appendCinemaFilter(filterSql, cinemaId);
        appendKeywordFilter(filterSql, params, keyword);
        appendStatusFilter(filterSql, params, status, now);
        appendDateFilters(filterSql, params, paidDate, showtimeDate);

        PageRequest pageable = PageRequest.of(pageNumber, pageSize,
                Sort.by(Sort.Direction.DESC, "createdAt", "id"));
        Long totalObj = jdbcTemplate.queryForObject(
                "select count(*) " + BASE_FROM + filterSql, params, Long.class);
        long total = totalObj != null ? totalObj : 0L;
        if (total == 0 || pageable.getOffset() >= total) {
            return new PageImpl<>(List.of(), pageable, total);
        }

        params.addValue("limit", pageable.getPageSize())
                .addValue("offset", pageable.getOffset());
        List<Summary> rows = jdbcTemplate.query(
                "select " + SUMMARY_COLUMNS + BASE_FROM + filterSql + PAGINATION,
                params,
                (rs, rowNum) -> readSummary(rs));

        Map<Long, List<String>> seatsByBooking = loadSeatCodes(
                rows.stream().map(Summary::id).toList());
        List<Summary> enriched = rows.stream()
                .map(s -> s.withSeats(seatsByBooking.getOrDefault(s.id(), List.of())))
                .toList();
        return new PageImpl<>(enriched, pageable, total);
    }

    private void appendDateFilters(
            StringBuilder sql,
            MapSqlParameterSource params,
            LocalDate paidDate,
            LocalDate showtimeDate) {
        if (paidDate != null) {
            params.addValue("paidDateStart", paidDate.atStartOfDay())
                    .addValue("paidDateEnd", paidDate.plusDays(1).atStartOfDay());
            sql.append(" and b.thanh_toan_luc >= :paidDateStart and b.thanh_toan_luc < :paidDateEnd\n");
        }
        if (showtimeDate != null) {
            params.addValue("showtimeDateStart", showtimeDate.atStartOfDay())
                    .addValue("showtimeDateEnd", showtimeDate.plusDays(1).atStartOfDay());
            sql.append(" and showtime.bat_dau >= :showtimeDateStart and showtime.bat_dau < :showtimeDateEnd\n");
        }
    }

    @Transactional(readOnly = true)
    public Counts countBookings(Long cinemaId, LocalDateTime now) {
        Assert.notNull(now, "now must not be null");
        MapSqlParameterSource params = baseParameters(cinemaId);
        LocalDateTime dayStart = now.toLocalDate().atStartOfDay();
        params.addValue("now", now)
                .addValue("dayStart", dayStart)
                .addValue("dayEnd", dayStart.plusDays(1));

        StringBuilder sql = new StringBuilder(COUNT_BADGES);
        appendCinemaFilter(sql, cinemaId);

        Counts result = jdbcTemplate.queryForObject(sql.toString(), params, (rs, rowNum) ->
                new Counts(
                        rs.getLong("all_count"),
                        rs.getLong("pending_count"),
                        rs.getLong("collected_count"),
                        rs.getLong("expired_count"),
                        rs.getLong("today_count")));
        return result != null ? result : new Counts(0, 0, 0, 0, 0);
    }

    @Transactional(readOnly = true)
    public Optional<Detail> findDetailByCode(String bookingCode, Long cinemaId) {
        Assert.hasText(bookingCode, "bookingCode must not be blank");
        MapSqlParameterSource params = baseParameters(cinemaId)
                .addValue("bookingCode", bookingCode.trim());
        StringBuilder sql = new StringBuilder("select ")
                .append(SUMMARY_COLUMNS)
                .append(", coalesce(b.email_nguoi_nhan, customer.email) as customer_email, ")
                .append("b.tong_tien as subtotal, b.tien_giam as discount_amount ")
                .append(BASE_FROM)
                .append(" and lower(b.ma_dat_ve) = lower(:bookingCode)\n");
        appendCinemaFilter(sql, cinemaId);

        Optional<DetailHeader> header = jdbcTemplate.query(sql.toString(), params, (rs, rowNum) ->
                new DetailHeader(
                        readSummary(rs),
                        rs.getString("customer_email"),
                        rs.getBigDecimal("subtotal"),
                        rs.getBigDecimal("discount_amount")))
                .stream().findFirst();

        return header.map(h -> {
            MapSqlParameterSource idParam = new MapSqlParameterSource("bookingId", h.summary().id());
            List<SeatItem> seats = jdbcTemplate.query(FIND_DETAIL_SEATS, idParam, (rs, rowNum) -> {
                String rowName = rs.getString("row_name");
                int seatNumber = rs.getInt("seat_number");
                return new SeatItem(
                        rs.getLong("showtime_seat_id"),
                        rs.getLong("seat_id"),
                        rowName,
                        seatNumber,
                        rowName + seatNumber,
                        rs.getString("seat_type"),
                        rs.getBigDecimal("seat_price"),
                        rs.getObject("checked_in_at", LocalDateTime.class),
                        rs.getString("checked_in_by_name"));
            });
            List<PaymentItem> payments = jdbcTemplate.query(FIND_PAYMENTS, idParam, (rs, rowNum) ->
                    new PaymentItem(
                            rs.getString("phuong_thuc"),
                            rs.getBigDecimal("so_tien"),
                            rs.getString("ma_giao_dich"),
                            rs.getString("trang_thai_thanh_toan"),
                            rs.getObject("thoi_diem", LocalDateTime.class)));
            Summary withSeats = h.summary().withSeats(seats.stream().map(SeatItem::seatCode).toList());
            return new Detail(withSeats, h.customerEmail(), h.subtotal(), h.discountAmount(),
                    seats, payments);
        });
    }

    /** Cập nhật nguyên tử nhan_ve_luc khi đơn chưa nhận để chặn nhận trùng. */
    public int markCollectedAtomically(long bookingId, LocalDateTime now) {
        Assert.notNull(now, "now must not be null");
        MapSqlParameterSource params = new MapSqlParameterSource("bookingId", bookingId)
                .addValue("paidStatus", PAID_STATUS)
                .addValue("now", now);
        return jdbcTemplate.update(MARK_COLLECTED, params);
    }

    /** Đánh dấu nguyên tử lần in vé đầu tiên (so_lan_in_ve: 0 -> 1). */
    public int markFirstPrintAtomically(long bookingId, LocalDateTime now) {
        Assert.notNull(now, "now must not be null");
        MapSqlParameterSource params = new MapSqlParameterSource("bookingId", bookingId)
                .addValue("paidStatus", PAID_STATUS)
                .addValue("now", now);
        return jdbcTemplate.update(MARK_FIRST_PRINT, params);
    }

    /** Tăng nguyên tử số lần in vé khi đã in lần đầu trở lên. */
    public int incrementPrintCountAtomically(long bookingId, LocalDateTime now) {
        Assert.notNull(now, "now must not be null");
        MapSqlParameterSource params = new MapSqlParameterSource("bookingId", bookingId)
                .addValue("paidStatus", PAID_STATUS)
                .addValue("now", now);
        return jdbcTemplate.update(INCREMENT_PRINT_COUNT, params);
    }

    /** Lấy giá trị so_lan_in_ve hiện tại của đơn vé. */
    public int findPrintCount(long bookingId) {
        Integer count = jdbcTemplate.queryForObject(
                "select so_lan_in_ve from dat_ve where id = :bookingId",
                new MapSqlParameterSource("bookingId", bookingId),
                Integer.class);
        return count != null ? count : 0;
    }

    /** Đếm số lần một nhân viên đã thực hiện in lại vé trong ngày. */
    public long countStaffReprintsInDay(
            long staffId, LocalDateTime dayStart, LocalDateTime dayEnd) {
        Long count = jdbcTemplate.queryForObject("""
                select count(*) from lich_su_in_lai_ve
                where nhan_vien_id = :staffId
                  and thoi_diem_in_lai >= :dayStart
                  and thoi_diem_in_lai < :dayEnd
                """,
                new MapSqlParameterSource("staffId", staffId)
                        .addValue("dayStart", dayStart)
                        .addValue("dayEnd", dayEnd),
                Long.class);
        return count != null ? count : 0L;
    }

    /** Ghi nhận một bản ghi lịch sử in lại vé mới vào CSDL. */
    public long insertReprintLog(
            long bookingId,
            long staffId,
            long cinemaId,
            int reprintNumber,
            String reasonCode,
            String reasonDetail,
            LocalDateTime reprintedAt,
            boolean abnormalAlert,
            String alertType) {
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("bookingId", bookingId)
                .addValue("staffId", staffId)
                .addValue("cinemaId", cinemaId)
                .addValue("reprintNumber", reprintNumber)
                .addValue("reasonCode", reasonCode)
                .addValue("reasonDetail", reasonDetail)
                .addValue("reprintedAt", reprintedAt)
                .addValue("abnormalAlert", abnormalAlert)
                .addValue("alertType", alertType);
        GeneratedKeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update("""
                insert into lich_su_in_lai_ve (
                    dat_ve_id, nhan_vien_id, rap_id, lan_in_lai, ma_ly_do,
                    ly_do_chi_tiet, thoi_diem_in_lai, canh_bao_bat_thuong, loai_canh_bao
                ) values (
                    :bookingId, :staffId, :cinemaId, :reprintNumber, :reasonCode,
                    :reasonDetail, :reprintedAt, :abnormalAlert, :alertType
                )
                """, params, keyHolder, new String[]{"id"});
        Number key = keyHolder.getKey();
        return key != null ? key.longValue() : 0L;
    }

    /** Đánh dấu nguyên tử một ghế trong đơn đã soát QR vào phòng chiếu (1 lần dùng). */
    public int checkInSeatAtomically(
            long showtimeSeatId, long bookingId, long staffId, LocalDateTime now) {
        Assert.notNull(now, "now must not be null");
        MapSqlParameterSource params = new MapSqlParameterSource("showtimeSeatId", showtimeSeatId)
                .addValue("bookingId", bookingId)
                .addValue("staffId", staffId)
                .addValue("now", now);
        return jdbcTemplate.update(CHECKIN_SEAT, params);
    }

    /** Lấy tên hiển thị của nhân viên/quản trị viên theo user ID. */
    @Transactional(readOnly = true)
    public Optional<String> findUserDisplayName(long userId) {
        return jdbcTemplate.query(
                "select coalesce(ho_ten, tai_khoan) as display_name from nguoi_dung where id = :id",
                new MapSqlParameterSource("id", userId),
                (rs, rowNum) -> rs.getString("display_name"))
                .stream()
                .findFirst();
    }

    /** Khóa dòng nhân viên trong transaction để đếm ngưỡng in lại trong ngày an toàn. */
    public void lockUserForReprint(long staffId) {
        jdbcTemplate.query(
                "select id from nguoi_dung where id = :staffId for update",
                new MapSqlParameterSource("staffId", staffId),
                (rs, rowNum) -> rs.getLong("id"));
    }

    /** Truy vấn phân trang lịch sử in lại vé kèm bộ lọc cho Admin. */
    @Transactional(readOnly = true)
    public Page<AdminReprintItem> findReprintLogs(
            Long cinemaId,
            Long staffId,
            Boolean onlyAlerts,
            Boolean verified,
            String keyword,
            int pageNumber,
            int pageSize) {
        MapSqlParameterSource params = new MapSqlParameterSource();
        StringBuilder filterSql = new StringBuilder();
        appendReprintFilters(filterSql, params, cinemaId, staffId, onlyAlerts, verified, keyword);

        PageRequest pageable = PageRequest.of(pageNumber, pageSize,
                Sort.by(Sort.Direction.DESC, "thoi_diem_in_lai", "id"));
        Long totalObj = jdbcTemplate.queryForObject(
                "select count(*) " + REPRINT_LOG_FROM + filterSql, params, Long.class);
        long total = totalObj != null ? totalObj : 0L;
        if (total == 0 || pageable.getOffset() >= total) {
            return new PageImpl<>(List.of(), pageable, total);
        }

        params.addValue("limit", pageable.getPageSize())
                .addValue("offset", pageable.getOffset());
        List<ReprintRow> rows = jdbcTemplate.query(
                "select " + REPRINT_LOG_COLUMNS + REPRINT_LOG_FROM + filterSql
                        + " order by r.thoi_diem_in_lai desc, r.id desc limit :limit offset :offset",
                params,
                (rs, rowNum) -> readReprintRow(rs));

        Map<Long, List<String>> seatsByBooking = loadSeatCodes(
                rows.stream().map(ReprintRow::bookingId).distinct().toList());
        List<AdminReprintItem> enriched = rows.stream()
                .map(row -> row.item().withSeats(
                        seatsByBooking.getOrDefault(row.bookingId(), List.of())))
                .toList();
        return new PageImpl<>(enriched, pageable, total);
    }

    /** Thống kê nhanh tổng lượt in lại, cảnh báo chưa xác minh và số nhân viên vượt ngưỡng. */
    @Transactional(readOnly = true)
    public ReprintSummaryCounts countReprintSummary(
            Long cinemaId,
            LocalDateTime dayStart,
            LocalDateTime dayEnd,
            int staffDailyThreshold) {
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("dayStart", dayStart)
                .addValue("dayEnd", dayEnd)
                .addValue("threshold", staffDailyThreshold);
        StringBuilder cinemaClause = new StringBuilder();
        if (cinemaId != null) {
            params.addValue("cinemaId", cinemaId);
            cinemaClause.append(" and rap_id = :cinemaId ");
        }

        long[] totals = jdbcTemplate.queryForObject("""
                select count(*) as total_reprints,
                       coalesce(sum(case
                           when canh_bao_bat_thuong = true and da_xac_minh = false then 1 else 0
                       end), 0) as unverified_alerts
                from lich_su_in_lai_ve
                where 1 = 1
                """ + cinemaClause,
                params,
                (rs, rowNum) -> new long[]{
                        rs.getLong("total_reprints"),
                        rs.getLong("unverified_alerts")
                });
        Long flaggedStaffToday = jdbcTemplate.queryForObject(
                "select count(*) from (select nhan_vien_id from lich_su_in_lai_ve"
                        + " where thoi_diem_in_lai >= :dayStart and thoi_diem_in_lai < :dayEnd"
                        + cinemaClause
                        + " group by nhan_vien_id having count(*) >= :threshold) flagged",
                params, Long.class);
        return new ReprintSummaryCounts(
                totals != null ? totals[0] : 0L,
                totals != null ? totals[1] : 0L,
                flaggedStaffToday != null ? flaggedStaffToday : 0L);
    }

    /** Tìm một bản ghi lịch sử in lại vé theo ID. */
    @Transactional(readOnly = true)
    public Optional<AdminReprintItem> findReprintLogById(long reprintId) {
        List<ReprintRow> rows = jdbcTemplate.query(
                "select " + REPRINT_LOG_COLUMNS + REPRINT_LOG_FROM + " and r.id = :reprintId",
                new MapSqlParameterSource("reprintId", reprintId),
                (rs, rowNum) -> readReprintRow(rs));
        if (rows.isEmpty()) {
            return Optional.empty();
        }
        ReprintRow row = rows.get(0);
        Map<Long, List<String>> seatsByBooking = loadSeatCodes(List.of(row.bookingId()));
        return Optional.of(row.item().withSeats(
                seatsByBooking.getOrDefault(row.bookingId(), List.of())));
    }

    /** Đánh dấu Admin đã xác minh cảnh báo in lại vé. */
    public int markReprintVerified(
            long reprintId, long adminId, LocalDateTime now, String note) {
        Assert.notNull(now, "now must not be null");
        return jdbcTemplate.update("""
                update lich_su_in_lai_ve
                set da_xac_minh = true,
                    xac_minh_boi_id = :adminId,
                    xac_minh_luc = :now,
                    ghi_chu_xac_minh = :note,
                    ngay_cap_nhat = :now
                where id = :reprintId
                """,
                new MapSqlParameterSource("reprintId", reprintId)
                        .addValue("adminId", adminId)
                        .addValue("now", now)
                        .addValue("note", note));
    }

    private void appendReprintFilters(
            StringBuilder sql,
            MapSqlParameterSource params,
            Long cinemaId,
            Long staffId,
            Boolean onlyAlerts,
            Boolean verified,
            String keyword) {
        if (cinemaId != null) {
            params.addValue("cinemaId", cinemaId);
            sql.append(" and r.rap_id = :cinemaId\n");
        }
        if (staffId != null) {
            params.addValue("staffId", staffId);
            sql.append(" and r.nhan_vien_id = :staffId\n");
        }
        if (Boolean.TRUE.equals(onlyAlerts)) {
            sql.append(" and r.canh_bao_bat_thuong = true\n");
        }
        if (verified != null) {
            params.addValue("verified", verified);
            sql.append(" and r.da_xac_minh = :verified\n");
        }
        if (keyword != null && !keyword.isBlank()) {
            String trimmed = keyword.trim();
            String compact = trimmed.replaceAll("[\\s\\-.]", "");
            params.addValue("reprintKw", "%" + escapeLike(trimmed) + "%");
            StringBuilder kwSql = new StringBuilder("""
                     and (
                         lower(b.ma_dat_ve) like lower(:reprintKw) escape '!'
                         or lower(coalesce(staff.ho_ten, '')) like lower(:reprintKw) escape '!'
                         or lower(staff.tai_khoan) like lower(:reprintKw) escape '!'
                    """);
            if (!compact.isEmpty()) {
                params.addValue("reprintPhoneKw", "%" + escapeLike(compact) + "%");
                kwSql.append("""
                         or replace(replace(replace(
                             coalesce(b.sdt_nguoi_nhan, customer.so_dien_thoai, ''),
                             ' ', ''), '-', ''), '.', '') like :reprintPhoneKw escape '!'
                        """);
            }
            kwSql.append(" )\n");
            sql.append(kwSql);
        }
    }

    private ReprintRow readReprintRow(ResultSet rs) throws SQLException {
        AdminReprintItem item = new AdminReprintItem(
                rs.getLong("reprint_id"),
                rs.getString("booking_code"),
                rs.getString("movie_title"),
                rs.getObject("showtime_starts_at", LocalDateTime.class),
                rs.getString("room_name"),
                rs.getLong("cinema_id"),
                rs.getString("cinema_name"),
                List.of(),
                rs.getString("customer_name"),
                rs.getString("customer_phone"),
                rs.getString("customer_email"),
                rs.getLong("staff_id"),
                rs.getString("staff_username"),
                rs.getString("staff_full_name"),
                rs.getInt("reprint_number"),
                rs.getString("reason_code"),
                rs.getString("reason_detail"),
                rs.getObject("reprinted_at", LocalDateTime.class),
                rs.getBoolean("abnormal_alert"),
                rs.getString("alert_type"),
                rs.getBoolean("verified"),
                rs.getString("verified_by_name"),
                rs.getObject("verified_at", LocalDateTime.class),
                rs.getString("verify_note"));
        return new ReprintRow(rs.getLong("booking_id"), item);
    }

    private record ReprintRow(long bookingId, AdminReprintItem item) {
    }

    private Map<Long, List<String>> loadSeatCodes(List<Long> bookingIds) {
        if (bookingIds.isEmpty()) {
            return Map.of();
        }
        Map<Long, List<String>> map = new LinkedHashMap<>();
        jdbcTemplate.query(
                FIND_SEATS_BY_BOOKING_IDS,
                new MapSqlParameterSource("bookingIds", bookingIds),
                rs -> {
                    long bookingId = rs.getLong("booking_id");
                    String code = rs.getString("row_name") + rs.getInt("seat_number");
                    map.computeIfAbsent(bookingId, ignored -> new ArrayList<>()).add(code);
                });
        return map;
    }

    private MapSqlParameterSource baseParameters(Long cinemaId) {
        MapSqlParameterSource params = new MapSqlParameterSource("paidStatus", PAID_STATUS);
        if (cinemaId != null) {
            params.addValue("cinemaId", cinemaId);
        }
        return params;
    }

    private void appendCinemaFilter(StringBuilder sql, Long cinemaId) {
        if (cinemaId != null) {
            sql.append(" and room.rap_id = :cinemaId\n");
        }
    }

    private void appendKeywordFilter(
            StringBuilder sql, MapSqlParameterSource params, String keyword) {
        if (keyword == null || keyword.isBlank()) {
            return;
        }
        String trimmed = keyword.trim();
        String compact = trimmed.replaceAll("[\\s\\-.]", "");
        params.addValue("keywordLike", "%" + escapeLike(trimmed) + "%");
        if (compact.isEmpty()) {
            sql.append(" and lower(b.ma_dat_ve) like lower(:keywordLike) escape '!'\n");
            return;
        }
        params.addValue("phoneLike", "%" + escapeLike(compact) + "%");
        sql.append("""
                 and (
                     lower(b.ma_dat_ve) like lower(:keywordLike) escape '!'
                     or replace(replace(replace(
                         coalesce(b.sdt_nguoi_nhan, customer.so_dien_thoai, ''),
                         ' ', ''), '-', ''), '.', '') like :phoneLike escape '!'
                 )
                """);
    }

    private String escapeLike(String value) {
        return value.replace("!", "!!").replace("%", "!%").replace("_", "!_");
    }

    private void appendStatusFilter(
            StringBuilder sql,
            MapSqlParameterSource params,
            PickupStatusFilter status,
            LocalDateTime now) {
        params.addValue("now", now);
        switch (status) {
            case ALL -> {
            }
            case PENDING -> sql.append(" and b.nhan_ve_luc is null and showtime.ket_thuc >= :now\n");
            case COLLECTED -> sql.append(" and b.nhan_ve_luc is not null\n");
            case EXPIRED -> sql.append(" and b.nhan_ve_luc is null and showtime.ket_thuc < :now\n");
        }
    }

    private Summary readSummary(ResultSet rs) throws SQLException {
        return new Summary(
                rs.getLong("booking_id"),
                rs.getString("booking_code"),
                rs.getString("channel"),
                rs.getString("customer_name"),
                rs.getString("customer_phone"),
                rs.getLong("movie_id"),
                rs.getString("movie_title"),
                rs.getLong("showtime_id"),
                rs.getObject("starts_at", LocalDateTime.class),
                rs.getObject("ends_at", LocalDateTime.class),
                rs.getLong("room_id"),
                rs.getString("room_name"),
                rs.getLong("cinema_id"),
                rs.getString("cinema_name"),
                rs.getString("cinema_address"),
                List.of(),
                rs.getBigDecimal("total_amount"),
                rs.getObject("paid_at", LocalDateTime.class),
                rs.getObject("collected_at", LocalDateTime.class),
                rs.getInt("print_count"));
    }

    private record DetailHeader(
            Summary summary,
            String customerEmail,
            java.math.BigDecimal subtotal,
            java.math.BigDecimal discountAmount) {
    }
}
