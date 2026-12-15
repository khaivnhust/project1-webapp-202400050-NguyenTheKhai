package com.soict.project1.trace.model;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.Map;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record Frame(
        String function,
        int line,
        Integer callId,
        Map<String, Value> locals
) {
}
