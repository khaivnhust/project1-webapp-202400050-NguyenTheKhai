package com.soict.project1.trace.java;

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

class JavaTracerTest {

    private JavaTracer tracer;

    @BeforeEach
    void setUp() {
        TracerProperties props = new TracerProperties();
        props.setTimeoutMs(4000);
        props.setMaxSteps(1500);
        tracer = new JavaTracer(new ProcessRunner(props), props);
    }

    @Test
    void bubbleSortProducesSortedArrayAndStdout() {
        String code = """
                public class Main {
                    public static void main(String[] args) {
                        int[] arr = {5, 1, 8, 2, 3};
                        for (int i = 0; i < arr.length - 1; i++) {
                            for (int j = 0; j < arr.length - 1 - i; j++) {
                                if (arr[j] > arr[j + 1]) {
                                    int tmp = arr[j];
                                    arr[j] = arr[j + 1];
                                    arr[j + 1] = tmp;
                                }
                            }
                        }
                        System.out.println(arr[0] + "," + arr[4]);
                    }
                }
                """;

        TraceResult result = tracer.trace(code, "");

        assertThat(result.error()).isNull();
        assertThat(result.truncated()).isFalse();
        assertThat(result.steps()).isNotEmpty();
        assertThat(result.stdout().trim()).isEqualTo("1,8");

        Step lastStep = result.steps().get(result.steps().size() - 1);
        Frame mainFrame = lastStep.stack().get(0);
        Value arrVal = mainFrame.locals().get("arr");
        assertThat(arrVal).isNotNull();
        assertThat(arrVal.type()).isEqualTo("array");
        List<Object> elems = arrVal.elements().stream().map(Value::value).toList();
        assertThat(elems).containsExactly(1L, 2L, 3L, 5L, 8L);
    }

    @Test
    void recursiveFactorialTracksCallStackAndReturnValues() {
        String code = """
                public class Main {
                    static int fact(int n) {
                        if (n <= 1) return 1;
                        return n * fact(n - 1);
                    }
                    public static void main(String[] args) {
                        int res = fact(4);
                        System.out.println(res);
                    }
                }
                """;

        TraceResult result = tracer.trace(code, "");

        assertThat(result.error()).isNull();
        assertThat(result.stdout().trim()).isEqualTo("24");

        int maxDepth = result.steps().stream()
                .mapToInt(s -> s.stack().size())
                .max()
                .orElse(0);
        // main + fact(4) + fact(3) + fact(2) + fact(1) = 5
        assertThat(maxDepth).isEqualTo(5);

        boolean hasChildCall = result.steps().stream()
                .anyMatch(s -> "call".equals(s.event()) && s.parentCallId() != null);
        assertThat(hasChildCall).isTrue();

        boolean hasReturn24 = result.steps().stream()
                .anyMatch(s -> "return".equals(s.event())
                        && s.returnValue() != null
                        && Long.valueOf(24L).equals(s.returnValue().value()));
        assertThat(hasReturn24).isTrue();
    }

    @Test
    void compileErrorReportsCompileTypeAndLine() {
        String code = """
                public class Main {
                    public static void main(String[] args) {
                        int x = 10
                        System.out.println(x);
                    }
                }
                """;

        TraceResult result = tracer.trace(code, "");

        assertThat(result.error()).isNotNull();
        assertThat(result.error().type()).isEqualTo("compile");
        assertThat(result.error().line()).isEqualTo(3);
    }

    @Test
    void runtimeErrorReportsRuntimeTypeAndLine() {
        String code = """
                public class Main {
                    public static void main(String[] args) {
                        int a = 10;
                        int b = 0;
                        int c = a / b;
                        System.out.println(c);
                    }
                }
                """;

        TraceResult result = tracer.trace(code, "");

        assertThat(result.error()).isNotNull();
        assertThat(result.error().type()).isEqualTo("runtime");
        assertThat(result.error().line()).isEqualTo(5);
        assertThat(result.error().message()).contains("ArithmeticException");
    }

    @Test
    void outOfBoundsReportsRuntimeErrorAndLine() {
        String code = """
                public class Main {
                    public static void main(String[] args) {
                        int[] arr = {1, 2, 3};
                        int v = arr[5];
                        System.out.println(v);
                    }
                }
                """;

        TraceResult result = tracer.trace(code, "");

        assertThat(result.error()).isNotNull();
        assertThat(result.error().type()).isEqualTo("runtime");
        assertThat(result.error().line()).isEqualTo(4);
        assertThat(result.error().message()).contains("ArrayIndexOutOfBoundsException");
    }

    @Test
    void infiniteLoopStopsWithTruncatedOrTimeout() {
        String code = """
                public class Main {
                    public static void main(String[] args) {
                        int x = 0;
                        while (true) {
                            x++;
                        }
                    }
                }
                """;

        TraceResult result = tracer.trace(code, "");

        assertThat(result.truncated() || (result.error() != null && "timeout".equals(result.error().type()))).isTrue();
    }

    @Test
    void linkedListAndQueuePopulateHeapAndKind() {
        String code = """
                import java.util.*;
                public class Main {
                    static class Node {
                        int val;
                        Node next;
                        Node(int v) { this.val = v; }
                    }
                    public static void main(String[] args) {
                        Node a = new Node(10);
                        a.next = new Node(20);
                        Queue<Integer> q = new ArrayDeque<>();
                        q.add(1);
                        q.add(2);
                        System.out.println(a.val + a.next.val);
                    }
                }
                """;

        TraceResult result = tracer.trace(code, "");

        assertThat(result.error()).isNull();
        assertThat(result.stdout().trim()).isEqualTo("30");

        Step last = result.steps().get(result.steps().size() - 1);
        Frame mainFrame = last.stack().get(0);
        assertThat(mainFrame.locals().get("a").type()).isEqualTo("ref");
        assertThat(last.heap()).isNotNull();
        assertThat(last.heap().size()).isGreaterThanOrEqualTo(2);

        Value qVal = mainFrame.locals().get("q");
        assertThat(qVal.type()).isEqualTo("array");
        assertThat(qVal.kind()).isEqualTo("queue");
        assertThat(qVal.elements().stream().map(Value::value).toList()).containsExactly(1L, 2L);
    }
}
