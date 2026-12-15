package com.soict.project1.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Data
@Configuration
@ConfigurationProperties(prefix = "tracer")
public class TracerProperties {
    private int maxSteps = 5000;
    private long timeoutMs = 5000;
    private long compileTimeoutMs = 15000;
    private long maxMemoryBytes = 268_435_456L;
    private long gdbMemoryBytes = 1_073_741_824L;
    private int maxOutputBytes = 65_536;
    private int maxCodeLength = 20_480;
    private long maxFileBytes = 10_485_760L;
    private int maxCpuSeconds = 5;
    private int maxProcesses = 0;
    private int maxHeapObjects = 200;
    private int maxArrayElements = 200;
}
