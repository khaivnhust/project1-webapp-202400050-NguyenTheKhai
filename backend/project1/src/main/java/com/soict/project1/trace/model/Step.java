package com.soict.project1.trace.model;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;
import java.util.Map;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record Step(
        int line,
        String event,
        List<Frame> stack,
        Map<String, Value> heap,
        String stdout,
        Integer callId,
        Integer parentCallId,
        Value returnValue
) {
}
