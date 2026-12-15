package com.soict.project1.api;

import com.soict.project1.api.dto.ExampleDto;
import com.soict.project1.api.dto.TraceRequest;
import com.soict.project1.trace.LanguageTracer;
import com.soict.project1.trace.TracerRegistry;
import com.soict.project1.trace.model.TraceResult;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class TraceController {

    private final TracerRegistry tracerRegistry;
    private final ExampleService exampleService;

    @PostMapping("/trace")
    public TraceResult trace(@Valid @RequestBody TraceRequest request) {
        String lang = tracerRegistry.normalize(request.language());
        LanguageTracer tracer = tracerRegistry.getTracer(lang);
        String stdin = request.stdin() == null ? "" : request.stdin();
        return tracer.trace(lang, request.code(), stdin);
    }

    @GetMapping("/languages")
    public List<String> languages() {
        return tracerRegistry.supportedLanguages();
    }

    @GetMapping("/examples")
    public List<ExampleDto> examples(@RequestParam(required = false) String language) {
        return exampleService.getExamples(language);
    }
}
