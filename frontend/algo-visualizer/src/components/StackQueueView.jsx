import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Box, Chip, Stack, Typography } from '@mui/material';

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
          sx={{ bgcolor: '#dcfce7', color: '#166534', fontWeight: 700, height: 22 }}
        />
      );
    } else if (elements.length < prevElements.length) {
      const removed = mode === 'stack' ? prevElements[prevElements.length - 1] : prevElements[0];
      opBadge = (
        <Chip
          size="small"
          label={mode === 'stack' ? `Pop (${formatElem(removed)})` : `Dequeue (${formatElem(removed)})`}
          sx={{ bgcolor: '#fee2e2', color: '#b91c1c', fontWeight: 700, height: 22 }}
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
            minWidth: 130,
            p: 1,
            borderLeft: '3px solid #64748b',
            borderRight: '3px solid #64748b',
            borderBottom: '3px solid #64748b',
            borderBottomLeftRadius: 8,
            borderBottomRightRadius: 8,
            bgcolor: '#f8fafc',
          }}
        >
          <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, fontWeight: 600 }}>
            ↓ Đỉnh (Top)
          </Typography>
          {topDown.length === 0 ? (
            <Typography variant="caption" color="text.disabled" sx={{ py: 1 }}>
              (rỗng)
            </Typography>
          ) : (
            <Stack spacing={0.5} sx={{ width: '100%' }}>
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
                          py: 0.6,
                          borderRadius: 1,
                          textAlign: 'center',
                          fontFamily: 'monospace',
                          fontWeight: 700,
                          fontSize: '0.88rem',
                          bgcolor: isTop ? '#2563eb' : '#dbeafe',
                          color: isTop ? '#ffffff' : '#1e3a8a',
                          border: '1px solid',
                          borderColor: isTop ? '#1d4ed8' : '#93c5fd',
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

  // Queue mode (horizontal FIFO channel)
  return (
    <Box>
      {opBadge && <Box sx={{ mb: 0.75 }}>{opBadge}</Box>}
      <Stack direction="row" spacing={1} alignItems="center" sx={{ overflowX: 'auto', py: 0.5 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, color: '#dc2626', whiteSpace: 'nowrap' }}>
          ← Ra (Đầu)
        </Typography>

        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.75,
            px: 1.25,
            py: 1,
            minWidth: 160,
            minHeight: 48,
            borderTop: '3px solid #64748b',
            borderBottom: '3px solid #64748b',
            bgcolor: '#f8fafc',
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
                        minWidth: 40,
                        borderRadius: 1.5,
                        textAlign: 'center',
                        fontFamily: 'monospace',
                        fontWeight: 700,
                        fontSize: '0.88rem',
                        bgcolor: isFront ? '#0d9488' : isRear ? '#3b82f6' : '#e0f2fe',
                        color: isFront || isRear ? '#ffffff' : '#0c4a6e',
                        border: '1px solid',
                        borderColor: isFront ? '#0f766e' : isRear ? '#1d4ed8' : '#7dd3fc',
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

        <Typography variant="caption" sx={{ fontWeight: 700, color: '#16a34a', whiteSpace: 'nowrap' }}>
          ← Vào (Cuối)
        </Typography>
      </Stack>
    </Box>
  );
}
