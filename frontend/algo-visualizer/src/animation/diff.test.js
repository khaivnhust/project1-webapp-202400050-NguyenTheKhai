import { describe, expect, it } from 'vitest';
import {
  buildArrayTimeline,
  detectSourceReadsAndComparisons,
  diffArray,
  evaluateIndexExpr,
  extractPointersAndRange,
} from './diff';

const intArr = (nums) => nums.map((v) => ({ type: 'int', value: v }));

describe('diffArray', () => {
  it('detects direct 1-step swap in forward and reverse directions', () => {
    const before = intArr([5, 1, 8, 2]);
    const after = intArr([1, 5, 8, 2]);

    const fwd = diffArray(before, after);
    expect(fwd.action).toBe('swap');
    expect(fwd.swap.indices).toEqual([0, 1]);

    const rev = diffArray(after, before);
    expect(rev.action).toBe('swap');
    expect(rev.swap.indices).toEqual([0, 1]);
  });

  it('detects 3-line temp-variable swap when earlier snapshot is provided', () => {
    const step0 = intArr([5, 1, 8]);
    const step1 = intArr([1, 1, 8]); // arr[0] = arr[1]
    const step2 = intArr([1, 5, 8]); // arr[1] = temp

    const d1 = diffArray(step0, step1);
    expect(d1.action).toBe('write');
    expect(d1.writes).toEqual([{ index: 0, oldValue: 5, newValue: 1 }]);

    const d2 = diffArray(step1, step2, { earlierElements: step0 });
    expect(d2.action).toBe('swap');
    expect(d2.swap).toEqual({ indices: [0, 1], multiStep: true });
  });

  it('detects single element write/assignment', () => {
    const before = intArr([10, 20, 30]);
    const after = intArr([10, 99, 30]);

    const diff = diffArray(before, after);
    expect(diff.action).toBe('write');
    expect(diff.writes).toEqual([{ index: 1, oldValue: 20, newValue: 99 }]);
  });

  it('detects comparisons and reads from source code line', () => {
    const elems = intArr([64, 34, 25, 12]);
    const locals = { j: { type: 'int', value: 1 }, target: { type: 'int', value: 25 } };

    const cmpPair = detectSourceReadsAndComparisons(
      'if (arr[j] > arr[j + 1]) {',
      'arr',
      elems,
      locals
    );
    expect(cmpPair.reads).toEqual([1, 2]);
    expect(cmpPair.comparisons).toHaveLength(1);
    expect(cmpPair.comparisons[0]).toMatchObject({
      leftIndex: 1,
      rightIndex: 2,
      operator: '>',
      leftVal: 34,
      rightVal: 25,
    });

    const cmpScalar = detectSourceReadsAndComparisons(
      'if (arr[j + 1] == target) {',
      'arr',
      elems,
      locals
    );
    expect(cmpScalar.comparisons).toHaveLength(1);
    expect(cmpScalar.comparisons[0]).toMatchObject({
      leftIndex: 2,
      rightIndex: null,
      operator: '==',
      leftVal: 25,
      rightVal: 25,
    });
  });

  it('evaluates simple index expressions accurately', () => {
    const locals = { i: { type: 'int', value: 3 }, j: { type: 'int', value: 5 } };
    expect(evaluateIndexExpr('i', locals)).toBe(3);
    expect(evaluateIndexExpr('j + 1', locals)).toBe(6);
    expect(evaluateIndexExpr('j - i', locals)).toBe(2);
    expect(evaluateIndexExpr('0', locals)).toBe(0);
    expect(evaluateIndexExpr('unknown', locals)).toBeNull();
  });

  it('extracts pointers and [lo, hi] active window', () => {
    const locals = {
      lo: { type: 'int', value: 2 },
      mid: { type: 'int', value: 4 },
      hi: { type: 'int', value: 7 },
      target: { type: 'int', value: 23 },
    };
    const { pointers, range } = extractPointersAndRange(locals, 10);
    expect(pointers.map((p) => p.name)).toEqual(['lo', 'mid', 'hi']);
    expect(range).toEqual({ start: 2, end: 7, lowLabel: 'lo', highLabel: 'hi' });
  });

  it('builds stable element IDs across swaps and identifies sorted region', () => {
    const makeStep = (nums) => ({
      line: 1,
      event: 'step',
      stack: [{ function: 'main', line: 1, locals: { arr: { type: 'array', elements: intArr(nums) } } }],
    });
    const steps = [
      makeStep([3, 1, 2]),
      makeStep([1, 3, 2]), // swap 0,1
      makeStep([1, 2, 3]), // swap 1,2
    ];

    const { idsByStep, sortedIndicesByStep } = buildArrayTimeline(steps, 'arr');
    expect(idsByStep[0]).toEqual(['arr-item-0', 'arr-item-1', 'arr-item-2']);
    expect(idsByStep[1]).toEqual(['arr-item-1', 'arr-item-0', 'arr-item-2']);
    expect(idsByStep[2]).toEqual(['arr-item-1', 'arr-item-2', 'arr-item-0']);

    expect(sortedIndicesByStep[0].size).toBe(0);
    expect(sortedIndicesByStep[2].has(0)).toBe(true);
    expect(sortedIndicesByStep[2].has(1)).toBe(true);
    expect(sortedIndicesByStep[2].has(2)).toBe(true);
  });
});
