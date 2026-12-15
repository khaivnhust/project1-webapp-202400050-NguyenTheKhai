package com.soict.project1.trace.gdb;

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

class GdbTracerTest {

    private GdbTracer tracer;

    @BeforeEach
    void setUp() {
        TracerProperties props = new TracerProperties();
        props.setTimeoutMs(4500);
        props.setMaxSteps(1500);
        tracer = new GdbTracer(new ProcessRunner(props), props, new ObjectMapper());
    }

    @Test
    void cBubbleSortProducesSortedArrayAndStdout() {
        String code = """
                #include <stdio.h>
                int main() {
                    int arr[] = {5, 1, 8, 2, 3};
                    int n = 5;
                    for (int i = 0; i < n - 1; i++) {
                        for (int j = 0; j < n - 1 - i; j++) {
                            if (arr[j] > arr[j + 1]) {
                                int tmp = arr[j];
                                arr[j] = arr[j + 1];
                                arr[j + 1] = tmp;
                            }
                        }
                    }
                    printf("%d,%d\\n", arr[0], arr[4]);
                    return 0;
                }
                """;

        TraceResult result = tracer.trace("c", code, "");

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
    void cppVectorQueueStackAndStructHeapWork() {
        String code = """
                #include <iostream>
                #include <vector>
                #include <queue>
                #include <stack>
                #include <string>
                using namespace std;

                struct Node {
                    int val;
                    Node* next;
                };

                int main() {
                    vector<int> arr = {5, 1, 8, 2, 3};
                    for (int i = 0; i < (int)arr.size() - 1; i++) {
                        for (int j = 0; j < (int)arr.size() - 1 - i; j++) {
                            if (arr[j] > arr[j + 1]) {
                                int t = arr[j];
                                arr[j] = arr[j + 1];
                                arr[j + 1] = t;
                            }
                        }
                    }
                    queue<int> q;
                    q.push(10);
                    q.push(20);
                    stack<int> st;
                    st.push(7);
                    Node b{20, nullptr};
                    Node a{10, &b};
                    Node* head = &a;
                    string s = "ok";
                    cout << s << " " << arr[0] << "," << arr[4] << endl;
                    return 0;
                }
                """;

        TraceResult result = tracer.trace("cpp", code, "");

        assertThat(result.error()).isNull();
        assertThat(result.stdout().trim()).isEqualTo("ok 1,8");

        Step last = result.steps().get(result.steps().size() - 1);
        Frame mainFrame = last.stack().get(0);
        assertThat(mainFrame.locals().get("arr").elements().stream().map(Value::value).toList())
                .containsExactly(1, 2, 3, 5, 8);
        assertThat(mainFrame.locals().get("q").kind()).isEqualTo("queue");
        assertThat(mainFrame.locals().get("q").elements().stream().map(Value::value).toList())
                .containsExactly(10, 20);
        assertThat(mainFrame.locals().get("st").kind()).isEqualTo("stack");
        assertThat(mainFrame.locals().get("head").type()).isEqualTo("ref");
        assertThat(last.heap()).isNotNull();
        assertThat(last.heap().size()).isGreaterThanOrEqualTo(2);
    }

    @Test
    void recursiveFactorialTracksCallDepthAndReturnValue() {
        String code = """
                #include <stdio.h>
                int fact(int n) {
                    if (n <= 1) return 1;
                    int sub = fact(n - 1);
                    int ans = n * sub;
                    return ans;
                }
                int main() {
                    int res = fact(4);
                    printf("%d\\n", res);
                    return 0;
                }
                """;

        TraceResult result = tracer.trace("c", code, "");

        assertThat(result.error()).isNull();
        assertThat(result.stdout().trim()).isEqualTo("24");

        int maxDepth = result.steps().stream()
                .mapToInt(s -> s.stack().size())
                .max()
                .orElse(0);
        assertThat(maxDepth).isEqualTo(5);

        boolean hasReturn24 = result.steps().stream()
                .anyMatch(s -> "return".equals(s.event())
                        && s.returnValue() != null
                        && Integer.valueOf(24).equals(s.returnValue().value()));
        assertThat(hasReturn24).isTrue();
    }

    @Test
    void compileErrorReportsCompileTypeAndLine() {
        String code = """
                #include <stdio.h>
                int main() {
                    int x = undeclared_var;
                    printf("%d\\n", x);
                    return 0;
                }
                """;

        TraceResult result = tracer.trace("c", code, "");

        assertThat(result.error()).isNotNull();
        assertThat(result.error().type()).isEqualTo("compile");
        assertThat(result.error().line()).isEqualTo(3);
    }

    @Test
    void runtimeDivisionByZeroReportsRuntimeErrorAndLine() {
        String code = """
                #include <stdio.h>
                int main() {
                    int a = 10;
                    int b = 0;
                    int c = a / b;
                    printf("%d\\n", c);
                    return 0;
                }
                """;

        TraceResult result = tracer.trace("c", code, "");

        assertThat(result.error()).isNotNull();
        assertThat(result.error().type()).isEqualTo("runtime");
        assertThat(result.error().line()).isEqualTo(5);
    }

    @Test
    void cppOutOfRangeVectorAtReportsRuntimeErrorAndLine() {
        String code = """
                #include <vector>
                using namespace std;
                int main() {
                    vector<int> a = {1, 2, 3};
                    int x = a.at(10);
                    return x;
                }
                """;

        TraceResult result = tracer.trace("cpp", code, "");

        assertThat(result.error()).isNotNull();
        assertThat(result.error().type()).isEqualTo("runtime");
        assertThat(result.error().line()).isEqualTo(5);
    }

    @Test
    void infiniteLoopStopsWithTruncatedOrTimeout() {
        String code = """
                int main() {
                    int x = 0;
                    while (1) {
                        x++;
                    }
                    return 0;
                }
                """;

        TraceResult result = tracer.trace("c", code, "");

        assertThat(result.truncated() || (result.error() != null && "timeout".equals(result.error().type()))).isTrue();
    }
}
