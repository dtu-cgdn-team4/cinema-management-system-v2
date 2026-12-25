package com.cgdn.cinema.infrastructure.payment;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import java.util.stream.StreamSupport;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/**
 * PayPal Orders API v2: tạo order rồi đưa khách sang PayPal duyệt; tiền chỉ bị trừ khi backend gọi capture,
 * nên backend kiểm tra hạn giữ ghế trước khi capture.
 */
// ponytail: lấy access token mỗi lần gọi, cache theo expires_in nếu lượng giao dịch lớn
@Slf4j
@Component
public class PayPalClient {

    private final PaymentProperties.PayPal properties;
    private final RestClient restClient;

    public PayPalClient(PaymentProperties properties, RestClient.Builder builder) {
        this.properties = properties.paypal();
        this.restClient = builder.baseUrl(this.properties.baseUrl()).build();
    }

    /** Order đã tạo; khách mở {@code approveUrl} để đăng nhập PayPal và duyệt. */
    public record Order(String id, String approveUrl) {
    }

    /** Số tiền VND quy sang USD vì PayPal không nhận VND. */
    public Order createOrder(long amountVnd) {
        BigDecimal usd = BigDecimal.valueOf(amountVnd).divide(properties.vndPerUsd(), 2, RoundingMode.HALF_UP);
        Map<String, Object> body = Map.of(
                "intent", "CAPTURE",
                "purchase_units", List.of(Map.of(
                        "description", "Vé xem phim",
                        "amount", Map.of("currency_code", "USD", "value", usd.toPlainString()))),
                "payment_source", Map.of("paypal", Map.of("experience_context", Map.of(
                        "return_url", properties.returnUrl(),
                        "cancel_url", properties.cancelUrl(),
                        "user_action", "PAY_NOW",
                        "shipping_preference", "NO_SHIPPING"))));
        JsonNode order = call(() -> restClient.post().uri("/v2/checkout/orders")
                .headers(headers -> headers.setBearerAuth(accessToken()))
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(JsonNode.class));
        String approveUrl = StreamSupport.stream(order.path("links").spliterator(), false)
                .filter(link -> List.of("payer-action", "approve").contains(link.path("rel").asText()))
                .map(link -> link.path("href").asText())
                .findFirst()
                .orElseThrow(() -> new BusinessException(ErrorCode.PAYMENT_GATEWAY_ERROR));
        return new Order(order.path("id").asText(), approveUrl);
    }

    /**
     * Trừ tiền của order khách đã duyệt; false khi PayPal từ chối (khách chưa duyệt, thẻ bị từ chối).
     * PayPal-Request-Id giống nhau cho mọi lần gọi: gọi lại sau khi đã trừ tiền thì PayPal trả lại kết quả cũ.
     */
    public boolean capture(String orderId) {
        try {
            JsonNode order = restClient.post().uri("/v2/checkout/orders/{id}/capture", orderId)
                    .headers(headers -> {
                        headers.setBearerAuth(accessToken());
                        headers.set("PayPal-Request-Id", "capture-" + orderId);
                    })
                    .contentType(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(JsonNode.class);
            return "COMPLETED".equals(order.path("purchase_units").path(0)
                    .path("payments").path("captures").path(0).path("status").asText());
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().isSameCodeAs(HttpStatus.UNPROCESSABLE_ENTITY)) {
                log.info("PayPal từ chối capture order {}: {}", orderId, ex.getResponseBodyAsString());
                return false;
            }
            throw gatewayError(ex);
        } catch (RestClientException ex) {
            throw gatewayError(ex);
        }
    }

    private String accessToken() {
        if (properties.clientId() == null || properties.clientId().isBlank()) {
            throw new BusinessException(ErrorCode.PAYMENT_METHOD_UNAVAILABLE);
        }
        return call(() -> restClient.post().uri("/v1/oauth2/token")
                .headers(headers -> headers.setBasicAuth(properties.clientId(), properties.clientSecret()))
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body("grant_type=client_credentials")
                .retrieve()
                .body(JsonNode.class))
                .path("access_token").asText();
    }

    private static JsonNode call(Supplier<JsonNode> request) {
        try {
            return request.get();
        } catch (RestClientException ex) {
            throw gatewayError(ex);
        }
    }

    private static BusinessException gatewayError(RestClientException ex) {
        log.error("Gọi PayPal thất bại", ex);
        return new BusinessException(ErrorCode.PAYMENT_GATEWAY_ERROR);
    }
}
