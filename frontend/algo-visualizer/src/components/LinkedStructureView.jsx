import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Box, Chip, Paper, Stack, Typography, useTheme } from '@mui/material';
import AccountTreeIcon from '@mui/icons-material/AccountTree';
import LinearScaleIcon from '@mui/icons-material/LinearScale';
import { classifyHeapStructure } from '../animation/diff';
import { MONO_FONT } from '../theme';

const PTR_COLORS = ['#6366f1', '#f43f5e', '#a855f7', '#14b8a6', '#f59e0b', '#ec4899'];

function extractNodeLabel(obj) {
  const fields = obj?.fields || {};
  for (const key of ['val', 'value', 'data', 'key', 'item', 'id']) {
    if (key in fields && fields[key]?.value !== undefined && fields[key]?.value !== null) {
      return String(fields[key].value);
    }
  }
  for (const [k, v] of Object.entries(fields)) {
    if (v?.type !== 'ref' && v?.type !== 'null' && v?.value !== undefined) {
      return `${k}:${v.value}`;
    }
  }
  return obj?.class || '?';
}

function collectRefPointers(stack = []) {
  const byName = new Map();
  for (let i = 0; i < stack.length; i++) {
    const locals = stack[i]?.locals || {};
    for (const [name, val] of Object.entries(locals)) {
      if (val?.type === 'ref' && val.id) {
        byName.set(name, { name, id: String(val.id), isTop: i === stack.length - 1 });
      } else if (val?.type === 'null' && byName.has(name)) {
        if (i === stack.length - 1) {
          byName.delete(name);
        }
      }
    }
  }
  return Array.from(byName.values());
}

function buildStableListOrder(steps, currentHeap) {
  const orderedIds = [];
  const seen = new Set();

  for (const step of steps) {
    const heap = step?.heap;
    if (!heap) continue;
    const ptrs = collectRefPointers(step.stack || []);
    const headFirst = [...ptrs].sort((a, b) => {
      const score = (n) => (n === 'head' ? 0 : n === 'root' ? 1 : 2);
      return score(a.name) - score(b.name);
    });
    for (const p of headFirst) {
      let curr = p.id;
      let guard = 0;
      while (curr && heap[curr] && !seen.has(curr) && guard < 40) {
        seen.add(curr);
        orderedIds.push(curr);
        const nxt = heap[curr]?.fields?.next;
        curr = nxt?.type === 'ref' ? String(nxt.id) : null;
        guard++;
      }
    }
  }

  for (const id of Object.keys(currentHeap || {})) {
    if (!seen.has(id)) {
      seen.add(id);
      orderedIds.push(id);
    }
  }

  return orderedIds.filter((id) => Boolean(currentHeap?.[id]));
}

function renderLinkedList({
  heap,
  orderedIds,
  pointers,
  prevHeap,
  speed,
  animationsEnabled,
  isDark,
}) {
  const duration = animationsEnabled ? Math.min(0.4, Math.max(0.08, 0.3 / speed)) : 0;
  const nodeW = 72;
  const nodeH = 44;
  const gap = 60;
  const padX = 36;
  const topY = 78;

  const posById = new Map();
  orderedIds.forEach((id, idx) => {
    posById.set(id, {
      idx,
      x: padX + idx * (nodeW + gap),
      y: topY,
      cx: padX + idx * (nodeW + gap) + nodeW / 2,
      cy: topY + nodeH / 2,
    });
  });

  const ptrsById = new Map();
  pointers.forEach((p, idx) => {
    if (!posById.has(p.id)) return;
    if (!ptrsById.has(p.id)) ptrsById.set(p.id, []);
    ptrsById.get(p.id).push({ ...p, color: PTR_COLORS[idx % PTR_COLORS.length] });
  });

  const svgWidth = Math.max(320, padX * 2 + orderedIds.length * (nodeW + gap));
  const svgHeight = topY + nodeH + 64;
  const baseArrowColor = isDark ? '#94a3b8' : '#475569';

  return (
    <Box
      sx={{
        overflowX: 'auto',
        bgcolor: isDark ? 'rgba(15, 23, 42, 0.55)' : '#f8fafc',
        borderRadius: 2,
        border: '1px solid',
        borderColor: 'divider',
        p: 0.75,
      }}
    >
      <svg width={svgWidth} height={svgHeight} style={{ display: 'block' }}>
        <defs>
          <marker id="ll-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <polygon points="0 0, 8 4, 0 8" fill={baseArrowColor} />
          </marker>
          <marker id="ll-arrow-changed" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <polygon points="0 0, 8 4, 0 8" fill="#f97316" />
          </marker>
        </defs>

        {orderedIds.map((id) => {
          const obj = heap[id];
          const from = posById.get(id);
          const nextField = obj?.fields?.next;
          const targetId = nextField?.type === 'ref' ? String(nextField.id) : null;
          const prevNext = prevHeap?.[id]?.fields?.next;
          const prevTargetId = prevNext?.type === 'ref' ? String(prevNext.id) : null;
          const edgeChanged = prevHeap && prevTargetId !== targetId;

          if (!targetId || !posById.has(targetId)) {
            return (
              <g key={`null-${id}`}>
                <line
                  x1={from.x + nodeW}
                  y1={from.cy}
                  x2={from.x + nodeW + 16}
                  y2={from.cy}
                  stroke={edgeChanged ? '#f97316' : isDark ? '#64748b' : '#94a3b8'}
                  strokeWidth={edgeChanged ? 2.4 : 1.6}
                />
                <text
                  x={from.x + nodeW + 20}
                  y={from.cy + 4}
                  fontSize={10.5}
                  fontFamily={MONO_FONT}
                  fontWeight={700}
                  fill={edgeChanged ? '#f97316' : '#94a3b8'}
                >
                  null
                </text>
              </g>
            );
          }

          const to = posById.get(targetId);
          const stroke = edgeChanged ? '#f97316' : baseArrowColor;
          const marker = edgeChanged ? 'url(#ll-arrow-changed)' : 'url(#ll-arrow)';

          let pathD;
          if (to.idx === from.idx + 1) {
            const sx = from.x + nodeW;
            const ex = to.x - 4;
            const midX = (sx + ex) / 2;
            pathD = `M ${sx} ${from.cy} Q ${midX} ${from.cy} ${ex} ${to.cy}`;
          } else if (to.idx === from.idx - 1) {
            const midX = (from.cx + to.cx) / 2;
            pathD = `M ${from.x} ${from.cy + 6} Q ${midX} ${from.y + nodeH + 28} ${to.x + nodeW + 4} ${to.cy + 6}`;
          } else {
            const midX = (from.cx + to.cx) / 2;
            const arcY = from.y + nodeH + 36 + Math.abs(to.idx - from.idx) * 8;
            pathD = `M ${from.cx} ${from.y + nodeH} Q ${midX} ${arcY} ${to.cx} ${to.y + nodeH + 4}`;
          }

          return (
            <motion.path
              key={`ll-edge-${id}`}
              initial={false}
              animate={{ d: pathD, stroke }}
              transition={{ duration }}
              fill="none"
              strokeWidth={edgeChanged ? 2.8 : 2}
              markerEnd={marker}
            />
          );
        })}

        {orderedIds.map((id) => {
          const obj = heap[id];
          const pos = posById.get(id);
          const label = extractNodeLabel(obj);
          const nodePtrs = ptrsById.get(id) || [];
          const isHighlighted = nodePtrs.some((p) => p.name === 'curr' || p.name === 'cur' || p.name === 'p');

          return (
            <motion.g
              key={`ll-node-${id}`}
              initial={animationsEnabled ? { opacity: 0, scale: 0.7 } : false}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration }}
              style={{ originX: `${pos.cx}px`, originY: `${pos.cy}px` }}
            >
              {nodePtrs.map((ptr, pIdx) => {
                const labelY = pos.y - 19 - pIdx * 19;
                const pillW = Math.max(36, ptr.name.length * 7.5 + 12);
                return (
                  <g key={`ptr-${ptr.name}-${id}`}>
                    {pIdx === 0 && (
                      <polygon
                        points={`${pos.cx},${pos.y - 3} ${pos.cx - 5},${pos.y - 11} ${pos.cx + 5},${pos.y - 11}`}
                        fill={ptr.color}
                      />
                    )}
                    <rect
                      x={pos.cx - pillW / 2}
                      y={labelY - 12}
                      width={pillW}
                      height={16}
                      rx={8}
                      fill={ptr.color}
                    />
                    <text
                      x={pos.cx}
                      y={labelY - 0.5}
                      textAnchor="middle"
                      fontSize={10.5}
                      fontWeight={700}
                      fontFamily={MONO_FONT}
                      fill="#ffffff"
                    >
                      {ptr.name}
                    </text>
                  </g>
                );
              })}

              <rect
                x={pos.x}
                y={pos.y}
                width={nodeW}
                height={nodeH}
                rx={10}
                fill={
                  isHighlighted
                    ? isDark
                      ? 'rgba(99, 102, 241, 0.25)'
                      : '#eef2ff'
                    : isDark
                      ? '#1e293b'
                      : '#ffffff'
                }
                stroke={isHighlighted ? '#6366f1' : isDark ? '#475569' : '#64748b'}
                strokeWidth={isHighlighted ? 2.4 : 1.6}
              />
              <line
                x1={pos.x + nodeW - 20}
                y1={pos.y}
                x2={pos.x + nodeW - 20}
                y2={pos.y + nodeH}
                stroke={isDark ? '#334155' : '#cbd5e1'}
                strokeWidth={1.2}
              />
              <circle cx={pos.x + nodeW - 10} cy={pos.cy} r={3.4} fill={baseArrowColor} />
              <text
                x={pos.x + (nodeW - 20) / 2}
                y={pos.cy + 5}
                textAnchor="middle"
                fontSize={13.5}
                fontWeight={700}
                fontFamily={MONO_FONT}
                fill={isDark ? '#f1f5f9' : '#0f172a'}
              >
                {label}
              </text>
            </motion.g>
          );
        })}
      </svg>
    </Box>
  );
}

function renderBinaryTree({ heap, pointers, speed, animationsEnabled, isDark }) {
  const duration = animationsEnabled ? Math.min(0.4, Math.max(0.08, 0.3 / speed)) : 0;

  const childIds = new Set();
  for (const [, obj] of Object.entries(heap)) {
    const f = obj?.fields || {};
    if (f.left?.type === 'ref' && f.left.id) childIds.add(String(f.left.id));
    if (f.right?.type === 'ref' && f.right.id) childIds.add(String(f.right.id));
  }

  let rootId = null;
  const rootPtr = pointers.find((p) => /^(root|tree|head)$/i.test(p.name) && heap[p.id]);
  if (rootPtr) {
    rootId = rootPtr.id;
  } else {
    rootId = Object.keys(heap).find((id) => !childIds.has(id)) || Object.keys(heap)[0];
  }

  const nodeLayout = new Map();
  const edges = [];
  const visited = new Set();
  let xSlot = 0;
  let maxDepth = 0;

  function traverse(id, depth) {
    if (!id || !heap[id] || visited.has(id)) return;
    visited.add(id);
    maxDepth = Math.max(maxDepth, depth);
    const f = heap[id]?.fields || {};
    const leftId = f.left?.type === 'ref' && heap[String(f.left.id)] ? String(f.left.id) : null;
    const rightId = f.right?.type === 'ref' && heap[String(f.right.id)] ? String(f.right.id) : null;

    if (leftId) traverse(leftId, depth + 1);
    const slot = xSlot++;
    nodeLayout.set(id, { id, slot, depth, obj: heap[id] });
    if (rightId) traverse(rightId, depth + 1);

    if (leftId) edges.push({ from: id, to: leftId, side: 'L' });
    if (rightId) edges.push({ from: id, to: rightId, side: 'R' });
  }

  traverse(rootId, 0);

  for (const id of Object.keys(heap)) {
    if (!visited.has(id)) {
      traverse(id, 0);
    }
  }

  const nodeR = 21;
  const colW = 56;
  const rowH = 66;
  const padX = 36;
  const padY = 48;

  const coord = (info) => ({
    x: padX + info.slot * colW + nodeR,
    y: padY + info.depth * rowH + nodeR,
  });

  const ptrsById = new Map();
  pointers.forEach((p, idx) => {
    if (!nodeLayout.has(p.id)) return;
    if (!ptrsById.has(p.id)) ptrsById.set(p.id, []);
    ptrsById.get(p.id).push({ ...p, color: PTR_COLORS[idx % PTR_COLORS.length] });
  });

  const svgWidth = Math.max(300, padX * 2 + Math.max(1, xSlot) * colW);
  const svgHeight = Math.max(155, padY + (maxDepth + 1) * rowH + 24);

  return (
    <Box
      sx={{
        overflowX: 'auto',
        bgcolor: isDark ? 'rgba(15, 23, 42, 0.55)' : '#f8fafc',
        borderRadius: 2,
        border: '1px solid',
        borderColor: 'divider',
        p: 0.75,
      }}
    >
      <svg width={svgWidth} height={svgHeight} style={{ display: 'block', margin: '0 auto' }}>
        {edges.map((e) => {
          const p1 = coord(nodeLayout.get(e.from));
          const p2 = coord(nodeLayout.get(e.to));
          return (
            <motion.line
              key={`tree-edge-${e.from}-${e.to}`}
              initial={animationsEnabled ? { opacity: 0 } : false}
              animate={{ opacity: 1 }}
              transition={{ duration }}
              x1={p1.x}
              y1={p1.y + nodeR}
              x2={p2.x}
              y2={p2.y - nodeR}
              stroke={isDark ? '#475569' : '#94a3b8'}
              strokeWidth={2}
            />
          );
        })}

        {Array.from(nodeLayout.values()).map((info) => {
          const pos = coord(info);
          const label = extractNodeLabel(info.obj);
          const nodePtrs = ptrsById.get(info.id) || [];
          const activeTopPtr = nodePtrs.find((p) => p.isTop && p.name !== 'root');

          return (
            <motion.g
              key={`tree-node-${info.id}`}
              initial={animationsEnabled ? { opacity: 0, scale: 0.6 } : false}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration }}
              style={{ originX: `${pos.x}px`, originY: `${pos.y}px` }}
            >
              {nodePtrs.map((ptr, pIdx) => (
                <text
                  key={`tptr-${ptr.name}-${info.id}`}
                  x={pos.x}
                  y={pos.y - nodeR - 7 - pIdx * 14}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={700}
                  fontFamily={MONO_FONT}
                  fill={ptr.color}
                >
                  {ptr.name}
                </text>
              ))}
              <motion.circle
                cx={pos.x}
                cy={pos.y}
                r={nodeR}
                initial={false}
                animate={{
                  fill: activeTopPtr ? '#4f46e5' : isDark ? '#1e293b' : '#ffffff',
                  stroke: activeTopPtr ? (isDark ? '#a5b4fc' : '#312e81') : '#14b8a6',
                }}
                transition={{ duration }}
                strokeWidth={activeTopPtr ? 2.6 : 2}
              />
              <text
                x={pos.x}
                y={pos.y + 5}
                textAnchor="middle"
                fontSize={13.5}
                fontWeight={700}
                fontFamily={MONO_FONT}
                fill={activeTopPtr ? '#ffffff' : isDark ? '#f1f5f9' : '#0f172a'}
              >
                {label}
              </text>
            </motion.g>
          );
        })}
      </svg>
    </Box>
  );
}

export default function LinkedStructureView({
  steps = [],
  currentStep,
  prevStep,
  speed = 1,
  animationsEnabled = true,
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const heap = currentStep?.heap;
  const kind = useMemo(() => classifyHeapStructure(heap), [heap]);
  const pointers = useMemo(() => collectRefPointers(currentStep?.stack || []), [currentStep]);
  const orderedIds = useMemo(
    () => (kind === 'list' ? buildStableListOrder(steps, heap) : []),
    [steps, heap, kind]
  );

  if (!kind || !heap || Object.keys(heap).length === 0) {
    return null;
  }

  return (
    <Paper variant="outlined" sx={{ p: 1.5 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          {kind === 'tree' ? (
            <AccountTreeIcon sx={{ fontSize: 18, color: 'secondary.main' }} />
          ) : (
            <LinearScaleIcon sx={{ fontSize: 18, color: 'secondary.main' }} />
          )}
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            {kind === 'tree' ? 'Cây nhị phân (Heap)' : 'Danh sách liên kết (Heap)'}
          </Typography>
        </Stack>
        <Chip
          size="small"
          variant="outlined"
          color="secondary"
          label={`${Object.keys(heap).length} nút`}
          sx={{ fontFamily: MONO_FONT, height: 22 }}
        />
      </Stack>

      {kind === 'tree'
        ? renderBinaryTree({ heap, pointers, speed, animationsEnabled, isDark })
        : renderLinkedList({
            heap,
            orderedIds,
            pointers,
            prevHeap: prevStep?.heap || null,
            speed,
            animationsEnabled,
            isDark,
          })}
    </Paper>
  );
}
