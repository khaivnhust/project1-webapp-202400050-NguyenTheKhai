package com.soict.project1.trace;

import com.soict.project1.trace.model.TraceResult;

import java.util.Set;

public interface LanguageTracer {
    Set<String> languages();

    TraceResult trace(String code, String stdin);

    default TraceResult trace(String language, String code, String stdin) {
        return trace(code, stdin);
    }
}
