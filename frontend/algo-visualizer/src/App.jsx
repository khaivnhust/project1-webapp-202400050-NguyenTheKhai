import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Chip,
  CssBaseline,
  Paper,
  Stack,
  ThemeProvider,
  Typography,
  useMediaQuery,
} from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { fetchExamples, fetchLanguages, runTrace } from './api/traceApi';
import { usePlayback } from './hooks/usePlayback';
import { computeTraceMetrics, filterImportantSteps, narrateStep } from './animation/diff';
import { buildAppTheme, MONO_FONT } from './theme';
import Toolbar from './components/Toolbar.jsx';
import CodeEditor from './components/CodeEditor.jsx';
import PlaybackControls from './components/PlaybackControls.jsx';
import StepNarrator from './components/StepNarrator.jsx';
import VariablesPanel from './components/VariablesPanel.jsx';
import LinkedStructureView from './components/LinkedStructureView.jsx';
import CallStackPanel from './components/CallStackPanel.jsx';
import RecursionTreeView from './components/RecursionTreeView.jsx';
import OutputPanel from './components/OutputPanel.jsx';
import ErrorBanner from './components/ErrorBanner.jsx';

const DEFAULT_SNIPPETS = {
  java: `public class Main {
    public static void main(String[] args) {
        int[] arr = {5, 2, 8, 1, 3};
        for (int i = 0; i < arr.length - 1; i++) {
            for (int j = 0; j < arr.length - 1 - i; j++) {
                if (arr[j] > arr[j + 1]) {
                    int tmp = arr[j];
                    arr[j] = arr[j + 1];
                    arr[j + 1] = tmp;
                }
            }
        }
        System.out.println("Done");
    }
}
`,
  python: `arr = [5, 2, 8, 1, 3]
for i in range(len(arr) - 1):
    for j in range(len(arr) - 1 - i):
        if arr[j] > arr[j + 1]:
            arr[j], arr[j + 1] = arr[j + 1], arr[j]
print(arr)
`,
  c: `#include <stdio.h>

int main() {
    int arr[] = {5, 2, 8, 1, 3};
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
    return 0;
}
`,
  cpp: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> arr = {5, 2, 8, 1, 3};
    int n = (int)arr.size();
    for (int i = 0; i < n - 1; i++) {
        for (int j = 0; j < n - 1 - i; j++) {
            if (arr[j] > arr[j + 1]) {
                int tmp = arr[j];
                arr[j] = arr[j + 1];
                arr[j + 1] = tmp;
            }
        }
    }
    return 0;
}
`,
};

function readInitialTheme() {
  try {
    const saved = localStorage.getItem('algo-viz-theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {}
  return 'light';
}

export default function App() {
  const [themeMode, setThemeMode] = useState(readInitialTheme);
  const theme = useMemo(() => buildAppTheme(themeMode), [themeMode]);
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));

  const [languages, setLanguages] = useState(['java', 'c', 'cpp', 'python']);
  const [language, setLanguage] = useState('java');
  const [examples, setExamples] = useState([]);
  const [selectedExampleId, setSelectedExampleId] = useState('');
  const [code, setCode] = useState(DEFAULT_SNIPPETS.java);
  const [stdin, setStdin] = useState('');
  const [running, setRunning] = useState(false);
  const [trace, setTrace] = useState(null);
  const [elapsedMs, setElapsedMs] = useState(null);
  const [requestError, setRequestError] = useState(null);
  const [animationsEnabled, setAnimationsEnabled] = useState(true);
  const [importantOnly, setImportantOnly] = useState(false);
  const [inspectedFrameIndex, setInspectedFrameIndex] = useState(null);

  // Resizable split pane percentage for left editor column (28% .. 66%)
  const [splitPct, setSplitPct] = useState(43);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const workspaceRef = useRef(null);

  const toggleTheme = () => {
    setThemeMode((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('algo-viz-theme', next);
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    if (!draggingSplit) return undefined;
    const handleMove = (e) => {
      const container = workspaceRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.max(28, Math.min(66, pct)));
    };
    const handleUp = () => setDraggingSplit(false);
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [draggingSplit]);

  const rawSteps = trace?.steps || [];
  const steps = useMemo(
    () => (importantOnly ? filterImportantSteps(rawSteps) : rawSteps),
    [rawSteps, importantOnly]
  );

  const playback = usePlayback(steps.length);

  // Reset frame inspector when stepping changes
  useEffect(() => {
    setInspectedFrameIndex(null);
  }, [playback.stepIndex, trace]);

  useEffect(() => {
    if (trace?.error && trace.error.type === 'runtime' && steps.length > 0) {
      playback.goTo(steps.length - 1);
    }
  }, [trace, steps.length]);

  useEffect(() => {
    fetchLanguages()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          setLanguages(list);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    fetchExamples(language)
      .then((list) => {
        if (!active) return;
        const safeList = Array.isArray(list) ? list : [];
        setExamples(safeList);
        if (safeList.length > 0) {
          setSelectedExampleId(safeList[0].id);
          setCode(safeList[0].code);
          setStdin(safeList[0].stdin || '');
        } else {
          setSelectedExampleId('');
          setCode(DEFAULT_SNIPPETS[language] || '');
          setStdin('');
        }
        setTrace(null);
        setElapsedMs(null);
        setRequestError(null);
      })
      .catch(() => {
        if (!active) return;
        setExamples([]);
        setSelectedExampleId('');
        setCode(DEFAULT_SNIPPETS[language] || '');
      });
    return () => {
      active = false;
    };
  }, [language]);

  const selectedExample = useMemo(
    () => examples.find((e) => e.id === selectedExampleId) || null,
    [examples, selectedExampleId]
  );

  const handleExampleChange = (exampleId) => {
    setSelectedExampleId(exampleId);
    const found = examples.find((e) => e.id === exampleId);
    if (found) {
      setCode(found.code);
      setStdin(found.stdin || '');
      setTrace(null);
      setElapsedMs(null);
      setRequestError(null);
    }
  };

  const handleResetExample = () => {
    if (!selectedExample) return;
    setCode(selectedExample.code);
    setStdin(selectedExample.stdin || '');
    setTrace(null);
    setElapsedMs(null);
    setRequestError(null);
  };

  const handleRun = async () => {
    if (running) return;
    setRunning(true);
    setRequestError(null);
    playback.setIsPlaying(false);
    const t0 = performance.now();
    try {
      const result = await runTrace({ language, code, stdin });
      setElapsedMs(Math.round(performance.now() - t0));
      setTrace(result);
    } catch (err) {
      setTrace(null);
      setElapsedMs(null);
      setRequestError(
        err.payload?.error || {
          type: 'runtime',
          message: err.message || 'Không thể chạy chương trình',
          line: null,
        }
      );
    } finally {
      setRunning(false);
    }
  };

  const handleEditCode = () => {
    playback.setIsPlaying(false);
    setTrace(null);
    setRequestError(null);
  };

  const isViewingTrace = steps.length > 0;
  const currentStep = isViewingTrace ? steps[playback.stepIndex] : null;
  const prevStep =
    isViewingTrace && playback.prevStepIndex >= 0 && playback.prevStepIndex < steps.length
      ? steps[playback.prevStepIndex]
      : isViewingTrace && playback.stepIndex > 0
        ? steps[playback.stepIndex - 1]
        : null;

  const activeError = requestError || trace?.error || null;
  const currentStdout = currentStep ? currentStep.stdout || '' : trace?.stdout || '';
  const prevStdout = prevStep ? prevStep.stdout || '' : '';
  const codeLines = useMemo(() => code.split('\n'), [code]);
  const currentSourceLine =
    currentStep?.line && currentStep.line >= 1 && currentStep.line <= codeLines.length
      ? codeLines[currentStep.line - 1]
      : '';

  const metrics = useMemo(() => computeTraceMetrics(steps, codeLines), [steps, codeLines]);
  const narration = useMemo(
    () =>
      isViewingTrace
        ? narrateStep(steps, playback.stepIndex, playback.prevStepIndex, codeLines)
        : null,
    [isViewingTrace, steps, playback.stepIndex, playback.prevStepIndex, codeLines]
  );

  const isDark = themeMode === 'dark';

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box
        className={isDark ? 'dark-mode' : 'light-mode'}
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          overflow: 'hidden',
          background: isDark
            ? 'radial-gradient(circle at 12% 10%, rgba(79, 70, 229, 0.14), transparent 38%), radial-gradient(circle at 88% 85%, rgba(6, 182, 212, 0.10), transparent 40%), #0b1120'
            : 'radial-gradient(circle at 10% 8%, rgba(99, 102, 241, 0.08), transparent 36%), radial-gradient(circle at 90% 88%, rgba(14, 165, 233, 0.07), transparent 38%), #f1f5f9',
        }}
      >
        <Toolbar
          languages={languages}
          language={language}
          onLanguageChange={setLanguage}
          examples={examples}
          selectedExampleId={selectedExampleId}
          onExampleChange={handleExampleChange}
          stdin={stdin}
          onStdinChange={setStdin}
          onRun={handleRun}
          running={running}
          isViewingTrace={isViewingTrace}
          onEditCode={handleEditCode}
          themeMode={themeMode}
          onToggleTheme={toggleTheme}
        />

        <Box
          ref={workspaceRef}
          sx={{
            flexGrow: 1,
            overflow: isDesktop ? 'hidden' : 'auto',
            p: 1.5,
            display: 'flex',
            flexDirection: isDesktop ? 'row' : 'column',
            gap: isDesktop ? 0 : 1.5,
            minHeight: 0,
          }}
        >
          <Box
            sx={{
              width: isDesktop ? `${splitPct}%` : '100%',
              minWidth: isDesktop ? 320 : 0,
              minHeight: isDesktop ? 0 : 380,
              height: isDesktop ? '100%' : 'auto',
              flexShrink: 0,
            }}
          >
            <CodeEditor
              language={language}
              code={code}
              onChange={setCode}
              currentLine={currentStep?.line || null}
              errorLine={activeError?.line || null}
              locked={isViewingTrace}
              onUnlock={handleEditCode}
              onRun={handleRun}
              onResetExample={handleResetExample}
              canReset={Boolean(selectedExample && selectedExample.code !== code)}
            />
          </Box>

          {isDesktop && (
            <Box
              className={`split-handle ${draggingSplit ? 'dragging' : ''}`}
              onMouseDown={() => setDraggingSplit(true)}
              title="Kéo để thay đổi kích thước khung"
            />
          )}

          <Stack
            spacing={1.5}
            sx={{
              flexGrow: 1,
              minWidth: 0,
              height: isDesktop ? '100%' : 'auto',
              overflowY: isDesktop ? 'auto' : 'visible',
              pr: isDesktop ? 0.5 : 0,
            }}
          >
            <ErrorBanner
              error={activeError}
              truncated={Boolean(trace?.truncated)}
              totalSteps={rawSteps.length}
              locked={isViewingTrace}
              onEditCode={handleEditCode}
            />

            {!isViewingTrace && !activeError && (
              <Paper
                variant="outlined"
                sx={{
                  p: 3.5,
                  textAlign: 'center',
                  background: isDark
                    ? 'linear-gradient(145deg, rgba(30, 41, 59, 0.7), rgba(15, 23, 42, 0.9))'
                    : 'linear-gradient(145deg, #ffffff, #f8fafc)',
                }}
              >
                <Box
                  sx={{
                    width: 48,
                    height: 48,
                    borderRadius: '14px',
                    mx: 'auto',
                    mb: 1.5,
                    background: 'linear-gradient(135deg, #4f46e5 0%, #06b6d4 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    boxShadow: '0 8px 20px rgba(79, 70, 229, 0.3)',
                  }}
                >
                  <AutoAwesomeIcon />
                </Box>
                <Typography variant="h6" sx={{ fontWeight: 700 }} gutterBottom>
                  Sẵn sàng trực quan hóa thuật toán
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 480, mx: 'auto', mb: 2 }}>
                  Chọn 1 trong 52 ví dụ mẫu hoặc dán mã nguồn của bạn vào trình soạn thảo bên trái, rồi nhấn{' '}
                  <strong>Chạy</strong> (hoặc{' '}
                  <Box component="code" sx={{ fontFamily: MONO_FONT, px: 0.6, py: 0.2, borderRadius: 1, bgcolor: 'action.hover' }}>
                    Ctrl+Enter
                  </Box>
                  ) để theo dõi từng bước thực thi.
                </Typography>
                <Stack direction="row" spacing={0.75} justifyContent="center" flexWrap="wrap" useFlexGap>
                  <Chip size="small" variant="outlined" label="Hoạt ảnh mảng & hoán đổi" />
                  <Chip size="small" variant="outlined" label="Cây đệ quy tương tác" />
                  <Chip size="small" variant="outlined" label="Bảng DP & mũi tên" />
                  <Chip size="small" variant="outlined" label="Đồ thị BFS/DFS" />
                  <Chip size="small" variant="outlined" label="Danh sách liên kết & Cây" />
                </Stack>
              </Paper>
            )}

            {isViewingTrace && (
              <>
                <StepNarrator
                  narration={narration}
                  metrics={metrics}
                  elapsedMs={elapsedMs}
                  animationsEnabled={animationsEnabled}
                />

                <VariablesPanel
                  steps={steps}
                  stepIndex={playback.stepIndex}
                  prevStepIndex={playback.prevStepIndex}
                  currentStep={currentStep}
                  prevStep={prevStep}
                  sourceLine={currentSourceLine}
                  speed={playback.speed}
                  animationsEnabled={animationsEnabled}
                  inspectedFrameIndex={inspectedFrameIndex}
                  onClearInspect={() => setInspectedFrameIndex(null)}
                />

                <LinkedStructureView
                  steps={steps}
                  currentStep={currentStep}
                  prevStep={prevStep}
                  speed={playback.speed}
                  animationsEnabled={animationsEnabled}
                />

                <RecursionTreeView
                  steps={steps}
                  stepIndex={playback.stepIndex}
                  speed={playback.speed}
                  animationsEnabled={animationsEnabled}
                  onSelectStep={(targetStep) => {
                    playback.setIsPlaying(false);
                    playback.goTo(targetStep);
                  }}
                />

                <CallStackPanel
                  currentStep={currentStep}
                  speed={playback.speed}
                  animationsEnabled={animationsEnabled}
                  inspectedFrameIndex={inspectedFrameIndex}
                  onInspectFrame={setInspectedFrameIndex}
                />
              </>
            )}

            <OutputPanel stdout={currentStdout} prevStdout={prevStdout} />
          </Stack>
        </Box>

        <PlaybackControls
          stepIndex={playback.stepIndex}
          totalSteps={steps.length}
          rawTotalSteps={rawSteps.length}
          markers={metrics.markers}
          currentEvent={currentStep?.event}
          isPlaying={playback.isPlaying}
          speed={playback.speed}
          onSpeedChange={playback.setSpeed}
          animationsEnabled={animationsEnabled}
          onToggleAnimations={setAnimationsEnabled}
          importantOnly={importantOnly}
          onToggleImportantOnly={setImportantOnly}
          onFirst={playback.goFirst}
          onPrev={playback.goPrev}
          onTogglePlay={playback.togglePlay}
          onNext={playback.goNext}
          onLast={playback.goLast}
          onSeek={playback.goTo}
        />
      </Box>
    </ThemeProvider>
  );
}
