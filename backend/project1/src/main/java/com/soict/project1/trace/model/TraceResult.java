package com.soict.project1.trace.model;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record TraceResult(
        String language,
        List<Step> steps,
        String stdout,
        TraceError error,
        boolean truncated
) {
    public static TraceResult success(String language, List<Step> steps, String stdout, boolean truncated) {
        return new TraceResult(language, steps, stdout, null, truncated);
    }

    public static TraceResult error(String language, List<Step> steps, String stdout, TraceError error, boolean truncated) {
        return new TraceResult(language, steps, stdout, error, truncated);
    }
}
