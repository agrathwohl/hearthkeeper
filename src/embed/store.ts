import type {
  MetricFormat,
  ParamSpec,
  ProvenanceInfo,
  ResultLookupHit,
  ResultManifest,
  ResultMetricEntry,
  SimAction,
  SimAdapter,
  SimConstraints,
  SimShock,
  SimSpec,
  SimViewAtmosphere,
} from './types';

// ---------------------------------------------------------------------------
// Metric formatting
// ---------------------------------------------------------------------------

const METRIC_ALIASES: Record<string, string> = {
  uptime_mean: 'uptime',
  uptime_last100_mean: 'uptimeLast100',
  uptime_l100: 'uptimeLast100',
  l100: 'uptimeLast100',
  dark_at_end_rate: 'darkAtEnd',
  dark_at_end: 'darkAtEnd',
  dark_at_end_k: 'darkAtEndK',
  fire_outs_mean: 'fireOuts',
  mean_fire_out_hours: 'meanFireOutHours',
  delivered_kg_per_day: 'deliveredKgPerDay',
  wasted_share: 'wastedShare',
  pile_at_bed_kg: 'pileAtBedKg',
  max_pile_at_bed_kg: 'maxPileAtBedKg',
  mean_trip_dist_m: 'meanTripDistM',
  bare_ring_end_m: 'bareRingEndM',
  gini_mean: 'gini',
  mean_base_end: 'meanBaseEnd',
  wellbeing_mean: 'wellbeing',
  hauler_wellbeing: 'haulerWellbeing',
  free_rider_wellbeing: 'freeRiderWellbeing',
  grievance_last100_mean: 'grievanceLast100',
  grievance_l100: 'grievanceLast100',
  criticisms_per_day: 'criticismsPerDay',
  belief_error: 'beliefError',
  ember_fetches: 'emberFetches',
  delivered_first100: 'deliveredFirst100',
  delivered_last100: 'deliveredLast100',
  expected_need_per_person: 'expectedNeedPerPerson',
  outer_ring: 'outerRing',
  group_size: 'groupSize',
  mean_relatedness: 'meanRelatedness',
  wood_stock_kg_per_ha: 'woodStockKgPerHa',
  wood_fall_kg_per_ha_per_yr: 'woodFallKgPerHaPerYear',
  rain_days: 'rainDays',
  uptime_before_shock: 'uptimeBeforeShock',
  recovery_days_mean: 'recoveryDays',
  recovered_n: 'recoveredN',
  never_recovered_rate: 'neverRecovered',
  never_recovered_k: 'neverRecoveredK',
  criticism_strength: 'criticismStrength',
  base_value: 'baseValue',
  base_uptime: 'baseUptime',
  low_value: 'lowValue',
  low_uptime: 'lowUptime',
  low_delta: 'lowDelta',
  high_value: 'highValue',
  high_uptime: 'highUptime',
  high_delta: 'highDelta',
  uptime_span: 'span',
};

export function inferMetricFormat(metricKey: string): MetricFormat {
  const k = METRIC_ALIASES[metricKey] ?? metricKey;
  if (
    k === 'uptime' ||
    k === 'uptime30' ||
    k === 'uptime100' ||
    k === 'uptimeLast30' ||
    k === 'uptimeLast100' ||
    k === 'eveningLit' ||
    k === 'wastedShare' ||
    k === 'shirkerShare' ||
    k === 'darkAtEnd' ||
    k === 'neverRecovered' ||
    k === 'uptimeBeforeShock' ||
    k === 'baseUptime' ||
    k === 'lowUptime' ||
    k === 'highUptime' ||
    k === 'pileMoisture'
  ) {
    return 'pct';
  }
  if (k === 'lowDelta' || k === 'highDelta' || k === 'span') return 'pp';
  if (k === 'darkAtEndK' || k === 'neverRecoveredK') return 'frac';
  if (
    k === 'day' ||
    k === 'tick' ||
    k === 'groupSize' ||
    k === 'outerRing' ||
    k === 'rainDays' ||
    k === 'recoveredN' ||
    k === 'rank' ||
    k === 'injuries' ||
    k === 'criticisms'
  ) {
    return 'int';
  }
  if (
    k === 'pileKg' ||
    k === 'pileAtBedKg' ||
    k === 'maxPileAtBedKg' ||
    k === 'deliveredKg' ||
    k === 'deliveredKgPerDay' ||
    k === 'deliveredFirst100' ||
    k === 'deliveredLast100' ||
    k === 'firePriceKg'
  ) {
    return 'kg';
  }
  if (k === 'nearestWoodM' || k === 'bareRingM' || k === 'bareRingEndM' || k === 'meanTripDistM') {
    return 'm';
  }
  if (k === 'firePowerKW') return 'kW';
  if (k === 'meanFireOutHours' || k === 'firePriceHours') return 'h';
  if (
    k === 'wellbeing' ||
    k === 'meanWellbeing' ||
    k === 'haulerWellbeing' ||
    k === 'freeRiderWellbeing' ||
    k === 'wellbeingGap' ||
    k === 'gini' ||
    k === 'meanGrievance' ||
    k === 'grievanceLast100' ||
    k === 'meanTie' ||
    k === 'beliefError' ||
    k === 'meanRelatedness' ||
    k === 'meanBase' ||
    k === 'meanBaseEnd'
  ) {
    return '3f';
  }
  if (k === 'criticismStrength') return 'ratio';
  return '1f';
}

function roundFixed(value: number, decimals: number): string {
  const factor = 10 ** decimals;
  const eps = 1e-9 * (value < 0 ? -1 : 1);
  const rounded = Math.round((value + eps) * factor) / factor;
  return (Object.is(rounded, -0) ? 0 : rounded).toFixed(decimals);
}

export function formatMetricValue(
  value: number | boolean | string | undefined,
  fmt: MetricFormat,
  extra?: { k?: number; n?: number },
): string {
  if (value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  if (typeof value === 'string') return value;
  if (!Number.isFinite(value)) return '—';

  switch (fmt) {
    case 'pct':
      return `${roundFixed(value * 100, 1)}%`;
    case 'pp': {
      const sign = value > 0 ? '+' : '';
      return `${sign}${roundFixed(value * 100, 1)} pp`;
    }
    case '1f':
      return roundFixed(value, 1);
    case '2f':
      return roundFixed(value, 2);
    case '3f':
      return roundFixed(value, 3);
    case 'int':
      return String(Math.round(value));
    case 'kg':
      return `${roundFixed(value, 1)} kg`;
    case 'm':
      return `${Math.round(value)} m`;
    case 'kW':
      return `${roundFixed(value, 1)} kW`;
    case 'h':
      return `${roundFixed(value, 1)} h`;
    case 'ratio':
      return `${roundFixed(value, 2)}×`;
    case 'frac': {
      const k = extra?.k ?? Math.round(value);
      const n = extra?.n ?? 30;
      return `${k}/${n}`;
    }
    case 'raw':
    default:
      return String(value);
  }
}

export function formatCiRange(lo: number, hi: number, fmt: MetricFormat): string {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return '';
  if (fmt === 'pct') {
    return `[${roundFixed(lo * 100, 1)}, ${roundFixed(hi * 100, 1)}%]`;
  }
  if (fmt === '3f') return `[${roundFixed(lo, 3)}, ${roundFixed(hi, 3)}]`;
  if (fmt === '2f') return `[${roundFixed(lo, 2)}, ${roundFixed(hi, 2)}]`;
  if (fmt === '1f' || fmt === 'kg' || fmt === 'h' || fmt === 'kW') {
    return `[${roundFixed(lo, 1)}, ${roundFixed(hi, 1)}]`;
  }
  if (fmt === 'int' || fmt === 'm') return `[${Math.round(lo)}, ${Math.round(hi)}]`;
  return `[${roundFixed(lo, 2)}, ${roundFixed(hi, 2)}]`;
}

// ---------------------------------------------------------------------------
// ResultManifest lookup
// ---------------------------------------------------------------------------

export function lookupResult(
  exp: string,
  rowQuery: string,
  metricQuery: string,
  manifest?: ResultManifest,
): ResultLookupHit | null {
  const m = manifest ?? simStore.getManifest();
  if (!m) return null;

  const expKey = exp.trim().toLowerCase();
  const experiment = m.experiments[expKey];
  if (!experiment) return null;

  const q = rowQuery.trim();
  const qLower = q.toLowerCase();
  const row =
    experiment.rows.find((r) => r.id === q) ??
    experiment.rows.find((r) => r.id.toLowerCase() === qLower) ??
    experiment.rows.find((r) => r.label === q) ??
    experiment.rows.find((r) => r.label.toLowerCase() === qLower);
  if (!row) return null;

  const canonicalMetric = METRIC_ALIASES[metricQuery.trim()] ?? metricQuery.trim();
  const raw = row.metrics[canonicalMetric] ?? row.metrics[metricQuery.trim()];
  if (!raw) return null;

  const hasCi = raw.ciLow !== undefined && raw.ciHigh !== undefined;
  const entry: ResultMetricEntry = {
    value: raw.value,
    ciLow: raw.ciLow ?? raw.value,
    ciHigh: raw.ciHigh ?? raw.value,
    hasCi,
    ciType: raw.ciType ?? 't',
    seeds: row.seeds,
    days: row.days,
    label: row.label,
    expTitle: experiment.title,
    ...(raw.k !== undefined ? { k: raw.k } : {}),
    ...(raw.n !== undefined ? { n: raw.n } : {}),
  };

  return {
    exp: experiment.id,
    expTitle: experiment.title,
    sourceCsv: experiment.sourceCsv,
    rowId: row.id,
    rowLabel: row.label,
    metricKey: canonicalMetric,
    entry,
    row,
  };
}

// ---------------------------------------------------------------------------
// Compact base64url SimSpec URL-hash codec (browser + Node safe, zero deps)
// ---------------------------------------------------------------------------

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const B64_LOOKUP = (() => {
  const arr = new Int16Array(128).fill(-1);
  for (let i = 0; i < B64_CHARS.length; i++) {
    arr[B64_CHARS.charCodeAt(i)] = i;
  }
  arr['+'.charCodeAt(0)] = 62;
  arr['/'.charCodeAt(0)] = 63;
  return arr;
})();

function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < len;
    const has2 = i + 2 < len;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;

    out += B64_CHARS[b0 >> 2];
    out += B64_CHARS[((b0 & 3) << 4) | (b1 >> 4)];
    if (has1) out += B64_CHARS[((b1 & 15) << 2) | (b2 >> 6)];
    if (has2) out += B64_CHARS[b2 & 63];
  }
  return out;
}

function base64UrlToBytes(str: string): Uint8Array | null {
  const clean = str.trim().replace(/=+$/, '');
  if (clean.length === 0) return null;
  const mod = clean.length % 4;
  if (mod === 1) return null;

  const outLen = Math.floor((clean.length * 3) / 4);
  const out = new Uint8Array(outLen);
  let oi = 0;

  for (let i = 0; i < clean.length; i += 4) {
    const c0 = clean.charCodeAt(i);
    const c1 = clean.charCodeAt(i + 1);
    const has2 = i + 2 < clean.length;
    const has3 = i + 3 < clean.length;
    const c2 = has2 ? clean.charCodeAt(i + 2) : 65;
    const c3 = has3 ? clean.charCodeAt(i + 3) : 65;

    if (c0 >= 128 || c1 >= 128 || c2 >= 128 || c3 >= 128) return null;
    const v0 = B64_LOOKUP[c0];
    const v1 = B64_LOOKUP[c1];
    const v2 = has2 ? B64_LOOKUP[c2] : 0;
    const v3 = has3 ? B64_LOOKUP[c3] : 0;
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) return null;

    out[oi++] = (v0 << 2) | (v1 >> 4);
    if (has2 && oi < outLen) out[oi++] = ((v1 & 15) << 4) | (v2 >> 2);
    if (has3 && oi < outLen) out[oi++] = ((v2 & 3) << 6) | v3;
  }

  return out;
}

function compactSpec(spec: SimSpec): Record<string, unknown> {
  const out: Record<string, unknown> = {
    model: spec.model,
    version: spec.version,
    seed: Math.floor(spec.seed),
  };
  if (spec.scenario) out.scenario = spec.scenario;
  if (spec.name) out.name = spec.name;
  if (spec.days !== undefined && Number.isFinite(spec.days) && spec.days > 0) {
    out.days = Math.floor(spec.days);
  }
  if (spec.config && Object.keys(spec.config).length > 0) {
    out.config = spec.config;
  }
  if (spec.shocks && spec.shocks.length > 0) {
    out.shocks = spec.shocks;
  }
  if (spec.constraints) {
    const c: SimConstraints = {};
    if (spec.constraints.allow !== undefined) c.allow = [...spec.constraints.allow];
    if (spec.constraints.bounds !== undefined) c.bounds = { ...spec.constraints.bounds };
    if (spec.constraints.maxDays !== undefined) c.maxDays = spec.constraints.maxDays;
    if (Object.keys(c).length > 0) out.constraints = c;
  }
  return out;
}

export function encodeSimSpec(spec: SimSpec): string {
  const json = JSON.stringify(compactSpec(spec));
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function encodeSimSpecHash(spec: SimSpec): string {
  return `#spec=${encodeSimSpec(spec)}`;
}

export function decodeSimSpecHash(input: string): SimSpec | null {
  if (!input || typeof input !== 'string') return null;
  let token = input.trim();

  // Extract from full URL, hash fragment, or query string
  const hashIdx = token.indexOf('#');
  if (hashIdx >= 0) {
    token = token.slice(hashIdx + 1);
  }
  if (token.includes('spec=')) {
    const params = new URLSearchParams(token.startsWith('?') ? token.slice(1) : token);
    const extracted = params.get('spec');
    if (!extracted) return null;
    token = extracted;
  }

  const bytes = base64UrlToBytes(token);
  if (!bytes) return null;

  try {
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;

    const model = typeof parsed.model === 'string' && parsed.model.length > 0 ? parsed.model : 'hearthkeeper';
    const version = typeof parsed.version === 'number' && Number.isFinite(parsed.version) ? parsed.version : 2;
    const seed = typeof parsed.seed === 'number' && Number.isFinite(parsed.seed) ? Math.floor(parsed.seed) : 1;
    const config =
      parsed.config && typeof parsed.config === 'object' && !Array.isArray(parsed.config)
        ? (parsed.config as Record<string, unknown>)
        : {};
    const shocks: SimShock[] = Array.isArray(parsed.shocks)
      ? parsed.shocks.filter(
          (s): s is SimShock =>
            Boolean(s) &&
            typeof s === 'object' &&
            typeof (s as Record<string, unknown>).tick === 'number' &&
            typeof (s as Record<string, unknown>).type === 'string',
        )
      : [];

    const spec: SimSpec = {
      model,
      version,
      seed,
      config,
      shocks,
    };
    if (typeof parsed.scenario === 'string' && parsed.scenario.length > 0) spec.scenario = parsed.scenario;
    if (typeof parsed.name === 'string' && parsed.name.length > 0) spec.name = parsed.name;
    if (typeof parsed.days === 'number' && Number.isFinite(parsed.days) && parsed.days > 0) {
      spec.days = Math.floor(parsed.days);
    }
    if (parsed.constraints && typeof parsed.constraints === 'object') {
      const rawC = parsed.constraints as Record<string, unknown>;
      const constraints: SimConstraints = {};
      if (Array.isArray(rawC.allow)) {
        constraints.allow = rawC.allow.filter((k): k is string => typeof k === 'string');
      }
      if (rawC.bounds && typeof rawC.bounds === 'object') {
        const bounds: Record<string, [number, number]> = {};
        for (const [k, v] of Object.entries(rawC.bounds as Record<string, unknown>)) {
          if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'number' && typeof v[1] === 'number') {
            bounds[k] = [Math.min(v[0], v[1]), Math.max(v[0], v[1])];
          }
        }
        if (Object.keys(bounds).length > 0) constraints.bounds = bounds;
      }
      if (typeof rawC.maxDays === 'number' && Number.isFinite(rawC.maxDays) && rawC.maxDays > 0) {
        constraints.maxDays = Math.floor(rawC.maxDays);
      }
      if (Object.keys(constraints).length > 0) spec.constraints = constraints;
    }

    return spec;
  } catch {
    return null;
  }
}

export function buildSandboxUrl(spec: SimSpec, sandboxPath = 'index.html'): string {
  return `${sandboxPath}${encodeSimSpecHash(spec)}`;
}

// ---------------------------------------------------------------------------
// Attribute parsers for HTML declarative authoring
// ---------------------------------------------------------------------------

export function parseAllowAttr(attr: string | null): string[] | undefined {
  if (attr === null) return undefined;
  const trimmed = attr.trim();
  if (trimmed === '*') return undefined;
  if (trimmed.length === 0) return [];
  return trimmed
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseBoundsAttr(attr: string | null): Record<string, [number, number]> | undefined {
  if (!attr || !attr.trim()) return undefined;
  const trimmed = attr.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const out: Record<string, [number, number]> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'number' && typeof v[1] === 'number') {
          out[k] = [Math.min(v[0], v[1]), Math.max(v[0], v[1])];
        }
      }
      return Object.keys(out).length > 0 ? out : undefined;
    } catch {
      return undefined;
    }
  }
  // Shorthand: "seatPriority:0..1, woodStockKgPerHa:100..3000"
  const out: Record<string, [number, number]> = {};
  for (const part of trimmed.split(',')) {
    const m = part.trim().match(/^([A-Za-z_][A-Za-z0-9_]*)\s*[:=]\s*(-?\d*\.?\d+)\s*(?:\.\.|:|-)\s*(-?\d*\.?\d+)$/);
    if (m) {
      const lo = Number(m[2]);
      const hi = Number(m[3]);
      if (Number.isFinite(lo) && Number.isFinite(hi)) {
        out[m[1]] = [Math.min(lo, hi), Math.max(lo, hi)];
      }
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export type AutorunSpec =
  | { mode: 'day'; targetDay: number }
  | { mode: 'instant'; targetDay: number }
  | { mode: 'play' }
  | null;

export function parseAutorunAttr(attr: string | null): AutorunSpec {
  if (attr === null) return null;
  const s = attr.trim().toLowerCase();
  if (s === 'false' || s === '0' || s === 'off' || s === 'none') return null;
  if (s === '' || s === 'true' || s === 'play') return { mode: 'play' };
  const instantMatch = s.match(/^instant:(\d+)$/);
  if (instantMatch) return { mode: 'instant', targetDay: Math.max(1, Number(instantMatch[1])) };
  const dayMatch = s.match(/^(?:day:)?(\d+)$/);
  if (dayMatch) return { mode: 'day', targetDay: Math.max(1, Number(dayMatch[1])) };
  return null;
}

export function parseSpeedAttr(attr: string | null, ticksPerDay: number): number {
  if (!attr || !attr.trim()) return 72; // 0.5 days/sec default
  const s = attr.trim().toLowerCase();
  if (s.endsWith('d')) {
    const d = Number(s.slice(0, -1));
    if (Number.isFinite(d) && d > 0) return Math.max(1, d * ticksPerDay);
  }
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : 72;
}

// ---------------------------------------------------------------------------
// SimInstance — reactive runtime wrapper around one simulation state
// ---------------------------------------------------------------------------

export type SimListener = (instance: SimInstance) => void;

export interface ParamUpdateResult {
  applied: boolean;
  value?: number | boolean;
  reason?: 'disallowed' | 'unknown' | 'invalid-type';
}

export class SimInstance<
  TState = unknown,
  TConfig extends Record<string, unknown> = Record<string, unknown>,
  TMetrics extends Record<string, number | boolean | string> = Record<string, number | boolean | string>,
> {
  readonly id: string;
  readonly adapter: SimAdapter<TState, TConfig, TMetrics>;
  spec: SimSpec<TConfig>;
  readonly initialSpec: SimSpec<TConfig>;
  state: TState;

  playing = false;
  ticksPerSec = 72;
  targetDay: number | null = null;
  maxDays: number;
  pairedGroup: PairedGroup | null = null;

  private listeners = new Set<SimListener>();
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private tickCarry = 0;
  private lastNotifyMs = 0;
  private fastMode = false;

  constructor(
    id: string,
    adapter: SimAdapter<TState, TConfig, TMetrics>,
    spec: SimSpec<TConfig>,
    opts?: { speed?: number; autorun?: AutorunSpec },
  ) {
    this.id = id;
    this.adapter = adapter;
    this.spec = this.cloneSpec(spec);
    this.initialSpec = this.cloneSpec(spec);
    this.maxDays = spec.constraints?.maxDays ?? 730;
    this.ticksPerSec = opts?.speed ?? 72;
    this.state = adapter.create(this.spec);

    if (opts?.autorun) {
      this.applyAutorun(opts.autorun);
    }
  }

  private cloneSpec(spec: SimSpec<TConfig>): SimSpec<TConfig> {
    return {
      model: spec.model,
      version: spec.version,
      ...(spec.scenario ? { scenario: spec.scenario } : {}),
      ...(spec.name ? { name: spec.name } : {}),
      seed: spec.seed,
      ...(spec.days !== undefined ? { days: spec.days } : {}),
      config: { ...spec.config },
      shocks: spec.shocks.map((s) => ({ ...s })),
      ...(spec.constraints
        ? {
            constraints: {
              ...(spec.constraints.allow !== undefined ? { allow: [...spec.constraints.allow] } : {}),
              ...(spec.constraints.bounds !== undefined ? { bounds: { ...spec.constraints.bounds } } : {}),
              ...(spec.constraints.maxDays !== undefined ? { maxDays: spec.constraints.maxDays } : {}),
            },
          }
        : {}),
    };
  }

  private applyAutorun(autorun: NonNullable<AutorunSpec>): void {
    if (autorun.mode === 'instant') {
      this.runToDaySync(Math.min(autorun.targetDay, this.maxDays));
      return;
    }
    if (autorun.mode === 'day') {
      const target = Math.min(autorun.targetDay, this.maxDays);
      // Pre-step a few days immediately so Day 0 readouts are immediately meaningful on first paint
      const warmDays = Math.min(5, target);
      if (warmDays > 0) this.stepDays(warmDays, true);
      if (target > warmDays) {
        if (typeof requestAnimationFrame === 'function') {
          this.runFastToDay(target);
        } else {
          this.runToDaySync(target);
        }
      }
      return;
    }
    if (autorun.mode === 'play') {
      this.play();
    }
  }

  subscribe(listener: SimListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  unsubscribe(listener: SimListener): void {
    this.listeners.delete(listener);
  }

  notify(force = false): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!force && now - this.lastNotifyMs < 33) return;
    this.lastNotifyMs = now;
    for (const fn of this.listeners) {
      fn(this);
    }
  }

  getTick(): number {
    return this.adapter.getTick(this.state);
  }

  getDay(): number {
    return this.adapter.getDay(this.state);
  }

  /** 1-indexed calendar day matching core formatTickTime() canvas overlays. */
  getClockDay(): number {
    return Math.floor(this.getTick() / this.adapter.ticksPerDay) + 1;
  }

  getTimeString(): string {
    return this.adapter.getTimeString(this.state);
  }

  getConfig(): TConfig {
    return this.adapter.getConfig(this.state);
  }

  getMetrics(): TMetrics {
    return this.adapter.getMetrics(this.state);
  }

  getAtmosphere(): SimViewAtmosphere {
    return this.adapter.getAtmosphere(this.state);
  }

  getHash(): string {
    return this.adapter.getHash(this.state);
  }

  getLiveSpec(): SimSpec<TConfig> {
    const initialCfg = this.adapter.getInitialConfig(this.state);
    const shocks = this.adapter.getShocks(this.state);
    const day = this.getDay();

    // Emit only delta overrides relative to adapter defaults + scenario baseline
    const baseline: Record<string, unknown> = { initialArchetype: 'mixed' };
    for (const [k, p] of Object.entries(this.adapter.params)) {
      baseline[k] = p.defaultValue;
    }
    if (this.spec.scenario) {
      const sc = this.adapter.scenarios[this.spec.scenario];
      if (sc?.config) Object.assign(baseline, sc.config);
    }
    const deltaConfig: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(initialCfg)) {
      if (v !== baseline[k]) {
        deltaConfig[k] = v;
      }
    }

    return {
      model: this.adapter.id,
      version: this.adapter.version,
      ...(this.spec.scenario ? { scenario: this.spec.scenario } : {}),
      ...(this.spec.name ? { name: this.spec.name } : {}),
      seed: this.adapter.getSeed(this.state),
      ...(day > 0 ? { days: day } : this.spec.days ? { days: this.spec.days } : {}),
      config: deltaConfig as Partial<TConfig>,
      shocks: shocks.map((s) => ({ ...s })),
      ...(this.spec.constraints ? { constraints: this.spec.constraints } : {}),
    };
  }

  getProvenance(): ProvenanceInfo {
    const liveSpec = this.getLiveSpec();
    const day = this.getDay();
    return {
      kind: 'live',
      model: this.adapter.name,
      version: this.adapter.version,
      scenario: this.spec.scenario,
      day,
      tick: this.getTick(),
      time: this.getTimeString(),
      seed: liveSpec.seed,
      hash: this.getHash(),
      cliCommand: this.adapter.formatCliCommand(liveSpec, Math.max(1, day)),
    };
  }

  // ---- Constraint enforcement ----

  isParamAllowed(key: string): boolean {
    const allow = this.spec.constraints?.allow;
    if (allow === undefined) return true;
    return allow.includes(key);
  }

  getParamSpec(key: string): ParamSpec | undefined {
    return this.adapter.params[key];
  }

  getParamBounds(key: string): [number, number] | undefined {
    const p = this.adapter.params[key];
    const cBounds = this.spec.constraints?.bounds?.[key];
    const pMin = p?.min;
    const pMax = p?.max;

    if (cBounds && pMin !== undefined && pMax !== undefined) {
      const lo = Math.max(cBounds[0], pMin);
      const hi = Math.min(cBounds[1], pMax);
      return lo <= hi ? [lo, hi] : [cBounds[0], cBounds[1]];
    }
    if (cBounds) return [cBounds[0], cBounds[1]];
    if (pMin !== undefined && pMax !== undefined) return [pMin, pMax];
    return undefined;
  }

  setParam(
    key: string,
    rawValue: number | boolean,
    opts?: { replay?: boolean; silent?: boolean },
  ): ParamUpdateResult {
    if (!this.isParamAllowed(key)) {
      return { applied: false, reason: 'disallowed' };
    }
    const param = this.adapter.params[key];
    if (!param) {
      return { applied: false, reason: 'unknown' };
    }

    if (param.type === 'boolean') {
      if (typeof rawValue !== 'boolean') {
        return { applied: false, reason: 'invalid-type' };
      }
      if (param.structural || opts?.replay || this.getTick() === 0) {
        this.rebuildWithConfigOverride(key, rawValue, opts?.replay ?? Boolean(param.structural));
      } else {
        this.adapter.applyParam(this.state, key, rawValue);
      }
      if (!opts?.silent) this.notify(true);
      return { applied: true, value: rawValue };
    }

    if (typeof rawValue !== 'number' || !Number.isFinite(rawValue)) {
      return { applied: false, reason: 'invalid-type' };
    }

    let val = rawValue;
    const bounds = this.getParamBounds(key);
    if (bounds) {
      val = Math.min(bounds[1], Math.max(bounds[0], val));
    }

    if (param.structural || opts?.replay || this.getTick() === 0) {
      this.rebuildWithConfigOverride(key, val, opts?.replay ?? Boolean(param.structural));
    } else {
      this.adapter.applyParam(this.state, key, val);
    }

    if (!opts?.silent) this.notify(true);
    return { applied: true, value: val };
  }

  /** Carry forward any live non-structural overrides changed via mid-run 'set' shocks before rebuilding. */
  private collectCurrentConfigWithLiveChanges(): Record<string, unknown> {
    const merged: Record<string, unknown> = { ...this.spec.config };
    const initialCfg = this.adapter.getInitialConfig(this.state) as Record<string, unknown>;
    const liveCfg = this.adapter.getConfig(this.state) as Record<string, unknown>;
    for (const [k, v] of Object.entries(liveCfg)) {
      if (v !== initialCfg[k]) {
        merged[k] = v;
      }
    }
    return merged;
  }

  private rebuildWithConfigOverride(key: string, value: number | boolean, preserveDay: boolean): void {
    const prevTick = preserveDay ? this.getTick() : 0;
    const nextConfig = this.collectCurrentConfigWithLiveChanges();
    nextConfig[key] = value;
    this.spec = {
      ...this.spec,
      config: nextConfig as Partial<TConfig>,
    };
    this.state = this.adapter.create(this.spec);
    if (preserveDay && prevTick > 0) {
      const maxTick = this.maxDays * this.adapter.ticksPerDay;
      const targetTick = Math.min(prevTick, maxTick);
      for (let t = 0; t < targetTick; t++) {
        this.adapter.stepTick(this.state);
      }
    }
  }

  applyAction(action: SimAction, opts?: { bypassConstraints?: boolean; replay?: boolean }): boolean {
    if (action.type === 'reset') {
      this.reset();
      return true;
    }
    if (action.type === 'play') {
      this.play();
      return true;
    }
    if (action.type === 'pause') {
      this.pause();
      return true;
    }
    if (action.type === 'step') {
      this.stepDays(action.days ?? 1);
      return true;
    }
    if (action.type === 'run-to') {
      const target = action.targetDay ?? action.days ?? this.getDay() + 60;
      this.runFastToDay(Math.min(target, this.maxDays));
      return true;
    }
    if (action.type === 'scenario' && action.scenario) {
      const sc = this.adapter.scenarios[action.scenario];
      if (!sc) return false;
      this.pause();
      this.spec = {
        ...this.spec,
        scenario: sc.id,
        name: sc.name,
        config: { ...sc.config },
        shocks: (sc.shocks ?? []).map((s) => ({ ...s })),
      };
      this.state = this.adapter.create(this.spec);
      this.notify(true);
      return true;
    }
    if (action.type === 'set') {
      if (action.overrides) {
        let anyApplied = false;
        const prevTick = this.getTick();
        const prevDay = this.getDay();
        const needsRebuild =
          Boolean(opts?.replay) ||
          prevDay === 0 ||
          Object.keys(action.overrides).some((k) => this.adapter.params[k]?.structural);
        if (needsRebuild) {
          const nextConfig = this.collectCurrentConfigWithLiveChanges();
          for (const [k, rawV] of Object.entries(action.overrides)) {
            if (!opts?.bypassConstraints && !this.isParamAllowed(k)) continue;
            const p = this.adapter.params[k];
            if (!p) continue;
            if (p.type === 'boolean' && typeof rawV === 'boolean') {
              nextConfig[k] = rawV;
              anyApplied = true;
            } else if (p.type === 'number' && typeof rawV === 'number') {
              const b = this.getParamBounds(k);
              nextConfig[k] = b ? Math.min(b[1], Math.max(b[0], rawV)) : rawV;
              anyApplied = true;
            }
          }
          if (anyApplied) {
            this.spec = { ...this.spec, config: nextConfig as Partial<TConfig> };
            this.state = this.adapter.create(this.spec);
            if (prevTick > 0) {
              const targetTick = Math.min(prevTick, this.maxTick());
              for (let t = 0; t < targetTick; t++) {
                this.adapter.stepTick(this.state);
              }
            }
            this.notify(true);
          }
          return anyApplied;
        }
        for (const [k, rawV] of Object.entries(action.overrides)) {
          if (typeof rawV === 'number' || typeof rawV === 'boolean') {
            const res = this.setParam(k, rawV, { silent: true });
            if (res.applied) anyApplied = true;
          }
        }
        if (anyApplied) this.notify(true);
        return anyApplied;
      }
      if (action.key && (typeof action.value === 'number' || typeof action.value === 'boolean')) {
        return this.setParam(action.key, action.value, { replay: opts?.replay }).applied;
      }
      return false;
    }

    this.adapter.applyAction(this.state, action);
    this.notify(true);
    return true;
  }

  // ---- Stepping & playback ----

  maxTick(): number {
    return this.maxDays * this.adapter.ticksPerDay;
  }

  isAtMaxDay(): boolean {
    return this.getTick() >= this.maxTick();
  }

  stepTicks(n: number, silent = false): number {
    const remaining = Math.max(0, this.maxTick() - this.getTick());
    const count = Math.min(Math.max(0, Math.floor(n)), remaining);
    for (let i = 0; i < count; i++) {
      this.adapter.stepTick(this.state);
    }
    if (this.isAtMaxDay()) {
      this.playing = false;
      this.fastMode = false;
      this.stopLoop();
    }
    if (!silent) this.notify(true);
    return count;
  }

  stepDays(days: number, silent = false): number {
    return this.stepTicks(Math.round(days * this.adapter.ticksPerDay), silent);
  }

  runToDaySync(targetDay: number, silent = false): void {
    const capped = Math.min(targetDay, this.maxDays);
    const targetTick = Math.floor(capped * this.adapter.ticksPerDay);
    const delta = targetTick - this.getTick();
    if (delta > 0) this.stepTicks(delta, silent);
    else if (!silent) this.notify(true);
  }

  runFastToDay(targetDay: number): void {
    const capped = Math.min(targetDay, this.maxDays);
    if (this.getDay() >= capped) {
      this.notify(true);
      return;
    }
    if (typeof requestAnimationFrame !== 'function') {
      this.runToDaySync(capped);
      return;
    }
    this.targetDay = capped;
    this.fastMode = true;
    this.playing = true;
    this.startLoop();
    this.notify(true);
  }

  setSpeed(ticksPerSec: number): void {
    this.ticksPerSec = Math.max(1, Math.min(2880, ticksPerSec));
    this.notify(true);
  }

  setSeed(seed: number): void {
    this.pause();
    const s = Math.floor(seed);
    this.spec = { ...this.spec, seed: s };
    this.state = this.adapter.create(this.spec);
    this.notify(true);
  }

  play(): void {
    if (this.pairedGroup) {
      this.pairedGroup.play();
      return;
    }
    if (this.isAtMaxDay()) {
      this.reset();
    }
    this.fastMode = false;
    this.targetDay = null;
    if (this.playing) return;
    this.playing = true;
    this.startLoop();
    this.notify(true);
  }

  pause(): void {
    if (this.pairedGroup) {
      this.pairedGroup.pause();
      return;
    }
    if (!this.playing && !this.fastMode) return;
    this.playing = false;
    this.fastMode = false;
    this.targetDay = null;
    this.stopLoop();
    this.notify(true);
  }

  togglePlay(): void {
    if (this.playing) this.pause();
    else this.play();
  }

  reset(restoreInitialSpec = false): void {
    this.playing = false;
    this.fastMode = false;
    this.targetDay = null;
    this.stopLoop();
    if (restoreInitialSpec) {
      this.spec = this.cloneSpec(this.initialSpec);
    }
    this.state = this.adapter.create(this.spec);
    this.notify(true);
  }

  dispose(): void {
    this.stopLoop();
    this.playing = false;
    this.listeners.clear();
  }

  /** Internal helper called by PairedGroup to disable independent RAF loop. */
  _stopOwnLoop(): void {
    this.stopLoop();
    this.playing = false;
    this.fastMode = false;
    this.targetDay = null;
  }

  private startLoop(): void {
    if (this.rafId !== null || typeof requestAnimationFrame !== 'function') return;
    this.lastFrameMs = performance.now();
    this.tickCarry = 0;

    const frame = (now: number) => {
      if (!this.playing) {
        this.rafId = null;
        return;
      }
      const dtSec = Math.min(0.1, Math.max(0, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;

      let ticksToStep: number;
      if (this.fastMode && this.targetDay !== null) {
        // Fast smooth catch-up (~8 days per frame so Day 120 finishes in ~250ms)
        const targetTick = Math.min(this.targetDay, this.maxDays) * this.adapter.ticksPerDay;
        const remaining = targetTick - this.getTick();
        if (remaining <= 0) {
          this.playing = false;
          this.fastMode = false;
          this.targetDay = null;
          this.rafId = null;
          this.notify(true);
          return;
        }
        ticksToStep = Math.min(remaining, this.adapter.ticksPerDay * 8);
      } else {
        this.tickCarry += dtSec * this.ticksPerSec;
        ticksToStep = Math.min(Math.floor(this.tickCarry), this.adapter.ticksPerDay * 4);
        this.tickCarry -= ticksToStep;
      }

      if (ticksToStep > 0) {
        this.stepTicks(ticksToStep, true);
      }

      if (this.targetDay !== null && this.getDay() >= this.targetDay) {
        this.playing = false;
        this.fastMode = false;
        this.targetDay = null;
        this.rafId = null;
        this.notify(true);
        return;
      }

      if (this.isAtMaxDay()) {
        this.playing = false;
        this.fastMode = false;
        this.rafId = null;
        this.notify(true);
        return;
      }

      this.notify(false);
      this.rafId = requestAnimationFrame(frame);
    };

    this.rafId = requestAnimationFrame(frame);
  }

  private stopLoop(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
    }
    this.rafId = null;
  }
}

// ---------------------------------------------------------------------------
// PairedGroup — synchronized A/B clock, shared seed, shared shock dispatch
// ---------------------------------------------------------------------------

export class PairedGroup {
  readonly id: string;
  readonly left: SimInstance;
  readonly right: SimInstance;
  playing = false;
  ticksPerSec = 72;
  targetDay: number | null = null;

  private fastMode = false;
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private tickCarry = 0;
  private pendingAutorunTarget: number | null = null;
  private pendingPlay = false;
  private listeners = new Set<(group: PairedGroup) => void>();

  constructor(id: string, left: SimInstance, right: SimInstance, opts?: { syncSeed?: boolean }) {
    this.id = id;
    this.left = left;
    this.right = right;
    this.ticksPerSec = left.ticksPerSec;

    const pendingTarget = left.targetDay ?? right.targetDay;
    const wasPlaying = left.playing || right.playing;

    left._stopOwnLoop();
    right._stopOwnLoop();
    left.pairedGroup = this;
    right.pairedGroup = this;

    // Enforce identical seed on pair creation (default true)
    if (opts?.syncSeed !== false && right.spec.seed !== left.spec.seed) {
      right.spec = { ...right.spec, seed: left.spec.seed };
      right.state = right.adapter.create(right.spec);
    }

    // Align ticks if one was pre-advanced differently
    const lTick = left.getTick();
    const rTick = right.getTick();
    if (lTick > rTick) {
      right.stepTicks(lTick - rTick, true);
    } else if (rTick > lTick) {
      left.stepTicks(rTick - lTick, true);
    }

    // Defer starting playback/notifications until after the pair is registered in SimStore
    if (pendingTarget !== null && this.left.getDay() < pendingTarget) {
      this.pendingAutorunTarget = pendingTarget;
    } else if (wasPlaying && pendingTarget === null) {
      this.pendingPlay = true;
    }
  }

  /** Start any inherited autorun/play state after SimStore has registered this pair. */
  resumePending(): void {
    const target = this.pendingAutorunTarget;
    const shouldPlay = this.pendingPlay;
    this.pendingAutorunTarget = null;
    this.pendingPlay = false;

    if (target !== null && this.left.getDay() < target) {
      this.runFastToDay(target);
    } else if (shouldPlay) {
      this.play();
    }
  }

  subscribe(fn: (group: PairedGroup) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private notifyAll(force = false): void {
    this.left.notify(force);
    this.right.notify(force);
    for (const fn of this.listeners) fn(this);
  }

  stepTicks(n: number): number {
    const lRem = Math.max(0, this.left.maxTick() - this.left.getTick());
    const rRem = Math.max(0, this.right.maxTick() - this.right.getTick());
    const count = Math.min(Math.max(0, Math.floor(n)), lRem, rRem);
    if (count > 0) {
      this.left.stepTicks(count, true);
      this.right.stepTicks(count, true);
    }
    if (this.left.isAtMaxDay() || this.right.isAtMaxDay()) {
      this.pause();
    } else {
      this.notifyAll(true);
    }
    return count;
  }

  stepDays(days: number): number {
    const tpd = this.left.adapter.ticksPerDay;
    return this.stepTicks(Math.round(days * tpd));
  }

  dispatchAction(action: SimAction): void {
    this.left.applyAction(action);
    this.right.applyAction(action);
    this.notifyAll(true);
  }

  setSpeed(tps: number): void {
    this.ticksPerSec = Math.max(1, Math.min(2880, tps));
    this.left.ticksPerSec = this.ticksPerSec;
    this.right.ticksPerSec = this.ticksPerSec;
    this.notifyAll(true);
  }

  reset(): void {
    this.pause();
    this.left.reset();
    this.right.spec = { ...this.right.spec, seed: this.left.spec.seed };
    this.right.reset();
    this.notifyAll(true);
  }

  runFastToDay(targetDay: number): void {
    const capped = Math.min(targetDay, this.left.maxDays, this.right.maxDays);
    if (this.left.getDay() >= capped) {
      this.notifyAll(true);
      return;
    }
    if (typeof requestAnimationFrame !== 'function') {
      const targetTick = Math.floor(capped * this.left.adapter.ticksPerDay);
      this.stepTicks(targetTick - this.left.getTick());
      return;
    }
    this.targetDay = capped;
    this.fastMode = true;
    this.playing = true;
    this.left.playing = true;
    this.right.playing = true;
    this.startLoop();
    this.notifyAll(true);
  }

  play(): void {
    if (this.left.isAtMaxDay() || this.right.isAtMaxDay()) {
      this.reset();
    }
    this.fastMode = false;
    this.targetDay = null;
    if (this.playing) return;
    this.playing = true;
    this.left.playing = true;
    this.right.playing = true;
    this.startLoop();
    this.notifyAll(true);
  }

  pause(): void {
    this.playing = false;
    this.fastMode = false;
    this.targetDay = null;
    this.left.playing = false;
    this.right.playing = false;
    this.stopLoop();
    this.notifyAll(true);
  }

  togglePlay(): void {
    if (this.playing) this.pause();
    else this.play();
  }

  dispose(): void {
    this.stopLoop();
    this.playing = false;
    this.fastMode = false;
    this.targetDay = null;
    if (this.left.pairedGroup === this) this.left.pairedGroup = null;
    if (this.right.pairedGroup === this) this.right.pairedGroup = null;
    this.listeners.clear();
  }

  private startLoop(): void {
    if (this.rafId !== null || typeof requestAnimationFrame !== 'function') return;
    this.lastFrameMs = performance.now();
    this.tickCarry = 0;

    const frame = (now: number) => {
      if (!this.playing) {
        this.rafId = null;
        return;
      }
      const dtSec = Math.min(0.1, Math.max(0, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;

      const tpd = this.left.adapter.ticksPerDay;
      let ticksToStep: number;
      if (this.fastMode && this.targetDay !== null) {
        const targetTick = Math.min(this.targetDay, this.left.maxDays, this.right.maxDays) * tpd;
        const remaining = targetTick - this.left.getTick();
        if (remaining <= 0) {
          this.pause();
          return;
        }
        ticksToStep = Math.min(remaining, tpd * 8);
      } else {
        this.tickCarry += dtSec * this.ticksPerSec;
        ticksToStep = Math.min(Math.floor(this.tickCarry), tpd * 4);
        this.tickCarry -= ticksToStep;
      }

      if (ticksToStep > 0) {
        const lRem = Math.max(0, this.left.maxTick() - this.left.getTick());
        const rRem = Math.max(0, this.right.maxTick() - this.right.getTick());
        const actual = Math.min(ticksToStep, lRem, rRem);
        if (actual > 0) {
          this.left.stepTicks(actual, true);
          this.right.stepTicks(actual, true);
        }
        if (
          (this.targetDay !== null && this.left.getDay() >= this.targetDay) ||
          this.left.isAtMaxDay() ||
          this.right.isAtMaxDay()
        ) {
          this.pause();
          return;
        }
      }

      this.notifyAll(false);
      this.rafId = requestAnimationFrame(frame);
    };

    this.rafId = requestAnimationFrame(frame);
  }

  private stopLoop(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
    }
    this.rafId = null;
  }
}

// ---------------------------------------------------------------------------
// SimStore — global (or isolated) adapter, manifest & instance registry
// ---------------------------------------------------------------------------

export class SimStore {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private adapters = new Map<string, SimAdapter<any, any, any>>();
  private instances = new Map<string, SimInstance>();
  private pairs = new Map<string, PairedGroup>();
  private waitingSubs = new Map<string, Set<SimListener>>();
  private manifest?: ResultManifest;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerAdapter<TState, TConfig extends Record<string, unknown>, TMetrics extends Record<string, number | boolean | string>>(
    adapter: SimAdapter<TState, TConfig, TMetrics>,
  ): void {
    this.adapters.set(adapter.id, adapter);
    if (adapter.manifest && !this.manifest) {
      this.manifest = adapter.manifest;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getAdapter(id: string): SimAdapter<any, any, any> | undefined {
    return this.adapters.get(id);
  }

  listAdapters(): string[] {
    return Array.from(this.adapters.keys());
  }

  registerManifest(manifest: ResultManifest): void {
    this.manifest = manifest;
  }

  getManifest(): ResultManifest | undefined {
    return this.manifest;
  }

  createInstance(
    id: string,
    spec: SimSpec,
    opts?: { speed?: number; autorun?: AutorunSpec; replace?: boolean },
  ): SimInstance {
    const adapter = this.adapters.get(spec.model);
    if (!adapter) {
      throw new Error(
        `No SimAdapter registered for model "${spec.model}". Registered: ${this.listAdapters().join(', ') || '(none)'}`,
      );
    }
    const existing = this.instances.get(id);
    if (existing) {
      if (opts?.replace === false) return existing;
      existing.dispose();
    }

    const inst = new SimInstance(id, adapter, spec, opts);
    this.instances.set(id, inst);

    // Attach any components that mounted before <sim-model> registered
    const pending = this.waitingSubs.get(id);
    if (pending) {
      for (const fn of pending) {
        inst.subscribe(fn);
        fn(inst);
      }
    }
    return inst;
  }

  getInstance(id: string): SimInstance | undefined {
    return this.instances.get(id);
  }

  removeInstance(id: string): void {
    const inst = this.instances.get(id);
    if (inst) {
      inst.dispose();
      this.instances.delete(id);
    }
  }

  /**
   * Subscribe to a named simulation instance even if it has not been declared yet.
   * Immediately invokes listener if instance already exists.
   */
  subscribeInstance(id: string, listener: SimListener): () => void {
    let waitSet = this.waitingSubs.get(id);
    if (!waitSet) {
      waitSet = new Set();
      this.waitingSubs.set(id, waitSet);
    }
    waitSet.add(listener);

    let unsubInst: (() => void) | null = null;
    const existing = this.instances.get(id);
    if (existing) {
      unsubInst = existing.subscribe(listener);
      listener(existing);
    }

    return () => {
      waitSet?.delete(listener);
      if (waitSet && waitSet.size === 0) this.waitingSubs.delete(id);
      if (unsubInst) unsubInst();
      const current = this.instances.get(id);
      if (current) {
        current.unsubscribe(listener);
      }
    };
  }

  createPair(
    leftId: string,
    rightId: string,
    opts?: { groupId?: string; syncSeed?: boolean },
  ): PairedGroup | null {
    const left = this.instances.get(leftId);
    const right = this.instances.get(rightId);
    if (!left || !right) return null;

    const groupId = opts?.groupId ?? `${leftId}::${rightId}`;
    const existing = this.pairs.get(groupId);
    if (existing && existing.left === left && existing.right === right) {
      return existing;
    }
    if (existing) existing.dispose();

    const pair = new PairedGroup(groupId, left, right, { syncSeed: opts?.syncSeed });
    this.pairs.set(groupId, pair);
    pair.resumePending();
    return pair;
  }

  getPair(groupId: string): PairedGroup | undefined {
    return this.pairs.get(groupId);
  }

  clear(): void {
    for (const p of this.pairs.values()) p.dispose();
    this.pairs.clear();
    for (const inst of this.instances.values()) inst.dispose();
    this.instances.clear();
    this.waitingSubs.clear();
  }
}

export const simStore = new SimStore();

export function registerAdapter<
  TState,
  TConfig extends Record<string, unknown>,
  TMetrics extends Record<string, number | boolean | string>,
>(adapter: SimAdapter<TState, TConfig, TMetrics>): void {
  simStore.registerAdapter(adapter);
}

export function registerManifest(manifest: ResultManifest): void {
  simStore.registerManifest(manifest);
}
