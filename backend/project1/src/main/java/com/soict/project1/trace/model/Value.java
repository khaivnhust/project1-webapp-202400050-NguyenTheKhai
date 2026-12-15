package com.soict.project1.trace.model;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;
import java.util.Map;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record Value(
        String type,
        Object value,
        List<Value> elements,
        String kind,
        @JsonProperty("class") String className,
        Map<String, Value> fields,
        String id
) {
    public static Value ofInt(long v) {
        return new Value("int", v, null, null, null, null, null);
    }

    public static Value ofDouble(double v) {
        Object safeValue = Double.isFinite(v) ? v : String.valueOf(v);
        return new Value("double", safeValue, null, null, null, null, null);
    }

    public static Value ofBool(boolean v) {
        return new Value("bool", v, null, null, null, null, null);
    }

    public static Value ofChar(char v) {
        return new Value("char", String.valueOf(v), null, null, null, null, null);
    }

    public static Value ofString(String v) {
        return new Value("string", v, null, null, null, null, null);
    }

    public static Value ofNull() {
        return new Value("null", null, null, null, null, null, null);
    }

    public static Value ofArray(List<Value> elements) {
        return new Value("array", null, elements, null, null, null, null);
    }

    public static Value ofArray(List<Value> elements, String kind) {
        return new Value("array", null, elements, kind, null, null, null);
    }

    public static Value ofArray2d(List<Value> rows) {
        return new Value("array2d", null, rows, null, null, null, null);
    }

    public static Value ofObject(String className, Map<String, Value> fields) {
        return new Value("object", null, null, null, className, fields, null);
    }

    public static Value ofRef(String id) {
        return new Value("ref", null, null, null, null, null, id);
    }
}
