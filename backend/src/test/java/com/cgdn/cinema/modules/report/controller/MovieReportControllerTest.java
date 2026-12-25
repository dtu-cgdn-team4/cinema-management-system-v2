package com.cgdn.cinema.modules.report.controller;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cgdn.cinema.modules.report.service.MovieReportService;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class MovieReportControllerTest {

    @Test
    void exportEndpointDefaultsToXlsxWorkbook() throws Exception {
        MovieReportService service = mock(MovieReportService.class);
        byte[] sampleBytes = new byte[]{0x50, 0x4B, 0x03, 0x04};
        when(service.exportMovieReportExcel(any())).thenReturn(sampleBytes);

        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(new MovieReportController(service)).build();

        mockMvc.perform(get("/api/v1/admin/reports/movies/export")
                        .param("timeType", "NAM"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString(".xlsx\"")))
                .andExpect(content().contentType(
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .andExpect(content().bytes(sampleBytes));

        verify(service).exportMovieReportExcel(any());
    }

    @Test
    void exportEndpointSupportsCsvWhenRequested() throws Exception {
        MovieReportService service = mock(MovieReportService.class);
        byte[] sampleCsv = "csv".getBytes(StandardCharsets.UTF_8);
        when(service.exportMovieReportCsv(any())).thenReturn(sampleCsv);

        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(new MovieReportController(service)).build();

        mockMvc.perform(get("/api/v1/admin/reports/movies/export")
                        .param("format", "csv"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString(".csv\"")))
                .andExpect(content().contentType("text/csv; charset=UTF-8"))
                .andExpect(content().bytes(sampleCsv));

        verify(service).exportMovieReportCsv(any());
    }
}
