import React from 'react';
import { Box, Typography } from '@mui/material';

const POINTER_NAMES = new Set([
  'i', 'j', 'k', 'l', 'r', 'p', 'q', 'idx', 'index', 'pos',
  'lo', 'hi', 'low', 'high', 'left', 'right', 'mid', 'pivot',
  'minIdx', 'maxIdx', 'min_idx', 'max_idx', 'start', 'end', 'cur', 'curr',
]);

const POINTER_COLORS = ['#d32f2f', '#1976d2', '#7b1fa2', '#00897b', '#ed6c02', '#c2185b'];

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

export default function ArrayView({ name, value, prevValue, locals = {} }) {
  const elements = value?.elements || [];
  const prevElements = prevValue?.elements || [];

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

  // Detect index pointer variables in current frame
  const pointersByIndex = new Map();
  let colorIdx = 0;
  const varColorMap = new Map();

  for (const [varName, varVal] of Object.entries(locals)) {
    if (varVal?.type !== 'int' || typeof varVal.value !== 'number') continue;
    const v = varVal.value;
    if (v < 0 || v >= elements.length) continue;
    if (!POINTER_NAMES.has(varName)) continue;
    if (!varColorMap.has(varName)) {
      varColorMap.set(varName, POINTER_COLORS[colorIdx % POINTER_COLORS.length]);
      colorIdx++;
    }
    if (!pointersByIndex.has(v)) pointersByIndex.set(v, []);
    pointersByIndex.get(v).push({ name: varName, color: varColorMap.get(varName) });
  }

  const maxPointersPerBar = Math.max(0, ...Array.from(pointersByIndex.values()).map((a) => a.length));

  const barWidth = Math.max(30, Math.min(48, Math.floor(540 / Math.max(elements.length, 1))));
  const gap = 8;
  const padX = 16;
  const topPad = 24;
  const chartHeight = allNumeric ? 130 : 46;
  const indexRowHeight = 20;
  const pointerHeight = maxPointersPerBar > 0 ? 18 + maxPointersPerBar * 18 : 6;
  const svgWidth = Math.max(260, padX * 2 + elements.length * (barWidth + gap) - gap);
  const svgHeight = topPad + chartHeight + indexRowHeight + pointerHeight + 8;

  const numericValues = allNumeric ? elements.map((e) => e.value) : [];
  const minVal = allNumeric ? Math.min(0, ...numericValues) : 0;
  const maxVal = allNumeric ? Math.max(1, ...numericValues) : 1;
  const range = Math.max(1, maxVal - minVal);

  return (
    <Box sx={{ overflowX: 'auto', py: 0.5 }}>
      <svg width={svgWidth} height={svgHeight} style={{ display: 'block' }}>
        {elements.map((el, idx) => {
          const x = padX + idx * (barWidth + gap);
          const prevEl = prevElements[idx];
          const changed =
            prevElements.length > 0 &&
            (!prevEl || prevEl.value !== el.value || prevEl.type !== el.type);

          const fillColor = changed ? '#f59e0b' : '#3b82f6';
          const strokeColor = changed ? '#b45309' : '#1d4ed8';

          let rectY = topPad;
          let rectH = chartHeight;
          if (allNumeric) {
            const norm = (el.value - minVal) / range;
            rectH = Math.max(14, Math.round(norm * (chartHeight - 10)));
            rectY = topPad + (chartHeight - rectH);
          }

          const pointers = pointersByIndex.get(idx) || [];
          const baseBottomY = topPad + chartHeight;

          return (
            <g key={idx}>
              <rect
                x={x}
                y={rectY}
                width={barWidth}
                height={rectH}
                rx={5}
                fill={fillColor}
                stroke={strokeColor}
                strokeWidth={changed ? 2 : 1}
              />
              <text
                x={x + barWidth / 2}
                y={allNumeric ? rectY - 6 : rectY + rectH / 2 + 5}
                textAnchor="middle"
                fontSize={12}
                fontWeight={700}
                fontFamily="monospace"
                fill={allNumeric ? '#0f172a' : '#ffffff'}
              >
                {formatElem(el)}
              </text>
              <text
                x={x + barWidth / 2}
                y={baseBottomY + 15}
                textAnchor="middle"
                fontSize={11}
                fontFamily="monospace"
                fill="#64748b"
              >
                {idx}
              </text>
              {pointers.length > 0 && (
                <g>
                  <polygon
                    points={`${x + barWidth / 2},${baseBottomY + 21} ${x + barWidth / 2 - 5},${baseBottomY + 29} ${x + barWidth / 2 + 5},${baseBottomY + 29}`}
                    fill={pointers[0].color}
                  />
                  {pointers.map((ptr, pIdx) => (
                    <text
                      key={ptr.name}
                      x={x + barWidth / 2}
                      y={baseBottomY + 42 + pIdx * 16}
                      textAnchor="middle"
                      fontSize={11.5}
                      fontWeight={700}
                      fontFamily="monospace"
                      fill={ptr.color}
                    >
                      {ptr.name}
                    </text>
                  ))}
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </Box>
  );
}
