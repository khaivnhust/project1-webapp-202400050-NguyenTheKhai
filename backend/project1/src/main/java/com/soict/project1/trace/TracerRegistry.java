package com.soict.project1.trace;

import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Component
public class TracerRegistry {
    private static final List<String> CANONICAL_ORDER = List.of("java", "c", "cpp", "python");

    private final Map<String, LanguageTracer> tracers = new HashMap<>();

    public TracerRegistry(List<LanguageTracer> languageTracers) {
        for (LanguageTracer tracer : languageTracers) {
            for (String lang : tracer.languages()) {
                tracers.put(normalize(lang), tracer);
            }
        }
    }

    public LanguageTracer getTracer(String language) {
        String key = normalize(language);
        LanguageTracer tracer = tracers.get(key);
        if (tracer == null) {
            throw new IllegalArgumentException("Ngôn ngữ không được hỗ trợ: " + language);
        }
        return tracer;
    }

    public List<String> supportedLanguages() {
        List<String> ordered = new ArrayList<>();
        for (String lang : CANONICAL_ORDER) {
            if (tracers.containsKey(lang)) {
                ordered.add(lang);
            }
        }
        for (String lang : tracers.keySet()) {
            if (!ordered.contains(lang)) {
                ordered.add(lang);
            }
        }
        return List.copyOf(ordered);
    }

    public String normalize(String language) {
        return language == null ? "" : language.trim().toLowerCase(Locale.ROOT);
    }
}
