import React, { useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';
import { Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import LockIcon from '@mui/icons-material/Lock';
import EditIcon from '@mui/icons-material/Edit';

const MONACO_LANG_MAP = {
  java: 'java',
  c: 'c',
  cpp: 'cpp',
  python: 'python',
};

export default function CodeEditor({
  language,
  code,
  onChange,
  currentLine,
  errorLine,
  locked,
  onUnlock,
  onRun,
}) {
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const decorationsRef = useRef(null);
  const onRunRef = useRef(onRun);

  useEffect(() => {
    onRunRef.current = onRun;
  }, [onRun]);

  const handleMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    decorationsRef.current = editor.createDecorationsCollection([]);
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      if (onRunRef.current) {
        onRunRef.current();
      }
    });
    applyDecorations();
  };

  const applyDecorations = () => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    const collection = decorationsRef.current;
    if (!editor || !monaco || !collection) return;

    const model = editor.getModel();
    if (!model) return;
    const maxLine = model.getLineCount();

    const nextDecorations = [];
    if (errorLine && errorLine >= 1 && errorLine <= maxLine) {
      nextDecorations.push({
        range: new monaco.Range(errorLine, 1, errorLine, 1),
        options: {
          isWholeLine: true,
          className: 'editor-error-line',
          glyphMarginClassName: 'editor-error-glyph',
        },
      });
    }
    if (currentLine && currentLine >= 1 && currentLine <= maxLine) {
      nextDecorations.push({
        range: new monaco.Range(currentLine, 1, currentLine, 1),
        options: {
          isWholeLine: true,
          className: 'editor-active-line',
          glyphMarginClassName: 'editor-active-glyph',
        },
      });
    }

    collection.set(nextDecorations);

    const revealLine = currentLine || errorLine;
    if (revealLine && revealLine >= 1 && revealLine <= maxLine) {
      editor.revealLineInCenterIfOutsideViewport(revealLine);
    }
  };

  useEffect(() => {
    applyDecorations();
  }, [currentLine, errorLine, code]);

  return (
    <Paper
      variant="outlined"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 380,
        overflow: 'hidden',
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{
          px: 1.5,
          py: 0.75,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: '#f8fafc',
        }}
      >
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
          Trình soạn thảo mã nguồn
        </Typography>
        <Stack direction="row" spacing={1} alignItems="center">
          {currentLine ? (
            <Chip
              size="small"
              color="primary"
              variant="outlined"
              label={`Dòng ${currentLine}`}
            />
          ) : null}
          {locked ? (
            <Button
              size="small"
              variant="text"
              startIcon={<EditIcon fontSize="small" />}
              onClick={onUnlock}
              sx={{ py: 0, minHeight: 24, textTransform: 'none' }}
            >
              Mở khóa sửa
            </Button>
          ) : (
            <Chip
              size="small"
              variant="outlined"
              label="Chế độ soạn thảo"
              sx={{ height: 24 }}
            />
          )}
          {locked && <LockIcon fontSize="small" color="action" />}
        </Stack>
      </Stack>

      <Box sx={{ flexGrow: 1, minHeight: 320 }}>
        <Editor
          height="100%"
          language={MONACO_LANG_MAP[language] || 'plaintext'}
          value={code}
          onChange={(val) => onChange(val ?? '')}
          onMount={handleMount}
          theme="vs"
          options={{
            readOnly: locked,
            minimap: { enabled: false },
            fontSize: 13.5,
            lineNumbers: 'on',
            glyphMargin: true,
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 4,
            renderLineHighlight: locked ? 'none' : 'line',
          }}
        />
      </Box>
    </Paper>
  );
}
