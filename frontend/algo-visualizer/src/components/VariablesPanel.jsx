import React from 'react';
import { Box, Chip, Divider, Paper, Stack, Typography } from '@mui/material';
import ArrayView from './ArrayView.jsx';

function formatScalar(val) {
  if (!val || val.type === 'null') return 'null';
  if (val.type === 'bool') return val.value ? 'true' : 'false';
  if (val.type === 'string') return `"${val.value}"`;
  if (val.type === 'char') return `'${val.value}'`;
  if (val.type === 'ref') return `ref #${val.id}`;
  if (val.type === 'object') {
    const fields = val.fields || {};
    const pairs = Object.entries(fields)
      .slice(0, 4)
      .map(([k, v]) => `${k}: ${formatScalar(v)}`);
    return `${val.class || 'Object'} { ${pairs.join(', ')} }`;
  }
  if (val.type === 'array2d') {
    const rows = val.elements || [];
    const cols = rows[0]?.elements?.length || 0;
    return `Mảng 2D [${rows.length}×${cols}]`;
  }
  return String(val.value ?? '');
}

function valueEquals(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

export default function VariablesPanel({ currentStep, prevStep }) {
  const stack = currentStep?.stack || [];
  const topFrame = stack.length > 0 ? stack[stack.length - 1] : null;
  const locals = topFrame?.locals || {};

  const prevStack = prevStep?.stack || [];
  const prevTopFrame =
    prevStack.length > 0 && topFrame && prevStack[prevStack.length - 1].function === topFrame.function
      ? prevStack[prevStack.length - 1]
      : null;
  const prevLocals = prevTopFrame?.locals || {};

  const entries = Object.entries(locals);
  const scalars = entries.filter(([, v]) => v?.type !== 'array');
  const arrays = entries.filter(([, v]) => v?.type === 'array');

  return (
    <Paper variant="outlined" sx={{ p: 1.5 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          Biến cục bộ &amp; Trực quan hóa dữ liệu
        </Typography>
        {topFrame && (
          <Chip
            size="small"
            label={`Hàm: ${topFrame.function}()`}
            color="primary"
            variant="outlined"
          />
        )}
      </Stack>

      {entries.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          Chưa có biến nào trong khung hàm hiện tại.
        </Typography>
      ) : (
        <Stack spacing={1.5}>
          {scalars.length > 0 && (
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {scalars.map(([name, val]) => {
                const changed = prevTopFrame && !valueEquals(val, prevLocals[name]);
                return (
                  <Box
                    key={name}
                    sx={{
                      px: 1.25,
                      py: 0.75,
                      borderRadius: 1.5,
                      border: '1px solid',
                      borderColor: changed ? 'warning.main' : 'divider',
                      bgcolor: changed ? '#fffbeb' : '#f8fafc',
                      transition: 'background-color 0.25s, border-color 0.25s',
                    }}
                  >
                    <Typography
                      component="span"
                      sx={{ fontFamily: 'monospace', fontSize: '0.82rem', color: 'text.secondary' }}
                    >
                      {name}
                    </Typography>
                    <Typography
                      component="span"
                      sx={{ fontFamily: 'monospace', fontSize: '0.82rem', mx: 0.5, color: 'text.disabled' }}
                    >
                      =
                    </Typography>
                    <Typography
                      component="span"
                      sx={{
                        fontFamily: 'monospace',
                        fontSize: '0.88rem',
                        fontWeight: 700,
                        color: changed ? 'warning.dark' : 'text.primary',
                      }}
                    >
                      {formatScalar(val)}
                    </Typography>
                  </Box>
                );
              })}
            </Stack>
          )}

          {scalars.length > 0 && arrays.length > 0 && <Divider />}

          {arrays.map(([name, val]) => (
            <Box key={name}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                <Typography
                  variant="body2"
                  sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'primary.dark' }}
                >
                  {name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  ({val.elements?.length || 0} phần tử{val.kind ? `, ${val.kind}` : ''})
                </Typography>
              </Stack>
              <ArrayView
                name={name}
                value={val}
                prevValue={prevLocals[name]}
                locals={locals}
              />
            </Box>
          ))}
        </Stack>
      )}
    </Paper>
  );
}
