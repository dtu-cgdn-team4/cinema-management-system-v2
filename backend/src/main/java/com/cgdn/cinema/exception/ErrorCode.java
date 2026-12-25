package com.cgdn.cinema.exception;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

/** Message có %d thì truyền tham số qua BusinessException. */
@Getter
@RequiredArgsConstructor
public enum ErrorCode {
    INVALID_REQUEST(HttpStatus.BAD_REQUEST, "Dữ liệu không hợp lệ"),
    VALIDATION_ERROR(HttpStatus.BAD_REQUEST, "Dữ liệu đầu vào không hợp lệ"),
    NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy đường dẫn"),
    MOVIE_NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy phim đang chiếu"),
    GENRE_NOT_FOUND(HttpStatus.BAD_REQUEST, "Một hoặc nhiều thể loại phim không tồn tại"),
    USER_NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng"),
    EMPLOYEE_NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy nhân viên"),
    CINEMA_NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy rạp chiếu phim"),
    CINEMA_INACTIVE(HttpStatus.BAD_REQUEST, "Rạp chiếu phim hiện không hoạt động"),
    INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED, "Tài khoản hoặc mật khẩu không chính xác"),
    CURRENT_PASSWORD_INVALID(HttpStatus.BAD_REQUEST, "Mật khẩu hiện tại không chính xác"),
    UNAUTHORIZED(HttpStatus.UNAUTHORIZED, "Phiên đăng nhập không hợp lệ hoặc đã hết hạn"),
    ACCOUNT_LOCKED(HttpStatus.LOCKED, "Tài khoản đã bị khóa do đăng nhập sai quá số lần quy định"),
    ACCOUNT_DISABLED(HttpStatus.FORBIDDEN, "Tài khoản đã ngừng hoạt động"),
    FORBIDDEN(HttpStatus.FORBIDDEN, "Bạn không có quyền thực hiện thao tác này"),
    GOOGLE_AUTH_NOT_CONFIGURED(HttpStatus.SERVICE_UNAVAILABLE, "Đăng nhập Google chưa được cấu hình trên hệ thống"),
    INVALID_GOOGLE_TOKEN(HttpStatus.UNAUTHORIZED, "Google token không hợp lệ hoặc đã hết hạn"),
    INVALID_GOOGLE_STATE(HttpStatus.UNAUTHORIZED, "Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn"),
    GOOGLE_EMAIL_UNVERIFIED(HttpStatus.UNAUTHORIZED, "Email Google chưa được xác minh"),
    GOOGLE_ACCOUNT_MISMATCH(HttpStatus.CONFLICT, "Email này đã được liên kết với một tài khoản Google khác"),
    GOOGLE_LINK_NOT_ALLOWED(HttpStatus.FORBIDDEN, "Tài khoản nhân viên hoặc quản trị chưa liên kết Google không thể tự động liên kết qua email"),
    GOOGLE_PASSWORD_NOT_SET(HttpStatus.BAD_REQUEST, "Tài khoản này đăng nhập bằng Google và chưa thiết lập mật khẩu"),
    USERNAME_EXISTS(HttpStatus.CONFLICT, "Tên đăng nhập đã tồn tại."),
    EMAIL_EXISTS(HttpStatus.CONFLICT, "Email đã tồn tại."),
    PHONE_EXISTS(HttpStatus.CONFLICT, "Số điện thoại đã tồn tại."),
    CITIZEN_ID_EXISTS(HttpStatus.CONFLICT, "Số CCCD đã tồn tại."),
    EMPLOYEE_ALREADY_EXISTS(HttpStatus.CONFLICT, "Tài khoản này đã là nhân viên."),
    CANNOT_PROMOTE_ADMIN(HttpStatus.CONFLICT, "Không thể chuyển tài khoản quản trị viên thành nhân viên."),
    IMAGE_UPLOAD_FAILED(HttpStatus.BAD_GATEWAY, "Tải ảnh đại diện lên hệ thống thất bại, vui lòng thử lại."),
    INVALID_PHONE_VERIFICATION(HttpStatus.UNAUTHORIZED, "Xác minh số điện thoại không hợp lệ."),
    SHOWTIME_NOT_FOUND(HttpStatus.NOT_FOUND, "Suất chiếu không tồn tại hoặc đã bắt đầu"),
    ROOM_NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy phòng chiếu"),
    ROOM_INACTIVE(HttpStatus.BAD_REQUEST, "Phòng chiếu hiện không hoạt động"),
    ROOM_NAME_EXISTS(HttpStatus.CONFLICT, "Tên phòng chiếu đã tồn tại trong rạp này."),
    ROOM_SEAT_NOT_FOUND(HttpStatus.BAD_REQUEST, "Ghế không thuộc phòng chiếu này."),
    ROOM_CREATE_FORBIDDEN(HttpStatus.FORBIDDEN, "Bạn không có quyền thêm phòng chiếu."),
    ROOM_CREATE_FAILED(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể tạo phòng chiếu. Vui lòng thử lại."),
    SHOWTIME_CONFLICT(HttpStatus.CONFLICT, "Thời gian chiếu bị trùng với suất chiếu khác trong phòng này"),
    SEAT_QUANTITY_INVALID(HttpStatus.BAD_REQUEST, "Số lượng ghế phải từ 1 đến %d"),
    SEAT_COUNT_MISSING(HttpStatus.BAD_REQUEST, "Bạn chọn thiếu %d ghế"),
    SEAT_COUNT_EXCEEDED(HttpStatus.BAD_REQUEST, "Bạn chỉ chọn %d ghế"),
    SEAT_NOT_FOUND(HttpStatus.BAD_REQUEST, "Ghế không thuộc phòng chiếu của suất này"),
    SINGLE_SEAT_GAP(HttpStatus.BAD_REQUEST, "Không được để lại một ghế trống lẻ cạnh ghế bạn chọn"),
    SEAT_ALREADY_TAKEN(HttpStatus.CONFLICT, "Ghế bạn chọn đã có người giữ hoặc đã bán, vui lòng chọn ghế khác"),
    SEAT_HOLD_EXPIRED(HttpStatus.CONFLICT, "Hết thời gian giữ ghế, vui lòng chọn ghế lại"),
    PROMOTION_NOT_AVAILABLE(HttpStatus.BAD_REQUEST, "Mã khuyến mãi không hợp lệ hoặc đã hết hạn"),
    PROMOTION_NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy chương trình khuyến mãi"),
    PROMOTION_CODE_EXISTS(HttpStatus.CONFLICT, "Mã khuyến mãi đã tồn tại trong hệ thống"),
    PHONE_REQUIRED(HttpStatus.BAD_REQUEST, "Vui lòng bổ sung số điện thoại trong tài khoản trước khi thanh toán"),
    PAYMENT_AMOUNT_TOO_LOW(HttpStatus.BAD_REQUEST, "Số tiền thanh toán online tối thiểu là %d đồng"),
    PAYMENT_NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy giao dịch thanh toán"),
    PAYMENT_FAILED(HttpStatus.BAD_REQUEST, "Thanh toán không thành công, vui lòng thử lại"),
    PAYMENT_INVALID_SIGNATURE(HttpStatus.BAD_REQUEST, "Chữ ký dữ liệu thanh toán không hợp lệ"),
    PAYMENT_AMOUNT_MISMATCH(HttpStatus.BAD_REQUEST, "Số tiền thanh toán không khớp với giao dịch"),
    PAYMENT_METHOD_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "Phương thức thanh toán này chưa được cấu hình"),
    PAYMENT_GATEWAY_ERROR(HttpStatus.BAD_GATEWAY, "Không kết nối được cổng thanh toán, vui lòng thử lại"),
    BOOKING_NOT_FOUND(HttpStatus.NOT_FOUND, "Không tìm thấy đơn đặt vé phù hợp"),
    QR_CODE_INVALID(HttpStatus.NOT_FOUND, "Mã QR không hợp lệ hoặc không tồn tại"),
    BOOKING_ALREADY_COLLECTED(HttpStatus.CONFLICT, "Vé này đã được nhận trước đó"),
    BOOKING_EXPIRED(HttpStatus.CONFLICT, "Suất chiếu đã kết thúc, không thể nhận vé"),
    PDF_EXPORT_FAILED(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể xuất file PDF vé xem phim"),
    TICKET_REPRINT_REASON_REQUIRED(
            HttpStatus.CONFLICT,
            "Vé này đã được in trước đó. Vui lòng sử dụng chức năng in lại và nhập lý do."),
    TICKET_SEAT_ALREADY_CHECKED_IN(
            HttpStatus.CONFLICT,
            "Vé ghế này đã được soát vào rạp trước đó"),
    REPRINT_LOG_NOT_FOUND(
            HttpStatus.NOT_FOUND,
            "Không tìm thấy bản ghi lịch sử in lại vé"),
    SYSTEM_BUSY(HttpStatus.SERVICE_UNAVAILABLE, "Hệ thống đang bận, vui lòng thử lại"),
    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "Lỗi hệ thống, vui lòng thử lại sau");

    private final HttpStatus status;
    private final String message;

    public String getCode() {
        return name();
    }

    public String getDefaultMessage() {
        return message;
    }
}
