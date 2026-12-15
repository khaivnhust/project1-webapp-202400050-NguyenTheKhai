package com.soict.project1.trace.python;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.soict.project1.config.TracerProperties;
import com.soict.project1.sandbox.ProcessRunner;
import com.soict.project1.trace.model.Frame;
import com.soict.project1.trace.model.Step;
import com.soict.project1.trace.model.TraceResult;
import com.soict.project1.trace.model.Value;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PythonTracerTest {

    private PythonTracer tracer;

    @BeforeEach
    void setUp() {
        TracerProperties props = new TracerProperties();
        props.setTimeoutMs(4000);
        props.setMaxSteps(1500);
        tracer = new PythonTracer(new ProcessRunner(props), props, new ObjectMapper());
    }

    @Test
    void bubbleSortSortsArrayAndMatchesExpectedFinalState() {
        String code = """
                arr = [5, 1, 8, 2, 3]
                n = len(arr)
                for i in range(n - 1):
                    for j in range(n - 1 - i):
                        if arr[j] > arr[j + 1]:
                            arr[j], arr[j + 1] = arr[j + 1], arr[j]
                print(arr[0], arr[-1], sep=",")
                """;

        TraceResult result = tracer.trace(code, "");

        assertThat(result.error()).isNull();
        assertThat(result.truncated()).isFalse();
        assertThat(result.steps()).isNotEmpty();
        assertThat(result.stdout().trim()).isEqualTo("1,8");

        Step last = result.steps().get(result.steps().size() - 1);
        Frame mainFrame = last.stack().get(0);
        Value arrVal = mainFrame.locals().get("arr");
        assertThat(arrVal).isNotNull();
        assertThat(arrVal.type()).isEqualTo("array");
        List<Object> elems = arrVal.elements().stream().map(Value::value).toList();
        assertThat(elems).containsExactly(1, 2, 3, 5, 8);
    }

    @Test
    void recursiveFactorialTracksCallDepthAndReturnValue() {
        String code = """
                def fact(n):
                    if n <= 1:
                        return 1
                    return n * fact(n - 1)

                res = fact(4)
                print(res)
                """;

        TraceResult result = tracer.trace(code, "");

        assertThat(result.error()).isNull();
        assertThat(result.stdout().trim()).isEqualTo("24");

        int maxDepth = result.steps().stream()
                .mapToInt(s -> s.stack().size())
                .max()
                .orElse(0);
        assertThat(maxDepth).isEqualTo(5);

        boolean hasChildCall = result.steps().stream()
                .anyMatch(s -> "call".equals(s.event()) && s.parentCallId() != null);
        assertThat(hasChildCall).isTrue();

        boolean hasReturn24 = result.steps().stream()
                .anyMatch(s -> "return".equals(s.event())
                        && s.returnValue() != null
                        && Integer.valueOf(24).equals(s.returnValue().value()));
        assertThat(hasReturn24).isTrue();
    }

    @Test
    void syntaxErrorReportsCompileTypeAndLine() {
        String code = """
                x = 1
                if x == 1
                    print(x)
                """;

        TraceResult result = tracer.trace(code, "");

        assertThat(result.error()).isNotNull();
        assertThat(result.error().type()).isEqualTo("compile");
        assertThat(result.error().line()).isEqualTo(2);
    }

    @Test
    void runtimeErrorReportsRuntimeTypeAndLine() {
        String code = """
                a = 10
                b = 0
                c = a // b
                print(c)
                """;

        TraceResult result = tracer.trace(code, "");

        assertThat(result.error()).isNotNull();
        assertThat(result.error().type()).isEqualTo("runtime");
        assertThat(result.error().line()).isEqualTo(3);
        assertThat(result.error().message()).contains("ZeroDivisionError");
    }

    @Test
    void indexOutOfRangeReportsRuntimeErrorAndLine() {
        String code = """
                arr = [1, 2, 3]
                val = arr[10]
                print(val)
                """;

        TraceResult result = tracer.trace(code, "");

        assertThat(result.error()).isNotNull();
        assertThat(result.error().type()).isEqualTo("runtime");
        assertThat(result.error().line()).isEqualTo(2);
        assertThat(result.error().message()).contains("IndexError");
    }

    @Test
    void infiniteLoopTruncatesCleanly() {
        String code = """
                x = 0
                while True:
                    x += 1
                """;

        TraceResult result = tracer.trace(code, "");

        assertThat(result.truncated() || (result.error() != null && "timeout".equals(result.error().type()))).isTrue();
    }

    @Test
    void heapObjectsDequeAndStdinWorkProperly() {
        String code = """
                from collections import deque
                class Node:
                    def __init__(self, val):
                        self.val = val
                        self.next = None

                n = int(input())
                head = Node(n)
                head.next = Node(n + 5)
                q = deque([1, 2, 3])
                grid = [[1, 2], [3, 4]]
                print(head.val, head.next.val)
                """;

        TraceResult result = tracer.trace(code, "10\n");

        assertThat(result.error()).isNull();
        assertThat(result.stdout().trim()).isEqualTo("10 15");

        Step last = result.steps().get(result.steps().size() - 1);
        Frame frame = last.stack().get(0);
        assertThat(frame.locals().get("head").type()).isEqualTo("ref");
        assertThat(last.heap()).isNotNull();
        assertThat(last.heap().size()).isGreaterThanOrEqualTo(2);
        assertThat(frame.locals().get("q").kind()).isEqualTo("queue");
        assertThat(frame.locals().get("grid").type()).isEqualTo("array2d");
    }
}
