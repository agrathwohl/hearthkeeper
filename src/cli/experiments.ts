import { cpus } from 'node:os';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { Worker } from 'node:worker_threads';
import { PARAM_DEFS, type ConfigOverrides, type NumericParamKey, type Shock } from '../core/index';
import { writeReports } from './report';
import type { ConditionSummary, ExperimentSuite, SensitivityRow } from './schema';
import { ci95StudentT, wilson95, writeCsv } from './stats';
import { executeRunJob, type RunJob, type RunResult } from './worker';

const SEEDS = 30;
const DAYS = 730;

interface ConditionSpec {
  id: string;
  label: string;
  group?: string;
  meta?: Record<string, string | number | boolean>;
  overrides: ConfigOverrides;
  shocks?: Shock[];
  shockStartDay?: number;
  shockDays?: number;
}

const CRIT_FIRELIT_BASE: ConfigOverrides = {
  reputation: true,
  criticism: true,
  nightCooling: true,
  nightLearning: true,
  nightTies: true,
};

const ROTA_BASE: ConfigOverrides = {
  rota: true,
  reputation: true,
};

function buildX1Specs(): ConditionSpec[] {
  return [
    {
      id: 'free-trips',
      label: 'Free trips (N=15)',
      overrides: { freeTrips: true },
    },
    {
      id: 'zero-benefit',
      label: 'Zero fire benefit (N=15)',
      overrides: { zeroFireBenefit: true },
    },
    {
      id: 'lone-steady',
      label: 'Lone steady hauler (N=1, fire benefit)',
      overrides: { groupSize: 1, initialArchetype: 'steady', learningEnabled: false },
    },
    {
      id: 'lone-free-rider',
      label: 'Lone free rider (N=1, fire benefit)',
      overrides: { groupSize: 1, initialArchetype: 'free-rider', learningEnabled: false },
    },
    {
      id: 'lone-steady-no-benefit',
      label: 'Lone steady hauler (N=1, zero benefit)',
      overrides: { groupSize: 1, initialArchetype: 'steady', learningEnabled: false, zeroFireBenefit: true },
    },
    {
      id: 'lone-free-rider-no-benefit',
      label: 'Lone free rider (N=1, zero benefit)',
      overrides: { groupSize: 1, initialArchetype: 'free-rider', learningEnabled: false, zeroFireBenefit: true },
    },
    {
      id: 'all-steady-no-learn',
      label: 'All steady haulers, no learning (N=15)',
      overrides: { initialArchetype: 'steady', learningEnabled: false },
    },
  ];
}

function buildX2Specs(): ConditionSpec[] {
  const sizes = [4, 8, 12, 20, 30, 50];
  return sizes.map((n) => ({
    id: `n${n}`,
    label: `Band size N=${n}`,
    meta: { groupSize: n },
    overrides: { groupSize: n },
  }));
}

function buildX3LadderSpecs(): ConditionSpec[] {
  const g20: ConfigOverrides = { groupSize: 20 };
  return [
    { id: 'none', label: 'No rules (baseline)', group: 'baseline', overrides: { ...g20 } },
    // Single mechanisms alone
    { id: 'kinship', label: 'Kinship alone (M1)', group: 'single', overrides: { ...g20, kinship: true } },
    { id: 'matching', label: 'Matching alone (M2)', group: 'single', overrides: { ...g20, matching: true } },
    { id: 'reputation', label: 'Reputation gossip alone (M3)', group: 'single', overrides: { ...g20, reputation: true } },
    { id: 'seat-priority', label: 'Seat priority 0.85 alone (M0)', group: 'single', overrides: { ...g20, seatPriority: 0.85 } },
    { id: 'seat-exclusion', label: 'Seat exclusion alone (M5)', group: 'single', overrides: { ...g20, seatExclusion: true } },
    { id: 'criticism', label: 'Criticism alone (M4)', group: 'single', overrides: { ...g20, criticism: true } },
    { id: 'rota', label: 'Daily rota alone (M6)', group: 'single', overrides: { ...g20, rota: true } },
    {
      id: 'night-talk',
      label: 'Night talk alone (M7a+b+c)',
      group: 'single',
      overrides: { ...g20, nightCooling: true, nightLearning: true, nightTies: true },
    },
    // Key stacks
    { id: 'matching+rep', label: 'Matching + gossip', group: 'stack', overrides: { ...g20, matching: true, reputation: true } },
    {
      id: 'seat-priority+rep',
      label: 'Seat priority 0.85 + gossip',
      group: 'stack',
      overrides: { ...g20, seatPriority: 0.85, reputation: true },
    },
    {
      id: 'seat-excl+rep',
      label: 'Seat exclusion + gossip',
      group: 'stack',
      overrides: { ...g20, seatExclusion: true, reputation: true },
    },
    { id: 'rota+rep', label: 'Daily rota + gossip', group: 'stack', overrides: { ...g20, rota: true, reputation: true } },
    {
      id: 'criticism+rep-dark',
      label: 'Criticism + gossip (dark nights)',
      group: 'stack',
      overrides: { ...g20, reputation: true, criticism: true, nightCooling: false },
    },
    {
      id: 'criticism+rep+firelit',
      label: 'Criticism + gossip + firelit nights',
      group: 'stack',
      overrides: { ...g20, ...CRIT_FIRELIT_BASE },
    },
    {
      id: 'full-stack',
      label: 'Full stack (all mechanisms, no M9)',
      group: 'stack',
      overrides: {
        ...g20,
        kinship: true,
        matching: true,
        reputation: true,
        seatPriority: 0.85,
        seatExclusion: true,
        criticism: true,
        rota: true,
        nightCooling: true,
        nightLearning: true,
        nightTies: true,
      },
    },
  ];
}

function buildX3KinshipSpecs(): ConditionSpec[] {
  return [
    {
      id: 'n8-none',
      label: 'N=8 No rules',
      meta: { groupSize: 8, kinship: false, singleFamily: false },
      overrides: { groupSize: 8 },
    },
    {
      id: 'n8-kinship',
      label: 'N=8 Kinship (2 families)',
      meta: { groupSize: 8, kinship: true, singleFamily: false },
      overrides: { groupSize: 8, kinship: true },
    },
    {
      id: 'n8-single-family-kinship',
      label: 'N=8 Kinship (1 extended family)',
      meta: { groupSize: 8, kinship: true, singleFamily: true },
      overrides: { groupSize: 8, singleFamily: true, kinship: true },
    },
  ];
}

function buildX4Specs(): ConditionSpec[] {
  const stocks = [3000, 1500, 800, 400, 200, 100];
  const rules: { key: string; label: string; overrides: ConfigOverrides }[] = [
    { key: 'no-rules', label: 'No rules', overrides: {} },
    { key: 'rota', label: 'Daily rota', overrides: ROTA_BASE },
    { key: 'criticism-firelit', label: 'Criticism + firelit', overrides: CRIT_FIRELIT_BASE },
  ];
  const specs: ConditionSpec[] = [];
  for (const r of rules) {
    for (const stock of stocks) {
      const regrowth = (400 * stock) / 1500;
      specs.push({
        id: `${r.key}-w${stock}`,
        label: `${r.label} (${stock} kg/ha)`,
        group: r.key,
        meta: { ruleSet: r.key, woodStockKgPerHa: stock, woodFallKgPerHaPerYear: Number(regrowth.toFixed(2)) },
        overrides: { ...r.overrides, woodStockKgPerHa: stock, woodFallKgPerHaPerYear: regrowth },
      });
    }
  }
  return specs;
}

function buildX5Specs(): ConditionSpec[] {
  const rules: { key: string; label: string; overrides: ConfigOverrides }[] = [
    { key: 'no-rules', label: 'No rules', overrides: {} },
    { key: 'rota', label: 'Daily rota', overrides: ROTA_BASE },
    { key: 'criticism-firelit', label: 'Criticism + firelit', overrides: CRIT_FIRELIT_BASE },
  ];
  const specs: ConditionSpec[] = [];
  for (const r of rules) {
    specs.push({
      id: `${r.key}-keepers`,
      label: `${r.label} — Fire-keepers`,
      group: r.key,
      meta: { ruleSet: r.key, fireMaking: false },
      overrides: { ...r.overrides, fireMaking: false },
    });
    specs.push({
      id: `${r.key}-makers`,
      label: `${r.label} — Fire-makers`,
      group: r.key,
      meta: { ruleSet: r.key, fireMaking: true },
      overrides: { ...r.overrides, fireMaking: true },
    });
  }
  return specs;
}

function buildX6Specs(): ConditionSpec[] {
  const rainDurations = [0, 2, 5, 10];
  const rules: { key: string; label: string; overrides: ConfigOverrides }[] = [
    { key: 'no-rules', label: 'No rules', overrides: { fireMaking: false } },
    {
      key: 'criticism-dark',
      label: 'Criticism (dark)',
      overrides: { reputation: true, criticism: true, nightCooling: false, fireMaking: false },
    },
    {
      key: 'criticism-firelit',
      label: 'Criticism + firelit',
      overrides: { ...CRIT_FIRELIT_BASE, fireMaking: false },
    },
  ];
  const specs: ConditionSpec[] = [];
  for (const r of rules) {
    for (const rd of rainDurations) {
      const shocks: Shock[] = rd > 0 ? [{ tick: 200 * 144, type: 'rain', days: rd }] : [];
      specs.push({
        id: `${r.key}-r${rd}`,
        label: `${r.label} — ${rd}d rain`,
        group: r.key,
        meta: { ruleSet: r.key, rainDays: rd },
        overrides: r.overrides,
        shocks,
        shockStartDay: 200,
        shockDays: rd,
      });
    }
  }
  return specs;
}

function buildX7Specs(): ConditionSpec[] {
  const strengths = [0.25, 0.5, 1.0, 2.0];
  const specs: ConditionSpec[] = [];
  for (const cooling of [false, true]) {
    for (const str of strengths) {
      const sTag = String(str).replace('.', 'p');
      specs.push({
        id: `${cooling ? 'firelit' : 'dark'}-s${sTag}`,
        label: `${cooling ? 'Firelit (cooling ON)' : 'Dark (cooling OFF)'} — ${str}×`,
        group: cooling ? 'firelit' : 'dark',
        meta: { nightCooling: cooling, criticismStrength: str },
        overrides: {
          reputation: true,
          criticism: true,
          nightCooling: cooling,
          nightLearning: true,
          nightTies: true,
          criticismStrength: str,
        },
      });
    }
  }
  return specs;
}

interface SensParamDef {
  param: NumericParamKey;
  label: string;
}

const X8_PARAMS: SensParamDef[] = [
  { param: 'grievanceWeight', label: 'Grievance hauling penalty' },
  { param: 'coolingPerHour', label: 'Firelit cooling rate' },
  { param: 'grievanceFromCriticism', label: 'Grievance per criticism' },
  { param: 'criticThreshold', label: 'Criticism fair-share threshold' },
  { param: 'beta', label: 'Fermi learning sharpness (β)' },
  { param: 'learnProb', label: 'Learning imitation rate' },
  { param: 'temperature', label: 'Decision noise temperature' },
  { param: 'emberFetchHours', label: 'Ember-fetch trek duration' },
  { param: 'loadKg', label: 'Wood load per haul trip' },
  { param: 'bankKg', label: 'Overnight banking fuel' },
  { param: 'wellbeingWarmthWeight', label: 'Wellbeing warmth weight' },
  { param: 'wellbeingLeisureWeight', label: 'Wellbeing leisure weight' },
];

function buildX8Specs(): ConditionSpec[] {
  const specs: ConditionSpec[] = [
    {
      id: 'x8-baseline',
      label: 'Baseline (criticism + firelit)',
      meta: { param: 'baseline', direction: 'base', multiplier: 1.0 },
      overrides: { ...CRIT_FIRELIT_BASE },
    },
  ];
  for (const p of X8_PARAMS) {
    const baseVal = PARAM_DEFS[p.param].value;
    const lowVal = Number((baseVal * 0.5).toPrecision(4));
    const highVal = Number((baseVal * 1.5).toPrecision(4));
    specs.push({
      id: `x8-${p.param}-low`,
      label: `${p.label} (−50%)`,
      meta: { param: p.param, direction: 'low', multiplier: 0.5, value: lowVal },
      overrides: { ...CRIT_FIRELIT_BASE, [p.param]: lowVal },
    });
    specs.push({
      id: `x8-${p.param}-high`,
      label: `${p.label} (+50%)`,
      meta: { param: p.param, direction: 'high', multiplier: 1.5, value: highVal },
      overrides: { ...CRIT_FIRELIT_BASE, [p.param]: highVal },
    });
  }
  return specs;
}

function aggregateCondition(spec: ConditionSpec, results: RunResult[]): ConditionSummary {
  const n = results.length;
  const darkCount = results.filter((r) => r.summary.darkAtEnd).length;
  const maxWoodErrorKg = Math.max(...results.map((r) => r.woodErrorKg));
  const maxPileAtBedKg = Math.max(...results.map((r) => r.maxPileAtBedKg));

  const out: ConditionSummary = {
    id: spec.id,
    label: spec.label,
    group: spec.group,
    meta: spec.meta,
    seeds: n,
    uptime: ci95StudentT(results.map((r) => r.summary.uptime), 0, 1),
    uptimeLast100: ci95StudentT(results.map((r) => r.summary.uptimeLast100), 0, 1),
    eveningLit: ci95StudentT(results.map((r) => r.summary.eveningLit), 0, 1),
    darkAtEnd: wilson95(darkCount, n),
    fireOuts: ci95StudentT(results.map((r) => r.summary.fireOuts), 0),
    meanFireOutHours: ci95StudentT(results.map((r) => r.summary.meanFireOutHours), 0),
    deliveredKgPerDay: ci95StudentT(results.map((r) => r.summary.deliveredKgPerDay), 0),
    deliveredFirst100: ci95StudentT(results.map((r) => r.deliveredFirst100), 0),
    deliveredLast100: ci95StudentT(results.map((r) => r.deliveredLast100), 0),
    wastedShare: ci95StudentT(results.map((r) => r.summary.wastedShare), 0, 1),
    pileAtBedKg: ci95StudentT(results.map((r) => r.summary.pileAtBedKg), 0),
    maxPileAtBedKg,
    meanTripDistM: ci95StudentT(results.map((r) => r.summary.meanTripDistM), 0),
    bareRingEndM: ci95StudentT(results.map((r) => r.summary.bareRingEndM), 0),
    gini: ci95StudentT(results.map((r) => r.summary.gini), 0, 1),
    meanBaseEnd: ci95StudentT(results.map((r) => r.summary.meanBaseEnd)),
    meanWellbeing: ci95StudentT(results.map((r) => r.summary.meanWellbeing)),
    haulerWellbeing: ci95StudentT(results.map((r) => r.haulerWellbeing)),
    freeRiderWellbeing: ci95StudentT(results.map((r) => r.freeRiderWellbeing)),
    meanGrievanceLast100: ci95StudentT(results.map((r) => r.summary.meanGrievanceLast100), 0, 1),
    criticismsPerDay: ci95StudentT(results.map((r) => r.summary.criticismsPerDay), 0),
    meanTieLast100: ci95StudentT(results.map((r) => r.summary.meanTieLast100), 0, 1),
    beliefError: ci95StudentT(results.map((r) => r.summary.beliefError), 0),
    emberFetches: ci95StudentT(results.map((r) => r.summary.emberFetches), 0),
    relights: ci95StudentT(results.map((r) => r.summary.relights), 0),
    injuries: ci95StudentT(results.map((r) => r.summary.injuries), 0),
    expectedNeedPerPerson: results[0]?.expectedNeedPerPerson ?? 0,
    outerSeatedRing: results[0]?.outerSeatedRing ?? 1,
    meanRelatedness: results[0]?.meanRelatedness ?? 0,
    maxWoodErrorKg,
  };

  if (spec.shockStartDay !== undefined) {
    out.uptimeBeforeShock = ci95StudentT(results.map((r) => r.uptimeBeforeShock), 0, 1);
    const recovered = results.filter((r) => !r.neverRecovered).map((r) => r.recoveryDays);
    out.recoveryDays = ci95StudentT(recovered, 0);
    const neverCount = results.filter((r) => r.neverRecovered).length;
    out.neverRecovered = wilson95(neverCount, n);
  }

  return out;
}

async function runJobsParallel(jobs: RunJob[], workerCount: number): Promise<RunResult[]> {
  if (workerCount <= 1) {
    return jobs.map((j) => executeRunJob(j));
  }

  const workerUrl = new URL('./worker.ts', import.meta.url);
  const buckets: RunJob[][] = Array.from({ length: workerCount }, () => []);
  // Round-robin assignment balances heavy (N=50) and light (N=1) jobs evenly across workers
  for (let i = 0; i < jobs.length; i++) {
    buckets[i % workerCount].push(jobs[i]);
  }

  const promises = buckets.map(
    (chunk) =>
      new Promise<RunResult[]>((resolveChunk, rejectChunk) => {
        if (chunk.length === 0) {
          resolveChunk([]);
          return;
        }
        const worker = new Worker(workerUrl);
        worker.once('message', (res: RunResult[]) => {
          worker.terminate().catch(() => {});
          resolveChunk(res);
        });
        worker.once('error', (err) => {
          worker.terminate().catch(() => {});
          rejectChunk(err);
        });
        worker.postMessage(chunk);
      }),
  );

  const chunks = await Promise.all(promises);
  const flat: RunResult[] = new Array(jobs.length);
  for (const ch of chunks) {
    for (const r of ch) flat[r.jobId] = r;
  }
  return flat;
}

const STANDARD_CSV_HEADERS = [
  'condition_id',
  'label',
  'seeds',
  'uptime_mean',
  'uptime_ci_lo',
  'uptime_ci_hi',
  'uptime_last100_mean',
  'uptime_last100_ci_lo',
  'uptime_last100_ci_hi',
  'dark_at_end_k',
  'dark_at_end_rate',
  'dark_at_end_ci_lo',
  'dark_at_end_ci_hi',
  'fire_outs_mean',
  'mean_fire_out_hours',
  'delivered_kg_per_day',
  'wasted_share',
  'pile_at_bed_kg',
  'max_pile_at_bed_kg',
  'mean_trip_dist_m',
  'bare_ring_end_m',
  'gini_mean',
  'mean_base_end',
  'wellbeing_mean',
  'wellbeing_ci_lo',
  'wellbeing_ci_hi',
  'hauler_wellbeing',
  'free_rider_wellbeing',
  'grievance_last100_mean',
  'grievance_last100_ci_lo',
  'grievance_last100_ci_hi',
  'criticisms_per_day',
  'belief_error',
  'ember_fetches',
  'relights',
  'max_wood_error_kg',
];

function standardRow(c: ConditionSummary): (string | number)[] {
  const f = (v: number, d = 4) => (Number.isFinite(v) ? Number(v.toFixed(d)) : Number.NaN);
  return [
    c.id,
    c.label,
    c.seeds,
    f(c.uptime.mean),
    f(c.uptime.ciLo),
    f(c.uptime.ciHi),
    f(c.uptimeLast100.mean),
    f(c.uptimeLast100.ciLo),
    f(c.uptimeLast100.ciHi),
    c.darkAtEnd.k,
    f(c.darkAtEnd.rate),
    f(c.darkAtEnd.ciLo),
    f(c.darkAtEnd.ciHi),
    f(c.fireOuts.mean, 2),
    f(c.meanFireOutHours.mean, 2),
    f(c.deliveredKgPerDay.mean, 2),
    f(c.wastedShare.mean),
    f(c.pileAtBedKg.mean, 2),
    f(c.maxPileAtBedKg, 2),
    f(c.meanTripDistM.mean, 1),
    f(c.bareRingEndM.mean, 1),
    f(c.gini.mean),
    f(c.meanBaseEnd.mean, 3),
    f(c.meanWellbeing.mean),
    f(c.meanWellbeing.ciLo),
    f(c.meanWellbeing.ciHi),
    f(c.haulerWellbeing.mean),
    f(c.freeRiderWellbeing.mean),
    f(c.meanGrievanceLast100.mean),
    f(c.meanGrievanceLast100.ciLo),
    f(c.meanGrievanceLast100.ciHi),
    f(c.criticismsPerDay.mean, 3),
    f(c.beliefError.mean),
    f(c.emberFetches.mean, 2),
    f(c.relights.mean, 2),
    Number(c.maxWoodErrorKg.toExponential(3)),
  ];
}

function writeExperimentCsvs(suite: ExperimentSuite, resultsDir: string): void {
  // X1
  writeCsv(
    resolve(resultsDir, 'x1.csv'),
    [...STANDARD_CSV_HEADERS, 'delivered_first100', 'delivered_last100'],
    suite.x1.map((c) => [
      ...standardRow(c),
      Number(c.deliveredFirst100.mean.toFixed(2)),
      Number(c.deliveredLast100.mean.toFixed(2)),
    ]),
  );

  // X2
  writeCsv(
    resolve(resultsDir, 'x2.csv'),
    ['group_size', 'outer_ring', 'expected_need_per_person', ...STANDARD_CSV_HEADERS],
    suite.x2.map((c) => [
      Number(c.meta?.groupSize ?? 0),
      c.outerSeatedRing,
      Number(c.expectedNeedPerPerson.toFixed(3)),
      ...standardRow(c),
    ]),
  );

  // X3 (ladder + kinship size check)
  writeCsv(
    resolve(resultsDir, 'x3.csv'),
    ['section', 'mean_relatedness', ...STANDARD_CSV_HEADERS],
    [
      ...suite.x3Ladder.map((c) => ['ladder_n20', Number(c.meanRelatedness.toFixed(4)), ...standardRow(c)]),
      ...suite.x3KinshipSize.map((c) => ['kinship_size', Number(c.meanRelatedness.toFixed(4)), ...standardRow(c)]),
    ],
  );

  // X4
  writeCsv(
    resolve(resultsDir, 'x4.csv'),
    ['rule_set', 'wood_stock_kg_per_ha', 'wood_fall_kg_per_ha_per_yr', ...STANDARD_CSV_HEADERS],
    suite.x4.map((c) => [
      String(c.meta?.ruleSet ?? ''),
      Number(c.meta?.woodStockKgPerHa ?? 0),
      Number(c.meta?.woodFallKgPerHaPerYear ?? 0),
      ...standardRow(c),
    ]),
  );

  // X5
  writeCsv(
    resolve(resultsDir, 'x5.csv'),
    ['rule_set', 'fire_making', ...STANDARD_CSV_HEADERS],
    suite.x5.map((c) => [String(c.meta?.ruleSet ?? ''), Boolean(c.meta?.fireMaking), ...standardRow(c)]),
  );

  // X6
  writeCsv(
    resolve(resultsDir, 'x6.csv'),
    [
      'rule_set',
      'rain_days',
      'uptime_before_shock',
      'recovery_days_mean',
      'recovery_days_ci_lo',
      'recovery_days_ci_hi',
      'recovered_n',
      'never_recovered_k',
      'never_recovered_rate',
      'never_recovered_ci_lo',
      'never_recovered_ci_hi',
      ...STANDARD_CSV_HEADERS,
    ],
    suite.x6.map((c) => [
      String(c.meta?.ruleSet ?? ''),
      Number(c.meta?.rainDays ?? 0),
      c.uptimeBeforeShock ? Number(c.uptimeBeforeShock.mean.toFixed(4)) : '',
      c.recoveryDays && Number.isFinite(c.recoveryDays.mean) ? Number(c.recoveryDays.mean.toFixed(2)) : '',
      c.recoveryDays && Number.isFinite(c.recoveryDays.ciLo) ? Number(c.recoveryDays.ciLo.toFixed(2)) : '',
      c.recoveryDays && Number.isFinite(c.recoveryDays.ciHi) ? Number(c.recoveryDays.ciHi.toFixed(2)) : '',
      c.recoveryDays ? c.recoveryDays.n : 0,
      c.neverRecovered ? c.neverRecovered.k : 0,
      c.neverRecovered ? Number(c.neverRecovered.rate.toFixed(4)) : 0,
      c.neverRecovered ? Number(c.neverRecovered.ciLo.toFixed(4)) : 0,
      c.neverRecovered ? Number(c.neverRecovered.ciHi.toFixed(4)) : 0,
      ...standardRow(c),
    ]),
  );

  // X7
  writeCsv(
    resolve(resultsDir, 'x7.csv'),
    ['night_cooling', 'criticism_strength', ...STANDARD_CSV_HEADERS],
    suite.x7.map((c) => [
      Boolean(c.meta?.nightCooling),
      Number(c.meta?.criticismStrength ?? 1),
      ...standardRow(c),
    ]),
  );

  // X8
  writeCsv(
    resolve(resultsDir, 'x8.csv'),
    [
      'rank',
      'param',
      'label',
      'unit',
      'base_value',
      'base_uptime',
      'low_value',
      'low_uptime',
      'low_ci_lo',
      'low_ci_hi',
      'low_delta',
      'high_value',
      'high_uptime',
      'high_ci_lo',
      'high_ci_hi',
      'high_delta',
      'uptime_span',
    ],
    suite.x8Rows.map((r, idx) => [
      idx + 1,
      r.param,
      r.label,
      r.unit,
      r.baseValue,
      Number(suite.x8Baseline.uptime.mean.toFixed(4)),
      r.lowValue,
      Number(r.low.uptime.mean.toFixed(4)),
      Number(r.low.uptime.ciLo.toFixed(4)),
      Number(r.low.uptime.ciHi.toFixed(4)),
      Number(r.lowDelta.toFixed(4)),
      r.highValue,
      Number(r.high.uptime.mean.toFixed(4)),
      Number(r.high.uptime.ciLo.toFixed(4)),
      Number(r.high.uptime.ciHi.toFixed(4)),
      Number(r.highDelta.toFixed(4)),
      Number(r.span.toFixed(4)),
    ]),
  );
}

async function main(): Promise<void> {
  const singleThread = process.argv.includes('--single-thread');
  const workersUsed = singleThread ? 1 : Math.max(1, Math.min(cpus().length - 1, 10));
  const t0 = performance.now();

  const x1Specs = buildX1Specs();
  const x2Specs = buildX2Specs();
  const x3LadderSpecs = buildX3LadderSpecs();
  const x3KinSpecs = buildX3KinshipSpecs();
  const x4Specs = buildX4Specs();
  const x5Specs = buildX5Specs();
  const x6Specs = buildX6Specs();
  const x7Specs = buildX7Specs();
  const x8Specs = buildX8Specs();

  const allGroups: { tag: string; specs: ConditionSpec[] }[] = [
    { tag: 'x1', specs: x1Specs },
    { tag: 'x2', specs: x2Specs },
    { tag: 'x3L', specs: x3LadderSpecs },
    { tag: 'x3K', specs: x3KinSpecs },
    { tag: 'x4', specs: x4Specs },
    { tag: 'x5', specs: x5Specs },
    { tag: 'x6', specs: x6Specs },
    { tag: 'x7', specs: x7Specs },
    { tag: 'x8', specs: x8Specs },
  ];

  // Build flat job list across all 8 experiments
  const jobs: RunJob[] = [];
  const keyToSpec = new Map<string, ConditionSpec>();
  for (const grp of allGroups) {
    for (const sp of grp.specs) {
      const fullKey = `${grp.tag}:${sp.id}`;
      keyToSpec.set(fullKey, sp);
      for (let s = 1; s <= SEEDS; s++) {
        jobs.push({
          jobId: jobs.length,
          conditionId: fullKey,
          overrides: sp.overrides,
          seed: s,
          days: DAYS,
          shocks: sp.shocks,
          shockStartDay: sp.shockStartDay,
          shockDays: sp.shockDays,
        });
      }
    }
  }

  console.log(
    `Hearthkeeper v2 — Running X1–X8 (${keyToSpec.size} conditions × ${SEEDS} seeds × ${DAYS} days = ${jobs.length} runs on ${workersUsed} workers)...`,
  );

  const results = await runJobsParallel(jobs, workersUsed);

  // Group results by condition key & enforce strict wood conservation invariant
  const grouped = new Map<string, RunResult[]>();
  let maxWoodErrorKg = 0;
  let maxPileKgAcrossAll = 0;

  for (const r of results) {
    if (r.woodErrorKg > maxWoodErrorKg) maxWoodErrorKg = r.woodErrorKg;
    if (r.maxPileAtBedKg > maxPileKgAcrossAll) maxPileKgAcrossAll = r.maxPileAtBedKg;
    let arr = grouped.get(r.conditionId);
    if (!arr) {
      arr = [];
      grouped.set(r.conditionId, arr);
    }
    arr.push(r);
  }

  if (maxWoodErrorKg >= 1e-4) {
    throw new Error(`Wood conservation invariant violated! maxWoodErrorKg=${maxWoodErrorKg}`);
  }

  const agg = (tag: string, specs: ConditionSpec[]): ConditionSummary[] =>
    specs.map((sp) => aggregateCondition(sp, grouped.get(`${tag}:${sp.id}`) ?? []));

  const x1 = agg('x1', x1Specs);
  const x2 = agg('x2', x2Specs);
  const x3Ladder = agg('x3L', x3LadderSpecs);
  const x3KinRaw = agg('x3K', x3KinSpecs);

  // Pair N=8 kinship checks with N=20 none & kinship from the 20-agent ladder
  const n20None = x3Ladder.find((c) => c.id === 'none')!;
  const n20Kin = x3Ladder.find((c) => c.id === 'kinship')!;
  const x3KinshipSize: ConditionSummary[] = [
    ...x3KinRaw,
    { ...n20None, id: 'n20-none', label: 'N=20 No rules' },
    { ...n20Kin, id: 'n20-kinship', label: 'N=20 Kinship (4 families)' },
  ];

  const x4 = agg('x4', x4Specs);
  const x5 = agg('x5', x5Specs);
  const x6 = agg('x6', x6Specs);
  const x7 = agg('x7', x7Specs);
  const x8All = agg('x8', x8Specs);

  const x8Baseline = x8All.find((c) => c.id === 'x8-baseline')!;
  const x8Rows: SensitivityRow[] = X8_PARAMS.map((p) => {
    const meta = PARAM_DEFS[p.param];
    const low = x8All.find((c) => c.id === `x8-${p.param}-low`)!;
    const high = x8All.find((c) => c.id === `x8-${p.param}-high`)!;
    const lowDelta = low.uptime.mean - x8Baseline.uptime.mean;
    const highDelta = high.uptime.mean - x8Baseline.uptime.mean;
    const lo = Math.min(x8Baseline.uptime.mean, low.uptime.mean, high.uptime.mean);
    const hi = Math.max(x8Baseline.uptime.mean, low.uptime.mean, high.uptime.mean);
    return {
      param: p.param,
      label: p.label,
      unit: meta.unit,
      baseValue: meta.value,
      lowValue: Number((meta.value * 0.5).toPrecision(4)),
      highValue: Number((meta.value * 1.5).toPrecision(4)),
      low,
      high,
      lowDelta,
      highDelta,
      span: hi - lo,
    };
  }).sort((a, b) => b.span - a.span);

  const elapsedSec = (performance.now() - t0) / 1000;

  const suite: ExperimentSuite = {
    seeds: SEEDS,
    days: DAYS,
    totalRuns: jobs.length,
    elapsedSec,
    workersUsed,
    maxWoodErrorKg,
    maxPileKgAcrossAll,
    x1,
    x2,
    x3Ladder,
    x3KinshipSize,
    x4,
    x5,
    x6,
    x7,
    x8Baseline,
    x8Rows,
  };

  const rootDir = process.cwd();
  writeExperimentCsvs(suite, resolve(rootDir, 'results'));
  writeReports(suite, resolve(rootDir, 'report/index.html'), resolve(rootDir, 'RESULTS.md'));

  console.log(`\nCompleted ${jobs.length} runs in ${elapsedSec.toFixed(1)}s (${(elapsedSec * 1000 / jobs.length).toFixed(1)} ms/run wall).`);
  console.log(`  Max wood ledger drift: ${maxWoodErrorKg.toExponential(2)} kg`);
  console.log(`  Max camp pile observed: ${maxPileKgAcrossAll.toFixed(1)} kg`);
  console.log(`  Wrote results/x1.csv .. results/x8.csv`);
  console.log(`  Wrote report/index.html and RESULTS.md\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
