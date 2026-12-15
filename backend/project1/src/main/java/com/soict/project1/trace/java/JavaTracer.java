package com.soict.project1.trace.java;

import com.soict.project1.config.TracerProperties;
import com.soict.project1.sandbox.ProcessRunner;
import com.soict.project1.trace.LanguageTracer;
import com.soict.project1.trace.model.Frame;
import com.soict.project1.trace.model.Step;
import com.soict.project1.trace.model.TraceError;
import com.soict.project1.trace.model.TraceResult;
import com.soict.project1.trace.model.Value;
import com.sun.jdi.AbsentInformationException;
import com.sun.jdi.ArrayReference;
import com.sun.jdi.BooleanValue;
import com.sun.jdi.Bootstrap;
import com.sun.jdi.ByteValue;
import com.sun.jdi.CharValue;
import com.sun.jdi.DoubleValue;
import com.sun.jdi.Field;
import com.sun.jdi.FloatValue;
import com.sun.jdi.IntegerValue;
import com.sun.jdi.LocalVariable;
import com.sun.jdi.Location;
import com.sun.jdi.LongValue;
import com.sun.jdi.Method;
import com.sun.jdi.ObjectCollectedException;
import com.sun.jdi.ObjectReference;
import com.sun.jdi.PrimitiveValue;
import com.sun.jdi.ReferenceType;
import com.sun.jdi.ShortValue;
import com.sun.jdi.StackFrame;
import com.sun.jdi.StringReference;
import com.sun.jdi.ThreadReference;
import com.sun.jdi.VMDisconnectedException;
import com.sun.jdi.VirtualMachine;
import com.sun.jdi.connect.Connector;
import com.sun.jdi.connect.LaunchingConnector;
import com.sun.jdi.event.BreakpointEvent;
import com.sun.jdi.event.ClassPrepareEvent;
import com.sun.jdi.event.Event;
import com.sun.jdi.event.EventIterator;
import com.sun.jdi.event.EventQueue;
import com.sun.jdi.event.EventSet;
import com.sun.jdi.event.ExceptionEvent;
import com.sun.jdi.event.MethodEntryEvent;
import com.sun.jdi.event.MethodExitEvent;
import com.sun.jdi.event.StepEvent;
import com.sun.jdi.event.VMDeathEvent;
import com.sun.jdi.event.VMDisconnectEvent;
import com.sun.jdi.request.BreakpointRequest;
import com.sun.jdi.request.ClassPrepareRequest;
import com.sun.jdi.request.EventRequest;
import com.sun.jdi.request.EventRequestManager;
import com.sun.jdi.request.ExceptionRequest;
import com.sun.jdi.request.MethodEntryRequest;
import com.sun.jdi.request.MethodExitRequest;
import com.sun.jdi.request.StepRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import javax.tools.Diagnostic;
import javax.tools.DiagnosticCollector;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileObject;
import javax.tools.StandardJavaFileManager;
import javax.tools.ToolProvider;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
@RequiredArgsConstructor
public class JavaTracer implements LanguageTracer {

    private static final Pattern PACKAGE_PATTERN =
            Pattern.compile("\\bpackage\\s+([A-Za-z_][A-Za-z0-9_.]*)\\s*;");
    private static final Pattern PUBLIC_CLASS_PATTERN =
            Pattern.compile("\\bpublic\\s+(?:(?:final|abstract)\\s+)?class\\s+([A-Za-z_][A-Za-z0-9_]*)");
    private static final Pattern ANY_CLASS_PATTERN =
            Pattern.compile("\\bclass\\s+([A-Za-z_][A-Za-z0-9_]*)");
    private static final Pattern JAVAC_LINE_PATTERN =
            Pattern.compile("\\.java:(\\d+):");

    private static final String[] EXCLUDED_CLASS_FILTERS = {
            "java.*", "javax.*", "jdk.*", "sun.*", "com.sun.*",
            "org.w3c.*", "org.xml.*", "org.ietf.*", "org.omg.*"
    };

    private static final Set<String> BOXED_PRIMITIVES = Set.of(
            "java.lang.Integer", "java.lang.Long", "java.lang.Short", "java.lang.Byte",
            "java.lang.Double", "java.lang.Float", "java.lang.Boolean", "java.lang.Character"
    );

    private final ProcessRunner processRunner;
    private final TracerProperties properties;

    @Override
    public Set<String> languages() {
        return Set.of("java");
    }

    @Override
    public TraceResult trace(String code, String stdin) {
        Path tempDir = null;
        try {
            tempDir = processRunner.createTempDir("algo-java-");

            SourceInfo sourceInfo = parseSourceInfo(code);
            Path sourceDir = tempDir;
            if (sourceInfo.packageName() != null && !sourceInfo.packageName().isEmpty()) {
                sourceDir = tempDir.resolve(sourceInfo.packageName().replace('.', '/'));
                Files.createDirectories(sourceDir);
            }
            Path sourceFile = sourceDir.resolve(sourceInfo.sourceFileName());
            Files.writeString(sourceFile, code, StandardCharsets.UTF_8);

            TraceError compileError = compileSource(tempDir, sourceFile);
            if (compileError != null) {
                return TraceResult.error("java", List.of(), "", compileError, false);
            }

            return runWithJdi(tempDir, sourceInfo, stdin == null ? "" : stdin);
        } catch (Exception e) {
            return TraceResult.error(
                    "java",
                    List.of(),
                    "",
                    new TraceError("runtime", "Lỗi khi chạy trình theo dõi Java: " + e.getMessage(), null),
                    false
            );
        } finally {
            processRunner.deleteRecursively(tempDir);
        }
    }

    private record SourceInfo(String packageName, String simpleClassName, String fullClassName, String sourceFileName) {
    }

    private SourceInfo parseSourceInfo(String code) {
        String stripped = stripCommentsAndStrings(code);
        String pkg = null;
        Matcher pkgMatcher = PACKAGE_PATTERN.matcher(stripped);
        if (pkgMatcher.find()) {
            pkg = pkgMatcher.group(1);
        }

        String className = null;
        Matcher pubMatcher = PUBLIC_CLASS_PATTERN.matcher(stripped);
        if (pubMatcher.find()) {
            className = pubMatcher.group(1);
        } else {
            Matcher anyMatcher = ANY_CLASS_PATTERN.matcher(stripped);
            if (anyMatcher.find()) {
                className = anyMatcher.group(1);
            }
        }
        if (className == null || className.isEmpty()) {
            className = "Main";
        }
        String fullName = (pkg == null || pkg.isEmpty()) ? className : pkg + "." + className;
        return new SourceInfo(pkg, className, fullName, className + ".java");
    }

    private String stripCommentsAndStrings(String code) {
        StringBuilder sb = new StringBuilder(code.length());
        int n = code.length();
        int i = 0;
        while (i < n) {
            char c = code.charAt(i);
            char next = i + 1 < n ? code.charAt(i + 1) : '\0';
            if (c == '/' && next == '/') {
                i += 2;
                while (i < n && code.charAt(i) != '\n') {
                    i++;
                }
            } else if (c == '/' && next == '*') {
                i += 2;
                while (i + 1 < n && !(code.charAt(i) == '*' && code.charAt(i + 1) == '/')) {
                    if (code.charAt(i) == '\n') {
                        sb.append('\n');
                    }
                    i++;
                }
                i += 2;
            } else if (c == '"' || c == '\'') {
                char quote = c;
                sb.append(' ');
                i++;
                while (i < n && code.charAt(i) != quote) {
                    if (code.charAt(i) == '\\' && i + 1 < n) {
                        i += 2;
                    } else {
                        i++;
                    }
                }
                i++;
            } else {
                sb.append(c);
                i++;
            }
        }
        return sb.toString();
    }

    private TraceError compileSource(Path tempDir, Path sourceFile) {
        try {
            ProcessRunner.ProcessOutput out = processRunner.run(ProcessRunner.RunSpec.builder()
                    .command(List.of(
                            "javac",
                            "-g",
                            "-encoding", "UTF-8",
                            "-d", tempDir.toAbsolutePath().toString(),
                            sourceFile.toAbsolutePath().toString()
                    ))
                    .workDir(tempDir)
                    .timeoutMs(properties.getCompileTimeoutMs())
                    .usePrlimit(true)
                    .cpuLimitSeconds(10)
                    .fileSizeLimitBytes(properties.getMaxFileBytes())
                    .build());

            if (out.timedOut()) {
                return new TraceError("timeout", "Quá thời gian biên dịch mã Java", null);
            }
            if (out.exitCode() != 0) {
                String raw = (out.stderr() == null || out.stderr().isBlank()) ? out.stdout() : out.stderr();
                String cleaned = raw.replace(tempDir.toAbsolutePath() + "/", "");
                Integer line = extractLineNumber(cleaned);
                return new TraceError("compile", cleaned.trim(), line);
            }
            return null;
        } catch (IOException e) {
            return compileWithSystemCompiler(tempDir, sourceFile);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return new TraceError("compile", "Quá trình biên dịch bị gián đoạn", null);
        }
    }

    private TraceError compileWithSystemCompiler(Path tempDir, Path sourceFile) {
        JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();
        if (compiler == null) {
            return new TraceError("compile", "Không tìm thấy trình biên dịch Java (javac)", null);
        }
        DiagnosticCollector<JavaFileObject> diagnostics = new DiagnosticCollector<>();
        try (StandardJavaFileManager fileManager = compiler.getStandardFileManager(diagnostics, null, StandardCharsets.UTF_8)) {
            Iterable<? extends JavaFileObject> units = fileManager.getJavaFileObjectsFromPaths(List.of(sourceFile));
            List<String> options = List.of("-g", "-encoding", "UTF-8", "-d", tempDir.toAbsolutePath().toString());
            Boolean ok = compiler.getTask(null, fileManager, diagnostics, options, null, units).call();
            if (Boolean.TRUE.equals(ok)) {
                return null;
            }
            StringBuilder msg = new StringBuilder();
            Integer firstLine = null;
            for (Diagnostic<? extends JavaFileObject> d : diagnostics.getDiagnostics()) {
                if (d.getKind() == Diagnostic.Kind.ERROR) {
                    if (firstLine == null && d.getLineNumber() > 0) {
                        firstLine = (int) d.getLineNumber();
                    }
                    msg.append("Dòng ").append(d.getLineNumber()).append(": ").append(d.getMessage(null)).append('\n');
                }
            }
            return new TraceError("compile", msg.toString().trim(), firstLine);
        } catch (IOException ex) {
            return new TraceError("compile", "Lỗi khi biên dịch Java: " + ex.getMessage(), null);
        }
    }

    private Integer extractLineNumber(String errorText) {
        Matcher m = JAVAC_LINE_PATTERN.matcher(errorText);
        if (m.find()) {
            try {
                return Integer.parseInt(m.group(1));
            } catch (NumberFormatException ignored) {
            }
        }
        return null;
    }

    private TraceResult runWithJdi(Path tempDir, SourceInfo sourceInfo, String stdin) {
        LaunchingConnector connector = Bootstrap.virtualMachineManager().defaultConnector();
        Map<String, Connector.Argument> args = connector.defaultArguments();
        args.get("main").setValue(sourceInfo.fullClassName());
        args.get("options").setValue("-Xmx128m -XX:MaxMetaspaceSize=64m -cp " + tempDir.toAbsolutePath());
        if (args.containsKey("suspend")) {
            args.get("suspend").setValue("true");
        }

        VirtualMachine vm = null;
        Process proc = null;
        ScheduledExecutorService watchdog = Executors.newSingleThreadScheduledExecutor(r -> {
            Thread t = new Thread(r, "jdi-watchdog");
            t.setDaemon(true);
            return t;
        });
        ScheduledFuture<?> watchdogTask = null;

        ByteArrayOutputStream stdoutBuf = new ByteArrayOutputStream();
        ByteArrayOutputStream stderrBuf = new ByteArrayOutputStream();
        Object stdoutLock = new Object();
        AtomicBoolean timedOut = new AtomicBoolean(false);
        AtomicBoolean outputTruncated = new AtomicBoolean(false);
        Thread stdoutThread = null;
        Thread stderrThread = null;

        List<Step> steps = new ArrayList<>();
        boolean stepTruncated = false;
        TraceError runtimeError = null;

        try {
            vm = connector.launch(args);
            proc = vm.process();

            if (!stdin.isEmpty()) {
                try (OutputStream os = proc.getOutputStream()) {
                    os.write(stdin.getBytes(StandardCharsets.UTF_8));
                    os.flush();
                } catch (IOException ignored) {
                }
            } else {
                try {
                    proc.getOutputStream().close();
                } catch (IOException ignored) {
                }
            }

            int maxOut = properties.getMaxOutputBytes();
            stdoutThread = startLockedReader(proc.getInputStream(), stdoutBuf, stdoutLock, maxOut, outputTruncated);
            stderrThread = startLockedReader(proc.getErrorStream(), stderrBuf, new Object(), maxOut, new AtomicBoolean());

            final VirtualMachine vmRef = vm;
            final Process procRef = proc;
            watchdogTask = watchdog.schedule(() -> {
                timedOut.set(true);
                try {
                    vmRef.exit(1);
                } catch (Exception ignored) {
                }
                processRunner.killProcessTree(procRef);
            }, properties.getTimeoutMs(), TimeUnit.MILLISECONDS);

            EventRequestManager erm = vm.eventRequestManager();

            ClassPrepareRequest cpr = erm.createClassPrepareRequest();
            cpr.addClassFilter(sourceInfo.fullClassName());
            cpr.setSuspendPolicy(EventRequest.SUSPEND_ALL);
            cpr.enable();

            ExceptionRequest excReq = erm.createExceptionRequest(null, false, true);
            excReq.setSuspendPolicy(EventRequest.SUSPEND_ALL);
            excReq.enable();

            vm.resume();

            EventQueue queue = vm.eventQueue();
            boolean running = true;
            boolean tracingActive = false;
            BreakpointRequest mainBreakpoint = null;
            ThreadReference mainThread = null;

            Deque<Integer> callIdStack = new ArrayDeque<>();
            int nextCallId = 1;
            int lastCallLine = -1;
            int lastCallDepth = -1;

            while (running && !timedOut.get()) {
                EventSet eventSet;
                try {
                    eventSet = queue.remove(200);
                } catch (VMDisconnectedException e) {
                    break;
                }
                if (eventSet == null) {
                    continue;
                }

                try {
                    EventIterator it = eventSet.eventIterator();
                    while (it.hasNext()) {
                        Event event = it.nextEvent();

                        if (event instanceof VMDeathEvent || event instanceof VMDisconnectEvent) {
                            running = false;
                            break;
                        }

                        if (event instanceof ClassPrepareEvent cpe) {
                            ReferenceType refType = cpe.referenceType();
                            List<Method> mains = refType.methodsByName("main");
                            if (!mains.isEmpty() && mains.get(0).location() != null) {
                                mainBreakpoint = erm.createBreakpointRequest(mains.get(0).location());
                                mainBreakpoint.setSuspendPolicy(EventRequest.SUSPEND_ALL);
                                mainBreakpoint.enable();
                            }
                            cpr.disable();
                        } else if (event instanceof BreakpointEvent bpe && !tracingActive) {
                            tracingActive = true;
                            mainThread = bpe.thread();
                            if (mainBreakpoint != null) {
                                mainBreakpoint.disable();
                            }

                            int callId = nextCallId++;
                            callIdStack.push(callId);
                            int line = bpe.location().lineNumber();
                            lastCallLine = line;
                            lastCallDepth = 1;

                            Step step = captureStep(
                                    mainThread,
                                    sourceInfo.sourceFileName(),
                                    line,
                                    "call",
                                    callIdStack,
                                    callId,
                                    null,
                                    null,
                                    readLockedOutput(stdoutBuf, stdoutLock)
                            );
                            if (step != null) {
                                steps.add(step);
                            }

                            StepRequest stepReq = erm.createStepRequest(
                                    mainThread, StepRequest.STEP_LINE, StepRequest.STEP_INTO
                            );
                            for (String filter : EXCLUDED_CLASS_FILTERS) {
                                stepReq.addClassExclusionFilter(filter);
                            }
                            stepReq.setSuspendPolicy(EventRequest.SUSPEND_ALL);
                            stepReq.enable();

                            MethodEntryRequest entryReq = erm.createMethodEntryRequest();
                            entryReq.addThreadFilter(mainThread);
                            for (String filter : EXCLUDED_CLASS_FILTERS) {
                                entryReq.addClassExclusionFilter(filter);
                            }
                            entryReq.setSuspendPolicy(EventRequest.SUSPEND_ALL);
                            entryReq.enable();

                            MethodExitRequest exitReq = erm.createMethodExitRequest();
                            exitReq.addThreadFilter(mainThread);
                            for (String filter : EXCLUDED_CLASS_FILTERS) {
                                exitReq.addClassExclusionFilter(filter);
                            }
                            exitReq.setSuspendPolicy(EventRequest.SUSPEND_ALL);
                            exitReq.enable();
                        } else if (event instanceof MethodEntryEvent mee && tracingActive) {
                            Method method = mee.method();
                            Location loc = mee.location();
                            if (isUserMethodLocation(method, loc, sourceInfo.sourceFileName())) {
                                Integer parentId = callIdStack.peek();
                                int callId = nextCallId++;
                                callIdStack.push(callId);
                                int line = loc.lineNumber();
                                lastCallLine = line;
                                lastCallDepth = callIdStack.size();

                                Step step = captureStep(
                                        mee.thread(),
                                        sourceInfo.sourceFileName(),
                                        line,
                                        "call",
                                        callIdStack,
                                        callId,
                                        parentId,
                                        null,
                                        readLockedOutput(stdoutBuf, stdoutLock)
                                );
                                if (step != null) {
                                    steps.add(step);
                                }
                            }
                        } else if (event instanceof StepEvent se && tracingActive) {
                            Location loc = se.location();
                            if (isUserLocation(loc, sourceInfo.sourceFileName())) {
                                int line = loc.lineNumber();
                                int currentDepth = callIdStack.size();
                                if (line == lastCallLine && currentDepth == lastCallDepth) {
                                    lastCallLine = -1;
                                    lastCallDepth = -1;
                                } else {
                                    lastCallLine = -1;
                                    lastCallDepth = -1;
                                    Integer currentCallId = callIdStack.peek();
                                    Integer parentId = peekSecond(callIdStack);
                                    Step step = captureStep(
                                            se.thread(),
                                            sourceInfo.sourceFileName(),
                                            line,
                                            "step",
                                            callIdStack,
                                            currentCallId,
                                            parentId,
                                            null,
                                            readLockedOutput(stdoutBuf, stdoutLock)
                                    );
                                    if (step != null) {
                                        steps.add(step);
                                    }
                                }
                            }
                        } else if (event instanceof MethodExitEvent mxe && tracingActive) {
                            Method method = mxe.method();
                            Location loc = mxe.location();
                            if (isUserMethodLocation(method, loc, sourceInfo.sourceFileName()) && !callIdStack.isEmpty()) {
                                int line = loc.lineNumber();
                                Integer exitingCallId = callIdStack.peek();
                                Integer parentId = peekSecond(callIdStack);
                                Map<String, Value> heap = new LinkedHashMap<>();
                                Value retVal = convertJdiValue(mxe.returnValue(), sourceInfo.sourceFileName(), heap, 0);
                                if ("void".equals(method.returnTypeName())) {
                                    retVal = null;
                                }
                                Step step = captureStep(
                                        mxe.thread(),
                                        sourceInfo.sourceFileName(),
                                        line,
                                        "return",
                                        callIdStack,
                                        exitingCallId,
                                        parentId,
                                        retVal,
                                        readLockedOutput(stdoutBuf, stdoutLock),
                                        heap
                                );
                                if (step != null) {
                                    steps.add(step);
                                }
                                callIdStack.pop();
                                lastCallLine = -1;
                                lastCallDepth = -1;
                            }
                        } else if (event instanceof ExceptionEvent ee) {
                            ObjectReference excObj = ee.exception();
                            String excClass = simpleName(excObj.referenceType().name());
                            String detail = extractExceptionMessage(excObj);
                            String msg = detail != null && !detail.isBlank()
                                    ? excClass + ": " + detail
                                    : excClass;
                            Integer userLine = findTopUserLine(ee.thread(), sourceInfo.sourceFileName());
                            if (userLine == null && ee.location() != null && ee.location().lineNumber() > 0) {
                                userLine = ee.location().lineNumber();
                            }

                            if (tracingActive && userLine != null) {
                                Integer currentCallId = callIdStack.peek();
                                Integer parentId = peekSecond(callIdStack);
                                Step step = captureStep(
                                        ee.thread(),
                                        sourceInfo.sourceFileName(),
                                        userLine,
                                        "exception",
                                        callIdStack,
                                        currentCallId,
                                        parentId,
                                        null,
                                        readLockedOutput(stdoutBuf, stdoutLock)
                                );
                                if (step != null) {
                                    steps.add(step);
                                }
                            }
                            runtimeError = new TraceError("runtime", msg, userLine);
                            running = false;
                            break;
                        }

                        if (steps.size() >= properties.getMaxSteps()) {
                            stepTruncated = true;
                            running = false;
                            break;
                        }
                    }
                } finally {
                    try {
                        eventSet.resume();
                    } catch (VMDisconnectedException ignored) {
                        running = false;
                    }
                }
            }
        } catch (Exception e) {
            if (!timedOut.get() && runtimeError == null) {
                runtimeError = new TraceError("runtime", "Lỗi thực thi Java: " + e.getMessage(), null);
            }
        } finally {
            if (watchdogTask != null) {
                watchdogTask.cancel(false);
            }
            watchdog.shutdownNow();

            if (vm != null) {
                try {
                    vm.exit(0);
                } catch (Exception ignored) {
                }
            }
            if (proc != null) {
                try {
                    if (!proc.waitFor(500, TimeUnit.MILLISECONDS)) {
                        processRunner.killProcessTree(proc);
                    }
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    processRunner.killProcessTree(proc);
                }
            }
            joinQuietly(stdoutThread);
            joinQuietly(stderrThread);
        }

        String finalStdout = readLockedOutput(stdoutBuf, stdoutLock);
        if (!steps.isEmpty()) {
            Step last = steps.get(steps.size() - 1);
            if (!finalStdout.equals(last.stdout()) && finalStdout.length() > (last.stdout() == null ? 0 : last.stdout().length())) {
                steps.set(steps.size() - 1, new Step(
                        last.line(),
                        last.event(),
                        last.stack(),
                        last.heap(),
                        finalStdout,
                        last.callId(),
                        last.parentCallId(),
                        last.returnValue()
                ));
            }
        }

        if (timedOut.get()) {
            return TraceResult.error(
                    "java",
                    steps,
                    finalStdout,
                    new TraceError("timeout", "Chương trình chạy quá thời gian cho phép (" + (properties.getTimeoutMs() / 1000) + " giây)", null),
                    true
            );
        }

        if (runtimeError != null) {
            return TraceResult.error("java", steps, finalStdout, runtimeError, stepTruncated || outputTruncated.get());
        }

        String stderrText = stderrBuf.toString(StandardCharsets.UTF_8).trim();
        if (steps.isEmpty() && !stderrText.isEmpty()) {
            return TraceResult.error("java", steps, finalStdout, new TraceError("runtime", stderrText, null), false);
        }

        return TraceResult.success("java", steps, finalStdout, stepTruncated || outputTruncated.get());
    }

    private boolean isUserLocation(Location loc, String sourceFileName) {
        if (loc == null || loc.lineNumber() <= 0) {
            return false;
        }
        try {
            return sourceFileName.equals(loc.sourceName());
        } catch (AbsentInformationException e) {
            return false;
        }
    }

    private boolean isUserMethodLocation(Method method, Location loc, String sourceFileName) {
        if (method == null || method.isSynthetic() || method.isBridge() || method.isStaticInitializer()) {
            return false;
        }
        return isUserLocation(loc, sourceFileName);
    }

    private Integer findTopUserLine(ThreadReference thread, String sourceFileName) {
        try {
            for (StackFrame sf : thread.frames()) {
                Location loc = sf.location();
                if (isUserLocation(loc, sourceFileName)) {
                    return loc.lineNumber();
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private Step captureStep(
            ThreadReference thread,
            String sourceFileName,
            int line,
            String event,
            Deque<Integer> callIdStack,
            Integer callId,
            Integer parentCallId,
            Value returnValue,
            String stdout
    ) {
        return captureStep(thread, sourceFileName, line, event, callIdStack, callId, parentCallId, returnValue, stdout, new LinkedHashMap<>());
    }

    private Step captureStep(
            ThreadReference thread,
            String sourceFileName,
            int line,
            String event,
            Deque<Integer> callIdStack,
            Integer callId,
            Integer parentCallId,
            Value returnValue,
            String stdout,
            Map<String, Value> heap
    ) {
        try {
            List<StackFrame> allFrames = thread.frames();
            List<StackFrame> userFramesTopDown = new ArrayList<>();
            for (StackFrame sf : allFrames) {
                if (isUserLocation(sf.location(), sourceFileName)) {
                    userFramesTopDown.add(sf);
                }
            }
            if (userFramesTopDown.isEmpty()) {
                return null;
            }

            // Convert to bottom-up order: [main, ..., current]
            Collections.reverse(userFramesTopDown);

            List<Integer> callIdsBottomUp = new ArrayList<>(callIdStack);
            Collections.reverse(callIdsBottomUp);

            List<Frame> frames = new ArrayList<>(userFramesTopDown.size());
            for (int idx = 0; idx < userFramesTopDown.size(); idx++) {
                StackFrame sf = userFramesTopDown.get(idx);
                Location loc = sf.location();
                Method m = loc.method();
                String funcName = m.isConstructor() ? simpleName(m.declaringType().name()) : m.name();

                Map<String, Value> locals = new LinkedHashMap<>();
                try {
                    List<LocalVariable> vars = sf.visibleVariables();
                    Map<LocalVariable, com.sun.jdi.Value> varValues = sf.getValues(vars);
                    for (LocalVariable lv : vars) {
                        String varName = lv.name();
                        if ("args".equals(varName) && "main".equals(m.name())) {
                            continue;
                        }
                        if (varName.startsWith("$") || varName.startsWith("this$")) {
                            continue;
                        }
                        com.sun.jdi.Value rawVal = varValues.get(lv);
                        locals.put(varName, convertJdiValue(rawVal, sourceFileName, heap, 0));
                    }
                } catch (AbsentInformationException | ObjectCollectedException ignored) {
                }

                Integer frameCallId = idx < callIdsBottomUp.size() ? callIdsBottomUp.get(idx) : null;
                frames.add(new Frame(funcName, loc.lineNumber(), frameCallId, locals));
            }

            return new Step(
                    line,
                    event,
                    frames,
                    heap.isEmpty() ? null : heap,
                    stdout,
                    callId,
                    parentCallId,
                    returnValue
            );
        } catch (Exception e) {
            return null;
        }
    }

    private Value convertJdiValue(com.sun.jdi.Value val, String sourceFileName, Map<String, Value> heap, int depth) {
        if (val == null) {
            return Value.ofNull();
        }
        try {
            if (val instanceof PrimitiveValue) {
                if (val instanceof BooleanValue bv) {
                    return Value.ofBool(bv.value());
                }
                if (val instanceof CharValue cv) {
                    return Value.ofChar(cv.value());
                }
                if (val instanceof ByteValue bv) {
                    return Value.ofInt(bv.value());
                }
                if (val instanceof ShortValue sv) {
                    return Value.ofInt(sv.value());
                }
                if (val instanceof IntegerValue iv) {
                    return Value.ofInt(iv.value());
                }
                if (val instanceof LongValue lv) {
                    return Value.ofInt(lv.value());
                }
                if (val instanceof FloatValue fv) {
                    return Value.ofDouble(fv.value());
                }
                if (val instanceof DoubleValue dv) {
                    return Value.ofDouble(dv.value());
                }
            }
            if (val instanceof StringReference sr) {
                return Value.ofString(sr.value());
            }
            if (val instanceof ArrayReference ar) {
                return convertArray(ar, sourceFileName, heap, depth);
            }
            if (val instanceof ObjectReference or) {
                return convertObject(or, sourceFileName, heap, depth);
            }
        } catch (ObjectCollectedException ignored) {
            return Value.ofNull();
        }
        return Value.ofString(val.toString());
    }

    private Value convertArray(ArrayReference ar, String sourceFileName, Map<String, Value> heap, int depth) {
        int len = Math.min(ar.length(), properties.getMaxArrayElements());
        if (len == 0) {
            String typeName = ar.referenceType().name();
            if (typeName.startsWith("[[")) {
                return Value.ofArray2d(List.of());
            }
            return Value.ofArray(List.of());
        }
        List<com.sun.jdi.Value> rawElements = ar.getValues(0, len);
        boolean is2d = ar.referenceType().name().startsWith("[[");
        List<Value> converted = new ArrayList<>(len);
        for (com.sun.jdi.Value elem : rawElements) {
            converted.add(convertJdiValue(elem, sourceFileName, heap, depth + 1));
        }
        return is2d ? Value.ofArray2d(converted) : Value.ofArray(converted);
    }

    private Value convertObject(ObjectReference or, String sourceFileName, Map<String, Value> heap, int depth) {
        ReferenceType refType = or.referenceType();
        String typeName = refType.name();

        if (BOXED_PRIMITIVES.contains(typeName)) {
            Field valueField = refType.fieldByName("value");
            if (valueField != null) {
                return convertJdiValue(or.getValue(valueField), sourceFileName, heap, depth);
            }
        }

        // Handle Java Collections cleanly without invoking methods on the suspended VM
        Value collectionValue = tryConvertCollection(or, refType, typeName, sourceFileName, heap, depth);
        if (collectionValue != null) {
            return collectionValue;
        }

        // Check if this is a user-defined class from the user's source file
        boolean isUserClass = false;
        try {
            isUserClass = sourceFileName.equals(refType.sourceName());
        } catch (AbsentInformationException ignored) {
        }

        if (isUserClass) {
            String objId = String.valueOf(or.uniqueID());
            if (heap.containsKey(objId)) {
                return Value.ofRef(objId);
            }
            if (heap.size() >= properties.getMaxHeapObjects()) {
                return Value.ofRef(objId);
            }
            // Reserve slot to prevent infinite cycles on self-referencing structures
            heap.put(objId, Value.ofObject(simpleName(typeName), Map.of()));

            Map<String, Value> fields = new LinkedHashMap<>();
            for (Field field : refType.allFields()) {
                if (field.isStatic() || field.isSynthetic()) {
                    continue;
                }
                if (field.name().startsWith("this$")) {
                    continue;
                }
                com.sun.jdi.Value fieldVal = or.getValue(field);
                fields.put(field.name(), convertJdiValue(fieldVal, sourceFileName, heap, depth + 1));
            }
            heap.put(objId, Value.ofObject(simpleName(typeName), fields));
            return Value.ofRef(objId);
        }

        if ("java.lang.StringBuilder".equals(typeName) || "java.lang.StringBuffer".equals(typeName)) {
            return Value.ofObject(simpleName(typeName), Map.of());
        }

        if (depth >= 2) {
            return Value.ofObject(simpleName(typeName), Map.of());
        }
        return Value.ofObject(simpleName(typeName), Map.of());
    }

    private Value tryConvertCollection(
            ObjectReference or,
            ReferenceType refType,
            String typeName,
            String sourceFileName,
            Map<String, Value> heap,
            int depth
    ) {
        if ("java.util.ArrayList".equals(typeName) || "java.util.Arrays$ArrayList".equals(typeName)) {
            return extractBackingArray(or, refType, "elementData", "size", "list", sourceFileName, heap, depth);
        }
        if ("java.util.Stack".equals(typeName)) {
            return extractBackingArray(or, refType, "elementData", "elementCount", "stack", sourceFileName, heap, depth);
        }
        if ("java.util.Vector".equals(typeName)) {
            return extractBackingArray(or, refType, "elementData", "elementCount", "list", sourceFileName, heap, depth);
        }
        if ("java.util.PriorityQueue".equals(typeName)) {
            return extractBackingArray(or, refType, "queue", "size", "queue", sourceFileName, heap, depth);
        }
        if ("java.util.ArrayDeque".equals(typeName)) {
            return extractArrayDeque(or, refType, sourceFileName, heap, depth);
        }
        if ("java.util.LinkedList".equals(typeName)) {
            return extractLinkedList(or, refType, sourceFileName, heap, depth);
        }
        if ("java.util.HashMap".equals(typeName) || "java.util.LinkedHashMap".equals(typeName)) {
            return extractHashMap(or, refType, sourceFileName, heap, depth);
        }
        if ("java.util.HashSet".equals(typeName) || "java.util.LinkedHashSet".equals(typeName)) {
            Field mapField = refType.fieldByName("map");
            if (mapField != null && or.getValue(mapField) instanceof ObjectReference mapObj) {
                Value mapVal = extractHashMap(mapObj, mapObj.referenceType(), sourceFileName, heap, depth);
                if (mapVal != null && mapVal.fields() != null) {
                    List<Value> keys = new ArrayList<>();
                    for (String k : mapVal.fields().keySet()) {
                        keys.add(parseKeyString(k));
                    }
                    return Value.ofArray(keys, "set");
                }
            }
        }
        return null;
    }

    private Value extractBackingArray(
            ObjectReference or,
            ReferenceType refType,
            String arrayFieldName,
            String sizeFieldName,
            String kind,
            String sourceFileName,
            Map<String, Value> heap,
            int depth
    ) {
        Field arrField = refType.fieldByName(arrayFieldName);
        if (arrField == null) {
            arrField = refType.fieldByName("a");
        }
        if (arrField == null) {
            return null;
        }
        com.sun.jdi.Value arrVal = or.getValue(arrField);
        if (!(arrVal instanceof ArrayReference ar)) {
            return Value.ofArray(List.of(), kind);
        }
        int size = ar.length();
        Field sizeField = refType.fieldByName(sizeFieldName);
        if (sizeField != null && or.getValue(sizeField) instanceof IntegerValue iv) {
            size = Math.min(iv.value(), ar.length());
        }
        int limit = Math.min(Math.max(size, 0), properties.getMaxArrayElements());
        List<Value> items = new ArrayList<>(limit);
        if (limit > 0) {
            for (com.sun.jdi.Value v : ar.getValues(0, limit)) {
                items.add(convertJdiValue(v, sourceFileName, heap, depth + 1));
            }
        }
        return Value.ofArray(items, kind);
    }

    private Value extractArrayDeque(
            ObjectReference or,
            ReferenceType refType,
            String sourceFileName,
            Map<String, Value> heap,
            int depth
    ) {
        Field elemField = refType.fieldByName("elements");
        Field headField = refType.fieldByName("head");
        Field tailField = refType.fieldByName("tail");
        if (elemField == null || headField == null || tailField == null) {
            return null;
        }
        if (!(or.getValue(elemField) instanceof ArrayReference ar)) {
            return Value.ofArray(List.of(), "queue");
        }
        int head = ((IntegerValue) or.getValue(headField)).value();
        int tail = ((IntegerValue) or.getValue(tailField)).value();
        int cap = ar.length();
        List<Value> items = new ArrayList<>();
        if (cap > 0) {
            int idx = head;
            while (idx != tail && items.size() < properties.getMaxArrayElements()) {
                items.add(convertJdiValue(ar.getValue(idx), sourceFileName, heap, depth + 1));
                idx = (idx + 1) % cap;
            }
        }
        return Value.ofArray(items, "queue");
    }

    private Value extractLinkedList(
            ObjectReference or,
            ReferenceType refType,
            String sourceFileName,
            Map<String, Value> heap,
            int depth
    ) {
        Field firstField = refType.fieldByName("first");
        if (firstField == null) {
            return null;
        }
        List<Value> items = new ArrayList<>();
        com.sun.jdi.Value curr = or.getValue(firstField);
        while (curr instanceof ObjectReference node && items.size() < properties.getMaxArrayElements()) {
            ReferenceType nodeType = node.referenceType();
            Field itemField = nodeType.fieldByName("item");
            Field nextField = nodeType.fieldByName("next");
            if (itemField == null || nextField == null) {
                break;
            }
            items.add(convertJdiValue(node.getValue(itemField), sourceFileName, heap, depth + 1));
            curr = node.getValue(nextField);
        }
        return Value.ofArray(items, "queue");
    }

    private Value extractHashMap(
            ObjectReference or,
            ReferenceType refType,
            String sourceFileName,
            Map<String, Value> heap,
            int depth
    ) {
        Field tableField = refType.fieldByName("table");
        if (tableField == null) {
            return null;
        }
        Map<String, Value> entries = new LinkedHashMap<>();
        if (or.getValue(tableField) instanceof ArrayReference table) {
            int len = table.length();
            for (int i = 0; i < len && entries.size() < properties.getMaxArrayElements(); i++) {
                com.sun.jdi.Value nodeVal = table.getValue(i);
                while (nodeVal instanceof ObjectReference node && entries.size() < properties.getMaxArrayElements()) {
                    ReferenceType nt = node.referenceType();
                    Field kf = nt.fieldByName("key");
                    Field vf = nt.fieldByName("value");
                    Field nf = nt.fieldByName("next");
                    if (kf == null || vf == null) {
                        break;
                    }
                    Value k = convertJdiValue(node.getValue(kf), sourceFileName, heap, depth + 1);
                    Value v = convertJdiValue(node.getValue(vf), sourceFileName, heap, depth + 1);
                    String keyStr = k.value() != null ? String.valueOf(k.value()) : "null";
                    entries.put(keyStr, v);
                    nodeVal = nf != null ? node.getValue(nf) : null;
                }
            }
        }
        return Value.ofObject(simpleName(refType.name()), entries);
    }

    private Value parseKeyString(String k) {
        try {
            return Value.ofInt(Long.parseLong(k));
        } catch (NumberFormatException ignored) {
            return Value.ofString(k);
        }
    }

    private String extractExceptionMessage(ObjectReference excObj) {
        try {
            Field msgField = excObj.referenceType().fieldByName("detailMessage");
            if (msgField != null && excObj.getValue(msgField) instanceof StringReference sr) {
                return sr.value();
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private Integer peekSecond(Deque<Integer> stack) {
        if (stack.size() < 2) {
            return null;
        }
        var it = stack.iterator();
        it.next();
        return it.next();
    }

    private String simpleName(String fullClassName) {
        int dollar = fullClassName.lastIndexOf('$');
        if (dollar >= 0 && dollar + 1 < fullClassName.length()) {
            return fullClassName.substring(dollar + 1);
        }
        int dot = fullClassName.lastIndexOf('.');
        return dot >= 0 ? fullClassName.substring(dot + 1) : fullClassName;
    }

    private Thread startLockedReader(
            InputStream is,
            ByteArrayOutputStream out,
            Object lock,
            int maxBytes,
            AtomicBoolean truncated
    ) {
        Thread thread = new Thread(() -> {
            byte[] buf = new byte[4096];
            int total = 0;
            try (InputStream in = is) {
                int read;
                while ((read = in.read(buf)) != -1) {
                    int remaining = maxBytes - total;
                    if (remaining > 0) {
                        int toWrite = Math.min(remaining, read);
                        synchronized (lock) {
                            out.write(buf, 0, toWrite);
                        }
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
        }, "jdi-stream-reader");
        thread.setDaemon(true);
        thread.start();
        return thread;
    }

    private String readLockedOutput(ByteArrayOutputStream out, Object lock) {
        synchronized (lock) {
            return out.toString(StandardCharsets.UTF_8);
        }
    }

    private void joinQuietly(Thread t) {
        if (t != null) {
            try {
                t.join(500);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
    }
}
