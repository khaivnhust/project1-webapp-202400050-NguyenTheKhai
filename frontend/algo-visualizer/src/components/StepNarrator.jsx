import React from 'react';
import { motion } from 'framer-motion';
import { Box, Chip, Paper, Stack, Typography, useTheme } from '@mui/material';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import EditNoteIcon from '@mui/icons-material/EditNote';
import CallMadeIcon from '@mui/icons-material/CallMade';
import ReplyIcon from '@mui/icons-material/Reply';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import TerminalIcon from '@mui/icons-material/Terminal';
import AltRouteIcon from '@mui/icons-material/AltRoute';
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutline';
import { MONO_FONT } from '../theme';

const KIND_STYLES = {
  swap: { icon: SwapHorizIcon, lightBg: '#f5f3ff', darkBg: 'rgba(139, 92, 246, 0.16)', color: '#8b5cf6' },
  compare: { icon: CompareArrowsIcon, lightBg: '#fffbeb', darkBg: 'rgba(245, 158, 11, 0.16)', color: '#d97706' },
  write: { icon: EditNoteIcon, lightBg: '#fff7ed', darkBg: 'rgba(249, 115, 22, 0.16)', color: '#ea580c' },
  call: { icon: CallMadeIcon, lightBg: '#eef2ff', darkBg: 'rgba(99, 102, 241, 0.18)', color: '#4f46e5' },
  return: { icon: ReplyIcon, lightBg: '#ecfdf5', darkBg: 'rgba(16, 185, 129, 0.16)', color: '#059669' },
  pointer: { icon: AltRouteIcon, lightBg: '#fff7ed', darkBg: 'rgba(234, 88, 12, 0.18)', color: '#ea580c' },
  output: { icon: TerminalIcon, lightBg: '#f0fdfa', darkBg: 'rgba(20, 184, 166, 0.16)', color: '#0d9488' },
  error: { icon: ErrorOutlineIcon, lightBg: '#fef2f2', darkBg: 'rgba(239, 68, 68, 0.18)', color: '#dc2626' },
  step: { icon: PlayCircleOutlineIcon, lightBg: '#f8fafc', darkBg: 'rgba(148, 163, 184, 0.1)', color: '#64748b' },
};

export default function StepNarrator({ narration, metrics, elapsedMs, animationsEnabled = true }) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  if (!narration) return null;

  const style = KIND_STYLES[narration.kind] || KIND_STYLES.step;
  const IconComp = style.icon;

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 1.25,
        px: 1.75,
        bgcolor: isDark ? style.darkBg : style.lightBg,
        borderColor: `${style.color}44`,
        transition: 'background-color 0.2s ease, border-color 0.2s ease',
      }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={1}
      >
        <motion.div
          key={`${narration.kind}-${narration.text}`}
          initial={animationsEnabled ? { opacity: 0, x: -6 } : false}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.18 }}
          style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}
        >
          <Box
            sx={{
              width: 30,
              height: 30,
              borderRadius: '9px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: `${style.color}22`,
              color: style.color,
              flexShrink: 0,
            }}
          >
            <IconComp sx={{ fontSize: 18 }} />
          </Box>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ minWidth: 0 }}>
            <Chip
              size="small"
              label={narration.badge}
              sx={{
                height: 22,
                bgcolor: style.color,
                color: '#ffffff',
                fontSize: '0.72rem',
                fontWeight: 700,
              }}
            />
            <Typography
              variant="body2"
              sx={{
                fontWeight: 600,
                color: 'text.primary',
                fontFamily: narration.kind === 'step' ? MONO_FONT : 'inherit',
                fontSize: narration.kind === 'step' ? '0.82rem' : '0.88rem',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {narration.text}
            </Typography>
          </Stack>
        </motion.div>

        {metrics && (
          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap sx={{ flexShrink: 0 }}>
            {metrics.swaps > 0 && (
              <Chip
                size="small"
                variant="outlined"
                label={`${metrics.swaps} hoán đổi`}
                sx={{ height: 22, fontSize: '0.72rem', fontFamily: MONO_FONT }}
              />
            )}
            {metrics.comparisons > 0 && (
              <Chip
                size="small"
                variant="outlined"
                label={`${metrics.comparisons} so sánh`}
                sx={{ height: 22, fontSize: '0.72rem', fontFamily: MONO_FONT }}
              />
            )}
            {metrics.maxStackDepth > 1 && (
              <Chip
                size="small"
                variant="outlined"
                label={`Stack ≤ ${metrics.maxStackDepth}`}
                sx={{ height: 22, fontSize: '0.72rem', fontFamily: MONO_FONT }}
              />
            )}
            {elapsedMs !== null && elapsedMs !== undefined && (
              <Chip
                size="small"
                variant="outlined"
                label={`${elapsedMs}ms`}
                sx={{ height: 22, fontSize: '0.7rem', fontFamily: MONO_FONT, opacity: 0.8 }}
              />
            )}
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}
