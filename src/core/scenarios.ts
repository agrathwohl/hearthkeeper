import { PARAM_KEYS, type ArchetypeMode, type ConfigOverrides, type ParamKey } from './config';
import type { DayMetrics, Shock, Sim } from './sim';

export interface Scenario {
  id: string;
  name: string;
  description: string;
  overrides: ConfigOverrides;
  shocks?: Shock[];
}

export interface RunSpec {
  version: number;
  name?: string;
  seed: number;
  days?: number;
  config: ConfigOverrides;
  shocks: Shock[];
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'no-rules',
    name: 'No rules (baseline)',
    description: '15 mixed foragers, lottery seats, no social mechanisms. Watch free riding invade.',
    overrides: {},
  },
  {
    id: 'family-band',
    name: 'Family band',
    description: 'One extended kin band (10 agents) with kinship helping active.',
    overrides: { groupSize: 10, singleFamily: true, kinship: true },
  },
  {
    id: 'matchers',
    name: 'Matchers + gossip',
    description: 'Conditional cooperation paired with daytime reputation gossip.',
    overrides: { matching: true, reputation: true },
  },
  {
    id: 'front-row',
    name: 'Front row seats',
    description: '20 agents with seat priority (0.85): haulers earn warm Ring 1 seats.',
    overrides: { groupSize: 20, seatPriority: 0.85, reputation: true },
  },
  {
    id: 'criticism-dark',
    name: 'Criticism, dark nights',
    description: 'Daytime gossip and criticism without firelit evening cooling. Grievance builds uncooled.',
    overrides: { reputation: true, criticism: true, nightCooling: false },
  },
  {
    id: 'criticism-firelit',
    name: 'Criticism, firelit nights',
    description: 'Wiessner day/night split: daytime criticism paired with firelit evening cooling and learning.',
    overrides: { reputation: true, criticism: true, nightCooling: true, nightLearning: true, nightTies: true },
  },
  {
    id: 'rota',
    name: 'Daily rota',
    description: 'Turn-taking schedule assigns exact needed haulers each morning.',
    overrides: { rota: true, reputation: true },
  },
  {
    id: 'fire-keepers',
    name: 'Fire keepers',
    description: 'Pre-400kya band: cannot make fire; losing it requires an exhausting ember-fetch trek.',
    overrides: { reputation: true, criticism: true, nightCooling: true, nightLearning: true, nightTies: true, fireMaking: false },
  },
  {
    id: 'fire-makers',
    name: 'Fire makers',
    description: 'Same social setup as Fire keepers, but can spark a new fire in half an hour.',
    overrides: { reputation: true, criticism: true, nightCooling: true, nightLearning: true, nightTies: true, fireMaking: true },
  },
  {
    id: 'big-camp',
    name: 'Big camp (40 agents)',
    description: '40 agents with no rules: severe Ring 2/3 crowding, rapid bare-ring expansion, rampant free riding.',
    overrides: { groupSize: 40 },
  },
  {
    id: 'thin-woods',
    name: 'Thin woods',
    description: 'Scarce deadwood (300 kg/ha, slow regrowth) makes every haul trip longer and costlier.',
    overrides: { woodStockKgPerHa: 300, woodFallKgPerHaPerYear: 80, seatPriority: 0.8, reputation: true },
  },
  {
    id: 'five-days-rain',
    name: 'Five days of rain',
    description: 'Fire keepers under criticism + firelit nights hit by a 5-day rainstorm on day 200.',
    overrides: { reputation: true, criticism: true, nightCooling: true, nightLearning: true, nightTies: true, fireMaking: false },
    shocks: [{ tick: 200 * 144, type: 'rain', days: 5 }],
  },
];

export function getScenario(id: string): Scenario {
  const found = SCENARIOS.find((s) => s.id === id);
  if (!found) {
    throw new Error(`Unknown scenario "${id}". Available: ${SCENARIOS.map((s) => s.id).join(', ')}`);
  }
  return found;
}

const VALID_PARAM_SET = new Set<string>(PARAM_KEYS);
const VALID_ARCHETYPES = new Set<ArchetypeMode>(['mixed', 'steady', 'free-rider']);

/**
 * Serialize the current simulation's config, seed, and shocks as a portable JSON
 * RunSpec compatible with both the browser viewer and `npm run sim -- --scenario <file>`.
 */
export function serializeRunSpec(sim: Sim, name?: string): string {
  const spec: RunSpec = {
    version: 2,
    ...(name ? { name } : {}),
    seed: sim.seed,
    days: sim.days.length > 0 ? sim.days.length : undefined,
    config: { ...sim.initialConfig },
    shocks: sim.shocks.map((s) => ({ ...s })),
  };
  return JSON.stringify(spec, null, 2);
}

/**
 * Parse a JSON scenario or saved CLI run file into validated `{ overrides, seed, shocks, days, name }`.
 * Accepts both `{ config, shocks, seed }` (viewer export / CLI --out) and `{ overrides, shocks }`.
 */
export function parseRunSpec(json: string): {
  overrides: ConfigOverrides;
  seed: number;
  shocks: Shock[];
  days?: number;
  name?: string;
} {
  const raw = JSON.parse(json) as Record<string, unknown>;
  if (!raw || typeof raw !== 'object') {
    throw new Error('Scenario JSON must be an object');
  }

  const rawCfg = (raw.config ?? raw.overrides ?? {}) as Record<string, unknown>;
  if (typeof rawCfg !== 'object' || rawCfg === null) {
    throw new Error('Scenario config/overrides must be an object');
  }

  const overrides: ConfigOverrides = {};
  for (const [k, v] of Object.entries(rawCfg)) {
    if (k === 'initialArchetype') {
      if (typeof v === 'string' && VALID_ARCHETYPES.has(v as ArchetypeMode)) {
        overrides.initialArchetype = v as ArchetypeMode;
      }
    } else if (k === 'freeTrips' || k === 'zeroFireBenefit') {
      if (typeof v === 'boolean') overrides[k] = v;
    } else if (VALID_PARAM_SET.has(k) && (typeof v === 'number' || typeof v === 'boolean')) {
      (overrides as Record<string, unknown>)[k as ParamKey] = v;
    }
  }

  const seed = typeof raw.seed === 'number' && Number.isFinite(raw.seed) ? Math.floor(raw.seed) : 1;
  const days = typeof raw.days === 'number' && Number.isFinite(raw.days) && raw.days > 0 ? Math.floor(raw.days) : undefined;
  const name = typeof raw.name === 'string' ? raw.name : undefined;

  const shocks: Shock[] = [];
  if (Array.isArray(raw.shocks)) {
    for (const item of raw.shocks) {
      if (!item || typeof item !== 'object') continue;
      const s = item as Record<string, unknown>;
      if (typeof s.tick !== 'number' || !Number.isFinite(s.tick) || typeof s.type !== 'string') continue;
      const tick = Math.max(0, Math.floor(s.tick));
      if (s.type === 'rain' && typeof s.days === 'number') {
        shocks.push({ tick, type: 'rain', days: s.days });
      } else if (s.type === 'cold' && typeof s.days === 'number') {
        shocks.push({
          tick,
          type: 'cold',
          days: s.days,
          ...(typeof s.dropC === 'number' ? { dropC: s.dropC } : {}),
        });
      } else if (s.type === 'illness' && typeof s.days === 'number') {
        shocks.push({
          tick,
          type: 'illness',
          days: s.days,
          ...(typeof s.agentId === 'number' ? { agentId: s.agentId } : {}),
        });
      } else if (s.type === 'douse') {
        shocks.push({ tick, type: 'douse' });
      } else if (s.type === 'removePile') {
        shocks.push({ tick, type: 'removePile' });
      } else if (
        s.type === 'set' &&
        typeof s.key === 'string' &&
        (VALID_PARAM_SET.has(s.key) || s.key === 'freeTrips' || s.key === 'zeroFireBenefit') &&
        (typeof s.value === 'number' || typeof s.value === 'boolean')
      ) {
        shocks.push({ tick, type: 'set', key: s.key as keyof ConfigOverrides, value: s.value });
      }
    }
  }

  return { overrides, seed, shocks, days, name };
}

const DAY_CSV_COLS: (keyof DayMetrics)[] = [
  'day',
  'uptime',
  'eveningLit',
  'pileAtBedKg',
  'deliveredKg',
  'wastedKg',
  'trips',
  'meanTripDistM',
  'gini',
  'shirkerShare',
  'meanBase',
  'meanUrgency',
  'meanWellbeing',
  'haulerWellbeing',
  'freeRiderWellbeing',
  'firesideHoursPerAgent',
  'meanGrievance',
  'criticisms',
  'meanTie',
  'beliefError',
  'fireOuts',
  'emberFetches',
  'relights',
  'injuries',
  'bareRingM',
];

/** Format daily metrics as RFC-4180 CSV for export from the viewer or CLI. */
export function formatDaysCsv(days: DayMetrics[]): string {
  const lines = [DAY_CSV_COLS.join(',')];
  for (let i = 0; i < days.length; i++) {
    const d = days[i];
    lines.push(DAY_CSV_COLS.map((k) => String(d[k])).join(','));
  }
  return `${lines.join('\n')}\n`;
}
