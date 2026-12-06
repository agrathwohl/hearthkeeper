import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export interface CiStats {
  n: number;
  mean: number;
  sd: number;
  ciLo: number;
  ciHi: number;
}

export interface PropStats {
  k: number;
  n: number;
  rate: number;
  ciLo: number;
  ciHi: number;
}

const Z_95 = 1.959963984540054;

/** Two-sided 95% Student-t critical values for df = 1..30. */
const T_CRIT_95: Record<number, number> = {
  1: 12.706205,
  2: 4.302653,
  3: 3.182446,
  4: 2.776445,
  5: 2.570582,
  6: 2.446912,
  7: 2.364624,
  8: 2.306004,
  9: 2.262157,
  10: 2.228139,
  11: 2.200985,
  12: 2.178813,
  13: 2.160369,
  14: 2.144787,
  15: 2.13145,
  16: 2.119905,
  17: 2.109816,
  18: 2.100922,
  19: 2.093024,
  20: 2.085963,
  21: 2.079614,
  22: 2.073873,
  23: 2.068658,
  24: 2.063899,
  25: 2.059539,
  26: 2.055529,
  27: 2.051831,
  28: 2.048407,
  29: 2.04523,
  30: 2.042272,
};

export function tCritical95(df: number): number {
  if (df <= 0) return 0;
  if (df <= 30) return T_CRIT_95[df];
  // Cornish-Fisher expansion for 95% two-sided t quantile (accurate to < 1e-4 for df > 30)
  return Z_95 + 2.37227 / df + 2.8225 / (df * df);
}

/** Mean, sample SD, and 95% Student-t confidence interval (ignoring NaN/non-finite entries). */
export function ci95StudentT(rawValues: number[], clampLo?: number, clampHi?: number): CiStats {
  const values = rawValues.filter((v) => Number.isFinite(v));
  const n = values.length;
  if (n === 0) {
    return { n: 0, mean: Number.NaN, sd: Number.NaN, ciLo: Number.NaN, ciHi: Number.NaN };
  }
  let sum = 0;
  for (let i = 0; i < n; i++) sum += values[i];
  const mean = sum / n;
  if (n === 1) {
    return { n: 1, mean, sd: 0, ciLo: mean, ciHi: mean };
  }
  let ss = 0;
  for (let i = 0; i < n; i++) {
    const d = values[i] - mean;
    ss += d * d;
  }
  const sd = Math.sqrt(ss / (n - 1));
  const half = tCritical95(n - 1) * (sd / Math.sqrt(n));
  let ciLo = mean - half;
  let ciHi = mean + half;
  if (clampLo !== undefined && ciLo < clampLo) ciLo = clampLo;
  if (clampHi !== undefined && ciHi > clampHi) ciHi = clampHi;
  return { n, mean, sd, ciLo, ciHi };
}

/** Exact 95% Wilson score interval for binary proportions k / n. */
export function wilson95(k: number, n: number): PropStats {
  if (n <= 0) return { k: 0, n: 0, rate: 0, ciLo: 0, ciHi: 0 };
  const p = k / n;
  const z2 = Z_95 * Z_95;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const half = (Z_95 / denom) * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n));
  return {
    k,
    n,
    rate: p,
    ciLo: Math.max(0, center - half),
    ciHi: Math.min(1, center + half),
  };
}

export function fmtNum(v: number, digits = 3): string {
  if (!Number.isFinite(v)) return '—';
  return v.toFixed(digits);
}

export function fmtPct(v: number, digits = 1): string {
  if (!Number.isFinite(v)) return '—';
  return `${(v * 100).toFixed(digits)}%`;
}

export function fmtCi(s: CiStats, digits = 3): string {
  if (!Number.isFinite(s.mean)) return '—';
  return `${s.mean.toFixed(digits)} [${s.ciLo.toFixed(digits)}, ${s.ciHi.toFixed(digits)}]`;
}

export function fmtPctCi(s: CiStats, digits = 1): string {
  if (!Number.isFinite(s.mean)) return '—';
  return `${(s.mean * 100).toFixed(digits)}% [${(s.ciLo * 100).toFixed(digits)}, ${(s.ciHi * 100).toFixed(digits)}]`;
}

export function fmtPropCi(p: PropStats): string {
  return `${p.k}/${p.n} (${(p.rate * 100).toFixed(1)}% [${(p.ciLo * 100).toFixed(1)}, ${(p.ciHi * 100).toFixed(1)}])`;
}

function csvCell(val: string | number | boolean | null | undefined): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '';
  const s = String(val);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function writeCsv(
  filePath: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][],
): void {
  mkdirSync(dirname(filePath), { recursive: true });
  const lines = [headers.map(csvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(csvCell).join(','));
  }
  writeFileSync(filePath, `${lines.join('\n')}\n`, 'utf8');
}
