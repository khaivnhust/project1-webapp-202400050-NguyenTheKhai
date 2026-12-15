package com.soict.project1.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.soict.project1.api.dto.ExampleDto;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class ExampleService {

    private final ObjectMapper objectMapper;

    private record ManifestEntry(
            String id,
            String name,
            String category,
            String language,
            String file,
            String stdin
    ) {
    }

    public List<ExampleDto> getExamples(String language) {
        ClassPathResource manifestResource = new ClassPathResource("examples/manifest.json");
        if (!manifestResource.exists()) {
            return List.of();
        }
        try {
            List<ManifestEntry> entries = objectMapper.readValue(
                    manifestResource.getInputStream(),
                    new TypeReference<>() {}
            );
            String filterLang = language == null ? "" : language.trim().toLowerCase(Locale.ROOT);
            List<ExampleDto> result = new ArrayList<>();
            for (ManifestEntry entry : entries) {
                String entryLang = entry.language() == null ? "" : entry.language().trim().toLowerCase(Locale.ROOT);
                if (!filterLang.isEmpty() && !filterLang.equals(entryLang)) {
                    continue;
                }
                ClassPathResource codeRes = new ClassPathResource("examples/" + entry.file());
                if (!codeRes.exists()) {
                    continue;
                }
                String code = codeRes.getContentAsString(StandardCharsets.UTF_8);
                result.add(new ExampleDto(
                        entry.id(),
                        entry.name(),
                        entry.category(),
                        entryLang,
                        code,
                        entry.stdin() == null ? "" : entry.stdin()
                ));
            }
            return result;
        } catch (IOException e) {
            return List.of();
        }
    }
}
