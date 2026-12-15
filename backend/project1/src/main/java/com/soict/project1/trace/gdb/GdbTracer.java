package com.soict.project1.trace.gdb;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.soict.project1.config.TracerProperties;
import com.soict.project1.sandbox.ProcessRunner;
import com.soict.project1.trace.LanguageTracer;
import com.soict.project1.trace.model.TraceError;
import com.soict.project1.trace.model.TraceResult;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
@RequiredArgsConstructor
public class GdbTracer implements LanguageTracer {

    private static final Pattern GCC_LINE_PATTERN =
            Pattern.compile("main\\.(?:c|cpp):(\\d+)(?::\\d+)?:\\s*(?:fatal\\s+)?error:");
    private static final Pattern ANY_LINE_PATTERN =
            Pattern.compile("main\\.(?:c|cpp):(\\d+):");

    private final ProcessRunner processRunner;
    private final TracerProperties properties;
    private final ObjectMapper objectMapper;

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
        String lang = language == null ? "c" : language.trim().toLowerCase(Locale.ROOT);
        boolean isCpp = "cpp".equals(lang) || "c++".equals(lang);
        String normalizedLang = isCpp ? "cpp" : "c";

        Path tempDir = null;
        try {
            tempDir = processRunner.createTempDir("algo-gdb-");
            Path sourceFile = tempDir.resolve(isCpp ? "main.cpp" : "main.c");
            Path binaryFile = tempDir.resolve("prog");
            Path scriptFile = tempDir.resolve("gdb_tracer.py");
            Path outputJson = tempDir.resolve("trace.json");
            Path stdoutFile = tempDir.resolve("stdout.txt");
            Path stdinFile = tempDir.resolve("stdin.txt");

            Files.writeString(sourceFile, code, StandardCharsets.UTF_8);
            Files.writeString(stdinFile, stdin == null ? "" : stdin, StandardCharsets.UTF_8);
            Files.writeString(stdoutFile, "", StandardCharsets.UTF_8);
            copyResource("tracers/gdb_tracer.py", scriptFile);

            TraceError compileError = compile(tempDir, sourceFile, binaryFile, isCpp);
            if (compileError != null) {
                return TraceResult.error(normalizedLang, List.of(), "", compileError, false);
            }

            Map<String, String> env = Map.of(
                    "ALGO_SOURCE_FILE", sourceFile.toAbsolutePath().toString(),
                    "ALGO_OUTPUT_JSON", outputJson.toAbsolutePath().toString(),
                    "ALGO_STDOUT_FILE", stdoutFile.toAbsolutePath().toString(),
                    "ALGO_STDIN_FILE", stdinFile.toAbsolutePath().toString(),
                    "ALGO_LANGUAGE", normalizedLang,
                    "ALGO_MAX_STEPS", String.valueOf(properties.getMaxSteps()),
                    "ALGO_MAX_OUTPUT", String.valueOf(properties.getMaxOutputBytes()),
                    "ALGO_MAX_HEAP", String.valueOf(properties.getMaxHeapObjects()),
                    "ALGO_MAX_ELEMS", String.valueOf(properties.getMaxArrayElements()),
                    "DEBUGINFOD_URLS", ""
            );

            ProcessRunner.ProcessOutput out = processRunner.run(ProcessRunner.RunSpec.builder()
                    .command(List.of(
                            "gdb",
                            "-batch",
                            "-nx",
                            "-iex", "set debuginfod enabled off",
                            "-x", scriptFile.toAbsolutePath().toString(),
                            binaryFile.toAbsolutePath().toString()
                    ))
                    .workDir(tempDir)
                    .timeoutMs(properties.getTimeoutMs())
                    .usePrlimit(true)
                    .memoryLimitBytes(properties.getGdbMemoryBytes())
                    .cpuLimitSeconds(properties.getMaxCpuSeconds())
                    .fileSizeLimitBytes(properties.getMaxFileBytes())
                    .nprocLimit(properties.getMaxProcesses())
                    .env(env)
                    .build());

            if (out.timedOut()) {
                return TraceResult.error(
                        normalizedLang,
                        List.of(),
                        "",
                        new TraceError("timeout", "Chương trình chạy quá thời gian cho phép (" + (properties.getTimeoutMs() / 1000) + " giây)", null),
                        true
                );
            }

            if (Files.exists(outputJson) && Files.size(outputJson) > 0) {
                return objectMapper.readValue(outputJson.toFile(), TraceResult.class);
            }

            if (out.exitCode() == 137 || out.exitCode() == 152) {
                return TraceResult.error(
                        normalizedLang,
                        List.of(),
                        "",
                        new TraceError("timeout", "Chương trình vượt quá giới hạn tài nguyên (CPU hoặc bộ nhớ)", null),
                        true
                );
            }

            String errMsg = (out.stderr() != null && !out.stderr().isBlank())
                    ? out.stderr().trim()
                    : "Không thể chạy trình theo dõi GDB (mã thoát " + out.exitCode() + ")";
            return TraceResult.error(normalizedLang, List.of(), "", new TraceError("runtime", errMsg, null), false);
        } catch (Exception e) {
            return TraceResult.error(
                    normalizedLang,
                    List.of(),
                    "",
                    new TraceError("runtime", "Lỗi khi chạy trình theo dõi C/C++: " + e.getMessage(), null),
                    false
            );
        } finally {
            processRunner.deleteRecursively(tempDir);
        }
    }

    private TraceError compile(Path tempDir, Path sourceFile, Path binaryFile, boolean isCpp)
            throws IOException, InterruptedException {
        List<String> cmd = new ArrayList<>();
        if (isCpp) {
            cmd.add("g++");
            cmd.add("-g");
            cmd.add("-O0");
            cmd.add("-std=c++17");
            cmd.add("-fno-omit-frame-pointer");
            cmd.add(sourceFile.toAbsolutePath().toString());
            cmd.add("-o");
            cmd.add(binaryFile.toAbsolutePath().toString());
        } else {
            cmd.add("gcc");
            cmd.add("-g");
            cmd.add("-O0");
            cmd.add("-fno-omit-frame-pointer");
            cmd.add(sourceFile.toAbsolutePath().toString());
            cmd.add("-o");
            cmd.add(binaryFile.toAbsolutePath().toString());
            cmd.add("-lm");
        }

        ProcessRunner.ProcessOutput out = processRunner.run(ProcessRunner.RunSpec.builder()
                .command(cmd)
                .workDir(tempDir)
                .timeoutMs(properties.getCompileTimeoutMs())
                .usePrlimit(true)
                .cpuLimitSeconds(10)
                .fileSizeLimitBytes(properties.getMaxFileBytes())
                .build());

        if (out.timedOut()) {
            return new TraceError("timeout", "Quá thời gian biên dịch mã " + (isCpp ? "C++" : "C"), null);
        }
        if (out.exitCode() != 0) {
            String raw = (out.stderr() == null || out.stderr().isBlank()) ? out.stdout() : out.stderr();
            String cleaned = raw.replace(tempDir.toAbsolutePath() + "/", "");
            Integer line = extractLineNumber(cleaned);
            return new TraceError("compile", cleaned.trim(), line);
        }
        return null;
    }

    private Integer extractLineNumber(String text) {
        Matcher m = GCC_LINE_PATTERN.matcher(text);
        if (m.find()) {
            return Integer.parseInt(m.group(1));
        }
        Matcher m2 = ANY_LINE_PATTERN.matcher(text);
        if (m2.find()) {
            return Integer.parseInt(m2.group(1));
        }
        return null;
    }

    private void copyResource(String resourcePath, Path target) throws IOException {
        ClassPathResource resource = new ClassPathResource(resourcePath);
        try (InputStream in = resource.getInputStream()) {
            Files.copy(in, target);
        }
    }
}
