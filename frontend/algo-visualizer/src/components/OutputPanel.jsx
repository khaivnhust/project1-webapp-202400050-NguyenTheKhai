import React, { useState } from 'react';
import { Box, Chip, IconButton, Paper, Stack, Tooltip, Typography, useTheme } from '@mui/material';
import TerminalIcon from '@mui/icons-material/Terminal';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import { MONO_FONT } from '../theme';

export default function OutputPanel({ stdout, prevStdout = '' }) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [copied, setCopied] = useState(false);

  const hasNewOutput = Boolean(stdout) && stdout.length > (prevStdout || '').length;
  const lineCount = stdout ? stdout.replace(/\n$/, '').split('\n').length : 0;

  const handleCopy = async () => {
    if (!stdout) return;
    try {
      await navigator.clipboard.writeText(stdout);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        sx={{
          px: 1.5,
          py: 0.75,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: isDark ? 'rgba(30, 41, 59, 0.65)' : '#f8fafc',
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center">
          <TerminalIcon sx={{ fontSize: 17, color: 'secondary.main' }} />
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Kết quả đầu ra (stdout)
          </Typography>
          {hasNewOutput && (
            <Chip
              size="small"
              label="Mới xuất"
              color="success"
              sx={{ height: 20, fontSize: '0.68rem' }}
            />
          )}
        </Stack>

        <Stack direction="row" spacing={0.75} alignItems="center">
          {lineCount > 0 && (
            <Typography variant="caption" sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
              {lineCount} dòng
            </Typography>
          )}
          <Tooltip title={copied ? 'Đã sao chép!' : 'Sao chép đầu ra'}>
            <span>
              <IconButton size="small" onClick={handleCopy} disabled={!stdout} sx={{ p: 0.4 }}>
                {copied ? (
                  <CheckIcon sx={{ fontSize: 15, color: 'success.main' }} />
                ) : (
                  <ContentCopyIcon sx={{ fontSize: 15 }} />
                )}
              </IconButton>
            </span>
          </Tooltip>
        </Stack>
      </Stack>

      <Box
        component="pre"
        sx={{
          m: 0,
          p: 1.5,
          minHeight: 72,
          maxHeight: 170,
          overflow: 'auto',
          bgcolor: isDark ? '#020617' : '#0f172a',
          color: hasNewOutput ? '#6ee7b7' : '#e2e8f0',
          fontFamily: MONO_FONT,
          fontSize: '0.84rem',
          lineHeight: 1.55,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          transition: 'color 0.25s ease',
        }}
      >
        {stdout ? stdout : '(Chưa có dữ liệu xuất ra)'}
      </Box>
    </Paper>
  );
}
