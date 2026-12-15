import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Box, Chip, Paper, Stack, Typography, useTheme } from '@mui/material';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import { buildRecursionTree } from '../animation/diff';
import { MONO_FONT } from '../theme';

const NODE_W = 118;
const NODE_H = 38;
const H_GAP = 16;
const V_GAP = 54;

function computeLayout(roots) {
  const positions = new Map();
  const edges = [];

  function measureWidth(node) {
    if (!node.children || node.children.length === 0) {
      node._width = NODE_W;
      return NODE_W;
    }
    let total = 0;
    for (let i = 0; i < node.children.length; i++) {
      total += measureWidth(node.children[i]);
      if (i > 0) total += H_GAP;
    }
    node._width = Math.max(NODE_W, total);
    return node._width;
  }

  let maxX = 0;
  let maxY = 0;

  function place(node, leftX, depth) {
    const cx = leftX + node._width / 2;
    const cy = 28 + depth * (NODE_H + V_GAP);
    positions.set(node.id, { x: cx, y: cy, node });
    maxX = Math.max(maxX, cx + NODE_W / 2 + 20);
    maxY = Math.max(maxY, cy + NODE_H / 2 + 26);

    if (node.children && node.children.length > 0) {
      const childrenTotalWidth =
        node.children.reduce((acc, c) => acc + c._width, 0) +
        H_GAP * (node.children.length - 1);
      let cursorX = cx - childrenTotalWidth / 2;
      for (const child of node.children) {
        const childPos = place(child, cursorX, depth + 1);
        edges.push({
          id: `${node.id}-${child.id}`,
          x1: cx,
          y1: cy + NODE_H / 2,
          x2: childPos.x,
          y2: childPos.y - NODE_H / 2,
          childId: child.id,
        });
        cursorX += child._width + H_GAP;
      }
    }
    return { x: cx, y: cy };
  }

  let cursor = 16;
  for (const r of roots) {
    measureWidth(r);
    place(r, cursor, 0);
    cursor += r._width + H_GAP * 2;
  }

  return {
    positions: Array.from(positions.values()),
    edges,
    width: Math.max(300, maxX),
    height: Math.max(120, maxY),
  };
}

export default function RecursionTreeView({
  steps = [],
  stepIndex = 0,
  speed = 1,
  animationsEnabled = true,
  onSelectStep,
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const tree = useMemo(() => buildRecursionTree(steps, stepIndex), [steps, stepIndex]);
  const layout = useMemo(
    () => (tree.nodes.size > 1 ? computeLayout(tree.roots) : null),
    [tree]
  );

  if (!layout || tree.nodes.size <= 1) {
    return null;
  }

  const duration = animationsEnabled ? Math.min(0.4, Math.max(0.08, 0.28 / speed)) : 0;

  return (
    <Paper variant="outlined" sx={{ p: 1.5 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <AccountTreeOutlinedIcon sx={{ fontSize: 18, color: 'primary.main' }} />
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Cây gọi hàm / Đệ quy
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'none', sm: 'inline' } }}>
            (nhấp nút để nhảy tới bước gọi)
          </Typography>
        </Stack>
        <Stack direction="row" spacing={0.75} alignItems="center">
          <Chip size="small" label={`${tree.nodes.size} lời gọi`} variant="outlined" sx={{ height: 22, fontFamily: MONO_FONT }} />
          <Chip
            size="small"
            label="Đang chạy"
            sx={{
              bgcolor: isDark ? 'rgba(99, 102, 241, 0.28)' : '#e0e7ff',
              color: isDark ? '#a5b4fc' : '#3730a3',
              fontSize: '0.7rem',
              height: 22,
            }}
          />
          <Chip
            size="small"
            label="Đã trả về"
            sx={{
              bgcolor: isDark ? 'rgba(16, 185, 129, 0.22)' : '#dcfce7',
              color: isDark ? '#6ee7b7' : '#166534',
              fontSize: '0.7rem',
              height: 22,
            }}
          />
        </Stack>
      </Stack>

      <Box
        sx={{
          overflowX: 'auto',
          maxHeight: 340,
          overflowY: 'auto',
          py: 0.75,
          px: 0.5,
          borderRadius: 2,
          bgcolor: isDark ? 'rgba(15, 23, 42, 0.55)' : '#f8fafc',
          border: '1px solid',
          borderColor: 'divider',
        }}
      >
        <svg width={layout.width} height={layout.height} style={{ display: 'block', margin: '0 auto' }}>
          <defs>
            <marker id="rec-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <polygon points="0 0, 7 3.5, 0 7" fill={isDark ? '#64748b' : '#94a3b8'} />
            </marker>
            <marker id="rec-arrow-active" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <polygon points="0 0, 7 3.5, 0 7" fill="#6366f1" />
            </marker>
          </defs>

          {layout.edges.map((edge) => {
            const isActiveEdge =
              tree.activeCallId === edge.childId || tree.activeStackIds.has(edge.childId);
            const midY = (edge.y1 + edge.y2) / 2;
            return (
              <motion.path
                key={edge.id}
                initial={animationsEnabled ? { pathLength: 0, opacity: 0 } : false}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration }}
                d={`M ${edge.x1} ${edge.y1} C ${edge.x1} ${midY}, ${edge.x2} ${midY}, ${edge.x2} ${edge.y2}`}
                fill="none"
                stroke={isActiveEdge ? '#6366f1' : isDark ? '#334155' : '#cbd5e1'}
                strokeWidth={isActiveEdge ? 2.4 : 1.5}
                markerEnd={isActiveEdge ? 'url(#rec-arrow-active)' : 'url(#rec-arrow)'}
              />
            );
          })}

          {layout.positions.map(({ x, y, node }) => {
            const isActive = tree.activeCallId === node.id;
            const inStack = tree.activeStackIds.has(node.id);
            const isReturned = node.returned && !isActive;

            let fill = isDark ? '#1e293b' : '#ffffff';
            let stroke = isDark ? '#475569' : '#94a3b8';
            let strokeWidth = 1.5;
            let textColor = isDark ? '#f1f5f9' : '#0f172a';

            if (isActive) {
              fill = '#4f46e5';
              stroke = isDark ? '#a5b4fc' : '#312e81';
              strokeWidth = 2.4;
              textColor = '#ffffff';
            } else if (inStack) {
              fill = isDark ? 'rgba(99, 102, 241, 0.22)' : '#eef2ff';
              stroke = '#6366f1';
              strokeWidth = 1.8;
              textColor = isDark ? '#c7d2fe' : '#312e81';
            } else if (isReturned) {
              fill = isDark ? 'rgba(16, 185, 129, 0.1)' : '#f8fafc';
              stroke = isDark ? '#34d399' : '#86efac';
              textColor = isDark ? '#cbd5e1' : '#475569';
            }

            const displayLabel =
              node.label.length > 16 ? `${node.label.slice(0, 15)}…` : node.label;

            return (
              <motion.g
                key={`rec-node-${node.id}`}
                initial={animationsEnabled ? { scale: 0.4, opacity: 0 } : false}
                animate={{ scale: 1, opacity: isReturned ? 0.82 : 1 }}
                transition={{ duration }}
                style={{
                  originX: `${x}px`,
                  originY: `${y}px`,
                  cursor: onSelectStep ? 'pointer' : 'default',
                }}
                onClick={() => onSelectStep && onSelectStep(node.bornAtStep)}
              >
                <title>{`${node.label} — nhấp để xem bước ${node.bornAtStep + 1}`}</title>
                <rect
                  x={x - NODE_W / 2}
                  y={y - NODE_H / 2}
                  width={NODE_W}
                  height={NODE_H}
                  rx={11}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                />
                <text
                  x={x}
                  y={y + 4}
                  textAnchor="middle"
                  fontSize={11.5}
                  fontWeight={isActive ? 700 : 600}
                  fontFamily={MONO_FONT}
                  fill={textColor}
                >
                  {displayLabel}
                </text>
                {node.returnValue !== null && (
                  <g>
                    <rect
                      x={x - 25}
                      y={y + NODE_H / 2 - 7}
                      width={50}
                      height={17}
                      rx={8.5}
                      fill="#10b981"
                    />
                    <text
                      x={x}
                      y={y + NODE_H / 2 + 5}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={700}
                      fontFamily={MONO_FONT}
                      fill="#ffffff"
                    >
                      → {node.returnValue}
                    </text>
                  </g>
                )}
              </motion.g>
            );
          })}
        </svg>
      </Box>
    </Paper>
  );
}
