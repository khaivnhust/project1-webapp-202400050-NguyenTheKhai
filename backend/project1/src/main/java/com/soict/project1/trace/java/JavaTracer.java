package com.soict.project1.trace.java;

import com.soict.project1.trace.LanguageTracer;
import com.soict.project1.trace.model.TraceError;
import com.soict.project1.trace.model.TraceResult;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Set;

@Component
public class JavaTracer implements LanguageTracer {

    @Override
    public Set<String> languages() {
        return Set.of("java");
    }

    @Override
    public TraceResult trace(String code, String stdin) {
        return TraceResult.error(
                "java",
                List.of(),
                "",
                new TraceError("runtime", "Trình chạy Java đang được xây dựng", null),
                false
        );
    }
}
