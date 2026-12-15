import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Box, Chip, Stack, Typography, useTheme } from '@mui/material';
import { diffArray2D } from '../animation/diff';
import { MONO_FONT } from '../theme';

function formatCell(el) {
  if (!el || el.type === 'null') return '·';
  if (el.type === 'bool') return el.value ? 'T' : 'F';
  if (el.value !== undefined && el.value !== null) return String(el.value);
  return '';
}

function findStringHeaders(locals, numRows, numCols) {
  const strings = Object.entries(locals)
    .filter(([, v]) => v?.type === 'string' && typeof v.value === 'string')
    .map(([k, v]) => ({ name: k, value: v.value }));

  let rowChars = null;
  let colChars = null;

  for (const s of strings) {
    if (!rowChars && s.value.length === numRows - 1) {
      rowChars = ['∅', ...s.value.split('')];
    } else if (!colChars && s.value.length === numCols - 1) {
      colChars = ['∅', ...s.value.split('')];
    }
  }
  return { rowChars, colChars };
}

export default function Array2DView({
  name,
  value,
  prevValue,
  locals = {},
  sourceLine = '',
  speed = 1,
  animationsEnabled = true,
  stepKey = 0,
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const rows = value?.elements || [];
  const numRows = rows.length;
  const numCols = numRows > 0 ? Math.max(...rows.map((r) => r?.elements?.length || 0)) : 0;

  const diff = useMemo(
    () => diffArray2D(prevValue, value, { sourceLine, arrayName: name, locals }),
    [prevValue, value, sourceLine, name, locals]
  );

  const { rowChars, colChars } = useMemo(
    () => findStringHeaders(locals, numRows, numCols),
    [locals, numRows, numCols]
  );

  if (numRows === 0 || numCols === 0) {
    return (
      <Typography variant="caption" sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
        {name} = [[]] (lưới rỗng)
      </Typography>
    );
  }

  const isBoard = /board|queen|chess/i.test(name);
  const writeSet = new Set(diff.writes.map((w) => `${w.row},${w.col}`));
  const readSet = new Set(diff.reads.map((r) => `${r.row},${r.col}`));

  const activeR =
    locals.i?.type === 'int'
      ? locals.i.value
      : locals.row?.type === 'int'
        ? locals.row.value
        : null;
  const activeC =
    locals.j?.type === 'int'
      ? locals.j.value
      : locals.col?.type === 'int'
        ? locals.col.value
        : null;

  const cellSize = Math.max(34, Math.min(46, Math.floor(420 / Math.max(numCols, 1))));
  const headerW = rowChars ? 48 : 30;
  const headerH = colChars ? 42 : 24;
  const pad = 10;
  const svgW = headerW + numCols * cellSize + pad * 2;
  const svgH = headerH + numRows * cellSize + pad * 2;
  const duration = animationsEnabled ? Math.min(0.38, Math.max(0.08, 0.28 / speed)) : 0;

  const cellCenter = (r, c) => ({
    x: pad + headerW + c * cellSize + cellSize / 2,
    y: pad + headerH + r * cellSize + cellSize / 2,
  });

  return (
    <Box>
      {(diff.writes.length > 0 || diff.reads.length > 0) && (
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 0.75 }}>
          {diff.writes.slice(0, 2).map((w, idx) => (
            <Chip
              key={idx}
              size="small"
              label={`Ghi [${w.row}][${w.col}]: ${w.oldValue ?? 0} → ${w.newValue}`}
              sx={{
                bgcolor: isDark ? 'rgba(249, 115, 22, 0.24)' : '#ffedd5',
                color: isDark ? '#fdba74' : '#c2410c',
                fontWeight: 700,
                height: 22,
                fontFamily: MONO_FONT,
                fontSize: '0.72rem',
              }}
            />
          ))}
          {diff.reads.length > 0 && (
            <Chip
              size="small"
              label={`Đọc từ: ${diff.reads.map((r) => `[${r.row}][${r.col}]`).join(', ')}`}
              sx={{
                bgcolor: isDark ? 'rgba(245, 158, 11, 0.22)' : '#fef3c7',
                color: isDark ? '#fcd34d' : '#92400e',
                fontWeight: 600,
                height: 22,
                fontFamily: MONO_FONT,
                fontSize: '0.72rem',
              }}
            />
          )}
        </Stack>
      )}

      <Box
        sx={{
          overflowX: 'auto',
          p: 0.75,
          borderRadius: 2,
          bgcolor: isDark ? 'rgba(15, 23, 42, 0.55)' : '#f8fafc',
          border: '1px solid',
          borderColor: 'divider',
        }}
      >
        <svg width={svgW} height={svgH} style={{ display: 'block' }}>
          <defs>
            <marker
              id={`dp-arrow-${name}`}
              markerWidth="7"
              markerHeight="7"
              refX="6"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 7 3.5, 0 7" fill="#f59e0b" />
            </marker>
          </defs>

          {/* Column headers */}
          {Array.from({ length: numCols }).map((_, c) => {
            const cx = pad + headerW + c * cellSize + cellSize / 2;
            return (
              <g key={`col-h-${c}`}>
                {colChars && (
                  <text
                    x={cx}
                    y={pad + 14}
                    textAnchor="middle"
                    fontSize={12.5}
                    fontWeight={700}
                    fontFamily={MONO_FONT}
                    fill={isDark ? '#818cf8' : '#4f46e5'}
                  >
                    {colChars[c] ?? ''}
                  </text>
                )}
                <text
                  x={cx}
                  y={pad + headerH - 6}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontFamily={MONO_FONT}
                  fill={activeC === c ? (isDark ? '#818cf8' : '#4f46e5') : isDark ? '#64748b' : '#64748b'}
                  fontWeight={activeC === c ? 700 : 400}
                >
                  {c}
                </text>
              </g>
            );
          })}

          {/* Row headers */}
          {Array.from({ length: numRows }).map((_, r) => {
            const cy = pad + headerH + r * cellSize + cellSize / 2 + 4;
            return (
              <g key={`row-h-${r}`}>
                {rowChars && (
                  <text
                    x={pad + 10}
                    y={cy}
                    textAnchor="middle"
                    fontSize={12.5}
                    fontWeight={700}
                    fontFamily={MONO_FONT}
                    fill={isDark ? '#818cf8' : '#4f46e5'}
                  >
                    {rowChars[r] ?? ''}
                  </text>
                )}
                <text
                  x={pad + headerW - 10}
                  y={cy}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontFamily={MONO_FONT}
                  fill={activeR === r ? (isDark ? '#818cf8' : '#4f46e5') : '#64748b'}
                  fontWeight={activeR === r ? 700 : 400}
                >
                  {r}
                </text>
              </g>
            );
          })}

          {/* Grid cells */}
          {rows.map((rowVal, r) =>
            (rowVal?.elements || []).map((cell, c) => {
              const key = `${r},${c}`;
              const x = pad + headerW + c * cellSize;
              const y = pad + headerH + r * cellSize;
              const isWritten = writeSet.has(key);
              const isRead = readSet.has(key);
              const isCursor = activeR === r && activeC === c;
              const isQueen = isBoard && cell?.value === 1;

              let fill = isDark ? '#1e293b' : '#ffffff';
              let stroke = isDark ? '#334155' : '#cbd5e1';
              let strokeWidth = 1;
              let textFill = isDark ? '#e2e8f0' : '#0f172a';

              if (isWritten) {
                fill = '#f97316';
                stroke = isDark ? '#fed7aa' : '#c2410c';
                strokeWidth = 2.4;
                textFill = '#ffffff';
              } else if (isQueen) {
                fill = '#10b981';
                stroke = isDark ? '#6ee7b7' : '#047857';
                strokeWidth = 1.8;
                textFill = '#ffffff';
              } else if (isRead) {
                fill = isDark ? 'rgba(245, 158, 11, 0.25)' : '#fef3c7';
                stroke = '#f59e0b';
                strokeWidth = 2;
                textFill = isDark ? '#fde68a' : '#78350f';
              } else if (isCursor) {
                fill = isDark ? 'rgba(99, 102, 241, 0.24)' : '#eef2ff';
                stroke = '#6366f1';
                strokeWidth = 2;
              } else if (isBoard && (r + c) % 2 === 1) {
                fill = isDark ? '#0f172a' : '#f1f5f9';
              } else if (cell?.type === 'int' && cell.value > 0) {
                fill = isDark ? 'rgba(16, 185, 129, 0.16)' : '#ecfdf5';
                textFill = isDark ? '#6ee7b7' : '#065f46';
              }

              return (
                <motion.g
                  key={key}
                  initial={false}
                  animate={animationsEnabled && isWritten ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                  transition={{ duration }}
                  style={{ originX: `${x + cellSize / 2}px`, originY: `${y + cellSize / 2}px` }}
                >
                  <motion.rect
                    initial={false}
                    animate={{ fill, stroke }}
                    transition={{ duration }}
                    x={x + 1.5}
                    y={y + 1.5}
                    width={cellSize - 3}
                    height={cellSize - 3}
                    rx={6}
                    strokeWidth={strokeWidth}
                  />
                  <text
                    x={x + cellSize / 2}
                    y={y + cellSize / 2 + 4.5}
                    textAnchor="middle"
                    fontSize={isQueen ? 17 : 12.5}
                    fontWeight={isWritten || isRead || isQueen ? 700 : 500}
                    fontFamily={MONO_FONT}
                    fill={textFill}
                  >
                    {isQueen ? '♛' : formatCell(cell)}
                  </text>
                </motion.g>
              );
            })
          )}

          {/* Dependency arrows from read source cells -> target cell */}
          {diff.targetCell &&
            diff.reads.map((src, idx) => {
              if (src.row === diff.targetCell.row && src.col === diff.targetCell.col) return null;
              const p1 = cellCenter(src.row, src.col);
              const p2 = cellCenter(diff.targetCell.row, diff.targetCell.col);
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const dist = Math.hypot(dx, dy) || 1;
              const shrink = cellSize * 0.34;
              const sx = p1.x + (dx / dist) * shrink;
              const sy = p1.y + (dy / dist) * shrink;
              const ex = p2.x - (dx / dist) * shrink;
              const ey = p2.y - (dy / dist) * shrink;

              return (
                <motion.line
                  key={`dep-${stepKey}-${idx}-${src.row}-${src.col}`}
                  initial={animationsEnabled ? { opacity: 0 } : false}
                  animate={{ opacity: 0.95 }}
                  transition={{ duration }}
                  x1={sx}
                  y1={sy}
                  x2={ex}
                  y2={ey}
                  stroke="#f59e0b"
                  strokeWidth={2.2}
                  markerEnd={`url(#dp-arrow-${name})`}
                />
              );
            })}
        </svg>
      </Box>
    </Box>
  );
}
