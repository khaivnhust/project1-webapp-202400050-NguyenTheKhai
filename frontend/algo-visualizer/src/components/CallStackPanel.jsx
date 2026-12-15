import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Box, Chip, Paper, Stack, Typography } from '@mui/material';
import SubdirectoryArrowRightIcon from '@mui/icons-material/SubdirectoryArrowRight';
import ReplyIcon from '@mui/icons-material/Reply';

function summarizeFrameLocals(locals = {}) {
  const parts = [];
  for (const [k, v] of Object.entries(locals)) {
    if (!v) continue;
    if (v.type === 'int' || v.type === 'double' || v.type === 'bool' || v.type === 'char') {
      parts.push(`${k}=${v.value}`);
    } else if (v.type === 'string') {
      const s = String(v.value ?? '');
      parts.push(`${k}="${s.length > 10 ? `${s.slice(0, 10)}…` : s}"`);
    } else if (v.type === 'array') {
      parts.push(`${k}[${v.elements?.length || 0}]`);
    } else if (v.type === 'array2d') {
      const r = v.elements?.length || 0;
      const c = v.elements?.[0]?.elements?.length || 0;
      parts.push(`${k}[${r}×${c}]`);
    } else if (v.type === 'ref') {
      parts.push(`${k}=#${v.id}`);
    }
    if (parts.length >= 4) break;
  }
  return parts.join(', ');
}

function formatReturnVal(v) {
  if (!v) return null;
  if (v.type === 'null') return 'null';
  if (v.type === 'bool') return v.value ? 'true' : 'false';
  if (v.type === 'string') return `"${v.value}"`;
  if (v.type === 'char') return `'${v.value}'`;
  if (v.type === 'ref') return `#${v.id}`;
  if (v.value !== undefined && v.value !== null) return String(v.value);
  return null;
}

export default function CallStackPanel({ currentStep, speed = 1, animationsEnabled = true }) {
  const stack = currentStep?.stack || [];
  const duration = animationsEnabled ? Math.min(0.35, Math.max(0.08, 0.25 / speed)) : 0;
  const isReturning = currentStep?.event === 'return';
  const retFormatted = isReturning ? formatReturnVal(currentStep?.returnValue) : null;

  return (
    <Paper variant="outlined" sx={{ p: 1.5 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          Ngăn xếp lời gọi hàm (Call Stack)
        </Typography>
        <Chip size="small" variant="outlined" label={`Độ sâu: ${stack.length}`} />
      </Stack>

      {stack.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          Ngăn xếp trống.
        </Typography>
      ) : (
        <Stack spacing={0.75}>
          <AnimatePresence initial={false}>
            {stack.map((frame, idx) => {
              const isTop = idx === stack.length - 1;
              const indent = Math.min(idx * 14, 70);
              const localsSummary = summarizeFrameLocals(frame.locals);
              const frameKey = frame.callId != null ? `frame-${frame.callId}` : `frame-${idx}-${frame.function}`;

              return (
                <motion.div
                  key={frameKey}
                  layout={animationsEnabled}
                  initial={animationsEnabled ? { opacity: 0, x: -16 } : false}
                  animate={{ opacity: 1, x: 0 }}
                  exit={animationsEnabled ? { opacity: 0, x: 16 } : undefined}
                  transition={{ duration }}
                >
                  <Box
                    sx={{
                      ml: `${indent}px`,
                      px: 1.25,
                      py: 0.75,
                      borderRadius: 1.5,
                      border: '1px solid',
                      borderColor: isTop
                        ? isReturning
                          ? 'success.main'
                          : 'primary.main'
                        : 'divider',
                      bgcolor: isTop
                        ? isReturning
                          ? '#ecfdf5'
                          : '#eff6ff'
                        : '#f8fafc',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1,
                      flexWrap: 'wrap',
                    }}
                  >
                    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                      {idx > 0 && (
                        <SubdirectoryArrowRightIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
                      )}
                      <Typography
                        variant="body2"
                        sx={{
                          fontFamily: 'monospace',
                          fontWeight: isTop ? 700 : 600,
                          color: isTop ? 'primary.dark' : 'text.primary',
                        }}
                      >
                        {frame.function}()
                      </Typography>
                      {localsSummary && (
                        <Typography
                          variant="caption"
                          sx={{
                            fontFamily: 'monospace',
                            color: 'text.secondary',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          ({localsSummary})
                        </Typography>
                      )}
                    </Stack>

                    <Stack direction="row" spacing={0.75} alignItems="center">
                      {isTop && isReturning && retFormatted !== null && (
                        <motion.div
                          initial={animationsEnabled ? { opacity: 0, y: 8 } : false}
                          animate={{ opacity: 1, y: -2 }}
                          transition={{ duration }}
                        >
                          <Chip
                            size="small"
                            color="success"
                            icon={<ReplyIcon sx={{ fontSize: 14 }} />}
                            label={`Trả về ${retFormatted}`}
                            sx={{ height: 22, fontFamily: 'monospace', fontWeight: 700 }}
                          />
                        </motion.div>
                      )}
                      <Chip
                        size="small"
                        label={`Dòng ${frame.line}`}
                        sx={{ height: 20, fontSize: '0.72rem', fontFamily: 'monospace' }}
                      />
                    </Stack>
                  </Box>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </Stack>
      )}
    </Paper>
  );
}
