import type { DiffLine } from './types';

/**
 * Pure-TS LCS line-by-line diff for side-by-side instruction comparison.
 */
export function computeLineDiff(textA: string, textB: string): DiffLine[] {
  const linesA = textA.replace(/\r\n/g, '\n').split('\n');
  const linesB = textB.replace(/\r\n/g, '\n').split('\n');
  const m = linesA.length;
  const n = linesB.length;

  // DP table for Longest Common Subsequence
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (linesA[i] === linesB[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;

  while (i < m && j < n) {
    if (linesA[i] === linesB[j]) {
      result.push({
        type: 'context',
        text: linesA[i],
        lineNumberA: i + 1,
        lineNumberB: j + 1,
      });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({
        type: 'removed',
        text: linesA[i],
        lineNumberA: i + 1,
        lineNumberB: null,
      });
      i += 1;
    } else {
      result.push({
        type: 'added',
        text: linesB[j],
        lineNumberA: null,
        lineNumberB: j + 1,
      });
      j += 1;
    }
  }

  while (i < m) {
    result.push({
      type: 'removed',
      text: linesA[i],
      lineNumberA: i + 1,
      lineNumberB: null,
    });
    i += 1;
  }

  while (j < n) {
    result.push({
      type: 'added',
      text: linesB[j],
      lineNumberA: null,
      lineNumberB: j + 1,
    });
    j += 1;
  }

  return result;
}
