package com.soict.project1.sandbox;

import com.soict.project1.config.TracerProperties;
import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ProcessRunnerTest {

    @Test
    void runsCommandCapturesOutputAndCleansTempDir() throws Exception {
        TracerProperties props = new TracerProperties();
        ProcessRunner runner = new ProcessRunner(props);
        Path dir = runner.createTempDir("runner-test-");
        try {
            ProcessRunner.ProcessOutput out = runner.run(ProcessRunner.RunSpec.builder()
                    .command(List.of("python3", "-I", "-c", "import sys; print('hello', sys.stdin.read().strip())"))
                    .workDir(dir)
                    .stdin("world")
                    .timeoutMs(3000)
                    .usePrlimit(true)
                    .memoryLimitBytes(props.getMaxMemoryBytes())
                    .cpuLimitSeconds(3)
                    .fileSizeLimitBytes(props.getMaxFileBytes())
                    .build());

            assertThat(out.timedOut()).isFalse();
            assertThat(out.exitCode()).isZero();
            assertThat(out.stdout().trim()).isEqualTo("hello world");
        } finally {
            runner.deleteRecursively(dir);
        }
        assertThat(Files.exists(dir)).isFalse();
    }

    @Test
    void terminatesProcessOnTimeout() throws Exception {
        TracerProperties props = new TracerProperties();
        ProcessRunner runner = new ProcessRunner(props);
        Path dir = runner.createTempDir("runner-timeout-");
        try {
            ProcessRunner.ProcessOutput out = runner.run(ProcessRunner.RunSpec.builder()
                    .command(List.of("python3", "-I", "-c", "while True: pass"))
                    .workDir(dir)
                    .timeoutMs(500)
                    .usePrlimit(true)
                    .memoryLimitBytes(props.getMaxMemoryBytes())
                    .cpuLimitSeconds(2)
                    .build());

            assertThat(out.timedOut()).isTrue();
        } finally {
            runner.deleteRecursively(dir);
        }
    }
}
