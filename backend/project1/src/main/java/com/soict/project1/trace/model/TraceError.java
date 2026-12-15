package com.soict.project1.trace.model;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record TraceError(
        String type,
        String message,
        Integer line
) {
}
