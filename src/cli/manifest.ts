import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type {
  ResultExperiment,
  ResultManifest,
  ResultMetricRaw,
  ResultRow,
  X8SensitivityEntry,
} from '../embed/types';

const SEEDS_DEFAULT = 30;
const DAYS_DEFAULT = 730;

interface ExpMeta {
  id: string;
  file: string;
  title: string;
}

const EXPERIMENTS: ExpMeta[] = [
  { id: 'x1', file: 'x1.csv', title: 'X1. Null Checks & Directional Sanity' },
  { id: 'x2', file: 'x2.csv', title: 'X2. Band Size Without Rules' },
  { id: 'x3', file: 'x3.csv', title: 'X3. Mechanism Ladder (N=20) & Small-Band Kinship Check' },
  { id: 'x4', file: 'x4.csv', title: 'X4. Wood Scarcity' },
  { id: 'x5', file: 'x5.csv', title: 'X5. Fire-Keepers vs. Fire-Makers' },
  { id: 'x6', file: 'x6.csv', title: 'X6. Shock & Recovery (Dark-Camp Trap)' },
  { id: 'x7', file: 'x7.csv', title: 'X7. Criticism Strength × Firelit Cooling' },
  { id: 'x8', file: 'x8.csv', title: 'X8. One-at-a-Time Sensitivity Analysis (±50% on Criticism + Firelit Nights)' },
];

/** Minimal RFC-4180 CSV parser supporting quoted fields with commas and escaped quotes. */
export function parseCsv(content: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    if (inQuotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (content[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const nonEmpty = rows.filter((r) => r.length > 1 || (r.length === 1 && r[0].trim() !== ''));
  if (nonEmpty.length === 0) return [];
  const headers = nonEmpty[0].map((h) => h.trim());
  const out: Record<string, string>[] = [];
  for (let i = 1; i < nonEmpty.length; i++) {
    const rec: Record<string, string> = {};
    for (let j = 0; j < headers.length; j++) {
      rec[headers[j]] = (nonEmpty[i][j] ?? '').trim();
    }
    out.push(rec);
  }
  return out;
}

function num(raw: string | undefined): number | undefined {
  if (raw === undefined || raw === '') return undefined;
  const v = Number(raw);
  return Number.isFinite(v) ? v : undefined;
}

function makeMetric(
  value: number,
  opts?: { ciLow?: number; ciHigh?: number; ciType?: 't' | 'wilson'; k?: number; n?: number },
): ResultMetricRaw {
  const entry: ResultMetricRaw = { value };
  if (opts?.ciLow !== undefined && opts?.ciHigh !== undefined) {
    entry.ciLow = opts.ciLow;
    entry.ciHigh = opts.ciHigh;
    entry.ciType = opts.ciType ?? 't';
  }
  if (opts?.k !== undefined) entry.k = opts.k;
  if (opts?.n !== undefined) entry.n = opts.n;
  return entry;
}

function parseStandardRow(rec: Record<string, string>): ResultRow {
  const id = rec.condition_id;
  const label = rec.label;
  const seeds = num(rec.seeds) ?? SEEDS_DEFAULT;
  const days = DAYS_DEFAULT;

  const metrics: Record<string, ResultMetricRaw> = {};
  const addT = (key: string, valCol: string, loCol?: string, hiCol?: string) => {
    const v = num(rec[valCol]);
    if (v === undefined) return;
    const lo = loCol ? num(rec[loCol]) : undefined;
    const hi = hiCol ? num(rec[hiCol]) : undefined;
    metrics[key] = makeMetric(v, { ciLow: lo, ciHigh: hi, ciType: 't' });
  };
  const addW = (key: string, rateCol: string, loCol: string, hiCol: string, kCol: string) => {
    const v = num(rec[rateCol]);
    if (v === undefined) return;
    metrics[key] = makeMetric(v, {
      ciLow: num(rec[loCol]),
      ciHigh: num(rec[hiCol]),
      ciType: 'wilson',
      k: num(rec[kCol]),
      n: seeds,
    });
  };

  addT('uptime', 'uptime_mean', 'uptime_ci_lo', 'uptime_ci_hi');
  addT('uptimeLast100', 'uptime_last100_mean', 'uptime_last100_ci_lo', 'uptime_last100_ci_hi');
  addW('darkAtEnd', 'dark_at_end_rate', 'dark_at_end_ci_lo', 'dark_at_end_ci_hi', 'dark_at_end_k');
  addT('darkAtEndK', 'dark_at_end_k');
  addT('fireOuts', 'fire_outs_mean');
  addT('meanFireOutHours', 'mean_fire_out_hours');
  addT('deliveredKgPerDay', 'delivered_kg_per_day');
  addT('wastedShare', 'wasted_share');
  addT('pileAtBedKg', 'pile_at_bed_kg');
  addT('maxPileAtBedKg', 'max_pile_at_bed_kg');
  addT('meanTripDistM', 'mean_trip_dist_m');
  addT('bareRingEndM', 'bare_ring_end_m');
  addT('gini', 'gini_mean');
  addT('meanBaseEnd', 'mean_base_end');
  addT('wellbeing', 'wellbeing_mean', 'wellbeing_ci_lo', 'wellbeing_ci_hi');
  addT('haulerWellbeing', 'hauler_wellbeing');
  addT('freeRiderWellbeing', 'free_rider_wellbeing');
  addT('grievanceLast100', 'grievance_last100_mean', 'grievance_last100_ci_lo', 'grievance_last100_ci_hi');
  addT('criticismsPerDay', 'criticisms_per_day');
  addT('beliefError', 'belief_error');
  addT('emberFetches', 'ember_fetches');
  addT('relights', 'relights');
  addT('maxWoodErrorKg', 'max_wood_error_kg');

  // Experiment-specific columns
  addT('deliveredFirst100', 'delivered_first100');
  addT('deliveredLast100', 'delivered_last100');
  addT('expectedNeedPerPerson', 'expected_need_per_person');
  addT('outerRing', 'outer_ring');
  addT('groupSize', 'group_size');
  addT('meanRelatedness', 'mean_relatedness');
  addT('woodStockKgPerHa', 'wood_stock_kg_per_ha');
  addT('woodFallKgPerHaPerYear', 'wood_fall_kg_per_ha_per_yr');
  addT('rainDays', 'rain_days');
  addT('uptimeBeforeShock', 'uptime_before_shock');
  addT('recoveryDays', 'recovery_days_mean', 'recovery_days_ci_lo', 'recovery_days_ci_hi');
  addT('recoveredN', 'recovered_n');
  addW(
    'neverRecovered',
    'never_recovered_rate',
    'never_recovered_ci_lo',
    'never_recovered_ci_hi',
    'never_recovered_k',
  );
  addT('neverRecoveredK', 'never_recovered_k');
  addT('criticismStrength', 'criticism_strength');

  const meta: Record<string, string | number | boolean> = {};
  if (rec.section) meta.section = rec.section;
  if (rec.rule_set) meta.ruleSet = rec.rule_set;
  if (rec.group_size) meta.groupSize = Number(rec.group_size);
  if (rec.outer_ring) meta.outerRing = Number(rec.outer_ring);
  if (rec.mean_relatedness) meta.meanRelatedness = Number(rec.mean_relatedness);
  if (rec.wood_stock_kg_per_ha) meta.woodStockKgPerHa = Number(rec.wood_stock_kg_per_ha);
  if (rec.wood_fall_kg_per_ha_per_yr) meta.woodFallKgPerHaPerYear = Number(rec.wood_fall_kg_per_ha_per_yr);
  if (rec.fire_making !== undefined && rec.fire_making !== '') meta.fireMaking = rec.fire_making === 'true';
  if (rec.rain_days !== undefined && rec.rain_days !== '') meta.rainDays = Number(rec.rain_days);
  if (rec.night_cooling !== undefined && rec.night_cooling !== '') meta.nightCooling = rec.night_cooling === 'true';
  if (rec.criticism_strength !== undefined && rec.criticism_strength !== '') {
    meta.criticismStrength = Number(rec.criticism_strength);
  }
  if (rec.recovered_n !== undefined && rec.recovered_n !== '') meta.recoveredN = Number(rec.recovered_n);

  return {
    id,
    label,
    seeds,
    days,
    meta,
    metrics,
  };
}

function parseX8Row(rec: Record<string, string>): { row: ResultRow; entry: X8SensitivityEntry } {
  const param = rec.param;
  const label = rec.label;
  const unit = rec.unit;
  const rank = Number(rec.rank);
  const baseValue = Number(rec.base_value);
  const baseUptime = Number(rec.base_uptime);
  const lowValue = Number(rec.low_value);
  const lowUptime = Number(rec.low_uptime);
  const lowCiLow = Number(rec.low_ci_lo);
  const lowCiHigh = Number(rec.low_ci_hi);
  const lowDelta = Number(rec.low_delta);
  const highValue = Number(rec.high_value);
  const highUptime = Number(rec.high_uptime);
  const highCiLow = Number(rec.high_ci_lo);
  const highCiHigh = Number(rec.high_ci_hi);
  const highDelta = Number(rec.high_delta);
  const span = Number(rec.uptime_span);

  const metrics: Record<string, ResultMetricRaw> = {
    rank: makeMetric(rank),
    baseValue: makeMetric(baseValue),
    baseUptime: makeMetric(baseUptime),
    lowValue: makeMetric(lowValue),
    lowUptime: makeMetric(lowUptime, { ciLow: lowCiLow, ciHigh: lowCiHigh, ciType: 't' }),
    lowDelta: makeMetric(lowDelta),
    highValue: makeMetric(highValue),
    highUptime: makeMetric(highUptime, { ciLow: highCiLow, ciHigh: highCiHigh, ciType: 't' }),
    highDelta: makeMetric(highDelta),
    span: makeMetric(span),
  };

  const entry: X8SensitivityEntry = {
    rank,
    param,
    label,
    unit,
    baseValue,
    baseUptime,
    lowValue,
    lowUptime,
    lowCiLow,
    lowCiHigh,
    lowDelta,
    highValue,
    highUptime,
    highCiLow,
    highCiHigh,
    highDelta,
    span,
  };

  const row: ResultRow = {
    id: param,
    label,
    seeds: SEEDS_DEFAULT,
    days: DAYS_DEFAULT,
    meta: { rank, param, unit, baseValue, lowValue, highValue },
    metrics,
  };

  return { row, entry };
}

export function buildResultManifest(resultsDir: string): ResultManifest {
  const experiments: Record<string, ResultExperiment> = {};
  const x8Sensitivity: X8SensitivityEntry[] = [];

  for (const expMeta of EXPERIMENTS) {
    const csvPath = resolve(resultsDir, expMeta.file);
    const raw = readFileSync(csvPath, 'utf8');
    const records = parseCsv(raw);

    const rows: ResultRow[] = [];

    if (expMeta.id === 'x8') {
      for (const rec of records) {
        const { row, entry } = parseX8Row(rec);
        rows.push(row);
        x8Sensitivity.push(entry);
      }
    } else {
      for (const rec of records) {
        rows.push(parseStandardRow(rec));
      }
    }

    experiments[expMeta.id] = {
      id: expMeta.id,
      title: expMeta.title,
      sourceCsv: `results/${expMeta.file}`,
      seeds: SEEDS_DEFAULT,
      days: DAYS_DEFAULT,
      rows,
    };
  }

  return {
    model: 'hearthkeeper',
    version: 2,
    seeds: SEEDS_DEFAULT,
    days: DAYS_DEFAULT,
    experiments,
    x8Sensitivity,
  };
}

function main(): void {
  const rootDir = process.cwd();
  const resultsDir = resolve(rootDir, 'results');
  const manifest = buildResultManifest(resultsDir);

  const jsonPath = resolve(resultsDir, 'manifest.json');
  writeFileSync(jsonPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  const tsPath = resolve(rootDir, 'src/generated/results-manifest.ts');
  mkdirSync(dirname(tsPath), { recursive: true });
  const tsSource = `// AUTO-GENERATED by src/cli/manifest.ts from results/x1.csv–x8.csv — DO NOT EDIT BY HAND.
import type { ResultManifest } from '../embed/types';

export const RESULTS_MANIFEST: ResultManifest = ${JSON.stringify(manifest)};
`;
  writeFileSync(tsPath, tsSource, 'utf8');

  const totalRows = Object.values(manifest.experiments).reduce((acc, e) => acc + e.rows.length, 0);
  console.log(
    `Generated results/manifest.json and src/generated/results-manifest.ts (${Object.keys(manifest.experiments).length} experiments, ${totalRows} rows, ${manifest.x8Sensitivity.length} X8 sensitivity params).`,
  );
}

const isDirect =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] !== undefined &&
  (process.argv[1].endsWith('manifest.ts') || process.argv[1].endsWith('manifest.js'));

if (isDirect) {
  main();
}
