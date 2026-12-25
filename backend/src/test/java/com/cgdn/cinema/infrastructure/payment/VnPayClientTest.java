package com.cgdn.cinema.infrastructure.payment;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;

class VnPayClientTest {

    private static final String SECRET = "test-hash-secret";

    private final VnPayClient client = new VnPayClient(new PaymentProperties(
            new PaymentProperties.PayPal("", "", "", BigDecimal.ONE, "", ""),
            new PaymentProperties.VnPay("https://sandbox.vnpayment.vn/paymentv2/vpcpay.html", "TESTCODE", SECRET,
                    "http://localhost:5174/payment/vnpay/return")));

    @Test
    void paymentUrlIsSignedOverTheSortedEncodedParams() {
        String url = client.paymentUrl("REF1", 90_000, LocalDateTime.of(2026, 12, 4, 10, 0),
                LocalDateTime.of(2026, 12, 4, 10, 10), "127.0.0.1");

        String query = URI.create(url).getRawQuery();
        String signed = query.substring(0, query.indexOf("&vnp_SecureHash="));
        assertThat(signed).isEqualTo("vnp_Amount=9000000&vnp_Command=pay&vnp_CreateDate=20261204100000"
                + "&vnp_CurrCode=VND&vnp_ExpireDate=20261204101000&vnp_IpAddr=127.0.0.1&vnp_Locale=vn"
                + "&vnp_OrderInfo=Thanh+toan+ve+xem+phim+REF1&vnp_OrderType=other"
                + "&vnp_ReturnUrl=http%3A%2F%2Flocalhost%3A5174%2Fpayment%2Fvnpay%2Freturn"
                + "&vnp_TmnCode=TESTCODE&vnp_TxnRef=REF1&vnp_Version=2.1.0");
        assertThat(query).endsWith("&vnp_SecureHash=" + hmac(signed));
    }

    @Test
    void callbackSignatureIsChecked() {
        Map<String, String> params = new LinkedHashMap<>();
        params.put("vnp_TxnRef", "REF1");
        params.put("vnp_Amount", "9000000");
        params.put("vnp_OrderInfo", "Thanh toan ve xem phim REF1");
        params.put("vnp_ResponseCode", "00");
        params.put("vnp_BankCode", "");
        params.put("vnp_SecureHashType", "HmacSHA512");
        // Chữ ký VNPAY: bỏ tham số rỗng, xếp theo tên, giá trị URL-encode
        params.put("vnp_SecureHash", hmac("vnp_Amount=9000000&vnp_OrderInfo=Thanh+toan+ve+xem+phim+REF1"
                + "&vnp_ResponseCode=00&vnp_TxnRef=REF1").toUpperCase());
        params.put("page", "khong-phai-tham-so-vnpay");

        assertThat(client.hasValidSignature(params)).isTrue();

        params.put("vnp_Amount", "100");
        assertThat(client.hasValidSignature(params)).as("sửa số tiền").isFalse();
        params.remove("vnp_SecureHash");
        assertThat(client.hasValidSignature(params)).as("thiếu chữ ký").isFalse();
    }

    @Test
    void paymentUrlRoundTripsThroughTheSignatureCheck() {
        String url = client.paymentUrl("REF2", 45_000, LocalDateTime.of(2026, 12, 4, 10, 0),
                LocalDateTime.of(2026, 12, 4, 10, 10), "0:0:0:0:0:0:0:1");
        Map<String, String> params = new LinkedHashMap<>();
        for (String pair : URI.create(url).getRawQuery().split("&")) {
            String[] parts = pair.split("=", 2);
            params.put(parts[0], URLDecoder.decode(parts[1], StandardCharsets.UTF_8));
        }

        assertThat(client.hasValidSignature(params)).isTrue();
    }

    private static String hmac(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }
}
