package com.soict.project1.trace.gdb;

import com.soict.project1.trace.LanguageTracer;
import com.soict.project1.trace.model.TraceError;
import com.soict.project1.trace.model.TraceResult;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Set;

@Component
public class GdbTracer implements LanguageTracer {

    @Override
    public Set<String> languages() {
        return Set.of("c", "cpp");
    }

    @Override
    public TraceResult trace(String code, String stdin) {
        return trace("c", code, stdin);
    }

    @Override
    public TraceResult trace(String language, String code, String stdin) {
        return TraceResult.error(
                language,
                List.of(),
                "",
                new TraceError("runtime", "Trình chạy C/C++ đang được xây dựng", null),
                false
        );
    }
}
