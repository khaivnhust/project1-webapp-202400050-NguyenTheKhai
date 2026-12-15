import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Box, Chip, Stack, Typography } from '@mui/material';
import { diffArray, extractPointersAndRange } from '../animation/diff';

const POINTER_COLORS = [
  '#dc2626',
  '#2563eb',
  '#7c3aed',
  '#0d9488',
  '#d97706',
  '#db2777',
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
      <Box sx={{ p: 1.5, bgcolor: '#f8fafc', borderRadius: 1, border: '1px dashed #cbd5e1' }}>
        <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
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

  // Assign stable color & vertical row offset for colliding pointers at the same index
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

  const barWidth = Math.max(34, Math.min(52, Math.floor(540 / Math.max(elements.length, 1))));
  const gap = 10;
  const padX = 20;
  const topAnnotationSpace = 38;
  const chartHeight = useBars ? 132 : 48;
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

  // Action summary badge
  let actionChip = null;
  if (diff.action === 'swap' && diff.swap) {
    const [a, b] = diff.swap.indices;
    actionChip = (
      <Chip
        size="small"
        label={`Hoán đổi [${a}] ⇄ [${b}]`}
        sx={{ bgcolor: '#ede9fe', color: '#6d28d9', fontWeight: 700, height: 22 }}
      />
    );
  } else if (diff.action === 'write' && diff.writes.length > 0) {
    const w = diff.writes[0];
    actionChip = (
      <Chip
        size="small"
        label={`Gán [${w.index}]: ${w.oldValue ?? '?'} → ${w.newValue}`}
        sx={{ bgcolor: '#ffedd5', color: '#c2410c', fontWeight: 700, height: 22 }}
      />
    );
  } else if (diff.comparisons.length > 0) {
    const c = diff.comparisons[0];
    const rhs = c.rightIndex !== null ? `[${c.rightIndex}] (${c.rightVal})` : `${c.rightLabel ?? c.rightVal}`;
    actionChip = (
      <Chip
        size="small"
        label={`So sánh [${c.leftIndex}] (${c.leftVal}) ${c.operator} ${rhs}`}
        sx={{ bgcolor: '#fef3c7', color: '#92400e', fontWeight: 700, height: 22 }}
      />
    );
  }

  return (
    <Box>
      {(actionChip || range || (sortedIndices && sortedIndices.size > 0)) && (
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 0.5 }}>
          {actionChip}
          {range && (
            <Chip
              size="small"
              variant="outlined"
              color="info"
              label={`Vùng [${range.lowLabel}=${range.start} .. ${range.highLabel}=${range.end}]`}
              sx={{ height: 22, fontFamily: 'monospace' }}
            />
          )}
          {sortedIndices && sortedIndices.size > 0 && (
            <Chip
              size="small"
              label={`Đã sắp xếp: ${sortedIndices.size}/${elements.length}`}
              sx={{ bgcolor: '#dcfce7', color: '#166534', fontWeight: 600, height: 22 }}
            />
          )}
        </Stack>
      )}

      <Box sx={{ overflowX: 'auto', py: 0.25 }}>
        <svg width={svgWidth} height={svgHeight} style={{ display: 'block' }}>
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
              rx={8}
              fill="rgba(59, 130, 246, 0.10)"
              stroke="rgba(37, 99, 235, 0.35)"
              strokeDasharray="4 3"
              strokeWidth={1.2}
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
              fontFamily="monospace"
              fill={range && (idx < range.start || idx > range.end) ? '#cbd5e1' : '#64748b'}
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

            let fillColor = '#3b82f6';
            let strokeColor = '#1d4ed8';
            let strokeWidth = 1.2;

            if (isSwapped) {
              fillColor = '#8b5cf6';
              strokeColor = '#5b21b6';
              strokeWidth = 2.5;
            } else if (writeInfo) {
              fillColor = '#f97316';
              strokeColor = '#c2410c';
              strokeWidth = 2.5;
            } else if (isCompared) {
              fillColor = '#fbbf24';
              strokeColor = '#b45309';
              strokeWidth = 2.8;
            } else if (isSorted) {
              fillColor = '#10b981';
              strokeColor = '#047857';
              strokeWidth = 1.5;
            } else if (isRead) {
              fillColor = '#60a5fa';
              strokeColor = '#1d4ed8';
              strokeWidth = 2;
            }

            let rectY = topAnnotationSpace;
            let rectH = chartHeight;
            if (useBars) {
              const norm = (el.value - minVal) / valRange;
              rectH = Math.max(16, Math.round(norm * (chartHeight - 12)));
              rectY = topAnnotationSpace + (chartHeight - rectH);
            }

            // Arc lift for swaps; gentle bounce for writes
            let yAnim = 0;
            if (animationsEnabled && isSwapped && diff.swap) {
              const isFirst = diff.swap.indices[0] === idx;
              yAnim = isFirst ? [0, -18, 0] : [0, -10, 0];
            } else if (animationsEnabled && writeInfo) {
              yAnim = [0, -9, 0];
            }

            return (
              <motion.g
                key={itemKey}
                initial={false}
                animate={{
                  x,
                  y: yAnim,
                  opacity: outsideRange ? 0.36 : 1,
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
                    fill: fillColor,
                    stroke: strokeColor,
                  }}
                  transition={{ duration }}
                  x={0}
                  width={barWidth}
                  rx={6}
                  strokeWidth={strokeWidth}
                />
                <motion.text
                  initial={false}
                  animate={{
                    y: useBars ? rectY - 6 : rectY + rectH / 2 + 5,
                  }}
                  transition={{ duration }}
                  x={barWidth / 2}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={700}
                  fontFamily="monospace"
                  fill={useBars ? '#0f172a' : '#ffffff'}
                >
                  {formatElem(el)}
                </motion.text>
              </motion.g>
            );
          })}

          {/* Swap arc visual cue above swapped bars */}
          {diff.swap && (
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
                    stroke="#7c3aed"
                    strokeWidth={2}
                    strokeDasharray="4 2"
                  />
                  <rect
                    x={midX - 14}
                    y={yArc - 10}
                    width={28}
                    height={16}
                    rx={8}
                    fill="#7c3aed"
                  />
                  <text
                    x={midX}
                    y={yArc + 2}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={700}
                    fill="#ffffff"
                  >
                    ⇄
                  </text>
                </motion.g>
              );
            })()
          )}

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
                      stroke="#d97706"
                      strokeWidth={1.8}
                    />
                    <rect
                      x={midX - 16}
                      y={yTop - 10}
                      width={32}
                      height={17}
                      rx={8}
                      fill="#f59e0b"
                    />
                    <text
                      x={midX}
                      y={yTop + 2}
                      textAnchor="middle"
                      fontSize={11}
                      fontWeight={800}
                      fontFamily="monospace"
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
                  <rect
                    x={x1 - 24}
                    y={yTop - 10}
                    width={48}
                    height={17}
                    rx={8}
                    fill="#f59e0b"
                  />
                  <text
                    x={x1}
                    y={yTop + 2}
                    textAnchor="middle"
                    fontSize={10.5}
                    fontWeight={800}
                    fontFamily="monospace"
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
                  fontFamily="monospace"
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
