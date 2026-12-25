package com.cgdn.cinema.infrastructure.payment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.math.BigDecimal;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class PayPalClientTest {

    private static final String BASE = "https://api-m.sandbox.paypal.com";

    private final RestClient.Builder builder = RestClient.builder();
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
    private final PayPalClient client = new PayPalClient(new PaymentProperties(
            new PaymentProperties.PayPal(BASE, "id", "secret", BigDecimal.valueOf(25_000),
                    "http://fe/payment/paypal/return", "http://fe/payment/paypal/cancel"),
            new PaymentProperties.VnPay("", "", "", "")), builder);

    @Test
    void orderIsCreatedInUsdAndReturnsTheApproveLink() {
        expectToken();
        server.expect(requestTo(BASE + "/v2/checkout/orders"))
                .andExpect(header("Authorization", "Bearer TOKEN"))
                .andExpect(jsonPath("$.intent").value("CAPTURE"))
                .andExpect(jsonPath("$.purchase_units[0].amount.currency_code").value("USD"))
                // 101.000đ / 25.000 = 4,04 USD
                .andExpect(jsonPath("$.purchase_units[0].amount.value").value("4.04"))
                .andExpect(jsonPath("$.payment_source.paypal.experience_context.return_url")
                        .value("http://fe/payment/paypal/return"))
                .andRespond(withSuccess("""
                        {"id": "ORDER1", "status": "PAYER_ACTION_REQUIRED", "links": [
                          {"rel": "self", "href": "https://api/self"},
                          {"rel": "payer-action", "href": "https://paypal/checkoutnow?token=ORDER1"}]}
                        """, MediaType.APPLICATION_JSON));

        PayPalClient.Order order = client.createOrder(101_000);

        assertThat(order).isEqualTo(new PayPalClient.Order("ORDER1", "https://paypal/checkoutnow?token=ORDER1"));
        server.verify();
    }

    @Test
    void captureIsIdempotentAndDeclinesReturnFalse() {
        expectToken();
        server.expect(requestTo(BASE + "/v2/checkout/orders/ORDER1/capture"))
                .andExpect(header("PayPal-Request-Id", "capture-ORDER1"))
                .andRespond(withSuccess("""
                        {"id": "ORDER1", "status": "COMPLETED",
                         "purchase_units": [{"payments": {"captures": [{"id": "CAP1", "status": "COMPLETED"}]}}]}
                        """, MediaType.APPLICATION_JSON));
        expectToken();
        server.expect(requestTo(BASE + "/v2/checkout/orders/ORDER2/capture"))
                .andRespond(withStatus(HttpStatus.UNPROCESSABLE_ENTITY).contentType(MediaType.APPLICATION_JSON)
                        .body("{\"details\": [{\"issue\": \"INSTRUMENT_DECLINED\"}]}"));

        assertThat(client.capture("ORDER1")).isTrue();
        assertThat(client.capture("ORDER2")).isFalse();
        server.verify();
    }

    @Test
    void outageBecomesAGatewayError() {
        expectToken();
        server.expect(requestTo(BASE + "/v2/checkout/orders/ORDER1/capture"))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

        assertThatThrownBy(() -> client.capture("ORDER1"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.PAYMENT_GATEWAY_ERROR);
    }

    private void expectToken() {
        server.expect(requestTo(BASE + "/v1/oauth2/token"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Basic aWQ6c2VjcmV0"))
                .andRespond(withSuccess("{\"access_token\": \"TOKEN\", \"expires_in\": 32400}",
                        MediaType.APPLICATION_JSON));
    }
}
