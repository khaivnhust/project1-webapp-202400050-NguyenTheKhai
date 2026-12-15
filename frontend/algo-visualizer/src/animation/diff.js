const POINTER_NAMES = new Set([
  'i', 'j', 'k', 'l', 'r', 'p', 'q', 'idx', 'index', 'pos', 'found',
  'lo', 'hi', 'low', 'high', 'left', 'right', 'mid', 'pivot',
  'minIdx', 'maxIdx', 'min_idx', 'max_idx', 'start', 'end', 'cur', 'curr',
]);

const RANGE_PAIRS = [
  ['lo', 'hi'],
  ['low', 'high'],
  ['left', 'right'],
  ['l', 'r'],
  ['start', 'end'],
];

function scalarKey(el) {
  if (!el) return 'undefined';
  return `${el.type}:${el.value ?? el.id ?? ''}`;
}

export function extractArrayValues(val) {
  if (!val || val.type !== 'array' || !Array.isArray(val.elements)) {
    return [];
  }
  return val.elements;
}

/**
 * Safely evaluates simple integer index expressions like `j`, `j + 1`, `i - 1`, `mid`, `0`, `n - 1`.
 */
export function evaluateIndexExpr(expr, locals = {}) {
  if (!expr) return null;
  const trimmed = expr.trim();
  if (/^-?\d+$/.test(trimmed)) {
    return parseInt(trimmed, 10);
  }
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(trimmed)) {
    const v = locals[trimmed];
    return v && v.type === 'int' && typeof v.value === 'number' ? v.value : null;
  }
  const binMatch = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*|-?\d+)\s*([+-])\s*([A-Za-z_][A-Za-z0-9_]*|-?\d+)$/);
  if (binMatch) {
    const left = evaluateIndexExpr(binMatch[1], locals);
    const right = evaluateIndexExpr(binMatch[3], locals);
    if (left === null || right === null) return null;
    return binMatch[2] === '+' ? left + right : left - right;
  }
  return null;
}

/**
 * Detects array reads and comparisons on the current source line, e.g.:
 * - `if (arr[j] > arr[j + 1])`
 * - `if (arr[mid] == target)`
 */
export function detectSourceReadsAndComparisons(sourceLine, arrayName, elements, locals = {}) {
  if (!sourceLine || !arrayName || !elements || elements.length === 0) {
    return { reads: [], comparisons: [] };
  }

  const escaped = arrayName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const readsSet = new Set();
  const comparisons = [];

  // 1. Two-element comparison: arr[e1] <op> arr[e2]
  const pairRegex = new RegExp(
    `\\b${escaped}\\s*\\[([^\\]]+)\\]\\s*(<=|>=|==|!=|<|>)\\s*${escaped}\\s*\\[([^\\]]+)\\]`,
    'g'
  );
  let match;
  while ((match = pairRegex.exec(sourceLine)) !== null) {
    const idx1 = evaluateIndexExpr(match[1], locals);
    const op = match[2];
    const idx2 = evaluateIndexExpr(match[3], locals);
    if (
      idx1 !== null &&
      idx2 !== null &&
      idx1 >= 0 &&
      idx1 < elements.length &&
      idx2 >= 0 &&
      idx2 < elements.length
    ) {
      readsSet.add(idx1);
      readsSet.add(idx2);
      comparisons.push({
        leftIndex: idx1,
        rightIndex: idx2,
        operator: op,
        leftVal: elements[idx1]?.value,
        rightVal: elements[idx2]?.value,
      });
    }
  }

  // 2. Single-element comparison against a scalar variable/literal: arr[e1] <op> target
  if (comparisons.length === 0) {
    const singleCmpRegex = new RegExp(
      `\\b${escaped}\\s*\\[([^\\]]+)\\]\\s*(<=|>=|==|!=|<|>)\\s*([A-Za-z_][A-Za-z0-9_]*|-?\\d+)`,
      'g'
    );
    while ((match = singleCmpRegex.exec(sourceLine)) !== null) {
      const idx = evaluateIndexExpr(match[1], locals);
      const op = match[2];
      const rhsRaw = match[3];
      if (idx !== null && idx >= 0 && idx < elements.length) {
        readsSet.add(idx);
        const rhsVal = evaluateIndexExpr(rhsRaw, locals);
        comparisons.push({
          leftIndex: idx,
          rightIndex: null,
          operator: op,
          leftVal: elements[idx]?.value,
          rightVal: rhsVal !== null ? rhsVal : rhsRaw,
          rightLabel: rhsRaw,
        });
      }
    }
  }

  // 3. Any reads of arr[expr] on this line
  const accessRegex = new RegExp(`\\b${escaped}\\s*\\[([^\\]]+)\\]`, 'g');
  while ((match = accessRegex.exec(sourceLine)) !== null) {
    const idx = evaluateIndexExpr(match[1], locals);
    if (idx !== null && idx >= 0 && idx < elements.length) {
      readsSet.add(idx);
    }
  }

  return {
    reads: Array.from(readsSet),
    comparisons,
  };
}

/**
 * Diffs two snapshots of an array (`fromElements` -> `toElements`) to detect swaps or writes.
 * Optionally accepts `earlierElements` (e.g., 2 steps earlier) to detect 3-line temp-variable swaps
 * (`tmp = a[i]; a[i] = a[j]; a[j] = tmp;`) upon completion.
 */
export function diffArray(fromElements, toElements, options = {}) {
  const from = Array.isArray(fromElements) ? fromElements : [];
  const to = Array.isArray(toElements) ? toElements : [];
  const earlier = Array.isArray(options.earlierElements) ? options.earlierElements : null;

  const result = {
    action: 'none',
    swap: null,
    writes: [],
    reads: [],
    comparisons: [],
  };

  if (from.length > 0 && from.length === to.length) {
    const changed = [];
    for (let i = 0; i < to.length; i++) {
      if (scalarKey(from[i]) !== scalarKey(to[i])) {
        changed.push({
          index: i,
          oldValue: from[i]?.value,
          newValue: to[i]?.value,
        });
      }
    }

    if (changed.length === 2) {
      const [c0, c1] = changed;
      const a = c0.index;
      const b = c1.index;
      if (scalarKey(to[a]) === scalarKey(from[b]) && scalarKey(to[b]) === scalarKey(from[a])) {
        result.action = 'swap';
        result.swap = { indices: [a, b] };
      } else {
        result.action = 'write';
        result.writes = changed;
      }
    } else if (changed.length === 1) {
      // Check if this single write completes a 3-line temp swap relative to `earlier`
      let detectedMultiSwap = null;
      if (earlier && earlier.length === to.length) {
        const earlierDiffs = [];
        for (let i = 0; i < to.length; i++) {
          if (scalarKey(earlier[i]) !== scalarKey(to[i])) {
            earlierDiffs.push(i);
          }
        }
        if (earlierDiffs.length === 2) {
          const [a, b] = earlierDiffs;
          if (
            scalarKey(to[a]) === scalarKey(earlier[b]) &&
            scalarKey(to[b]) === scalarKey(earlier[a]) &&
            (changed[0].index === a || changed[0].index === b)
          ) {
            detectedMultiSwap = { indices: [a, b], multiStep: true };
          }
        }
      }

      if (detectedMultiSwap) {
        result.action = 'swap';
        result.swap = detectedMultiSwap;
        result.writes = changed;
      } else {
        result.action = 'write';
        result.writes = changed;
      }
    } else if (changed.length > 2) {
      result.action = 'write';
      result.writes = changed;
    }
  } else if (to.length > 0 && from.length !== to.length && from.length > 0) {
    // Array grew or shrank (e.g. push/pop)
    const writes = [];
    for (let i = 0; i < to.length; i++) {
      if (i >= from.length || scalarKey(from[i]) !== scalarKey(to[i])) {
        writes.push({ index: i, oldValue: from[i]?.value, newValue: to[i]?.value });
      }
    }
    if (writes.length > 0) {
      result.action = 'write';
      result.writes = writes;
    }
  }

  if (options.sourceLine && options.arrayName) {
    const { reads, comparisons } = detectSourceReadsAndComparisons(
      options.sourceLine,
      options.arrayName,
      to,
      options.locals
    );
    result.reads = reads;
    result.comparisons = comparisons;
    if (result.action === 'none' && comparisons.length > 0) {
      result.action = 'compare';
    }
  }

  return result;
}

/**
 * Extracts active index pointers and active range window [lo, hi] from frame locals.
 */
export function extractPointersAndRange(locals = {}, arrayLength = 0) {
  const pointers = [];
  if (arrayLength <= 0) {
    return { pointers, range: null };
  }

  for (const [varName, varVal] of Object.entries(locals)) {
    if (varVal?.type !== 'int' || typeof varVal.value !== 'number') continue;
    if (!POINTER_NAMES.has(varName)) continue;
    if (varVal.value >= 0 && varVal.value < arrayLength) {
      pointers.push({ name: varName, index: varVal.value });
    }
  }

  let range = null;
  for (const [lowKey, highKey] of RANGE_PAIRS) {
    const loVal = locals[lowKey];
    const hiVal = locals[highKey];
    if (
      loVal?.type === 'int' &&
      hiVal?.type === 'int' &&
      typeof loVal.value === 'number' &&
      typeof hiVal.value === 'number' &&
      loVal.value >= 0 &&
      hiVal.value < arrayLength &&
      loVal.value <= hiVal.value
    ) {
      range = { start: loVal.value, end: hiVal.value, lowLabel: lowKey, highLabel: highKey };
      break;
    }
  }

  return { pointers, range };
}

function getArrayAtStep(step, arrayName) {
  const stack = step?.stack;
  if (!stack || stack.length === 0) return null;
  // Prefer top frame; fall back to bottom frame (main) if helper operates on same array name
  const top = stack[stack.length - 1];
  if (top?.locals?.[arrayName]?.type === 'array') {
    return top.locals[arrayName].elements;
  }
  for (let i = stack.length - 2; i >= 0; i--) {
    if (stack[i]?.locals?.[arrayName]?.type === 'array') {
      return stack[i].locals[arrayName].elements;
    }
  }
  return null;
}

/**
 * Computes stable element IDs for an array across all trace steps so framer-motion
 * can animate swaps smoothly both forward and backward.
 */
export function buildArrayTimeline(steps, arrayName) {
  if (!Array.isArray(steps) || steps.length === 0 || !arrayName) {
    return { idsByStep: [], sortedIndicesByStep: [] };
  }

  const idsByStep = new Array(steps.length).fill(null);
  let currentIds = null;
  let prevElems = null;
  let preWriteElems = null;
  let lastSingleWriteIdx = -1;

  for (let t = 0; t < steps.length; t++) {
    const elems = getArrayAtStep(steps[t], arrayName);
    if (!elems) {
      idsByStep[t] = null;
      continue;
    }

    if (!currentIds || currentIds.length !== elems.length) {
      currentIds = elems.map((_, i) => `${arrayName}-item-${i}`);
      prevElems = elems;
      preWriteElems = elems;
      lastSingleWriteIdx = -1;
      idsByStep[t] = [...currentIds];
      continue;
    }

    const diff = diffArray(prevElems, elems, { earlierElements: preWriteElems });
    if (diff.action === 'swap' && diff.swap) {
      const [a, b] = diff.swap.indices;
      const nextIds = [...currentIds];
      [nextIds[a], nextIds[b]] = [nextIds[b], nextIds[a]];
      currentIds = nextIds;
      preWriteElems = elems;
      lastSingleWriteIdx = -1;
    } else if (diff.action === 'write' && diff.writes.length === 1) {
      if (lastSingleWriteIdx === -1) {
        // Save state right before first write of a potential 3-line swap
        preWriteElems = prevElems;
        lastSingleWriteIdx = diff.writes[0].index;
      } else {
        preWriteElems = elems;
        lastSingleWriteIdx = -1;
      }
    } else if (diff.action === 'write') {
      preWriteElems = elems;
      lastSingleWriteIdx = -1;
    }

    prevElems = elems;
    idsByStep[t] = [...currentIds];
  }

  // Detect sorted region (contiguous settled prefix or suffix matching final sorted order)
  const sortedIndicesByStep = new Array(steps.length).fill(null);
  let firstArr = null;
  let finalArr = null;
  for (let t = 0; t < steps.length; t++) {
    const e = getArrayAtStep(steps[t], arrayName);
    if (e && e.length >= 2) {
      if (!firstArr) firstArr = e;
      finalArr = e;
    }
  }

  const isAllNumeric = (arr) =>
    arr && arr.every((e) => (e.type === 'int' || e.type === 'double') && typeof e.value === 'number');

  const isNonDecreasing = (arr) => {
    for (let i = 1; i < arr.length; i++) {
      if (arr[i].value < arr[i - 1].value) return false;
    }
    return true;
  };

  if (
    firstArr &&
    finalArr &&
    firstArr.length === finalArr.length &&
    isAllNumeric(firstArr) &&
    isAllNumeric(finalArr) &&
    !isNonDecreasing(firstArr) &&
    isNonDecreasing(finalArr)
  ) {
    const n = finalArr.length;
    // For each index i, find the earliest step after which index i never changes again and equals finalArr[i]
    const settledFromStep = new Array(n).fill(steps.length);
    for (let i = 0; i < n; i++) {
      const targetKey = scalarKey(finalArr[i]);
      let earliest = steps.length;
      for (let t = steps.length - 1; t >= 0; t--) {
        const e = getArrayAtStep(steps[t], arrayName);
        if (!e || e.length !== n) break;
        if (scalarKey(e[i]) === targetKey) {
          earliest = t;
        } else {
          break;
        }
      }
      settledFromStep[i] = earliest;
    }

    // Track whether array has mutated at least once before step t (avoid lighting up coincidental positions at step 0)
    let firstMutationStep = steps.length;
    for (let t = 1; t < steps.length; t++) {
      const e = getArrayAtStep(steps[t], arrayName);
      if (e && e.length === n) {
        let same = true;
        for (let i = 0; i < n; i++) {
          if (scalarKey(e[i]) !== scalarKey(firstArr[i])) {
            same = false;
            break;
          }
        }
        if (!same) {
          firstMutationStep = t;
          break;
        }
      }
    }

    for (let t = 0; t < steps.length; t++) {
      if (t < firstMutationStep) {
        sortedIndicesByStep[t] = new Set();
        continue;
      }
      const settled = new Set();
      // Contiguous settled suffix (Bubble Sort / Insertion Sort)
      for (let i = n - 1; i >= 0; i--) {
        if (settledFromStep[i] <= t) {
          settled.add(i);
        } else {
          break;
        }
      }
      // Contiguous settled prefix (Selection Sort)
      for (let i = 0; i < n; i++) {
        if (settledFromStep[i] <= t) {
          settled.add(i);
        } else {
          break;
        }
      }
      sortedIndicesByStep[t] = settled;
    }
  }

  return { idsByStep, sortedIndicesByStep };
}

/**
 * Diffs two 2D array snapshots and extracts cell reads from the current source line
 * (e.g., `dp[i][j] = dp[i - 1][j - 1] + 1`).
 */
export function diffArray2D(prevVal, currVal, options = {}) {
  const currRows = currVal?.type === 'array2d' && Array.isArray(currVal.elements) ? currVal.elements : [];
  const prevRows = prevVal?.type === 'array2d' && Array.isArray(prevVal.elements) ? prevVal.elements : [];

  const writes = [];
  for (let r = 0; r < currRows.length; r++) {
    const cCells = currRows[r]?.elements || [];
    const pCells = prevRows[r]?.elements || [];
    for (let c = 0; c < cCells.length; c++) {
      if (prevRows.length > 0 && scalarKey(pCells[c]) !== scalarKey(cCells[c])) {
        writes.push({
          row: r,
          col: c,
          oldValue: pCells[c]?.value,
          newValue: cCells[c]?.value,
        });
      }
    }
  }

  const reads = [];
  const seenReads = new Set();
  let targetCell = writes.length > 0 ? { row: writes[0].row, col: writes[0].col } : null;

  if (options.sourceLine && options.arrayName && currRows.length > 0) {
    const escaped = options.arrayName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const line = options.sourceLine;

    // Detect LHS write target if present: dp[r][c] = ...
    const assignMatch = line.match(
      new RegExp(`\\b${escaped}\\s*\\[([^\\]]+)\\]\\s*\\[([^\\]]+)\\]\\s*=[^=]`)
    );
    let lhsKey = null;
    if (assignMatch) {
      const lr = evaluateIndexExpr(assignMatch[1], options.locals);
      const lc = evaluateIndexExpr(assignMatch[2], options.locals);
      if (lr !== null && lc !== null && lr >= 0 && lr < currRows.length) {
        const cols = currRows[lr]?.elements?.length || 0;
        if (lc >= 0 && lc < cols) {
          lhsKey = `${lr},${lc}`;
          if (!targetCell) {
            targetCell = { row: lr, col: lc };
          }
        }
      }
    }

    const accessRegex = new RegExp(`\\b${escaped}\\s*\\[([^\\]]+)\\]\\s*\\[([^\\]]+)\\]`, 'g');
    let match;
    while ((match = accessRegex.exec(line)) !== null) {
      const rr = evaluateIndexExpr(match[1], options.locals);
      const cc = evaluateIndexExpr(match[2], options.locals);
      if (rr !== null && cc !== null && rr >= 0 && rr < currRows.length) {
        const cols = currRows[rr]?.elements?.length || 0;
        if (cc >= 0 && cc < cols) {
          const key = `${rr},${cc}`;
          if (key !== lhsKey && !seenReads.has(key)) {
            seenReads.add(key);
            reads.push({ row: rr, col: cc });
          }
        }
      }
    }
  }

  return { writes, reads, targetCell };
}

function summarizeCallArgs(locals = {}) {
  const parts = [];
  for (const [k, v] of Object.entries(locals)) {
    if (!v) continue;
    if (v.type === 'int' || v.type === 'double' || v.type === 'bool' || v.type === 'char') {
      parts.push(`${k}=${v.value}`);
    } else if (v.type === 'string') {
      const s = String(v.value ?? '');
      parts.push(`${k}="${s.length > 8 ? `${s.slice(0, 8)}…` : s}"`);
    }
    if (parts.length >= 2) break;
  }
  return parts.join(', ');
}

function formatReturnValue(v) {
  if (!v) return null;
  if (v.type === 'null') return 'null';
  if (v.type === 'bool') return v.value ? 'true' : 'false';
  if (v.type === 'int' || v.type === 'double') return String(v.value);
  if (v.type === 'string') return `"${v.value}"`;
  if (v.type === 'char') return `'${v.value}'`;
  if (v.type === 'ref') return `#${v.id}`;
  return null;
}

/**
 * Builds the recursion/call tree up to `stepIndex` using callId and parentCallId.
 */
export function buildRecursionTree(steps, stepIndex) {
  if (!Array.isArray(steps) || steps.length === 0 || stepIndex < 0) {
    return { roots: [], nodes: new Map(), activeCallId: null, activeStackIds: new Set() };
  }

  const limit = Math.min(stepIndex, steps.length - 1);
  const nodes = new Map();
  const roots = [];

  for (let t = 0; t <= limit; t++) {
    const step = steps[t];
    const stack = step?.stack || [];
    const top = stack.length > 0 ? stack[stack.length - 1] : null;
    const cid = step.callId ?? top?.callId ?? null;
    const pid =
      step.parentCallId ??
      (stack.length >= 2 ? stack[stack.length - 2]?.callId ?? null : null);

    if (cid !== null && !nodes.has(cid)) {
      const fnName = top?.function || 'fn';
      const argsSummary = summarizeCallArgs(top?.locals);
      const node = {
        id: cid,
        parentId: pid,
        function: fnName,
        label: argsSummary ? `${fnName}(${argsSummary})` : `${fnName}()`,
        children: [],
        returned: false,
        returnValue: null,
        bornAtStep: t,
      };
      nodes.set(cid, node);
      if (pid !== null && nodes.has(pid)) {
        nodes.get(pid).children.push(node);
      } else {
        roots.push(node);
      }
    }

    if (step.event === 'return' && cid !== null && nodes.has(cid)) {
      const node = nodes.get(cid);
      node.returned = true;
      const formatted = formatReturnValue(step.returnValue);
      if (formatted !== null) {
        node.returnValue = formatted;
      }
    }
  }

  const currentStep = steps[limit];
  const currentStack = currentStep?.stack || [];
  const activeStackIds = new Set();
  for (const f of currentStack) {
    if (f?.callId !== undefined && f?.callId !== null) {
      activeStackIds.add(f.callId);
    }
  }
  const activeCallId =
    currentStep?.callId ??
    (currentStack.length > 0 ? currentStack[currentStack.length - 1]?.callId ?? null : null);

  return { roots, nodes, activeCallId, activeStackIds };
}

/**
 * Heuristic check for whether a 2D array represents an adjacency matrix of a graph.
 */
export function isAdjacencyMatrix(name, val, contextLocals = {}) {
  if (!val || val.type !== 'array2d' || !Array.isArray(val.elements)) return false;
  const n = val.elements.length;
  if (n < 2 || n > 16) return false;
  if (/^(dp|board|queen|grid|table)$/i.test(name)) return false;

  let isSquare = true;
  let allBinaryOrWeight = true;
  let hasEdge = false;
  let diagZero = true;

  for (let r = 0; r < n; r++) {
    const row = val.elements[r]?.elements;
    if (!Array.isArray(row) || row.length !== n) {
      isSquare = false;
      break;
    }
    for (let c = 0; c < n; c++) {
      const cell = row[c];
      if (!cell || (cell.type !== 'int' && cell.type !== 'double')) {
        allBinaryOrWeight = false;
        break;
      }
      if (cell.value < 0) allBinaryOrWeight = false;
      if (r === c && cell.value !== 0) diagZero = false;
      if (r !== c && cell.value > 0) hasEdge = true;
    }
    if (!allBinaryOrWeight) break;
  }

  if (!isSquare || !allBinaryOrWeight) return false;

  const hasGraphName = /^(adj|graph|g|mat|matrix|edges)$/i.test(name);
  const hasTraversalVars =
    Boolean(contextLocals.visited) ||
    Boolean(contextLocals.vis) ||
    Boolean(contextLocals.parent) ||
    Boolean(contextLocals.dist);

  return hasGraphName || (diagZero && hasEdge && hasTraversalVars);
}

/**
 * Classifies heap objects into linked list vs binary tree structure.
 */
export function classifyHeapStructure(heap = {}) {
  const entries = Object.entries(heap || {});
  if (entries.length === 0) return null;

  let hasTreeFields = false;
  let hasListFields = false;

  for (const [, obj] of entries) {
    const fields = obj?.fields || {};
    if ('left' in fields || 'right' in fields) {
      hasTreeFields = true;
    }
    if ('next' in fields || 'prev' in fields) {
      hasListFields = true;
    }
  }

  if (hasTreeFields) return 'tree';
  if (hasListFields) return 'list';
  return null;
}

function stepDataSignature(step) {
  const stackLocals = (step?.stack || []).map((f) => ({
    fn: f.function,
    locals: f.locals || {},
  }));
  return JSON.stringify({
    stackLocals,
    heap: step?.heap || null,
    stdout: step?.stdout || '',
  });
}

/**
 * Filters trace steps to keep only data-changing or key control-flow steps
 * (first, last, call, return, exception, or steps where locals/heap/stdout changed).
 */
export function filterImportantSteps(steps = []) {
  if (!Array.isArray(steps) || steps.length <= 2) {
    return steps;
  }

  const kept = [];
  let prevSig = null;

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const sig = stepDataSignature(step);
    const isBoundary = i === 0 || i === steps.length - 1;
    const isKeyEvent =
      step.event === 'call' || step.event === 'return' || step.event === 'exception';

    if (isBoundary || isKeyEvent || sig !== prevSig) {
      kept.push(step);
      prevSig = sig;
    }
  }

  return kept;
}

/**
 * Computes summary metrics and slider event markers across a trace.
 */
export function computeTraceMetrics(steps = [], codeLines = []) {
  if (!Array.isArray(steps) || steps.length === 0) {
    return {
      totalSteps: 0,
      swaps: 0,
      comparisons: 0,
      maxStackDepth: 0,
      callCount: 0,
      markers: [],
    };
  }

  let swaps = 0;
  let comparisons = 0;
  let maxStackDepth = 0;
  const seenCalls = new Set();
  const markers = [];

  // Track primary arrays for swap/comparison metrics
  const prevByArr = new Map();
  const preWriteByArr = new Map();
  const pendingSingleWrite = new Map();

  for (let t = 0; t < steps.length; t++) {
    const step = steps[t];
    const stack = step?.stack || [];
    maxStackDepth = Math.max(maxStackDepth, stack.length);

    const cid = step?.callId ?? stack[stack.length - 1]?.callId;
    if (cid !== undefined && cid !== null) {
      seenCalls.add(cid);
    }

    const top = stack[stack.length - 1];
    const locals = top?.locals || {};
    const line =
      step?.line >= 1 && step.line <= codeLines.length ? codeLines[step.line - 1] : '';

    let markerKind = null;
    if (step?.event === 'exception') {
      markerKind = 'exception';
    } else if (step?.event === 'call' && stack.length > 1) {
      markerKind = 'call';
    }

    for (const [name, val] of Object.entries(locals)) {
      if (val?.type !== 'array' || !Array.isArray(val.elements)) continue;
      const prev = prevByArr.get(name) || [];
      const earlier = preWriteByArr.get(name) || null;
      const d = diffArray(prev, val.elements, {
        earlierElements: earlier,
        sourceLine: line,
        arrayName: name,
        locals,
      });
      if (d.action === 'swap') {
        swaps++;
        markerKind = 'swap';
        preWriteByArr.set(name, val.elements);
        pendingSingleWrite.delete(name);
      } else if (d.action === 'write' && d.writes.length === 1) {
        if (!pendingSingleWrite.has(name)) {
          preWriteByArr.set(name, prev);
          pendingSingleWrite.set(name, d.writes[0].index);
        } else {
          preWriteByArr.set(name, val.elements);
          pendingSingleWrite.delete(name);
        }
      } else if (d.action === 'write') {
        preWriteByArr.set(name, val.elements);
        pendingSingleWrite.delete(name);
      }
      if (d.comparisons.length > 0) {
        comparisons++;
      }
      prevByArr.set(name, val.elements);
    }

    if (markerKind && steps.length > 1) {
      markers.push({ index: t, ratio: t / (steps.length - 1), kind: markerKind });
    }
  }

  return {
    totalSteps: steps.length,
    swaps,
    comparisons,
    maxStackDepth,
    callCount: seenCalls.size,
    markers: markers.slice(0, 120),
  };
}

function getHeapLabel(heap, id) {
  const obj = heap?.[id];
  if (!obj) return `#${id}`;
  const f = obj.fields || {};
  for (const k of ['val', 'value', 'data', 'key']) {
    if (k in f && f[k]?.value !== undefined) return String(f[k].value);
  }
  return obj.class || `#${id}`;
}

/**
 * Generates a concise Vietnamese explanation of what happened at the current step.
 */
export function narrateStep(steps, stepIndex, prevStepIndex, codeLines = []) {
  if (!Array.isArray(steps) || steps.length === 0 || stepIndex < 0 || stepIndex >= steps.length) {
    return null;
  }

  const curr = steps[stepIndex];
  const prevIdx = prevStepIndex >= 0 && prevStepIndex < steps.length ? prevStepIndex : stepIndex - 1;
  const prev = prevIdx >= 0 ? steps[prevIdx] : null;
  const earlierIdx = prevIdx >= 0 ? prevIdx + (prevIdx - stepIndex) : stepIndex - 2;
  const earlier = earlierIdx >= 0 && earlierIdx < steps.length ? steps[earlierIdx] : null;

  const stack = curr?.stack || [];
  const top = stack[stack.length - 1] || null;
  const locals = top?.locals || {};
  const lineNum = curr?.line || 0;
  const sourceLine =
    lineNum >= 1 && lineNum <= codeLines.length ? codeLines[lineNum - 1].trim() : '';

  if (curr.event === 'exception') {
    return {
      kind: 'error',
      badge: 'Ngoại lệ',
      text: `Phát sinh lỗi thực thi tại dòng ${lineNum}${sourceLine ? `: ${sourceLine}` : ''}`,
    };
  }

  if (curr.event === 'call' && top) {
    const args = summarizeCallArgs(locals);
    return {
      kind: 'call',
      badge: 'Gọi hàm',
      text: `Bắt đầu thực thi ${top.function}(${args}) tại dòng ${lineNum}`,
    };
  }

  if (curr.event === 'return' && top) {
    const rv = formatReturnValue(curr.returnValue);
    return {
      kind: 'return',
      badge: 'Trả về',
      text:
        rv !== null
          ? `Hàm ${top.function}() trả về giá trị ${rv}`
          : `Kết thúc hàm ${top.function}()`,
    };
  }

  // Check heap pointer mutations (e.g., linked list reversal)
  if (curr.heap && prev?.heap) {
    for (const [id, obj] of Object.entries(curr.heap)) {
      const prevObj = prev.heap[id];
      if (!prevObj) continue;
      for (const fieldName of ['next', 'prev', 'left', 'right']) {
        const curRef = obj?.fields?.[fieldName];
        const prevRef = prevObj?.fields?.[fieldName];
        if (!curRef && !prevRef) continue;
        const curId = curRef?.type === 'ref' ? String(curRef.id) : null;
        const prevId = prevRef?.type === 'ref' ? String(prevRef.id) : null;
        if (curId !== prevId) {
          const srcLabel = getHeapLabel(curr.heap, id);
          const dstLabel = curId ? getHeapLabel(curr.heap, curId) : 'null';
          return {
            kind: 'pointer',
            badge: 'Đổi liên kết',
            text: `Cập nhật con trỏ ${fieldName} của nút ${srcLabel} → ${dstLabel}`,
          };
        }
      }
    }
  }

  // Check 1D array actions (swap / write / compare)
  for (const [name, val] of Object.entries(locals)) {
    if (val?.type !== 'array') continue;
    const prevTop = prev?.stack?.[prev.stack.length - 1];
    const earlierTop = earlier?.stack?.[earlier.stack.length - 1];
    const d = diffArray(prevTop?.locals?.[name]?.elements || [], val.elements || [], {
      earlierElements: earlierTop?.locals?.[name]?.elements || null,
      sourceLine,
      arrayName: name,
      locals,
    });
    if (d.action === 'swap' && d.swap) {
      const [a, b] = d.swap.indices;
      return {
        kind: 'swap',
        badge: 'Hoán đổi',
        text: `Hoán đổi ${name}[${a}] ⇄ ${name}[${b}] (${val.elements[a]?.value} ⇄ ${val.elements[b]?.value})`,
      };
    }
    if (d.action === 'write' && d.writes.length > 0) {
      const w = d.writes[0];
      return {
        kind: 'write',
        badge: 'Gán phần tử',
        text: `Cập nhật ${name}[${w.index}]: ${w.oldValue ?? '∅'} → ${w.newValue}`,
      };
    }
    if (d.comparisons.length > 0) {
      const c = d.comparisons[0];
      const rhs =
        c.rightIndex !== null
          ? `${name}[${c.rightIndex}] (${c.rightVal})`
          : `${c.rightLabel ?? c.rightVal}`;
      return {
        kind: 'compare',
        badge: 'So sánh',
        text: `So sánh ${name}[${c.leftIndex}] (${c.leftVal}) ${c.operator} ${rhs}`,
      };
    }
  }

  // Check 2D array writes
  for (const [name, val] of Object.entries(locals)) {
    if (val?.type !== 'array2d') continue;
    const prevTop = prev?.stack?.[prev.stack.length - 1];
    const d2 = diffArray2D(prevTop?.locals?.[name], val, { sourceLine, arrayName: name, locals });
    if (d2.writes.length > 0) {
      const w = d2.writes[0];
      const readHint =
        d2.reads.length > 0
          ? ` (từ ${d2.reads.map((r) => `[${r.row}][${r.col}]`).join(', ')})`
          : '';
      return {
        kind: 'write',
        badge: 'Cập nhật bảng',
        text: `Gán ${name}[${w.row}][${w.col}]: ${w.oldValue ?? 0} → ${w.newValue}${readHint}`,
      };
    }
  }

  // Check new stdout
  if (prev && (curr.stdout || '').length > (prev.stdout || '').length) {
    const added = curr.stdout.slice((prev.stdout || '').length).trim();
    if (added) {
      return {
        kind: 'output',
        badge: 'In kết quả',
        text: `Xuất ra màn hình: "${added.length > 48 ? `${added.slice(0, 48)}…` : added}"`,
      };
    }
  }

  return {
    kind: 'step',
    badge: `Dòng ${lineNum}`,
    text: sourceLine || `Đang thực thi bước ${stepIndex + 1}`,
  };
}




