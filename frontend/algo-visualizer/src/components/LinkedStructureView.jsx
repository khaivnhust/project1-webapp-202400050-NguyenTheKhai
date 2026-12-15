import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Box, Chip, Paper, Stack, Typography } from '@mui/material';
import { classifyHeapStructure } from '../animation/diff';

const PTR_COLORS = ['#2563eb', '#dc2626', '#7c3aed', '#0d9488', '#d97706', '#db2777'];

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
  // Collect pointer names pointing to heap IDs, preferring top frame then outer frames
  const byName = new Map();
  for (let i = 0; i < stack.length; i++) {
    const locals = stack[i]?.locals || {};
    for (const [name, val] of Object.entries(locals)) {
      if (val?.type === 'ref' && val.id) {
        byName.set(name, { name, id: String(val.id), isTop: i === stack.length - 1 });
      } else if (val?.type === 'null' && byName.has(name)) {
        // Variable in top frame is null; override outer frame only if same name
        if (i === stack.length - 1) {
          byName.delete(name);
        }
      }
    }
  }
  return Array.from(byName.values());
}

/**
 * Computes a stable node ordering for linked lists across the trace so nodes
 * remain in place while `next` arrows smoothly flip during list reversal.
 */
function buildStableListOrder(steps, currentHeap) {
  const orderedIds = [];
  const seen = new Set();

  // First scan earliest steps to capture initial chain order (head -> next -> ...)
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
}) {
  const duration = animationsEnabled ? Math.min(0.4, Math.max(0.08, 0.3 / speed)) : 0;
  const nodeW = 68;
  const nodeH = 42;
  const gap = 58;
  const padX = 36;
  const topY = 74;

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
  const svgHeight = topY + nodeH + 62;

  return (
    <Box sx={{ overflowX: 'auto', bgcolor: '#f8fafc', borderRadius: 1.5, border: '1px solid #e2e8f0', p: 0.75 }}>
      <svg width={svgWidth} height={svgHeight} style={{ display: 'block' }}>
        <defs>
          <marker id="ll-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <polygon points="0 0, 8 4, 0 8" fill="#475569" />
          </marker>
          <marker id="ll-arrow-changed" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <polygon points="0 0, 8 4, 0 8" fill="#ea580c" />
          </marker>
        </defs>

        {/* Next pointer edges */}
        {orderedIds.map((id) => {
          const obj = heap[id];
          const from = posById.get(id);
          const nextField = obj?.fields?.next;
          const targetId = nextField?.type === 'ref' ? String(nextField.id) : null;
          const prevNext = prevHeap?.[id]?.fields?.next;
          const prevTargetId = prevNext?.type === 'ref' ? String(prevNext.id) : null;
          const edgeChanged = prevHeap && prevTargetId !== targetId;

          if (!targetId || !posById.has(targetId)) {
            // Draw small null terminator stub
            return (
              <g key={`null-${id}`}>
                <line
                  x1={from.x + nodeW}
                  y1={from.cy}
                  x2={from.x + nodeW + 16}
                  y2={from.cy}
                  stroke={edgeChanged ? '#ea580c' : '#94a3b8'}
                  strokeWidth={edgeChanged ? 2.4 : 1.6}
                />
                <text
                  x={from.x + nodeW + 20}
                  y={from.cy + 4}
                  fontSize={10.5}
                  fontFamily="monospace"
                  fontWeight={700}
                  fill={edgeChanged ? '#ea580c' : '#94a3b8'}
                >
                  null
                </text>
              </g>
            );
          }

          const to = posById.get(targetId);
          const stroke = edgeChanged ? '#ea580c' : '#475569';
          const marker = edgeChanged ? 'url(#ll-arrow-changed)' : 'url(#ll-arrow)';

          let pathD;
          if (to.idx === from.idx + 1) {
            // Straight right arrow expressed as quadratic Bezier for smooth morphing
            const sx = from.x + nodeW;
            const ex = to.x - 4;
            const midX = (sx + ex) / 2;
            pathD = `M ${sx} ${from.cy} Q ${midX} ${from.cy} ${ex} ${to.cy}`;
          } else if (to.idx === from.idx - 1) {
            // Reversed left arrow curving gracefully below
            const midX = (from.cx + to.cx) / 2;
            pathD = `M ${from.x} ${from.cy + 6} Q ${midX} ${from.y + nodeH + 26} ${to.x + nodeW + 4} ${to.cy + 6}`;
          } else {
            // Long jump / cycle arc below
            const midX = (from.cx + to.cx) / 2;
            const arcY = from.y + nodeH + 34 + Math.abs(to.idx - from.idx) * 8;
            pathD = `M ${from.cx} ${from.y + nodeH} Q ${midX} ${arcY} ${to.cx} ${to.y + nodeH + 4}`;
          }

          return (
            <motion.path
              key={`ll-edge-${id}`}
              initial={false}
              animate={{ d: pathD, stroke }}
              transition={{ duration }}
              fill="none"
              strokeWidth={edgeChanged ? 2.6 : 1.9}
              markerEnd={marker}
            />
          );
        })}

        {/* Nodes */}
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
              {/* Variable pointer labels above node */}
              {nodePtrs.map((ptr, pIdx) => {
                const labelY = pos.y - 16 - pIdx * 16;
                return (
                  <g key={`ptr-${ptr.name}-${id}`}>
                    {pIdx === 0 && (
                      <polygon
                        points={`${pos.cx},${pos.y - 3} ${pos.cx - 5},${pos.y - 11} ${pos.cx + 5},${pos.y - 11}`}
                        fill={ptr.color}
                      />
                    )}
                    <text
                      x={pos.cx}
                      y={labelY}
                      textAnchor="middle"
                      fontSize={11}
                      fontWeight={700}
                      fontFamily="monospace"
                      fill={ptr.color}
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
                rx={8}
                fill={isHighlighted ? '#eff6ff' : '#ffffff'}
                stroke={isHighlighted ? '#2563eb' : '#64748b'}
                strokeWidth={isHighlighted ? 2.4 : 1.6}
              />
              {/* Divider separating value and next pointer cell */}
              <line
                x1={pos.x + nodeW - 18}
                y1={pos.y}
                x2={pos.x + nodeW - 18}
                y2={pos.y + nodeH}
                stroke="#cbd5e1"
                strokeWidth={1.2}
              />
              <circle
                cx={pos.x + nodeW - 9}
                cy={pos.cy}
                r={3.2}
                fill="#475569"
              />
              <text
                x={pos.x + (nodeW - 18) / 2}
                y={pos.cy + 5}
                textAnchor="middle"
                fontSize={13.5}
                fontWeight={700}
                fontFamily="monospace"
                fill="#0f172a"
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

function renderBinaryTree({ heap, pointers, speed, animationsEnabled }) {
  const duration = animationsEnabled ? Math.min(0.4, Math.max(0.08, 0.3 / speed)) : 0;

  // Find root node: prefer variable named `root`/`tree`, otherwise any node with in-degree 0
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

  // Assign in-order x slot and depth y for clean binary tree geometry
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

  // Place any disconnected nodes
  for (const id of Object.keys(heap)) {
    if (!visited.has(id)) {
      traverse(id, 0);
    }
  }

  const nodeR = 20;
  const colW = 54;
  const rowH = 64;
  const padX = 36;
  const padY = 44;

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
  const svgHeight = Math.max(150, padY + (maxDepth + 1) * rowH + 24);

  return (
    <Box sx={{ overflowX: 'auto', bgcolor: '#f8fafc', borderRadius: 1.5, border: '1px solid #e2e8f0', p: 0.75 }}>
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
              stroke="#94a3b8"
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
                  y={pos.y - nodeR - 6 - pIdx * 13}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={700}
                  fontFamily="monospace"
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
                  fill: activeTopPtr ? '#2563eb' : '#ffffff',
                  stroke: activeTopPtr ? '#1e3a8a' : '#0d9488',
                }}
                transition={{ duration }}
                strokeWidth={activeTopPtr ? 2.6 : 2}
              />
              <text
                x={pos.x}
                y={pos.y + 5}
                textAnchor="middle"
                fontSize={13}
                fontWeight={700}
                fontFamily="monospace"
                fill={activeTopPtr ? '#ffffff' : '#0f172a'}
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
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          {kind === 'tree' ? 'Cây nhị phân (Heap)' : 'Danh sách liên kết (Heap)'}
        </Typography>
        <Chip
          size="small"
          variant="outlined"
          color="secondary"
          label={`${Object.keys(heap).length} nút`}
        />
      </Stack>

      {kind === 'tree'
        ? renderBinaryTree({ heap, pointers, speed, animationsEnabled })
        : renderLinkedList({
            heap,
            orderedIds,
            pointers,
            prevHeap: prevStep?.heap || null,
            speed,
            animationsEnabled,
          })}
    </Paper>
  );
}
