package com.soict.project1.trace;

import com.soict.project1.api.ExampleService;
import com.soict.project1.api.dto.ExampleDto;
import com.soict.project1.trace.model.TraceResult;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
class ExamplesSmokeTest {

    @Autowired
    private ExampleService exampleService;

    @Autowired
    private TracerRegistry tracerRegistry;

    @Test
    void allFourLanguagesHaveCompleteExampleSets() {
        for (String lang : List.of("java", "c", "cpp", "python")) {
            List<ExampleDto> examples = exampleService.getExamples(lang);
            assertThat(examples).as("Examples for " + lang).hasSize(13);
        }
    }

    @Test
    void graphLinkedListAndTreeExamplesTraceCleanlyAcrossAllLanguages() {
        Set<String> targetSuffixes = Set.of(
                "bfs-graph",
                "dfs-graph",
                "reverse-linked-list",
                "binary-tree"
        );

        for (String lang : List.of("java", "c", "cpp", "python")) {
            LanguageTracer tracer = tracerRegistry.getTracer(lang);
            for (ExampleDto ex : exampleService.getExamples(lang)) {
                boolean matches = targetSuffixes.stream().anyMatch(s -> ex.id().endsWith(s));
                if (!matches) continue;

                TraceResult res = tracer.trace(lang, ex.code(), ex.stdin());
                assertThat(res.error()).as("No error for " + ex.id()).isNull();
                assertThat(res.steps()).as("Has steps for " + ex.id()).isNotEmpty();

                if (ex.id().endsWith("reverse-linked-list")) {
                    assertThat(res.stdout().trim()).as("Reversed list stdout for " + ex.id())
                            .isEqualTo("40 30 20 10");
                    boolean hasHeap = res.steps().stream().anyMatch(s -> s.heap() != null && !s.heap().isEmpty());
                    assertThat(hasHeap).as("Has heap for " + ex.id()).isTrue();
                } else if (ex.id().endsWith("binary-tree")) {
                    assertThat(res.stdout().trim()).as("Inorder stdout for " + ex.id())
                            .isEqualTo("1 2 3 4 5 6 7");
                    boolean hasHeap = res.steps().stream().anyMatch(s -> s.heap() != null && !s.heap().isEmpty());
                    assertThat(hasHeap).as("Has heap for " + ex.id()).isTrue();
                } else if (ex.id().endsWith("bfs-graph")) {
                    assertThat(res.stdout().trim()).as("BFS stdout for " + ex.id())
                            .startsWith("0 1 2");
                } else if (ex.id().endsWith("dfs-graph")) {
                    assertThat(res.stdout().trim()).as("DFS stdout for " + ex.id())
                            .startsWith("0 1");
                }
            }
        }
    }
}
