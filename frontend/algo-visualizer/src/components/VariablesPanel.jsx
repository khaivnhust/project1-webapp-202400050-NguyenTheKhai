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
  useTheme,
} from '@mui/material';
import DataObjectIcon from '@mui/icons-material/DataObject';
import ArrayView from './ArrayView.jsx';
import Array2DView from './Array2DView.jsx';
import GraphView from './GraphView.jsx';
import StackQueueView from './StackQueueView.jsx';
import { buildArrayTimeline, isAdjacencyMatrix } from '../animation/diff';
import { MONO_FONT } from '../theme';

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

function mergeStackStructures(stack = [], upToIndex = null) {
  const limit = upToIndex !== null ? Math.min(upToIndex, stack.length - 1) : stack.length - 1;
  const merged = {};
  for (let i = 0; i <= limit; i++) {
    const frameLocals = stack[i]?.locals || {};
    for (const [k, v] of Object.entries(frameLocals)) {
      if (!v) continue;
      if (i === limit) {
        if (
          v.type === 'string' &&
          merged[k] &&
          (merged[k].type === 'array' || merged[k].type === 'array2d')
        ) {
          continue;
        }
        merged[k] = v;
      } else if (v.type === 'array' || v.type === 'array2d') {
        merged[k] = v;
      }
    }
  }
  return merged;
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
  inspectedFrameIndex = null,
  onClearInspect,
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [viewModes, setViewModes] = useState({});

  const stack = currentStep?.stack || [];
  const activeIdx =
    inspectedFrameIndex !== null && inspectedFrameIndex < stack.length
      ? inspectedFrameIndex
      : stack.length - 1;
  const isInspectingOuter =
    inspectedFrameIndex !== null && inspectedFrameIndex < stack.length - 1;
  const topFrame = activeIdx >= 0 ? stack[activeIdx] : null;
  const topLocals = topFrame?.locals || {};
  const contextLocals = useMemo(() => mergeStackStructures(stack, activeIdx), [stack, activeIdx]);

  const prevStack = prevStep?.stack || [];
  const prevTopFrame =
    prevStack.length > 0 && topFrame && prevStack[prevStack.length - 1].function === topFrame.function
      ? prevStack[prevStack.length - 1]
      : null;
  const prevLocals = prevTopFrame?.locals || {};

  const topEntries = Object.entries(topLocals);
  const scalars = topEntries.filter(([, v]) => v?.type !== 'array' && v?.type !== 'array2d');

  const contextEntries = Object.entries(contextLocals);
  const arrays = contextEntries.filter(([, v]) => v?.type === 'array');
  const arrays2d = contextEntries.filter(([, v]) => v?.type === 'array2d');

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
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1.25 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <DataObjectIcon sx={{ fontSize: 18, color: 'primary.main' }} />
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Biến cục bộ &amp; Trực quan hóa dữ liệu
          </Typography>
        </Stack>
        <Stack direction="row" spacing={0.75} alignItems="center">
          {isInspectingOuter && onClearInspect && (
            <Chip
              size="small"
              color="warning"
              label="Quay lại khung hiện tại"
              onClick={onClearInspect}
              sx={{ height: 22, fontSize: '0.72rem', cursor: 'pointer' }}
            />
          )}
          {topFrame && (
            <Chip
              size="small"
              label={`Hàm: ${topFrame.function}()`}
              color="primary"
              variant="outlined"
              sx={{ fontFamily: MONO_FONT, height: 22 }}
            />
          )}
        </Stack>
      </Stack>

      {scalars.length === 0 && arrays.length === 0 && arrays2d.length === 0 ? (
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
                      px: 1.35,
                      py: 0.75,
                      borderRadius: 1.75,
                      border: '1px solid',
                      borderColor: changed ? 'warning.main' : 'divider',
                      bgcolor: changed
                        ? isDark
                          ? 'rgba(245, 158, 11, 0.16)'
                          : '#fffbeb'
                        : isDark
                          ? 'rgba(30, 41, 59, 0.55)'
                          : '#f8fafc',
                      transition: 'background-color 0.25s, border-color 0.25s',
                    }}
                  >
                    <Typography
                      component="span"
                      sx={{ fontFamily: MONO_FONT, fontSize: '0.82rem', color: 'text.secondary' }}
                    >
                      {name}
                    </Typography>
                    <Typography
                      component="span"
                      sx={{ fontFamily: MONO_FONT, fontSize: '0.82rem', mx: 0.5, color: 'text.disabled' }}
                    >
                      =
                    </Typography>
                    <Typography
                      component="span"
                      sx={{
                        fontFamily: MONO_FONT,
                        fontSize: '0.88rem',
                        fontWeight: 700,
                        color: changed ? 'warning.main' : 'text.primary',
                      }}
                    >
                      {formatScalar(val)}
                    </Typography>
                  </Box>
                );
              })}
            </Stack>
          )}

          {scalars.length > 0 && (arrays2d.length > 0 || arrays.length > 0) && <Divider />}

          {arrays2d.map(([name, val]) => {
            const prev2d = prevStep ? findVarInStep(prevStep, name, 'array2d') : null;
            const rows = val.elements?.length || 0;
            const cols = val.elements?.[0]?.elements?.length || 0;
            const canBeGraph = rows >= 2 && rows === cols && rows <= 16;
            const defaultMode = isAdjacencyMatrix(name, val, contextLocals) ? 'graph' : 'grid';
            const activeMode = viewModes[name] || defaultMode;

            return (
              <Box key={name}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography
                      variant="body2"
                      sx={{ fontFamily: MONO_FONT, fontWeight: 700, color: 'primary.main' }}
                    >
                      {name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      ({activeMode === 'graph' ? 'Đồ thị' : `Lưới ${rows}×${cols}`})
                    </Typography>
                  </Stack>

                  {canBeGraph && (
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
                          <MenuItem value="graph">Đồ thị</MenuItem>
                          <MenuItem value="grid">Lưới</MenuItem>
                        </Select>
                      </FormControl>
                    </Stack>
                  )}
                </Stack>

                {activeMode === 'graph' && canBeGraph ? (
                  <GraphView
                    name={name}
                    value={val}
                    contextLocals={contextLocals}
                    topLocals={topLocals}
                    speed={speed}
                    animationsEnabled={animationsEnabled}
                  />
                ) : (
                  <Array2DView
                    name={name}
                    value={val}
                    prevValue={prev2d}
                    locals={topLocals}
                    sourceLine={sourceLine}
                    speed={speed}
                    animationsEnabled={animationsEnabled}
                    stepKey={stepIndex}
                  />
                )}
              </Box>
            );
          })}

          {arrays2d.length > 0 && arrays.length > 0 && <Divider />}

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
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography
                      variant="body2"
                      sx={{ fontFamily: MONO_FONT, fontWeight: 700, color: 'primary.main' }}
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
                    locals={topLocals}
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
        </Stack>
      )}
    </Paper>
  );
}
