export type MetricFormat =
  | 'pct'
  | '1f'
  | '2f'
  | '3f'
  | 'int'
  | 'kg'
  | 'm'
  | 'kW'
  | 'h'
  | 'ratio'
  | 'frac'
  | 'pp'
  | 'raw';

export type ParamBadgeStatus = 'sourced' | 'assumed' | 'scenario';

export type EmbedTheme = 'daylight' | 'firelight';

export interface ParamSpec {
  key: string;
  label: string;
  type: 'number' | 'boolean';
  defaultValue: number | boolean;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  status: ParamBadgeStatus;
  note: string;
  category?: string;
  /** If true, modifying this parameter rebuilds initial state from seed rather than scheduling a mid-run 'set' shock. */
  structural?: boolean;
}

export interface SimConstraints {
  /** Whitelist of parameter keys users are permitted to modify. When defined, all other keys are locked. */
  allow?: string[];
  /** Inclusive [min, max] numeric bounds per parameter key. */
  bounds?: Record<string, [number, number]>;
  /** Maximum simulation day allowed for playback/stepping. */
  maxDays?: number;
}

export interface SimShock {
  tick: number;
  type: string;
  [key: string]: unknown;
}

export interface SimSpec<TConfig = Record<string, unknown>> {
  model: string;
  version: number;
  scenario?: string;
  name?: string;
  config: Partial<TConfig>;
  seed: number;
  days?: number;
  shocks: SimShock[];
  constraints?: SimConstraints;
}

export interface SimAction {
  type: string;
  key?: string;
  value?: number | boolean | string;
  days?: number;
  dropC?: number;
  agentId?: number;
  targetDay?: number;
  scenario?: string;
  overrides?: Record<string, number | boolean | string>;
}

export interface ProvenanceInfo {
  kind: 'live' | 'verified';
  model: string;
  version?: number;
  scenario?: string;
  day?: number;
  tick?: number;
  time?: string;
  seed?: number;
  hash?: string;
  cliCommand?: string;
  exp?: string;
  expTitle?: string;
  sourceCsv?: string;
  rowId?: string;
  rowLabel?: string;
  metric?: string;
  seeds?: number;
  days?: number;
  ciLow?: number;
  ciHigh?: number;
  hasCi?: boolean;
  ciType?: 't' | 'wilson';
  k?: number;
  n?: number;
}

export interface ResultMetricRaw {
  value: number;
  ciLow?: number;
  ciHigh?: number;
  ciType?: 't' | 'wilson';
  k?: number;
  n?: number;
}

export interface ResultMetricEntry {
  value: number;
  ciLow: number;
  ciHigh: number;
  hasCi: boolean;
  ciType: 't' | 'wilson';
  seeds: number;
  days: number;
  label: string;
  expTitle: string;
  k?: number;
  n?: number;
}

export interface ResultRow {
  id: string;
  label: string;
  seeds: number;
  days: number;
  meta: Record<string, string | number | boolean>;
  metrics: Record<string, ResultMetricRaw>;
}

export interface ResultExperiment {
  id: string;
  title: string;
  sourceCsv: string;
  seeds: number;
  days: number;
  rows: ResultRow[];
}

export interface X8SensitivityEntry {
  rank: number;
  param: string;
  label: string;
  unit: string;
  baseValue: number;
  baseUptime: number;
  lowValue: number;
  lowUptime: number;
  lowCiLow: number;
  lowCiHigh: number;
  lowDelta: number;
  highValue: number;
  highUptime: number;
  highCiLow: number;
  highCiHigh: number;
  highDelta: number;
  span: number;
}

export interface ResultManifest {
  model: string;
  version: number;
  seeds: number;
  days: number;
  experiments: Record<string, ResultExperiment>;
  x8Sensitivity: X8SensitivityEntry[];
}

export interface ResultLookupHit {
  exp: string;
  expTitle: string;
  sourceCsv: string;
  rowId: string;
  rowLabel: string;
  metricKey: string;
  entry: ResultMetricEntry;
  row: ResultRow;
}

export interface SimViewAtmosphere {
  fireMode?: 'LIT' | 'BANKED' | 'EMBERS' | 'OUT';
  weather?: 'clear' | 'rain';
  phase?: 'Sleep' | 'Daylight' | 'Evening';
  statusText?: string;
  [key: string]: string | undefined;
}

export interface ScenarioSpec<TConfig = Record<string, unknown>> {
  id: string;
  name: string;
  description: string;
  config: Partial<TConfig>;
  shocks?: SimShock[];
}

export interface ChartSelection<TConfig = Record<string, unknown>> {
  label: string;
  detail: string;
  spec: SimSpec<TConfig>;
}

export interface ChartRenderContext<
  TState = unknown,
  TConfig = Record<string, unknown>,
  TMetrics = Record<string, number | boolean | string>,
> {
  canvas: HTMLCanvasElement;
  state: TState | null;
  metrics: TMetrics | null;
  theme: EmbedTheme;
  manifest?: ResultManifest;
  hoverPoint?: { x: number; y: number } | null;
  clickPoint?: { x: number; y: number } | null;
  selectedKey?: string | null;
  onSelect?: (selection: ChartSelection<TConfig>, key: string) => void;
}

export interface ChartRenderResult {
  tooltip?: string | null;
  cursor?: string;
}

export interface SimAdapter<
  TState = unknown,
  TConfig = Record<string, unknown>,
  TMetrics extends Record<string, number | boolean | string> = Record<string, number | boolean | string>,
> {
  id: string;
  name: string;
  version: number;
  ticksPerDay: number;
  params: Record<string, ParamSpec>;
  scenarios: Record<string, ScenarioSpec<TConfig>>;
  manifest?: ResultManifest;

  create(spec: SimSpec<TConfig>): TState;
  stepTick(state: TState): void;
  getTick(state: TState): number;
  getDay(state: TState): number;
  getTimeString(state: TState): string;
  getConfig(state: TState): TConfig;
  getInitialConfig(state: TState): TConfig;
  getShocks(state: TState): SimShock[];
  getSeed(state: TState): number;
  getHash(state: TState): string;
  getMetrics(state: TState): TMetrics;
  getAtmosphere(state: TState): SimViewAtmosphere;

  applyParam(state: TState, key: string, value: number | boolean): void;
  applyAction(state: TState, action: SimAction): void;
  serializeRunSpec(state: TState, name?: string): string;
  formatCliCommand(spec: SimSpec<TConfig>, targetDay?: number): string;

  renderView(
    canvas: HTMLCanvasElement,
    state: TState,
    view: string,
    theme: EmbedTheme,
    animTimeSec: number,
    selectedAgentId?: number | null,
  ): void;

  describeViewPoint?(
    canvas: HTMLCanvasElement,
    state: TState,
    view: string,
    x: number,
    y: number,
  ): { agentId?: number | null; text: string } | null;

  renderChart?(
    chart: string,
    ctx: ChartRenderContext<TState, TConfig, TMetrics>,
  ): ChartRenderResult | void;

  disposeView?(canvas: HTMLCanvasElement): void;
}
