import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
} from 'd3-force';
import { Box, Chip, Stack, useTheme } from '@mui/material';
import { MONO_FONT } from '../theme';

function parseAdjacencyMatrix(val) {
  const rows = val?.elements || [];
  const n = rows.length;
  const edges = [];
  let symmetric = true;

  for (let i = 0; i < n; i++) {
    const r = rows[i]?.elements || [];
    for (let j = 0; j < n; j++) {
      const w = r[j]?.value ?? 0;
      const rev = rows[j]?.elements?.[i]?.value ?? 0;
      if (w !== rev) symmetric = false;
    }
  }

  for (let i = 0; i < n; i++) {
    const r = rows[i]?.elements || [];
    for (let j = 0; j < n; j++) {
      const w = r[j]?.value ?? 0;
      if (w > 0 && (!symmetric || i < j)) {
        edges.push({ source: i, target: j, weight: w });
      }
    }
  }

  return { n, edges, directed: !symmetric };
}

function computeForceLayout(n, edges, width, height) {
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.34;

  const nodes = Array.from({ length: n }, (_, i) => {
    const angle = (2 * Math.PI * i) / Math.max(1, n) - Math.PI / 2;
    return {
      id: i,
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    };
  });

  const links = edges.map((e) => ({ source: e.source, target: e.target }));

  const sim = forceSimulation(nodes)
    .force('link', forceLink(links).id((d) => d.id).distance(96).strength(0.7))
    .force('charge', forceManyBody().strength(-270))
    .force('center', forceCenter(cx, cy))
    .force('collide', forceCollide(32))
    .stop();

  for (let i = 0; i < 140; i++) {
    sim.tick();
  }

  const pad = 36;
  return nodes.map((node) => ({
    id: node.id,
    x: Math.max(pad, Math.min(width - pad, node.x)),
    y: Math.max(pad, Math.min(height - pad, node.y)),
  }));
}

function getBoolFlag(arrVal, idx) {
  const el = arrVal?.elements?.[idx];
  if (!el) return false;
  if (el.type === 'bool') return Boolean(el.value);
  if (el.type === 'int') return el.value !== 0;
  return false;
}

function getIntAt(arrVal, idx) {
  const el = arrVal?.elements?.[idx];
  if (el && el.type === 'int' && typeof el.value === 'number') return el.value;
  return null;
}

export default function GraphView({
  name,
  value,
  contextLocals = {},
  topLocals = {},
  speed = 1,
  animationsEnabled = true,
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const parsed = useMemo(() => parseAdjacencyMatrix(value), [value]);
  const width = 480;
  const height = 276;

  const edgeSig = parsed.edges.map((e) => `${e.source}-${e.target}:${e.weight}`).join(',');
  const positions = useMemo(
    () => computeForceLayout(parsed.n, parsed.edges, width, height),
    [parsed.n, edgeSig]
  );

  const visitedArr = contextLocals.visited || contextLocals.vis || null;
  const distArr = contextLocals.dist || contextLocals.d || null;
  const parentArr = contextLocals.parent || contextLocals.par || null;

  const activeU =
    topLocals.u?.type === 'int'
      ? topLocals.u.value
      : topLocals.cur?.type === 'int'
        ? topLocals.cur.value
        : topLocals.curr?.type === 'int'
          ? topLocals.curr.value
          : null;
  const activeV =
    topLocals.v?.type === 'int'
      ? topLocals.v.value
      : topLocals.next?.type === 'int'
        ? topLocals.next.value
        : null;

  const duration = animationsEnabled ? Math.min(0.38, Math.max(0.08, 0.28 / speed)) : 0;
  const nodeR = 21;

  const parentEdges = new Set();
  if (parentArr?.elements) {
    for (let v = 0; v < parsed.n; v++) {
      const p = getIntAt(parentArr, v);
      if (p !== null && p >= 0 && p < parsed.n) {
        parentEdges.add(`${p}-${v}`);
        if (!parsed.directed) {
          parentEdges.add(`${v}-${p}`);
        }
      }
    }
  }

  return (
    <Box>
      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 0.75 }}>
        <Chip size="small" label={`${parsed.n} đỉnh · ${parsed.edges.length} cạnh`} variant="outlined" sx={{ height: 22 }} />
        <Chip
          size="small"
          label="Đang xét (u)"
          sx={{
            bgcolor: isDark ? 'rgba(99, 102, 241, 0.25)' : '#e0e7ff',
            color: isDark ? '#a5b4fc' : '#3730a3',
            height: 22,
            fontSize: '0.7rem',
          }}
        />
        <Chip
          size="small"
          label="Đã thăm"
          sx={{
            bgcolor: isDark ? 'rgba(16, 185, 129, 0.22)' : '#dcfce7',
            color: isDark ? '#6ee7b7' : '#166534',
            height: 22,
            fontSize: '0.7rem',
          }}
        />
        {parentArr && (
          <Chip
            size="small"
            label="Cây duyệt (parent)"
            sx={{
              bgcolor: isDark ? 'rgba(5, 150, 105, 0.22)' : '#d1fae5',
              color: isDark ? '#34d399' : '#065f46',
              height: 22,
              fontSize: '0.7rem',
            }}
          />
        )}
      </Stack>

      <Box
        sx={{
          overflowX: 'auto',
          bgcolor: isDark ? 'rgba(15, 23, 42, 0.55)' : '#f8fafc',
          borderRadius: 2,
          border: '1px solid',
          borderColor: 'divider',
          p: 0.5,
        }}
      >
        <svg width={width} height={height} style={{ display: 'block', margin: '0 auto' }}>
          <defs>
            <marker id={`graph-arrow-base-${name}`} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <polygon points="0 0, 7 3.5, 0 7" fill={isDark ? '#64748b' : '#94a3b8'} />
            </marker>
            <marker id={`graph-arrow-tree-${name}`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <polygon points="0 0, 8 4, 0 8" fill="#10b981" />
            </marker>
            <marker id={`graph-arrow-active-${name}`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <polygon points="0 0, 8 4, 0 8" fill="#f59e0b" />
            </marker>
          </defs>

          {/* Base edges */}
          {parsed.edges.map((e) => {
            const p1 = positions[e.source];
            const p2 = positions[e.target];
            if (!p1 || !p2) return null;

            const isExamining =
              activeU !== null &&
              activeV !== null &&
              ((e.source === activeU && e.target === activeV) ||
                (!parsed.directed && e.source === activeV && e.target === activeU));
            const isTreeEdge = parentEdges.has(`${e.source}-${e.target}`);

            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const dist = Math.hypot(dx, dy) || 1;
            const sx = p1.x + (dx / dist) * nodeR;
            const sy = p1.y + (dy / dist) * nodeR;
            const ex = p2.x - (dx / dist) * (nodeR + (parsed.directed ? 4 : 0));
            const ey = p2.y - (dy / dist) * (nodeR + (parsed.directed ? 4 : 0));

            let stroke = isDark ? '#334155' : '#cbd5e1';
            let strokeWidth = 2;
            let marker = parsed.directed ? `url(#graph-arrow-base-${name})` : undefined;

            if (isExamining) {
              stroke = '#f59e0b';
              strokeWidth = 3.5;
              marker = parsed.directed ? `url(#graph-arrow-active-${name})` : undefined;
            } else if (isTreeEdge) {
              stroke = '#10b981';
              strokeWidth = 3.2;
              marker = undefined;
            }

            return (
              <g key={`edge-${e.source}-${e.target}`}>
                <motion.line
                  initial={false}
                  animate={{ stroke, strokeWidth }}
                  transition={{ duration }}
                  x1={sx}
                  y1={sy}
                  x2={ex}
                  y2={ey}
                  markerEnd={marker}
                />
                {e.weight !== 1 && (
                  <text
                    x={(p1.x + p2.x) / 2}
                    y={(p1.y + p2.y) / 2 - 5}
                    textAnchor="middle"
                    fontSize={10.5}
                    fontWeight={700}
                    fontFamily={MONO_FONT}
                    fill={isDark ? '#cbd5e1' : '#475569'}
                  >
                    {e.weight}
                  </text>
                )}
              </g>
            );
          })}

          {/* Parent spanning tree arrows */}
          {parentArr?.elements &&
            Array.from({ length: parsed.n }).map((_, v) => {
              const p = getIntAt(parentArr, v);
              if (p === null || p < 0 || p >= parsed.n) return null;
              const p1 = positions[p];
              const p2 = positions[v];
              if (!p1 || !p2) return null;
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const dist = Math.hypot(dx, dy) || 1;
              const sx = p1.x + (dx / dist) * nodeR;
              const sy = p1.y + (dy / dist) * nodeR;
              const ex = p2.x - (dx / dist) * (nodeR + 5);
              const ey = p2.y - (dy / dist) * (nodeR + 5);
              return (
                <motion.line
                  key={`tree-${p}-${v}`}
                  initial={animationsEnabled ? { opacity: 0 } : false}
                  animate={{ opacity: 1 }}
                  transition={{ duration }}
                  x1={sx}
                  y1={sy}
                  x2={ex}
                  y2={ey}
                  stroke="#10b981"
                  strokeWidth={3.2}
                  markerEnd={`url(#graph-arrow-tree-${name})`}
                />
              );
            })}

          {/* Vertices */}
          {positions.map((pos) => {
            const idx = pos.id;
            const isVisited = visitedArr ? getBoolFlag(visitedArr, idx) : false;
            const isU = activeU === idx;
            const isV = activeV === idx && !isU;
            const distVal = distArr ? getIntAt(distArr, idx) : null;

            let fill = isDark ? '#1e293b' : '#ffffff';
            let stroke = isDark ? '#64748b' : '#64748b';
            let strokeWidth = 2;
            let textFill = isDark ? '#f1f5f9' : '#0f172a';

            if (isU) {
              fill = '#4f46e5';
              stroke = isDark ? '#a5b4fc' : '#312e81';
              strokeWidth = 3;
              textFill = '#ffffff';
            } else if (isV) {
              fill = isVisited ? '#10b981' : isDark ? 'rgba(245, 158, 11, 0.25)' : '#fef3c7';
              stroke = '#f59e0b';
              strokeWidth = 3;
              textFill = isVisited ? '#ffffff' : isDark ? '#fde68a' : '#92400e';
            } else if (isVisited) {
              fill = '#10b981';
              stroke = isDark ? '#6ee7b7' : '#047857';
              strokeWidth = 2.2;
              textFill = '#ffffff';
            }

            return (
              <g key={`node-${idx}`}>
                {isU && (
                  <motion.circle
                    cx={pos.x}
                    cy={pos.y}
                    r={nodeR + 6}
                    fill="none"
                    stroke="#6366f1"
                    strokeWidth={2}
                    strokeDasharray="3 2"
                    initial={false}
                    animate={animationsEnabled ? { opacity: [0.35, 0.95, 0.35] } : { opacity: 0.7 }}
                    transition={{ duration: 1.2, repeat: Infinity }}
                  />
                )}
                <motion.circle
                  cx={pos.x}
                  cy={pos.y}
                  r={nodeR}
                  initial={false}
                  animate={{ fill, stroke }}
                  transition={{ duration }}
                  strokeWidth={strokeWidth}
                />
                <text
                  x={pos.x}
                  y={pos.y + 5}
                  textAnchor="middle"
                  fontSize={13.5}
                  fontWeight={700}
                  fontFamily={MONO_FONT}
                  fill={textFill}
                >
                  {idx}
                </text>
                {distVal !== null && distVal >= 0 && distVal < 1_000_000 && (
                  <g>
                    <rect
                      x={pos.x - 17}
                      y={pos.y + nodeR + 3}
                      width={34}
                      height={16}
                      rx={8}
                      fill={isDark ? '#1e3a5f' : '#e0f2fe'}
                      stroke={isDark ? '#38bdf8' : '#7dd3fc'}
                      strokeWidth={0.9}
                    />
                    <text
                      x={pos.x}
                      y={pos.y + nodeR + 14}
                      textAnchor="middle"
                      fontSize={9.5}
                      fontWeight={700}
                      fontFamily={MONO_FONT}
                      fill={isDark ? '#7dd3fc' : '#0369a1'}
                    >
                      d={distVal}
                    </text>
                  </g>
                )}
                {isU && (
                  <text
                    x={pos.x}
                    y={pos.y - nodeR - 7}
                    textAnchor="middle"
                    fontSize={11.5}
                    fontWeight={800}
                    fontFamily={MONO_FONT}
                    fill={isDark ? '#a5b4fc' : '#4f46e5'}
                  >
                    u
                  </text>
                )}
                {isV && (
                  <text
                    x={pos.x}
                    y={pos.y - nodeR - 7}
                    textAnchor="middle"
                    fontSize={11.5}
                    fontWeight={800}
                    fontFamily={MONO_FONT}
                    fill="#f59e0b"
                  >
                    v
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </Box>
    </Box>
  );
}
