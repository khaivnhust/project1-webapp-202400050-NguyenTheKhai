import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Box, Chip, Stack, Typography, useTheme } from '@mui/material';
import { diffArray, extractPointersAndRange } from '../animation/diff';
import { MONO_FONT } from '../theme';

const POINTER_COLORS = [
  '#f43f5e',
  '#3b82f6',
  '#a855f7',
  '#14b8a6',
  '#f59e0b',
  '#ec4899',
];

function isNumericElement(el) {
  return el && (el.type === 'int' || el.type === 'double') && typeof el.value === 'number';
}

function formatElem(el) {
  if (!el || el.type === 'null') return 'null';
  if (el.type === 'bool') return el.value ? 'true' : 'false';
  if (el.type === 'string') return `"${el.value}"`;
  if (el.type === 'char') return `'${el.value}'`;
  if (el.type === 'ref') return `#${el.id}`;
  if (el.value !== undefined && el.value !== null) return String(el.value);
  return el.type || '?';
}

export default function ArrayView({
  name,
  value,
  prevValue,
  earlierValue,
  locals = {},
  sourceLine = '',
  stableIds = null,
  sortedIndices = null,
  displayMode = 'auto',
  speed = 1,
  animationsEnabled = true,
  stepKey = 0,
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const elements = value?.elements || [];
  const prevElements = prevValue?.elements || [];
  const earlierElements = earlierValue?.elements || null;

  const diff = useMemo(
    () =>
      diffArray(prevElements, elements, {
        earlierElements,
        sourceLine,
        arrayName: name,
        locals,
      }),
    [prevElements, elements, earlierElements, sourceLine, name, locals]
  );

  const { pointers, range } = useMemo(
    () => extractPointersAndRange(locals, elements.length),
    [locals, elements.length]
  );

  if (elements.length === 0) {
    return (
      <Box
        sx={{
          p: 1.5,
          bgcolor: isDark ? 'rgba(30, 41, 59, 0.5)' : '#f8fafc',
          borderRadius: 1.5,
          border: '1px dashed',
          borderColor: 'divider',
        }}
      >
        <Typography variant="caption" sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
          {name} = [] (mảng rỗng)
        </Typography>
      </Box>
    );
  }

  const allNumeric = elements.every(isNumericElement);
  const useBars = displayMode === 'bars' ? allNumeric : displayMode === 'cells' ? false : allNumeric;

  const duration = animationsEnabled ? Math.min(0.45, Math.max(0.08, 0.34 / speed)) : 0;
  const springTransition = animationsEnabled
    ? { type: 'spring', stiffness: Math.min(480, 220 * speed), damping: 24, mass: 0.7 }
    : { duration: 0 };

  const swapSet = new Set(diff.swap ? diff.swap.indices : []);
  const writeMap = new Map(diff.writes.map((w) => [w.index, w]));
  const compareSet = new Set();
  for (const cmp of diff.comparisons) {
    if (cmp.leftIndex !== null) compareSet.add(cmp.leftIndex);
    if (cmp.rightIndex !== null) compareSet.add(cmp.rightIndex);
  }
  const readSet = new Set(diff.reads);

  const pointerColorByName = new Map();
  pointers.forEach((p, idx) => {
    pointerColorByName.set(p.name, POINTER_COLORS[idx % POINTER_COLORS.length]);
  });
  const countAtIndex = new Map();
  const positionedPointers = pointers.map((p) => {
    const slot = countAtIndex.get(p.index) || 0;
    countAtIndex.set(p.index, slot + 1);
    return { ...p, slot, color: pointerColorByName.get(p.name) };
  });
  const maxPointerStack = Math.max(0, ...Array.from(countAtIndex.values()));

  const barWidth = Math.max(36, Math.min(54, Math.floor(540 / Math.max(elements.length, 1))));
  const gap = 10;
  const padX = 20;
  const topAnnotationSpace = 40;
  const chartHeight = useBars ? 136 : 48;
  const indexRowHeight = 20;
  const pointerAreaHeight = maxPointerStack > 0 ? 22 + maxPointerStack * 17 : 8;
  const svgWidth = Math.max(280, padX * 2 + elements.length * (barWidth + gap) - gap);
  const svgHeight = topAnnotationSpace + chartHeight + indexRowHeight + pointerAreaHeight + 6;
  const baseBottomY = topAnnotationSpace + chartHeight;

  const numericValues = allNumeric ? elements.map((e) => e.value) : [];
  const minVal = allNumeric ? Math.min(0, ...numericValues) : 0;
  const maxVal = allNumeric ? Math.max(1, ...numericValues) : 1;
  const valRange = Math.max(1, maxVal - minVal);

  const indexToX = (idx) => padX + idx * (barWidth + gap);
  const gradPrefix = `av-${name.replace(/[^a-zA-Z0-9]/g, '')}`;

  let actionChip = null;
  if (diff.action === 'swap' && diff.swap) {
    const [a, b] = diff.swap.indices;
    actionChip = (
      <Chip
        size="small"
        label={`Hoán đổi [${a}] ⇄ [${b}]`}
        sx={{
          bgcolor: isDark ? 'rgba(139, 92, 246, 0.25)' : '#ede9fe',
          color: isDark ? '#c4b5fd' : '#6d28d9',
          fontWeight: 700,
          height: 22,
          fontFamily: MONO_FONT,
          fontSize: '0.72rem',
        }}
      />
    );
  } else if (diff.action === 'write' && diff.writes.length > 0) {
    const w = diff.writes[0];
    actionChip = (
      <Chip
        size="small"
        label={`Gán [${w.index}]: ${w.oldValue ?? '?'} → ${w.newValue}`}
        sx={{
          bgcolor: isDark ? 'rgba(249, 115, 22, 0.24)' : '#ffedd5',
          color: isDark ? '#fdba74' : '#c2410c',
          fontWeight: 700,
          height: 22,
          fontFamily: MONO_FONT,
          fontSize: '0.72rem',
        }}
      />
    );
  } else if (diff.comparisons.length > 0) {
    const c = diff.comparisons[0];
    const rhs = c.rightIndex !== null ? `[${c.rightIndex}] (${c.rightVal})` : `${c.rightLabel ?? c.rightVal}`;
    actionChip = (
      <Chip
        size="small"
        label={`So sánh [${c.leftIndex}] (${c.leftVal}) ${c.operator} ${rhs}`}
        sx={{
          bgcolor: isDark ? 'rgba(245, 158, 11, 0.22)' : '#fef3c7',
          color: isDark ? '#fcd34d' : '#92400e',
          fontWeight: 700,
          height: 22,
          fontFamily: MONO_FONT,
          fontSize: '0.72rem',
        }}
      />
    );
  }

  return (
    <Box>
      {(actionChip || range || (sortedIndices && sortedIndices.size > 0)) && (
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 0.75 }}>
          {actionChip}
          {range && (
            <Chip
              size="small"
              variant="outlined"
              color="info"
              label={`Vùng [${range.lowLabel}=${range.start} .. ${range.highLabel}=${range.end}]`}
              sx={{ height: 22, fontFamily: MONO_FONT, fontSize: '0.72rem' }}
            />
          )}
          {sortedIndices && sortedIndices.size > 0 && (
            <Chip
              size="small"
              label={`Đã sắp xếp: ${sortedIndices.size}/${elements.length}`}
              sx={{
                bgcolor: isDark ? 'rgba(16, 185, 129, 0.22)' : '#dcfce7',
                color: isDark ? '#6ee7b7' : '#166534',
                fontWeight: 700,
                height: 22,
                fontSize: '0.72rem',
              }}
            />
          )}
        </Stack>
      )}

      <Box
        sx={{
          overflowX: 'auto',
          py: 0.5,
          px: 0.5,
          borderRadius: 2,
          bgcolor: isDark ? 'rgba(15, 23, 42, 0.55)' : '#f8fafc',
          border: '1px solid',
          borderColor: 'divider',
        }}
      >
        <svg width={svgWidth} height={svgHeight} style={{ display: 'block' }}>
          <defs>
            <linearGradient id={`${gradPrefix}-blue`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#3b82f6" />
            </linearGradient>
            <linearGradient id={`${gradPrefix}-swap`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#a855f7" />
              <stop offset="100%" stopColor="#7c3aed" />
            </linearGradient>
            <linearGradient id={`${gradPrefix}-write`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fb923c" />
              <stop offset="100%" stopColor="#ea580c" />
            </linearGradient>
            <linearGradient id={`${gradPrefix}-compare`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fcd34d" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
            <linearGradient id={`${gradPrefix}-sorted`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
            <linearGradient id={`${gradPrefix}-read`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#2563eb" />
            </linearGradient>
          </defs>

          {/* Active range [lo, hi] shaded band */}
          {range && (
            <motion.rect
              initial={false}
              animate={{
                x: indexToX(range.start) - 5,
                width: (range.end - range.start + 1) * (barWidth + gap) - gap + 10,
              }}
              transition={springTransition}
              y={topAnnotationSpace - 6}
              height={chartHeight + indexRowHeight + 8}
              rx={10}
              fill={isDark ? 'rgba(99, 102, 241, 0.16)' : 'rgba(79, 70, 229, 0.08)'}
              stroke={isDark ? 'rgba(129, 140, 248, 0.5)' : 'rgba(79, 70, 229, 0.35)'}
              strokeDasharray="4 3"
              strokeWidth={1.3}
            />
          )}

          {/* Static index labels under slots */}
          {elements.map((_, idx) => (
            <text
              key={`slot-${idx}`}
              x={indexToX(idx) + barWidth / 2}
              y={baseBottomY + 15}
              textAnchor="middle"
              fontSize={11}
              fontFamily={MONO_FONT}
              fill={
                range && (idx < range.start || idx > range.end)
                  ? isDark
                    ? '#334155'
                    : '#cbd5e1'
                  : isDark
                    ? '#94a3b8'
                    : '#64748b'
              }
            >
              {idx}
            </text>
          ))}

          {/* Animated array elements (bars or cells) */}
          {elements.map((el, idx) => {
            const x = indexToX(idx);
            const itemKey =
              stableIds && stableIds.length === elements.length ? stableIds[idx] : `${name}-${idx}`;
            const isSwapped = swapSet.has(idx);
            const writeInfo = writeMap.get(idx);
            const isCompared = compareSet.has(idx);
            const isRead = readSet.has(idx);
            const isSorted = sortedIndices ? sortedIndices.has(idx) : false;
            const outsideRange = range && (idx < range.start || idx > range.end);

            let fillUrl = `url(#${gradPrefix}-blue)`;
            let strokeColor = isDark ? '#818cf8' : '#3730a3';
            let strokeWidth = 1.2;

            if (isSwapped) {
              fillUrl = `url(#${gradPrefix}-swap)`;
              strokeColor = isDark ? '#ddd6fe' : '#5b21b6';
              strokeWidth = 2.4;
            } else if (writeInfo) {
              fillUrl = `url(#${gradPrefix}-write)`;
              strokeColor = isDark ? '#fed7aa' : '#c2410c';
              strokeWidth = 2.4;
            } else if (isCompared) {
              fillUrl = `url(#${gradPrefix}-compare)`;
              strokeColor = isDark ? '#fef08a' : '#b45309';
              strokeWidth = 2.6;
            } else if (isSorted) {
              fillUrl = `url(#${gradPrefix}-sorted)`;
              strokeColor = isDark ? '#6ee7b7' : '#047857';
              strokeWidth = 1.6;
            } else if (isRead) {
              fillUrl = `url(#${gradPrefix}-read)`;
              strokeColor = isDark ? '#7dd3fc' : '#1d4ed8';
              strokeWidth = 1.8;
            }

            let rectY = topAnnotationSpace;
            let rectH = chartHeight;
            if (useBars) {
              const norm = (el.value - minVal) / valRange;
              rectH = Math.max(18, Math.round(norm * (chartHeight - 14)));
              rectY = topAnnotationSpace + (chartHeight - rectH);
            }

            let yAnim = 0;
            if (animationsEnabled && isSwapped && diff.swap) {
              const isFirst = diff.swap.indices[0] === idx;
              yAnim = isFirst ? [0, -18, 0] : [0, -10, 0];
            } else if (animationsEnabled && writeInfo) {
              yAnim = [0, -9, 0];
            }

            const valueTextColor = useBars
              ? isDark
                ? '#f8fafc'
                : '#0f172a'
              : isCompared
                ? '#451a03'
                : '#ffffff';

            return (
              <motion.g
                key={itemKey}
                initial={false}
                animate={{
                  x,
                  y: yAnim,
                  opacity: outsideRange ? 0.34 : 1,
                }}
                transition={{
                  x: springTransition,
                  y: { duration: Math.max(0.15, duration), ease: 'easeInOut' },
                  opacity: { duration: Math.max(0.1, duration) },
                }}
              >
                <motion.rect
                  initial={false}
                  animate={{
                    y: rectY,
                    height: rectH,
                    stroke: strokeColor,
                  }}
                  transition={{ duration }}
                  x={0}
                  width={barWidth}
                  rx={7}
                  fill={fillUrl}
                  strokeWidth={strokeWidth}
                />
                <motion.text
                  initial={false}
                  animate={{
                    y: useBars ? rectY - 7 : rectY + rectH / 2 + 5,
                  }}
                  transition={{ duration }}
                  x={barWidth / 2}
                  textAnchor="middle"
                  fontSize={12.5}
                  fontWeight={700}
                  fontFamily={MONO_FONT}
                  fill={valueTextColor}
                >
                  {formatElem(el)}
                </motion.text>
              </motion.g>
            );
          })}

          {/* Swap arc visual cue above swapped bars */}
          {diff.swap &&
            (() => {
              const [a, b] = diff.swap.indices;
              const x1 = indexToX(a) + barWidth / 2;
              const x2 = indexToX(b) + barWidth / 2;
              const midX = (x1 + x2) / 2;
              const yArc = topAnnotationSpace - 18;
              return (
                <motion.g
                  key={`swap-arc-${stepKey}-${a}-${b}`}
                  initial={animationsEnabled ? { opacity: 0, y: 4 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration }}
                >
                  <path
                    d={`M ${x1} ${yArc + 12} Q ${midX} ${yArc - 8} ${x2} ${yArc + 12}`}
                    fill="none"
                    stroke="#a855f7"
                    strokeWidth={2}
                    strokeDasharray="4 2"
                  />
                  <rect x={midX - 15} y={yArc - 10} width={30} height={17} rx={8.5} fill="#8b5cf6" />
                  <text
                    x={midX}
                    y={yArc + 2}
                    textAnchor="middle"
                    fontSize={11.5}
                    fontWeight={700}
                    fill="#ffffff"
                  >
                    ⇄
                  </text>
                </motion.g>
              );
            })()}

          {/* Comparison arc + operator badge */}
          {!diff.swap &&
            diff.comparisons.slice(0, 1).map((cmp, idx) => {
              const x1 = indexToX(cmp.leftIndex) + barWidth / 2;
              const yTop = topAnnotationSpace - 16;
              if (cmp.rightIndex !== null) {
                const x2 = indexToX(cmp.rightIndex) + barWidth / 2;
                const midX = (x1 + x2) / 2;
                return (
                  <motion.g
                    key={`cmp-${stepKey}-${idx}`}
                    initial={animationsEnabled ? { opacity: 0, scale: 0.9 } : false}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration }}
                  >
                    <path
                      d={`M ${x1} ${yTop + 10} Q ${midX} ${yTop - 8} ${x2} ${yTop + 10}`}
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth={2}
                    />
                    <rect x={midX - 17} y={yTop - 10} width={34} height={18} rx={9} fill="#f59e0b" />
                    <text
                      x={midX}
                      y={yTop + 2.5}
                      textAnchor="middle"
                      fontSize={11.5}
                      fontWeight={800}
                      fontFamily={MONO_FONT}
                      fill="#ffffff"
                    >
                      {cmp.operator}
                    </text>
                  </motion.g>
                );
              }
              return (
                <motion.g
                  key={`cmp-single-${stepKey}-${idx}`}
                  initial={animationsEnabled ? { opacity: 0 } : false}
                  animate={{ opacity: 1 }}
                  transition={{ duration }}
                >
                  <rect x={x1 - 26} y={yTop - 10} width={52} height={18} rx={9} fill="#f59e0b" />
                  <text
                    x={x1}
                    y={yTop + 2.5}
                    textAnchor="middle"
                    fontSize={10.5}
                    fontWeight={800}
                    fontFamily={MONO_FONT}
                    fill="#ffffff"
                  >
                    {cmp.operator} {cmp.rightVal}
                  </text>
                </motion.g>
              );
            })}

          {/* Smoothly gliding index pointer arrows */}
          {positionedPointers.map((ptr) => {
            const targetX = indexToX(ptr.index) + barWidth / 2;
            const labelY = baseBottomY + 42 + ptr.slot * 16;
            return (
              <motion.g
                key={`ptr-${ptr.name}`}
                initial={false}
                animate={{ x: targetX }}
                transition={springTransition}
              >
                {ptr.slot === 0 && (
                  <polygon
                    points={`0,${baseBottomY + 21} -5,${baseBottomY + 29} 5,${baseBottomY + 29}`}
                    fill={ptr.color}
                  />
                )}
                <text
                  x={0}
                  y={labelY}
                  textAnchor="middle"
                  fontSize={11.5}
                  fontWeight={700}
                  fontFamily={MONO_FONT}
                  fill={ptr.color}
                >
                  {ptr.name}
                </text>
              </motion.g>
            );
          })}
        </svg>
      </Box>
    </Box>
  );
}
