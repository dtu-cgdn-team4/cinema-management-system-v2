package com.cgdn.cinema.infrastructure.payment;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import org.springframework.stereotype.Component;

/**
 * VNPAY API 2.1.0: tạo URL thanh toán và kiểm tra chữ ký tham số VNPAY gửi về (Return URL, IPN). Chữ ký là
 * HMAC-SHA512 trên các tham số vnp_ khác rỗng, xếp theo tên, giá trị URL-encode. Giờ theo GMT+7 như giờ server.
 */
@Component
public class VnPayClient {

    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");
    private static final String HASH = "vnp_SecureHash";

    private final PaymentProperties.VnPay properties;

    public VnPayClient(PaymentProperties properties) {
        this.properties = properties.vnpay();
    }

    /** {@code expiresAt}: hạn giữ ghế, quá hạn thì VNPAY không cho thanh toán nữa. */
    public String paymentUrl(String txnRef, long amountVnd, LocalDateTime createdAt, LocalDateTime expiresAt,
                             String clientIp) {
        if (properties.tmnCode() == null || properties.tmnCode().isBlank()) {
            throw new BusinessException(ErrorCode.PAYMENT_METHOD_UNAVAILABLE);
        }
        Map<String, String> params = new TreeMap<>();
        params.put("vnp_Version", "2.1.0");
        params.put("vnp_Command", "pay");
        params.put("vnp_TmnCode", properties.tmnCode());
        params.put("vnp_Amount", String.valueOf(amountVnd * 100));
        params.put("vnp_CurrCode", "VND");
        params.put("vnp_TxnRef", txnRef);
        params.put("vnp_OrderInfo", "Thanh toan ve xem phim " + txnRef);
        params.put("vnp_OrderType", "other");
        params.put("vnp_Locale", "vn");
        params.put("vnp_ReturnUrl", properties.returnUrl());
        params.put("vnp_IpAddr", clientIp);
        params.put("vnp_CreateDate", createdAt.format(TIME));
        params.put("vnp_ExpireDate", expiresAt.format(TIME));
        String query = query(params);
        return properties.payUrl() + "?" + query + "&" + HASH + "=" + sign(query);
    }

    /** Tham số VNPAY gửi về có đúng chữ ký không; tham số không bắt đầu bằng vnp_ không tính. */
    public boolean hasValidSignature(Map<String, String> params) {
        String hash = params.get(HASH);
        if (hash == null || properties.hashSecret() == null || properties.hashSecret().isBlank()) {
            return false;
        }
        Map<String, String> fields = new TreeMap<>(params);
        fields.keySet().removeIf(name -> !name.startsWith("vnp_") || name.startsWith(HASH));
        return MessageDigest.isEqual(sign(query(fields)).getBytes(StandardCharsets.US_ASCII),
                hash.toLowerCase(Locale.ROOT).getBytes(StandardCharsets.US_ASCII));
    }

    /** Khách trả tiền thành công: mã phản hồi và trạng thái giao dịch đều là 00. */
    public static boolean isPaid(Map<String, String> params) {
        return "00".equals(params.get("vnp_ResponseCode")) && "00".equals(params.get("vnp_TransactionStatus"));
    }

    private static String query(Map<String, String> sortedParams) {
        return sortedParams.entrySet().stream()
                .filter(param -> param.getValue() != null && !param.getValue().isEmpty())
                .map(param -> encode(param.getKey()) + "=" + encode(param.getValue()))
                .collect(Collectors.joining("&"));
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    private String sign(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec(properties.hashSecret().getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Không ký được dữ liệu VNPAY", ex);
        }
    }
}
