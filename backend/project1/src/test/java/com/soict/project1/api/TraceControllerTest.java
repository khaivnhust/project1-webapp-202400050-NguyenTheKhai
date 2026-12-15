package com.soict.project1.api;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class TraceControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void languagesEndpointReturnsExpectedList() throws Exception {
        mockMvc.perform(get("/api/languages"))
                .andExpect(status().isOk())
                .andExpect(content().json("[\"java\",\"c\",\"cpp\",\"python\"]"));
    }

    @Test
    void examplesEndpointReturnsOk() throws Exception {
        mockMvc.perform(get("/api/examples").param("language", "java"))
                .andExpect(status().isOk());
    }

    @Test
    void traceEndpointValidatesEmptyCode() throws Exception {
        mockMvc.perform(post("/api/trace")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"language\":\"java\",\"code\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.type").value("validation"));
    }

    @Test
    void traceEndpointRejectsUnsupportedLanguage() throws Exception {
        mockMvc.perform(post("/api/trace")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"language\":\"rust\",\"code\":\"fn main() {}\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.type").value("validation"));
    }
}
