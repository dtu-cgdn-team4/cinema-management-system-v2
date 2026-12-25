package com.cgdn.cinema.modules.pricing.controller;

import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.modules.pricing.dto.response.TicketPriceListResponse;
import com.cgdn.cinema.modules.pricing.service.PricingService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/prices")
@RequiredArgsConstructor
public class TicketPriceController {

    private final PricingService pricingService;

    /** Prices shown on the customer ticket price page. */
    @GetMapping
    public ApiResponse<TicketPriceListResponse> getTicketPrices() {
        return ApiResponse.success(pricingService.getTicketPriceList());
    }
}
