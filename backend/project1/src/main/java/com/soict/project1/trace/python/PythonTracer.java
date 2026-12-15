package com.soict.project1.trace.python;

import com.soict.project1.trace.LanguageTracer;
import com.soict.project1.trace.model.TraceError;
import com.soict.project1.trace.model.TraceResult;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Set;

@Component
public class PythonTracer implements LanguageTracer {

    @Override
    public Set<String> languages() {
        return Set.of("python");
    }

    @Override
    public TraceResult trace(String code, String stdin) {
        return TraceResult.error(
                "python",
                List.of(),
                "",
                new TraceError("runtime", "Trình chạy Python đang được xây dựng", null),
                false
        );
    }
}
