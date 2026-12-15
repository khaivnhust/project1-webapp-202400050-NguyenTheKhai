package com.soict.project1.sandbox;

import com.soict.project1.config.TracerProperties;
import lombok.Builder;
import lombok.RequiredArgsConstructor;
import lombok.Value;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

@Component
@RequiredArgsConstructor
public class ProcessRunner {

    private final TracerProperties properties;

    @Value
    @Builder
    public static class RunSpec {
        List<String> command;
        Path workDir;
        String stdin;
        long timeoutMs;
        boolean usePrlimit;
        Long memoryLimitBytes;
        Integer cpuLimitSeconds;
        Long fileSizeLimitBytes;
        Integer nprocLimit;
        Map<String, String> env;
    }

    public record ProcessOutput(
            int exitCode,
            String stdout,
            String stderr,
            boolean timedOut,
            boolean outputTruncated
    ) {
    }

    public Path createTempDir(String prefix) throws IOException {
        return Files.createTempDirectory(prefix);
    }

    public void deleteRecursively(Path dir) {
        if (dir == null || !Files.exists(dir)) {
            return;
        }
        try {
            Files.walkFileTree(dir, new SimpleFileVisitor<>() {
                @Override
                public FileVisitResult visitFile(Path file, BasicFileAttributes attrs) {
                    try {
                        Files.deleteIfExists(file);
                    } catch (IOException ignored) {
                    }
                    return FileVisitResult.CONTINUE;
                }

                @Override
                public FileVisitResult postVisitDirectory(Path d, IOException exc) {
                    try {
                        Files.deleteIfExists(d);
                    } catch (IOException ignored) {
                    }
                    return FileVisitResult.CONTINUE;
                }
            });
        } catch (IOException ignored) {
        }
    }

    public ProcessOutput run(RunSpec spec) throws IOException, InterruptedException {
        List<String> fullCommand = buildCommand(spec);
        ProcessBuilder pb = new ProcessBuilder(fullCommand);
        if (spec.getWorkDir() != null) {
            pb.directory(spec.getWorkDir().toFile());
        }
        if (spec.getEnv() != null) {
            pb.environment().putAll(spec.getEnv());
        }

        Process process = pb.start();

        if (spec.getStdin() != null && !spec.getStdin().isEmpty()) {
            try (OutputStream os = process.getOutputStream()) {
                os.write(spec.getStdin().getBytes(StandardCharsets.UTF_8));
                os.flush();
            } catch (IOException ignored) {
            }
        } else {
            try {
                process.getOutputStream().close();
            } catch (IOException ignored) {
            }
        }

        int maxBytes = properties.getMaxOutputBytes();
        ByteArrayOutputStream stdoutBuf = new ByteArrayOutputStream();
        ByteArrayOutputStream stderrBuf = new ByteArrayOutputStream();
        AtomicBoolean truncated = new AtomicBoolean(false);

        Thread stdoutThread = startReaderThread(process.getInputStream(), stdoutBuf, maxBytes, truncated);
        Thread stderrThread = startReaderThread(process.getErrorStream(), stderrBuf, maxBytes, truncated);

        long timeout = spec.getTimeoutMs() > 0 ? spec.getTimeoutMs() : properties.getTimeoutMs();
        boolean finished = process.waitFor(timeout, TimeUnit.MILLISECONDS);
        boolean timedOut = false;

        if (!finished) {
            timedOut = true;
            killProcessTree(process);
            process.waitFor(1000, TimeUnit.MILLISECONDS);
        }

        stdoutThread.join(1000);
        stderrThread.join(1000);

        int exitCode = timedOut ? -1 : process.exitValue();
        return new ProcessOutput(
                exitCode,
                stdoutBuf.toString(StandardCharsets.UTF_8),
                stderrBuf.toString(StandardCharsets.UTF_8),
                timedOut,
                truncated.get()
        );
    }

    public void killProcessTree(Process process) {
        try {
            ProcessHandle handle = process.toHandle();
            handle.descendants().forEach(desc -> {
                try {
                    desc.destroyForcibly();
                } catch (Exception ignored) {
                }
            });
            handle.destroyForcibly();
        } catch (Exception ignored) {
            process.destroyForcibly();
        }
    }

    private List<String> buildCommand(RunSpec spec) {
        if (!spec.isUsePrlimit()) {
            return new ArrayList<>(spec.getCommand());
        }
        List<String> cmd = new ArrayList<>();
        cmd.add("prlimit");
        if (spec.getMemoryLimitBytes() != null && spec.getMemoryLimitBytes() > 0) {
            cmd.add("--as=" + spec.getMemoryLimitBytes());
        }
        if (spec.getCpuLimitSeconds() != null && spec.getCpuLimitSeconds() > 0) {
            cmd.add("--cpu=" + spec.getCpuLimitSeconds());
        }
        if (spec.getFileSizeLimitBytes() != null && spec.getFileSizeLimitBytes() > 0) {
            cmd.add("--fsize=" + spec.getFileSizeLimitBytes());
        }
        if (spec.getNprocLimit() != null && spec.getNprocLimit() > 0) {
            cmd.add("--nproc=" + spec.getNprocLimit());
        }
        cmd.add("--");
        cmd.addAll(spec.getCommand());
        return cmd;
    }

    private Thread startReaderThread(InputStream is, ByteArrayOutputStream out, int maxBytes, AtomicBoolean truncated) {
        Thread thread = new Thread(() -> {
            byte[] buffer = new byte[4096];
            int total = 0;
            try (InputStream in = is) {
                int read;
                while ((read = in.read(buffer)) != -1) {
                    int remaining = maxBytes - total;
                    if (remaining > 0) {
                        int toWrite = Math.min(remaining, read);
                        out.write(buffer, 0, toWrite);
                        total += toWrite;
                        if (toWrite < read) {
                            truncated.set(true);
                        }
                    } else {
                        truncated.set(true);
                    }
                }
            } catch (IOException ignored) {
            }
        });
        thread.setDaemon(true);
        thread.start();
        return thread;
    }
}
