import React, { useEffect, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import {
  Box,
  Button,
  Chip,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import LockIcon from '@mui/icons-material/Lock';
import EditIcon from '@mui/icons-material/Edit';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import TextIncreaseIcon from '@mui/icons-material/TextIncrease';
import TextDecreaseIcon from '@mui/icons-material/TextDecrease';
import { MONO_FONT } from '../theme';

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
  onResetExample,
  canReset = false,
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const decorationsRef = useRef(null);
  const onRunRef = useRef(onRun);

  const [fontSize, setFontSize] = useState(14);
  const [copied, setCopied] = useState(false);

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

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  };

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
          bgcolor: isDark ? 'rgba(30, 41, 59, 0.65)' : '#f8fafc',
          gap: 1,
          flexWrap: 'wrap',
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Trình soạn thảo mã nguồn
          </Typography>
          {currentLine ? (
            <Chip
              size="small"
              color="primary"
              variant="outlined"
              label={`Dòng ${currentLine}`}
              sx={{ height: 22, fontFamily: MONO_FONT, fontSize: '0.72rem' }}
            />
          ) : null}
        </Stack>

        <Stack direction="row" spacing={0.5} alignItems="center">
          <Tooltip title="Giảm cỡ chữ">
            <IconButton
              size="small"
              onClick={() => setFontSize((s) => Math.max(11, s - 1))}
              sx={{ p: 0.4 }}
            >
              <TextDecreaseIcon sx={{ fontSize: 16 }} />
            </IconButton>
          </Tooltip>
          <Typography variant="caption" sx={{ fontFamily: MONO_FONT, color: 'text.secondary', minWidth: 22, textAlign: 'center' }}>
            {fontSize}
          </Typography>
          <Tooltip title="Tăng cỡ chữ">
            <IconButton
              size="small"
              onClick={() => setFontSize((s) => Math.min(22, s + 1))}
              sx={{ p: 0.4 }}
            >
              <TextIncreaseIcon sx={{ fontSize: 16 }} />
            </IconButton>
          </Tooltip>

          <Tooltip title={copied ? 'Đã sao chép!' : 'Sao chép mã nguồn'}>
            <IconButton size="small" onClick={handleCopy} sx={{ p: 0.4 }}>
              {copied ? (
                <CheckIcon sx={{ fontSize: 16, color: 'success.main' }} />
              ) : (
                <ContentCopyIcon sx={{ fontSize: 15 }} />
              )}
            </IconButton>
          </Tooltip>

          {canReset && onResetExample && (
            <Tooltip title="Khôi phục ví dụ gốc">
              <IconButton size="small" onClick={onResetExample} sx={{ p: 0.4 }}>
                <RestartAltIcon sx={{ fontSize: 17 }} />
              </IconButton>
            </Tooltip>
          )}

          {locked ? (
            <Button
              size="small"
              variant="text"
              startIcon={<EditIcon sx={{ fontSize: 15 }} />}
              onClick={onUnlock}
              sx={{ py: 0.1, px: 0.75, minHeight: 24, fontSize: '0.76rem' }}
            >
              Mở khóa sửa
            </Button>
          ) : (
            <Chip
              size="small"
              variant="outlined"
              label="Soạn thảo"
              sx={{ height: 22, fontSize: '0.7rem' }}
            />
          )}
          {locked && <LockIcon sx={{ fontSize: 15, color: 'text.secondary' }} />}
        </Stack>
      </Stack>

      <Box sx={{ flexGrow: 1, minHeight: 320 }}>
        <Editor
          height="100%"
          language={MONACO_LANG_MAP[language] || 'plaintext'}
          value={code}
          onChange={(val) => onChange(val ?? '')}
          onMount={handleMount}
          theme={isDark ? 'vs-dark' : 'vs'}
          options={{
            readOnly: locked,
            minimap: { enabled: false },
            fontFamily: MONO_FONT,
            fontLigatures: true,
            fontSize,
            lineHeight: Math.round(fontSize * 1.55),
            lineNumbers: 'on',
            glyphMargin: true,
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 4,
            smoothScrolling: true,
            padding: { top: 10, bottom: 10 },
            renderLineHighlight: locked ? 'none' : 'line',
          }}
        />
      </Box>
    </Paper>
  );
}
