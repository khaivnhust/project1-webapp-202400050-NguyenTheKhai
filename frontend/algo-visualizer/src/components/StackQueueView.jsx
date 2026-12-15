import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Box, Chip, Stack, Typography, useTheme } from '@mui/material';
import { MONO_FONT } from '../theme';

function formatElem(el) {
  if (!el || el.type === 'null') return 'null';
  if (el.type === 'bool') return el.value ? 'true' : 'false';
  if (el.type === 'string') return `"${el.value}"`;
  if (el.type === 'char') return `'${el.value}'`;
  if (el.type === 'ref') return `#${el.id}`;
  if (el.value !== undefined && el.value !== null) return String(el.value);
  return el.type || '?';
}

export default function StackQueueView({
  name,
  value,
  prevValue,
  mode = 'queue',
  speed = 1,
  animationsEnabled = true,
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const elements = value?.elements || [];
  const prevElements = prevValue?.elements || [];
  const duration = animationsEnabled ? Math.min(0.35, Math.max(0.08, 0.26 / speed)) : 0;

  let opBadge = null;
  if (prevValue) {
    if (elements.length > prevElements.length) {
      const added = elements[elements.length - 1];
      opBadge = (
        <Chip
          size="small"
          label={mode === 'stack' ? `Push (${formatElem(added)})` : `Enqueue (${formatElem(added)})`}
          sx={{
            bgcolor: isDark ? 'rgba(16, 185, 129, 0.22)' : '#dcfce7',
            color: isDark ? '#6ee7b7' : '#166534',
            fontWeight: 700,
            height: 22,
            fontFamily: MONO_FONT,
          }}
        />
      );
    } else if (elements.length < prevElements.length) {
      const removed = mode === 'stack' ? prevElements[prevElements.length - 1] : prevElements[0];
      opBadge = (
        <Chip
          size="small"
          label={mode === 'stack' ? `Pop (${formatElem(removed)})` : `Dequeue (${formatElem(removed)})`}
          sx={{
            bgcolor: isDark ? 'rgba(239, 68, 68, 0.22)' : '#fee2e2',
            color: isDark ? '#fca5a5' : '#b91c1c',
            fontWeight: 700,
            height: 22,
            fontFamily: MONO_FONT,
          }}
        />
      );
    }
  }

  if (mode === 'stack') {
    const topDown = [...elements].reverse();
    return (
      <Box>
        {opBadge && <Box sx={{ mb: 0.75 }}>{opBadge}</Box>}
        <Box
          sx={{
            display: 'inline-flex',
            flexDirection: 'column',
            alignItems: 'center',
            minWidth: 140,
            p: 1.25,
            borderLeft: '3px solid',
            borderRight: '3px solid',
            borderBottom: '3px solid',
            borderColor: isDark ? '#475569' : '#64748b',
            borderBottomLeftRadius: 10,
            borderBottomRightRadius: 10,
            bgcolor: isDark ? 'rgba(15, 23, 42, 0.55)' : '#f8fafc',
          }}
        >
          <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, fontWeight: 700 }}>
            ↓ Đỉnh (Top)
          </Typography>
          {topDown.length === 0 ? (
            <Typography variant="caption" color="text.disabled" sx={{ py: 1 }}>
              (rỗng)
            </Typography>
          ) : (
            <Stack spacing={0.6} sx={{ width: '100%' }}>
              <AnimatePresence initial={false}>
                {topDown.map((el, rIdx) => {
                  const origIdx = elements.length - 1 - rIdx;
                  const isTop = rIdx === 0;
                  return (
                    <motion.div
                      key={`${name}-st-${origIdx}-${formatElem(el)}`}
                      layout={animationsEnabled}
                      initial={animationsEnabled ? { opacity: 0, y: -18 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      exit={animationsEnabled ? { opacity: 0, y: -18 } : undefined}
                      transition={{ duration }}
                    >
                      <Box
                        sx={{
                          px: 2,
                          py: 0.65,
                          borderRadius: 1.5,
                          textAlign: 'center',
                          fontFamily: MONO_FONT,
                          fontWeight: 700,
                          fontSize: '0.88rem',
                          bgcolor: isTop ? '#4f46e5' : isDark ? '#1e293b' : '#e0e7ff',
                          color: isTop ? '#ffffff' : isDark ? '#c7d2fe' : '#312e81',
                          border: '1px solid',
                          borderColor: isTop ? '#6366f1' : isDark ? '#334155' : '#a5b4fc',
                        }}
                      >
                        {formatElem(el)}
                      </Box>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </Stack>
          )}
        </Box>
      </Box>
    );
  }

  return (
    <Box>
      {opBadge && <Box sx={{ mb: 0.75 }}>{opBadge}</Box>}
      <Stack direction="row" spacing={1} alignItems="center" sx={{ overflowX: 'auto', py: 0.5 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, color: 'error.main', whiteSpace: 'nowrap' }}>
          ← Ra (Đầu)
        </Typography>

        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.75,
            px: 1.5,
            py: 1,
            minWidth: 165,
            minHeight: 50,
            borderTop: '3px solid',
            borderBottom: '3px solid',
            borderColor: isDark ? '#475569' : '#64748b',
            bgcolor: isDark ? 'rgba(15, 23, 42, 0.55)' : '#f8fafc',
          }}
        >
          {elements.length === 0 ? (
            <Typography variant="caption" color="text.disabled" sx={{ mx: 'auto' }}>
              (hàng đợi rỗng)
            </Typography>
          ) : (
            <AnimatePresence initial={false}>
              {elements.map((el, idx) => {
                const isFront = idx === 0;
                const isRear = idx === elements.length - 1;
                return (
                  <motion.div
                    key={`${name}-q-${idx}-${formatElem(el)}`}
                    layout={animationsEnabled}
                    initial={animationsEnabled ? { opacity: 0, x: 22 } : false}
                    animate={{ opacity: 1, x: 0 }}
                    exit={animationsEnabled ? { opacity: 0, x: -22 } : undefined}
                    transition={{ duration }}
                  >
                    <Box
                      sx={{
                        px: 1.5,
                        py: 0.65,
                        minWidth: 42,
                        borderRadius: 1.5,
                        textAlign: 'center',
                        fontFamily: MONO_FONT,
                        fontWeight: 700,
                        fontSize: '0.88rem',
                        bgcolor: isFront
                          ? '#0d9488'
                          : isRear
                            ? '#4f46e5'
                            : isDark
                              ? '#1e293b'
                              : '#e0f2fe',
                        color: isFront || isRear ? '#ffffff' : isDark ? '#7dd3fc' : '#0c4a6e',
                        border: '1px solid',
                        borderColor: isFront
                          ? '#14b8a6'
                          : isRear
                            ? '#6366f1'
                            : isDark
                              ? '#334155'
                              : '#7dd3fc',
                      }}
                    >
                      {formatElem(el)}
                    </Box>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </Box>

        <Typography variant="caption" sx={{ fontWeight: 700, color: 'success.main', whiteSpace: 'nowrap' }}>
          ← Vào (Cuối)
        </Typography>
      </Stack>
    </Box>
  );
}
