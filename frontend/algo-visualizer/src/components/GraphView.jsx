import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
} from 'd3-force';
import { Box, Chip, Stack, Typography } from '@mui/material';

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

  // Seed deterministically on a circle so layout never jitters across renders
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
    .force('link', forceLink(links).id((d) => d.id).distance(92).strength(0.7))
    .force('charge', forceManyBody().strength(-260))
    .force('center', forceCenter(cx, cy))
    .force('collide', forceCollide(30))
    .stop();

  for (let i = 0; i < 140; i++) {
    sim.tick();
  }

  const pad = 34;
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
  const parsed = useMemo(() => parseAdjacencyMatrix(value), [value]);
  const width = 460;
  const height = 270;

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
  const nodeR = 20;

  // Build parent spanning-tree edge set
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
        <Chip size="small" label={`${parsed.n} đỉnh, ${parsed.edges.length} cạnh`} variant="outlined" sx={{ height: 22 }} />
        <Chip size="small" label="Đang xét (u)" sx={{ bgcolor: '#dbeafe', color: '#1d4ed8', height: 22, fontSize: '0.7rem' }} />
        <Chip size="small" label="Đã thăm" sx={{ bgcolor: '#dcfce7', color: '#166534', height: 22, fontSize: '0.7rem' }} />
        {parentArr && (
          <Chip size="small" label="Cây duyệt (parent)" sx={{ bgcolor: '#d1fae5', color: '#065f46', height: 22, fontSize: '0.7rem' }} />
        )}
      </Stack>

      <Box sx={{ overflowX: 'auto', bgcolor: '#f8fafc', borderRadius: 1.5, border: '1px solid #e2e8f0', p: 0.5 }}>
        <svg width={width} height={height} style={{ display: 'block', margin: '0 auto' }}>
          <defs>
            <marker
              id={`graph-arrow-base-${name}`}
              markerWidth="7"
              markerHeight="7"
              refX="6"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 7 3.5, 0 7" fill="#94a3b8" />
            </marker>
            <marker
              id={`graph-arrow-tree-${name}`}
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
            >
              <polygon points="0 0, 8 4, 0 8" fill="#059669" />
            </marker>
            <marker
              id={`graph-arrow-active-${name}`}
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
            >
              <polygon points="0 0, 8 4, 0 8" fill="#f59e0b" />
            </marker>
          </defs>

          {/* Base graph edges */}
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

            let stroke = '#cbd5e1';
            let strokeWidth = 2;
            let marker = parsed.directed ? `url(#graph-arrow-base-${name})` : undefined;

            if (isExamining) {
              stroke = '#f59e0b';
              strokeWidth = 3.5;
              marker = parsed.directed ? `url(#graph-arrow-active-${name})` : undefined;
            } else if (isTreeEdge) {
              stroke = '#059669';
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
                    fontFamily="monospace"
                    fill="#475569"
                  >
                    {e.weight}
                  </text>
                )}
              </g>
            );
          })}

          {/* Directed parent tree arrows overlay */}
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
                  stroke="#059669"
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

            let fill = '#ffffff';
            let stroke = '#64748b';
            let strokeWidth = 2;
            let textFill = '#0f172a';

            if (isU) {
              fill = '#2563eb';
              stroke = '#1e3a8a';
              strokeWidth = 3;
              textFill = '#ffffff';
            } else if (isV) {
              fill = isVisited ? '#10b981' : '#fef3c7';
              stroke = '#d97706';
              strokeWidth = 3;
              textFill = isVisited ? '#ffffff' : '#92400e';
            } else if (isVisited) {
              fill = '#10b981';
              stroke = '#047857';
              strokeWidth = 2.2;
              textFill = '#ffffff';
            }

            return (
              <g key={`node-${idx}`}>
                {isU && (
                  <motion.circle
                    cx={pos.x}
                    cy={pos.y}
                    r={nodeR + 5}
                    fill="none"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    strokeDasharray="3 2"
                    initial={false}
                    animate={animationsEnabled ? { opacity: [0.35, 0.9, 0.35] } : { opacity: 0.7 }}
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
                  fontFamily="monospace"
                  fill={textFill}
                >
                  {idx}
                </text>
                {distVal !== null && distVal >= 0 && distVal < 1_000_000 && (
                  <g>
                    <rect
                      x={pos.x - 16}
                      y={pos.y + nodeR + 2}
                      width={32}
                      height={15}
                      rx={7}
                      fill="#e0f2fe"
                      stroke="#7dd3fc"
                      strokeWidth={0.8}
                    />
                    <text
                      x={pos.x}
                      y={pos.y + nodeR + 13}
                      textAnchor="middle"
                      fontSize={9.5}
                      fontWeight={700}
                      fontFamily="monospace"
                      fill="#0369a1"
                    >
                      d={distVal}
                    </text>
                  </g>
                )}
                {isU && (
                  <text
                    x={pos.x}
                    y={pos.y - nodeR - 6}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={800}
                    fontFamily="monospace"
                    fill="#1d4ed8"
                  >
                    u
                  </text>
                )}
                {isV && (
                  <text
                    x={pos.x}
                    y={pos.y - nodeR - 6}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={800}
                    fontFamily="monospace"
                    fill="#d97706"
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
