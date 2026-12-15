package com.soict.project1.trace.python;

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
import java.util.List;
import java.util.Set;

@Component
@RequiredArgsConstructor
public class PythonTracer implements LanguageTracer {

    private final ProcessRunner processRunner;
    private final TracerProperties properties;
    private final ObjectMapper objectMapper;

    @Override
    public Set<String> languages() {
        return Set.of("python");
    }

    @Override
    public TraceResult trace(String code, String stdin) {
        Path tempDir = null;
        try {
            tempDir = processRunner.createTempDir("algo-py-");
            Path scriptPath = tempDir.resolve("py_tracer.py");
            Path userCodePath = tempDir.resolve("main.py");
            Path outputJsonPath = tempDir.resolve("trace.json");

            copyResource("tracers/py_tracer.py", scriptPath);
            Files.writeString(userCodePath, code, StandardCharsets.UTF_8);

            ProcessRunner.ProcessOutput out = processRunner.run(ProcessRunner.RunSpec.builder()
                    .command(List.of(
                            "python3",
                            "-I",
                            scriptPath.toAbsolutePath().toString(),
                            userCodePath.toAbsolutePath().toString(),
                            outputJsonPath.toAbsolutePath().toString(),
                            String.valueOf(properties.getMaxSteps()),
                            String.valueOf(properties.getMaxOutputBytes()),
                            String.valueOf(properties.getMaxHeapObjects()),
                            String.valueOf(properties.getMaxArrayElements())
                    ))
                    .workDir(tempDir)
                    .stdin(stdin == null ? "" : stdin)
                    .timeoutMs(properties.getTimeoutMs())
                    .usePrlimit(true)
                    .memoryLimitBytes(properties.getMaxMemoryBytes())
                    .cpuLimitSeconds(properties.getMaxCpuSeconds())
                    .fileSizeLimitBytes(properties.getMaxFileBytes())
                    .nprocLimit(properties.getMaxProcesses())
                    .build());

            if (out.timedOut()) {
                return TraceResult.error(
                        "python",
                        List.of(),
                        "",
                        new TraceError("timeout", "Chương trình chạy quá thời gian cho phép (" + (properties.getTimeoutMs() / 1000) + " giây)", null),
                        true
                );
            }

            if (Files.exists(outputJsonPath) && Files.size(outputJsonPath) > 0) {
                return objectMapper.readValue(outputJsonPath.toFile(), TraceResult.class);
            }

            // Killed by CPU / memory limit or unexpected failure before writing output
            if (out.exitCode() == 137 || out.exitCode() == 152 || out.exitCode() == 139) {
                return TraceResult.error(
                        "python",
                        List.of(),
                        "",
                        new TraceError("timeout", "Chương trình vượt quá giới hạn tài nguyên (CPU hoặc bộ nhớ 256MB)", null),
                        true
                );
            }

            String errMsg = (out.stderr() != null && !out.stderr().isBlank())
                    ? out.stderr().trim()
                    : "Không thể thực thi mã Python (mã thoát " + out.exitCode() + ")";
            return TraceResult.error("python", List.of(), "", new TraceError("runtime", errMsg, null), false);
        } catch (Exception e) {
            return TraceResult.error(
                    "python",
                    List.of(),
                    "",
                    new TraceError("runtime", "Lỗi khi chạy trình theo dõi Python: " + e.getMessage(), null),
                    false
            );
        } finally {
            processRunner.deleteRecursively(tempDir);
        }
    }

    private void copyResource(String resourcePath, Path target) throws IOException {
        ClassPathResource resource = new ClassPathResource(resourcePath);
        try (InputStream in = resource.getInputStream()) {
            Files.copy(in, target);
        }
    }
}
