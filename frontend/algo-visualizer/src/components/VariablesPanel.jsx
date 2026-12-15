import React, { useMemo, useState } from 'react';
import {
  Box,
  Chip,
  Divider,
  FormControl,
  MenuItem,
  Paper,
  Select,
  Stack,
  Typography,
} from '@mui/material';
import ArrayView from './ArrayView.jsx';
import Array2DView from './Array2DView.jsx';
import StackQueueView from './StackQueueView.jsx';
import { buildArrayTimeline } from '../animation/diff';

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
  return String(val.value ?? '');
}

function valueEquals(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

function findVarInStep(step, name, expectedType) {
  const stack = step?.stack;
  if (!stack || stack.length === 0) return null;
  const top = stack[stack.length - 1];
  if (top?.locals?.[name]?.type === expectedType) return top.locals[name];
  for (let i = stack.length - 2; i >= 0; i--) {
    if (stack[i]?.locals?.[name]?.type === expectedType) return stack[i].locals[name];
  }
  return null;
}

function inferDefaultArrayMode(name, val) {
  if (val.kind === 'queue' || /^(q|queue|que|deque)$/i.test(name)) return 'queue';
  if (val.kind === 'stack' || /^(st|stk|stack)$/i.test(name)) return 'stack';
  const elems = val.elements || [];
  const isNumeric =
    elems.length > 0 &&
    elems.every((e) => (e.type === 'int' || e.type === 'double') && typeof e.value === 'number');
  if (/^(visited|vis|dist|parent|par|order|path)$/i.test(name)) return 'cells';
  return isNumeric ? 'bars' : 'cells';
}

export default function VariablesPanel({
  steps = [],
  stepIndex = 0,
  prevStepIndex = -1,
  currentStep,
  prevStep,
  sourceLine = '',
  speed = 1,
  animationsEnabled = true,
}) {
  const [viewModes, setViewModes] = useState({});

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
  const scalars = entries.filter(([, v]) => v?.type !== 'array' && v?.type !== 'array2d');
  const arrays = entries.filter(([, v]) => v?.type === 'array');
  const arrays2d = entries.filter(([, v]) => v?.type === 'array2d');

  const arrayNamesKey = arrays.map(([n]) => n).join(',');
  const timelines = useMemo(() => {
    const map = {};
    for (const [name] of arrays) {
      map[name] = buildArrayTimeline(steps, name);
    }
    return map;
  }, [steps, arrayNamesKey]);

  const handleModeChange = (varName, nextMode) => {
    setViewModes((prev) => ({ ...prev, [varName]: nextMode }));
  };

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

          {scalars.length > 0 && (arrays.length > 0 || arrays2d.length > 0) && <Divider />}

          {arrays.map(([name, val]) => {
            const timeline = timelines[name];
            const stableIds = timeline?.idsByStep?.[stepIndex] || null;
            const sortedIndices = timeline?.sortedIndicesByStep?.[stepIndex] || null;

            const prevArrVal = prevStep ? findVarInStep(prevStep, name, 'array') : null;
            const earlierIdx =
              prevStepIndex >= 0
                ? prevStepIndex + (prevStepIndex - stepIndex)
                : stepIndex - 2;
            const earlierArrVal =
              earlierIdx >= 0 && earlierIdx < steps.length
                ? findVarInStep(steps[earlierIdx], name, 'array')
                : null;

            const isNumeric = (val.elements || []).every(
              (e) => (e.type === 'int' || e.type === 'double') && typeof e.value === 'number'
            );
            const activeMode = viewModes[name] || inferDefaultArrayMode(name, val);

            return (
              <Box key={name}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  sx={{ mb: 0.5 }}
                >
                  <Stack direction="row" spacing={1} alignItems="center">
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

                  <Stack direction="row" spacing={0.75} alignItems="center">
                    <Typography variant="caption" color="text.secondary">
                      Xem dạng:
                    </Typography>
                    <FormControl size="small">
                      <Select
                        value={activeMode}
                        onChange={(e) => handleModeChange(name, e.target.value)}
                        sx={{ fontSize: '0.75rem', height: 26, '& .MuiSelect-select': { py: 0.25, px: 1 } }}
                      >
                        {isNumeric && <MenuItem value="bars">Cột</MenuItem>}
                        <MenuItem value="cells">Ô</MenuItem>
                        <MenuItem value="queue">Hàng đợi</MenuItem>
                        <MenuItem value="stack">Ngăn xếp</MenuItem>
                      </Select>
                    </FormControl>
                  </Stack>
                </Stack>

                {activeMode === 'queue' || activeMode === 'stack' ? (
                  <StackQueueView
                    name={name}
                    value={val}
                    prevValue={prevArrVal}
                    mode={activeMode}
                    speed={speed}
                    animationsEnabled={animationsEnabled}
                  />
                ) : (
                  <ArrayView
                    name={name}
                    value={val}
                    prevValue={prevArrVal}
                    earlierValue={earlierArrVal}
                    locals={locals}
                    sourceLine={sourceLine}
                    stableIds={stableIds}
                    sortedIndices={sortedIndices}
                    displayMode={activeMode}
                    speed={speed}
                    animationsEnabled={animationsEnabled}
                    stepKey={stepIndex}
                  />
                )}
              </Box>
            );
          })}

          {arrays.length > 0 && arrays2d.length > 0 && <Divider />}

          {arrays2d.map(([name, val]) => {
            const prev2d = prevStep ? findVarInStep(prevStep, name, 'array2d') : null;
            const rows = val.elements?.length || 0;
            const cols = val.elements?.[0]?.elements?.length || 0;

            return (
              <Box key={name}>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                  <Typography
                    variant="body2"
                    sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'primary.dark' }}
                  >
                    {name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    (Lưới {rows}×{cols})
                  </Typography>
                </Stack>
                <Array2DView
                  name={name}
                  value={val}
                  prevValue={prev2d}
                  locals={locals}
                  sourceLine={sourceLine}
                  speed={speed}
                  animationsEnabled={animationsEnabled}
                  stepKey={stepIndex}
                />
              </Box>
            );
          })}
        </Stack>
      )}
    </Paper>
  );
}
