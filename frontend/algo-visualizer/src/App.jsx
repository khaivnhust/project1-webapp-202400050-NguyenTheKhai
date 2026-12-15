import React, { useEffect, useMemo, useState } from 'react';
import { Box, Paper, Stack, Typography } from '@mui/material';
import { fetchExamples, fetchLanguages, runTrace } from './api/traceApi';
import { usePlayback } from './hooks/usePlayback';
import { filterImportantSteps } from './animation/diff';
import Toolbar from './components/Toolbar.jsx';
import CodeEditor from './components/CodeEditor.jsx';
import PlaybackControls from './components/PlaybackControls.jsx';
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

export default function App() {
  const [languages, setLanguages] = useState(['java', 'c', 'cpp', 'python']);
  const [language, setLanguage] = useState('java');
  const [examples, setExamples] = useState([]);
  const [selectedExampleId, setSelectedExampleId] = useState('');
  const [code, setCode] = useState(DEFAULT_SNIPPETS.java);
  const [stdin, setStdin] = useState('');
  const [running, setRunning] = useState(false);
  const [trace, setTrace] = useState(null);
  const [requestError, setRequestError] = useState(null);
  const [animationsEnabled, setAnimationsEnabled] = useState(true);
  const [importantOnly, setImportantOnly] = useState(false);

  const rawSteps = trace?.steps || [];
  const steps = useMemo(
    () => (importantOnly ? filterImportantSteps(rawSteps) : rawSteps),
    [rawSteps, importantOnly]
  );

  const playback = usePlayback(steps.length);

  // When a runtime error produces steps ending in an exception, jump to the crash step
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

  const handleExampleChange = (exampleId) => {
    setSelectedExampleId(exampleId);
    const found = examples.find((e) => e.id === exampleId);
    if (found) {
      setCode(found.code);
      setStdin(found.stdin || '');
      setTrace(null);
      setRequestError(null);
    }
  };

  const handleRun = async () => {
    if (running) return;
    setRunning(true);
    setRequestError(null);
    playback.setIsPlaying(false);
    try {
      const result = await runTrace({ language, code, stdin });
      setTrace(result);
    } catch (err) {
      setTrace(null);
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
  const codeLines = code.split('\n');
  const currentSourceLine =
    currentStep?.line && currentStep.line >= 1 && currentStep.line <= codeLines.length
      ? codeLines[currentStep.line - 1]
      : '';

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        overflow: 'hidden',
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
      />

      <Box
        sx={{
          flexGrow: 1,
          overflow: 'auto',
          p: 1.5,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(360px, 44%) 1fr' },
          gap: 1.5,
          minHeight: 0,
        }}
      >
        <Box sx={{ minHeight: { xs: 360, md: 0 }, height: '100%' }}>
          <CodeEditor
            language={language}
            code={code}
            onChange={setCode}
            currentLine={currentStep?.line || null}
            errorLine={activeError?.line || null}
            locked={isViewingTrace}
            onUnlock={handleEditCode}
            onRun={handleRun}
          />
        </Box>

        <Stack spacing={1.5} sx={{ minWidth: 0, overflowY: 'auto', pr: { md: 0.5 } }}>
          <ErrorBanner
            error={activeError}
            truncated={Boolean(trace?.truncated)}
            totalSteps={rawSteps.length}
            locked={isViewingTrace}
            onEditCode={handleEditCode}
          />

          {!isViewingTrace && !activeError && (
            <Paper variant="outlined" sx={{ p: 3, textAlign: 'center', bgcolor: '#ffffff' }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600 }} gutterBottom>
                Sẵn sàng trực quan hóa thuật toán
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Chọn một ví dụ mẫu hoặc dán mã nguồn của bạn vào trình soạn thảo bên trái, sau đó nhấn{' '}
                <strong>Chạy</strong> (hoặc <code>Ctrl+Enter</code>) để quan sát từng bước thực thi.
              </Typography>
              <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 1 }}>
                Phím tắt khi xem: ← / → chuyển bước, Space phát/tạm dừng.
              </Typography>
            </Paper>
          )}

          {isViewingTrace && (
            <>
              <VariablesPanel
                steps={steps}
                stepIndex={playback.stepIndex}
                prevStepIndex={playback.prevStepIndex}
                currentStep={currentStep}
                prevStep={prevStep}
                sourceLine={currentSourceLine}
                speed={playback.speed}
                animationsEnabled={animationsEnabled}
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
              />

              <CallStackPanel
                currentStep={currentStep}
                speed={playback.speed}
                animationsEnabled={animationsEnabled}
              />
            </>
          )}

          <OutputPanel stdout={currentStdout} />
        </Stack>
      </Box>

      <PlaybackControls
        stepIndex={playback.stepIndex}
        totalSteps={steps.length}
        rawTotalSteps={rawSteps.length}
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
  );
}
