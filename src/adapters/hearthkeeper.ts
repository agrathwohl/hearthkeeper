import {
  PARAM_DEFS,
  PARAM_KEYS,
  SCENARIOS,
  computeFirePrice,
  computeGini,
  computeStateHash,
  createSim,
  currentFirePowerKW,
  fairShare14Kg,
  formatTickTime,
  isRaining,
  scheduleShockNow,
  serializeRunSpec,
  stepTick,
  type Config,
  type ConfigOverrides,
  type ParamKey,
  type Shock,
  type Sim,
} from '../core/index';
import { defineSimComponents } from '../embed/components';
import { registerAdapter, registerManifest } from '../embed/store';
import type {
  ChartRenderContext,
  ChartRenderResult,
  EmbedTheme,
  ParamSpec,
  ScenarioSpec,
  SimAction,
  SimAdapter,
  SimShock,
  SimSpec,
  SimViewAtmosphere,
} from '../embed/types';
import { RESULTS_MANIFEST } from '../generated/results-manifest';
import { ARCHETYPE_COLORS, MapRenderer, getDayPhase } from '../web/map';

// ---------------------------------------------------------------------------
// Curated parameter metadata for UI controls & constraint enforcement
// ---------------------------------------------------------------------------

interface ParamUiMeta {
  label: string;
  min?: number;
  max?: number;
  step?: number;
  structural?: boolean;
  category?: string;
}

const PARAM_UI: Partial<Record<ParamKey, ParamUiMeta>> = {
  groupSize: { label: 'Band size (N)', min: 1, max: 60, step: 1, structural: true, category: 'Band' },
  familySize: { label: 'Family size', min: 2, max: 15, step: 1, structural: true, category: 'Band' },
  singleFamily: { label: 'Single extended family', structural: true, category: 'Band' },
  woodStockKgPerHa: { label: 'Wood density', min: 100, max: 3000, step: 50, structural: true, category: 'Woodland' },
  woodFallKgPerHaPerYear: {
    label: 'Wood regrowth',
    min: 20,
    max: 1000,
    step: 10,
    structural: true,
    category: 'Woodland',
  },
  woodPatchiness: { label: 'Wood patchiness', min: 0, max: 0.9, step: 0.05, structural: true, category: 'Woodland' },
  loadKg: { label: 'Load per haul trip', min: 5, max: 30, step: 0.5, category: 'Woodland' },
  initialPileKg: { label: 'Starting wood pile', min: 0, max: 200, step: 5, structural: true, category: 'Woodland' },
  bankKg: { label: 'Overnight banking wood', min: 2, max: 25, step: 0.5, category: 'Fire' },
  rainDouseProbPerHour: { label: 'Rain douse risk/h', min: 0, max: 1, step: 0.05, category: 'Fire' },
  nightAirTempC: { label: 'Night air temp', min: -10, max: 25, step: 1, category: 'Warmth' },
  emberFetchHours: { label: 'Ember-fetch trek', min: 2, max: 36, step: 1, category: 'Fire' },
  temperature: { label: 'Decision noise (T)', min: 0.1, max: 1.5, step: 0.05, category: 'Behavior' },
  grievanceWeight: { label: 'Grievance penalty', min: 0, max: 15, step: 0.25, category: 'Social' },
  wellbeingWarmthWeight: { label: 'Warmth weight', min: 0, max: 3, step: 0.1, category: 'Wellbeing' },
  wellbeingLeisureWeight: { label: 'Leisure weight', min: 0, max: 3, step: 0.1, category: 'Wellbeing' },
  criticThreshold: { label: 'Criticism threshold', min: 0.1, max: 1.5, step: 0.05, category: 'Social' },
  criticismStrength: { label: 'Criticism strength', min: 0, max: 3, step: 0.05, category: 'Social' },
  grievanceFromCriticism: { label: 'Grievance / criticism', min: 0, max: 1.5, step: 0.05, category: 'Social' },
  coolingPerHour: { label: 'Firelit cooling / h', min: 0, max: 0.5, step: 0.01, category: 'Social' },
  learningEnabled: { label: 'Social learning', category: 'Learning' },
  beta: { label: 'Fermi sharpness (β)', min: 1, max: 25, step: 0.5, category: 'Learning' },
  learnProb: { label: 'Imitation rate', min: 0, max: 1, step: 0.05, category: 'Learning' },
  seatPriority: { label: 'Seat priority (M0)', min: 0, max: 1, step: 0.05, category: 'Mechanisms' },
  kinship: { label: 'Kinship helping (M1)', category: 'Mechanisms' },
  matching: { label: 'Conditional matching (M2)', category: 'Mechanisms' },
  reputation: { label: 'Reputation gossip (M3)', category: 'Mechanisms' },
  criticism: { label: 'Daytime criticism (M4)', category: 'Mechanisms' },
  seatExclusion: { label: 'Seat exclusion (M5)', category: 'Mechanisms' },
  rota: { label: 'Daily rota (M6)', category: 'Mechanisms' },
  nightCooling: { label: 'Firelit cooling (M7a)', category: 'Mechanisms' },
  nightLearning: { label: 'Fireside learning (M7b)', category: 'Mechanisms' },
  nightTies: { label: 'Fireside ties (M7c)', category: 'Mechanisms' },
  fireMaking: { label: 'Fire-making (M8)', category: 'Mechanisms' },
  bondingLiftsEffort: { label: 'Bonding lifts effort (M9)', category: 'Mechanisms' },
};

function humanizeKey(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (c) => c.toUpperCase())
    .trim();
}

function buildParamsMap(): Record<string, ParamSpec> {
  const out: Record<string, ParamSpec> = {};
  for (const key of PARAM_KEYS) {
    const def = PARAM_DEFS[key];
    const ui = PARAM_UI[key];
    const isBool = typeof def.value === 'boolean';
    const val = def.value;
    const inferredMin = isBool ? undefined : 0;
    const inferredMax = isBool
      ? undefined
      : typeof val === 'number' && val > 0
        ? Math.max(1, Number((val * 3).toPrecision(2)))
        : 10;
    const inferredStep = isBool
      ? undefined
      : typeof val === 'number' && val > 0 && val < 2
        ? 0.05
        : 1;

    out[key] = {
      key,
      label: ui?.label ?? humanizeKey(key),
      type: isBool ? 'boolean' : 'number',
      defaultValue: def.value,
      ...(isBool ? {} : { min: ui?.min ?? inferredMin, max: ui?.max ?? inferredMax, step: ui?.step ?? inferredStep }),
      unit: def.unit,
      status: def.status,
      note: def.note,
      category: ui?.category ?? 'Parameters',
      ...(ui?.structural ? { structural: true } : {}),
    };
  }
  out.freeTrips = {
    key: 'freeTrips',
    label: 'Free trips (null test)',
    type: 'boolean',
    defaultValue: false,
    unit: 'bool',
    status: 'scenario',
    note: 'Diagnostic X1 toggle: removes time & calorie cost of hauling wood.',
    category: 'Diagnostics',
  };
  out.zeroFireBenefit = {
    key: 'zeroFireBenefit',
    label: 'Zero fire benefit (null test)',
    type: 'boolean',
    defaultValue: false,
    unit: 'bool',
    status: 'scenario',
    note: 'Diagnostic X1 toggle: disables warmth, cooking, and night-safety benefits of fire.',
    category: 'Diagnostics',
  };
  return out;
}

function buildScenariosMap(): Record<string, ScenarioSpec<Config>> {
  const out: Record<string, ScenarioSpec<Config>> = {};
  for (const sc of SCENARIOS) {
    out[sc.id] = {
      id: sc.id,
      name: sc.name,
      description: sc.description,
      config: { ...sc.overrides },
      shocks: sc.shocks ? sc.shocks.map((s) => ({ ...s })) : [],
    };
  }
  return out;
}

const VALID_PARAM_SET = new Set<string>([...PARAM_KEYS, 'freeTrips', 'zeroFireBenefit']);

function toCoreShocks(shocks: SimShock[]): Shock[] {
  const out: Shock[] = [];
  for (const s of shocks) {
    const tick = Math.max(0, Math.floor(s.tick));
    if (s.type === 'rain' && typeof s.days === 'number') {
      out.push({ tick, type: 'rain', days: s.days });
    } else if (s.type === 'cold' && typeof s.days === 'number') {
      out.push({
        tick,
        type: 'cold',
        days: s.days,
        ...(typeof s.dropC === 'number' ? { dropC: s.dropC } : {}),
      });
    } else if (s.type === 'illness' && typeof s.days === 'number') {
      out.push({
        tick,
        type: 'illness',
        days: s.days,
        ...(typeof s.agentId === 'number' ? { agentId: s.agentId } : {}),
      });
    } else if (s.type === 'douse') {
      out.push({ tick, type: 'douse' });
    } else if (s.type === 'removePile') {
      out.push({ tick, type: 'removePile' });
    } else if (
      s.type === 'set' &&
      typeof s.key === 'string' &&
      VALID_PARAM_SET.has(s.key) &&
      (typeof s.value === 'number' || typeof s.value === 'boolean')
    ) {
      out.push({ tick, type: 'set', key: s.key as keyof Config, value: s.value });
    }
  }
  return out;
}

export type HearthkeeperMetrics = Record<string, number | boolean | string>;

function computeMetrics(sim: Sim): HearthkeeperMetrics {
  const days = sim.days;
  const nDays = days.length;
  const lastDay = nDays > 0 ? days[nDays - 1] : null;
  const nAgents = sim.agents.length;

  let uptime = sim.fire.mode === 'LIT' || sim.fire.mode === 'BANKED' ? 1 : 0;
  let uptimeLast30 = uptime;
  let uptimeLast100 = uptime;
  let eveningLit = uptime;
  let deliveredKgPerDay = 0;
  let totalDelivered = 0;
  let totalWasted = 0;
  let fireOuts = sim.dayFireOuts;
  let emberFetches = sim.dayEmberFetches;
  let relights = sim.dayRelights;
  let injuries = sim.dayInjuries;
  let criticismsPerDay = sim.dayCriticisms;

  if (nDays > 0) {
    let upSum = 0;
    let evSum = 0;
    let critSum = 0;
    let fo = 0;
    let ef = 0;
    let rl = 0;
    let inj = 0;
    for (let i = 0; i < nDays; i++) {
      const d = days[i];
      upSum += d.uptime;
      evSum += d.eveningLit;
      totalDelivered += d.deliveredKg;
      totalWasted += d.wastedKg;
      critSum += d.criticisms;
      fo += d.fireOuts;
      ef += d.emberFetches;
      rl += d.relights;
      inj += d.injuries;
    }
    uptime = upSum / nDays;
    eveningLit = evSum / nDays;
    deliveredKgPerDay = totalDelivered / nDays;
    criticismsPerDay = critSum / nDays;
    fireOuts = fo + sim.dayFireOuts;
    emberFetches = ef + sim.dayEmberFetches;
    relights = rl + sim.dayRelights;
    injuries = inj + sim.dayInjuries;

    const w30 = Math.min(30, nDays);
    let s30 = 0;
    for (let i = nDays - w30; i < nDays; i++) s30 += days[i].uptime;
    uptimeLast30 = s30 / w30;

    const w100 = Math.min(100, nDays);
    let s100 = 0;
    for (let i = nDays - w100; i < nDays; i++) s100 += days[i].uptime;
    uptimeLast100 = s100 / w100;
  } else if (sim.dayNightTicks > 0) {
    uptime = sim.dayUpTicks / sim.dayNightTicks;
    uptimeLast30 = uptime;
    uptimeLast100 = uptime;
  }

  // Live pairwise grievance & tie strength
  let grievSum = 0;
  let tieSum = 0;
  let pairs = 0;
  for (let i = 0; i < nAgents; i++) {
    const row = i * nAgents;
    for (let j = 0; j < nAgents; j++) {
      if (i === j) continue;
      grievSum += sim.grievance[row + j];
      tieSum += sim.ties[row + j];
      pairs++;
    }
  }
  const meanGrievance = pairs > 0 ? grievSum / pairs : 0;
  const meanTie = pairs > 0 ? tieSum / pairs : 0;

  // Live trait & wellbeing stats
  let baseSum = 0;
  let urgSum = 0;
  let wbSum = 0;
  let hWb = 0;
  let hCount = 0;
  let frWb = 0;
  let frCount = 0;
  const delivArr: number[] = new Array(nAgents);
  const fair14 = fairShare14Kg(sim);
  let shirkers = 0;

  for (let i = 0; i < nAgents; i++) {
    const a = sim.agents[i];
    baseSum += a.traits.base;
    urgSum += a.traits.urgency;
    wbSum += a.wellbeing7;
    delivArr[i] = a.delivered14Kg;
    if (a.delivered14Kg < 0.25 * fair14) shirkers++;
    if (a.delivered14Kg >= 0.5 * fair14) {
      hWb += a.wellbeing7;
      hCount++;
    } else {
      frWb += a.wellbeing7;
      frCount++;
    }
  }

  const liveMeanWb = nAgents > 0 ? wbSum / nAgents : 0;
  const haulerWellbeing = lastDay ? lastDay.haulerWellbeing : hCount > 0 ? hWb / hCount : liveMeanWb;
  const freeRiderWellbeing = lastDay ? lastDay.freeRiderWellbeing : frCount > 0 ? frWb / frCount : liveMeanWb;
  const meanWellbeing = lastDay ? lastDay.meanWellbeing : liveMeanWb;
  const gini = lastDay ? lastDay.gini : computeGini(delivArr);
  const shirkerShare = lastDay ? lastDay.shirkerShare : nAgents > 0 ? shirkers / nAgents : 0;
  const wastedShare = totalDelivered > 1e-6 ? totalWasted / totalDelivered : 0;
  const firePrice = computeFirePrice(sim.config, sim.nearestWoodM);

  return {
    day: Math.floor(sim.tick / sim.ticksPerDay),
    tick: sim.tick,
    fireMode: sim.fire.mode,
    isLit: sim.fire.mode === 'LIT' || sim.fire.mode === 'BANKED',
    isOut: sim.fire.mode === 'OUT',
    isRaining: isRaining(sim),
    firePowerKW: currentFirePowerKW(sim.fire, sim.config),
    pileKg: sim.pileKg,
    pileMoisture: sim.pileMoisture,
    nearestWoodM: sim.nearestWoodM,
    bareRingM: lastDay ? lastDay.bareRingM : sim.nearestWoodM,
    uptime,
    uptime30: uptimeLast30,
    uptime100: uptimeLast100,
    uptimeLast30,
    uptimeLast100,
    eveningLit,
    deliveredKg: lastDay ? lastDay.deliveredKg : sim.dayDeliveredKg,
    deliveredKgPerDay,
    wastedShare,
    gini,
    shirkerShare,
    meanBase: nAgents > 0 ? baseSum / nAgents : 0,
    meanUrgency: nAgents > 0 ? urgSum / nAgents : 0,
    meanWellbeing,
    haulerWellbeing,
    freeRiderWellbeing,
    wellbeingGap: haulerWellbeing - freeRiderWellbeing,
    meanGrievance,
    meanTie,
    criticisms: lastDay ? lastDay.criticisms : sim.dayCriticisms,
    criticismsPerDay,
    beliefError: lastDay ? lastDay.beliefError : 0,
    fireOuts,
    emberFetches,
    relights,
    injuries,
    groupSize: sim.config.groupSize,
    seatPriority: sim.config.seatPriority,
    woodStockKgPerHa: sim.config.woodStockKgPerHa,
    criticismStrength: sim.config.criticismStrength,
    firePriceHours: firePrice.tripHours * firePrice.dailyTripsNeeded,
    tripHours: firePrice.tripHours,
    tripNetKcal: firePrice.tripNetKcal,
    firePriceKg: firePrice.dailyNeedKg,
    firePriceTrips: firePrice.dailyTripsNeeded,
    hash: computeStateHash(sim),
  };
}

// ---------------------------------------------------------------------------
// Canvas 2D Map Renderer cache (Node-safe WeakMap)
// ---------------------------------------------------------------------------

const rendererCache = new WeakMap<HTMLCanvasElement, MapRenderer>();

function getMapRenderer(canvas: HTMLCanvasElement): MapRenderer {
  let r = rendererCache.get(canvas);
  if (!r) {
    r = new MapRenderer(canvas);
    rendererCache.set(canvas, r);
  }
  return r;
}

// ---------------------------------------------------------------------------
// Academic Monograph Chart Palette & Helpers
// ---------------------------------------------------------------------------

interface EmbedChartPalette {
  bg: string;
  surface: string;
  grid: string;
  axis: string;
  text: string;
  muted: string;
  ochre: string;
  ember: string;
  emberFill: string;
  gold: string;
  sage: string;
  sageFill: string;
  crimson: string;
  crimsonFill: string;
  flint: string;
  rain: string;
  barHover: string;
}

function getChartPalette(theme: EmbedTheme): EmbedChartPalette {
  if (theme === 'firelight') {
    return {
      bg: '#16120f',
      surface: '#1d1814',
      grid: 'rgba(237, 226, 207, 0.09)',
      axis: 'rgba(237, 226, 207, 0.28)',
      text: '#ede2cf',
      muted: '#a49684',
      ochre: '#e67228',
      ember: '#f29238',
      emberFill: 'rgba(230, 114, 40, 0.18)',
      gold: '#f2b34e',
      sage: '#63b888',
      sageFill: 'rgba(99, 184, 136, 0.18)',
      crimson: '#e86862',
      crimsonFill: 'rgba(232, 104, 98, 0.18)',
      flint: '#7ea2b8',
      rain: '#6ca0dc',
      barHover: 'rgba(242, 179, 78, 0.16)',
    };
  }
  return {
    bg: '#f8f3e8',
    surface: '#efe6d5',
    grid: 'rgba(28, 24, 21, 0.09)',
    axis: 'rgba(28, 24, 21, 0.28)',
    text: '#1c1815',
    muted: '#665b50',
    ochre: '#a93b22',
    ember: '#c95c1e',
    emberFill: 'rgba(201, 92, 30, 0.14)',
    gold: '#9c6818',
    sage: '#2f6d4a',
    sageFill: 'rgba(47, 109, 74, 0.16)',
    crimson: '#b5343c',
    crimsonFill: 'rgba(181, 52, 60, 0.15)',
    flint: '#3b5768',
    rain: '#376796',
    barHover: 'rgba(169, 59, 34, 0.10)',
  };
}

function prepCanvas(canvas: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; w: number; h: number } | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 20 || rect.height < 20) return null;
  const w = Math.round(rect.width);
  const h = Math.round(rect.height);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function rollingMean(values: number[], win: number): number[] {
  const out = new Array<number>(values.length);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= win) sum -= values[i - win];
    out[i] = sum / Math.min(win, i + 1);
  }
  return out;
}

function drawEmptyNotice(ctx: CanvasRenderingContext2D, w: number, h: number, pal: EmbedChartPalette, msg: string): void {
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = pal.muted;
  ctx.font = '12px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(msg, w / 2, h / 2);
}

// ---------------------------------------------------------------------------
// Chart implementations (6 required + bonus x4-scarcity)
// ---------------------------------------------------------------------------

function renderUptimePile(ctx: CanvasRenderingContext2D, w: number, h: number, sim: Sim | null, pal: EmbedChartPalette): void {
  if (!sim || sim.days.length < 2) {
    drawEmptyNotice(ctx, w, h, pal, 'Step or play simulation to plot uptime & wood pile');
    return;
  }
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, w, h);

  const padL = 42;
  const padR = 44;
  const padT = 26;
  const padB = 26;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  const days = sim.days;
  const n = days.length;
  const upRoll = rollingMean(days.map((d) => d.uptime), 14);
  const pileRoll = rollingMean(days.map((d) => d.pileAtBedKg), 7);
  const maxPile = Math.max(80, Math.ceil((Math.max(...pileRoll) * 1.15) / 20) * 20);

  // Horizontal grid + Y labels
  ctx.font = '10px ui-monospace, monospace';
  for (let i = 0; i <= 4; i++) {
    const frac = i / 4;
    const y = padT + ph * (1 - frac);
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + pw, y);
    ctx.stroke();

    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(frac * 100)}%`, padL - 6, y);

    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(frac * maxPile)}kg`, padL + pw + 6, y);
  }

  // Axes
  ctx.strokeStyle = pal.axis;
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, padT + ph);
  ctx.lineTo(padL + pw, padT + ph);
  ctx.stroke();

  const xOf = (i: number) => padL + (i / Math.max(1, n - 1)) * pw;

  // Uptime area fill
  ctx.beginPath();
  ctx.moveTo(xOf(0), padT + ph);
  for (let i = 0; i < n; i++) {
    ctx.lineTo(xOf(i), padT + ph * (1 - Math.min(1, Math.max(0, upRoll[i]))));
  }
  ctx.lineTo(xOf(n - 1), padT + ph);
  ctx.closePath();
  ctx.fillStyle = pal.emberFill;
  ctx.fill();

  // Uptime line
  ctx.strokeStyle = pal.ember;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x = xOf(i);
    const y = padT + ph * (1 - Math.min(1, Math.max(0, upRoll[i])));
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Pile line
  ctx.strokeStyle = pal.sage;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x = xOf(i);
    const y = padT + ph * (1 - Math.min(1, pileRoll[i] / maxPile));
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // X ticks
  ctx.fillStyle = pal.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const frac of [0, 0.5, 1]) {
    const idx = Math.round(frac * (n - 1));
    ctx.fillText(`Day ${days[idx].day}`, padL + frac * pw, padT + ph + 6);
  }

  // Legend
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = pal.ember;
  ctx.fillText(`■ 14d Uptime (${(upRoll[n - 1] * 100).toFixed(0)}%)`, padL, 7);
  ctx.fillStyle = pal.sage;
  ctx.fillText(`-- Bedtime Pile (${pileRoll[n - 1].toFixed(0)} kg)`, padL + 145, 7);
}

function renderWellbeingGap(ctx: CanvasRenderingContext2D, w: number, h: number, sim: Sim | null, pal: EmbedChartPalette): void {
  if (!sim || sim.days.length < 2) {
    drawEmptyNotice(ctx, w, h, pal, 'Step or play simulation to compare hauler vs. free-rider wellbeing');
    return;
  }
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, w, h);

  const padL = 44;
  const padR = 16;
  const padT = 28;
  const padB = 26;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  const days = sim.days;
  const n = days.length;

  const hSeries = rollingMean(days.map((d) => d.haulerWellbeing), 14);
  const fSeries = rollingMean(days.map((d) => d.freeRiderWellbeing), 14);

  let minV = Infinity;
  let maxV = -Infinity;
  for (let i = 0; i < n; i++) {
    minV = Math.min(minV, hSeries[i], fSeries[i]);
    maxV = Math.max(maxV, hSeries[i], fSeries[i]);
  }
  const span = Math.max(0.25, maxV - minV);
  const lo = Math.max(0, Math.floor((minV - span * 0.15) * 10) / 10);
  const hi = Math.ceil((maxV + span * 0.15) * 10) / 10;

  const xOf = (i: number) => padL + (i / Math.max(1, n - 1)) * pw;
  const yOf = (v: number) => padT + ph * (1 - (v - lo) / Math.max(1e-6, hi - lo));

  // Grid
  ctx.font = '10px ui-monospace, monospace';
  for (let i = 0; i <= 4; i++) {
    const frac = i / 4;
    const v = lo + frac * (hi - lo);
    const y = padT + ph * (1 - frac);
    ctx.strokeStyle = pal.grid;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + pw, y);
    ctx.stroke();

    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(v.toFixed(2), padL - 6, y);
  }

  // Shaded differential bands (green when haulers win, crimson when free riders win)
  for (let i = 0; i < n - 1; i++) {
    const x0 = xOf(i);
    const x1 = xOf(i + 1);
    const haulerAhead = (hSeries[i] + hSeries[i + 1]) >= (fSeries[i] + fSeries[i + 1]);
    ctx.fillStyle = haulerAhead ? pal.sageFill : pal.crimsonFill;
    ctx.beginPath();
    ctx.moveTo(x0, yOf(hSeries[i]));
    ctx.lineTo(x1, yOf(hSeries[i + 1]));
    ctx.lineTo(x1, yOf(fSeries[i + 1]));
    ctx.lineTo(x0, yOf(fSeries[i]));
    ctx.closePath();
    ctx.fill();
  }

  // Hauler line
  ctx.strokeStyle = pal.sage;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x = xOf(i);
    const y = yOf(hSeries[i]);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Free rider line
  ctx.strokeStyle = pal.crimson;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x = xOf(i);
    const y = yOf(fSeries[i]);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Axes + X labels
  ctx.strokeStyle = pal.axis;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, padT + ph);
  ctx.lineTo(padL + pw, padT + ph);
  ctx.stroke();

  ctx.fillStyle = pal.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const frac of [0, 0.5, 1]) {
    const idx = Math.round(frac * (n - 1));
    ctx.fillText(`Day ${days[idx].day}`, padL + frac * pw, padT + ph + 6);
  }

  // Legend & live gap
  const gap = hSeries[n - 1] - fSeries[n - 1];
  const gapStr = `${gap >= 0 ? '+' : ''}${gap.toFixed(3)}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = pal.sage;
  ctx.fillText(`■ Haulers (${hSeries[n - 1].toFixed(2)})`, padL, 7);
  ctx.fillStyle = pal.crimson;
  ctx.fillText(`■ Free riders (${fSeries[n - 1].toFixed(2)})`, padL + 118, 7);
  ctx.fillStyle = gap >= 0 ? pal.sage : pal.crimson;
  ctx.textAlign = 'right';
  ctx.fillText(`Gap: ${gapStr}`, padL + pw, 7);
}

function renderGrievanceTrait(ctx: CanvasRenderingContext2D, w: number, h: number, sim: Sim | null, pal: EmbedChartPalette): void {
  if (!sim || sim.days.length < 2) {
    drawEmptyNotice(ctx, w, h, pal, 'Step or play simulation to plot grievance & willingness');
    return;
  }
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, w, h);

  const padL = 40;
  const padR = 42;
  const padT = 26;
  const padB = 26;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  const days = sim.days;
  const n = days.length;
  const xOf = (i: number) => padL + (i / Math.max(1, n - 1)) * pw;

  ctx.font = '10px ui-monospace, monospace';
  for (let i = 0; i <= 4; i++) {
    const frac = i / 4;
    const y = padT + ph * (1 - frac);
    ctx.strokeStyle = pal.grid;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + pw, y);
    ctx.stroke();

    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(frac.toFixed(2), padL - 6, y);

    // Base trait axis: -4.5 .. 0.0
    const traitVal = -4.5 + frac * 4.5;
    ctx.textAlign = 'left';
    ctx.fillText(traitVal.toFixed(1), padL + pw + 6, y);
  }

  // Grievance line (0..1)
  ctx.strokeStyle = pal.crimson;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x = xOf(i);
    const y = padT + ph * (1 - Math.min(1, Math.max(0, days[i].meanGrievance)));
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Mean base trait (-4.5 .. 0)
  ctx.strokeStyle = pal.gold;
  ctx.lineWidth = 1.8;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const norm = Math.min(1, Math.max(0, (days[i].meanBase + 4.5) / 4.5));
    const x = xOf(i);
    const y = padT + ph * (1 - norm);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = pal.axis;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, padT + ph);
  ctx.lineTo(padL + pw, padT + ph);
  ctx.stroke();

  ctx.fillStyle = pal.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const frac of [0, 0.5, 1]) {
    const idx = Math.round(frac * (n - 1));
    ctx.fillText(`Day ${days[idx].day}`, padL + frac * pw, padT + ph + 6);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = pal.crimson;
  ctx.fillText(`■ Mean Grievance (${days[n - 1].meanGrievance.toFixed(2)})`, padL, 7);
  ctx.fillStyle = pal.gold;
  ctx.fillText(`-- Base Trait (${days[n - 1].meanBase.toFixed(2)})`, padL + 165, 7);
}

function renderWoodBars(ctx: CanvasRenderingContext2D, w: number, h: number, sim: Sim | null, pal: EmbedChartPalette): void {
  if (!sim) {
    drawEmptyNotice(ctx, w, h, pal, 'Connect a model to inspect per-agent wood delivery');
    return;
  }
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, w, h);

  const padL = 40;
  const padR = 14;
  const padT = 26;
  const padB = 24;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const sorted = [...sim.agents].sort((a, b) => b.delivered14Kg - a.delivered14Kg);
  const fair = fairShare14Kg(sim);
  const maxKg = Math.max(fair * 1.5, ...sorted.map((a) => a.delivered14Kg), 15);
  const gini = computeGini(sorted.map((a) => a.delivered14Kg));

  ctx.font = '10px ui-monospace, monospace';
  for (let i = 0; i <= 3; i++) {
    const frac = i / 3;
    const y = padT + ph * (1 - frac);
    ctx.strokeStyle = pal.grid;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + pw, y);
    ctx.stroke();
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(frac * maxKg)}`, padL - 6, y);
  }

  const gap = sorted.length > 25 ? 1.5 : 3;
  const bw = Math.max(2, (pw - gap * (sorted.length + 1)) / sorted.length);
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    const x = padL + gap + i * (bw + gap);
    const bh = Math.max(1, (a.delivered14Kg / maxKg) * ph);
    const y = padT + ph - bh;
    ctx.fillStyle = ARCHETYPE_COLORS[a.archetype] || pal.ember;
    ctx.fillRect(x, y, bw, bh);
  }

  // Fair share reference line
  const fy = padT + ph * (1 - Math.min(1, fair / maxKg));
  ctx.strokeStyle = pal.ochre;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 3]);
  ctx.beginPath();
  ctx.moveTo(padL, fy);
  ctx.lineTo(padL + pw, fy);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = pal.axis;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, padT + ph);
  ctx.lineTo(padL + pw, padT + ph);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = pal.text;
  ctx.fillText(`14-day wood delivered (kg/agent) · Fair share ${fair.toFixed(0)} kg`, padL, 7);
  ctx.textAlign = 'right';
  ctx.fillStyle = pal.ochre;
  ctx.fillText(`Gini ${gini.toFixed(3)}`, padL + pw, 7);
}

function renderX6Hysteresis(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  c: ChartRenderContext<Sim, Config, HearthkeeperMetrics>,
  pal: EmbedChartPalette,
): ChartRenderResult {
  const manifest = c.manifest ?? RESULTS_MANIFEST;
  const x6 = manifest.experiments.x6;
  if (!x6) {
    drawEmptyNotice(ctx, w, h, pal, 'X6 manifest data unavailable');
    return {};
  }

  const rows = x6.rows
    .filter((r) => r.meta.ruleSet === 'criticism-firelit')
    .sort((a, b) => Number(a.meta.rainDays ?? 0) - Number(b.meta.rainDays ?? 0));

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, w, h);

  const padL = 46;
  const padR = 46;
  const padT = 32;
  const padB = 34;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  ctx.font = '10px ui-monospace, monospace';
  for (let i = 0; i <= 4; i++) {
    const frac = i / 4;
    const y = padT + ph * (1 - frac);
    ctx.strokeStyle = pal.grid;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + pw, y);
    ctx.stroke();

    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(frac * 100)}%`, padL - 6, y);

    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(frac * 100)}%`, padL + pw + 6, y);
  }

  const slotW = pw / Math.max(1, rows.length);
  const barW = Math.min(48, slotW * 0.44);
  let tooltip: string | null = null;

  // Bars: Dark-at-end collapse rate with 95% Wilson CI whiskers
  const linePts: { x: number; y: number }[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const rd = Number(r.meta.rainDays ?? 0);
    const dark = r.metrics.darkAtEnd;
    const l100 = r.metrics.uptimeLast100;
    const cx = padL + slotW * (i + 0.5);
    const darkRate = dark?.value ?? 0;
    const bh = darkRate * ph;
    const bx = cx - barW / 2;
    const by = padT + ph - bh;

    const hovered =
      c.hoverPoint &&
      c.hoverPoint.x >= cx - slotW * 0.45 &&
      c.hoverPoint.x <= cx + slotW * 0.45 &&
      c.hoverPoint.y >= padT &&
      c.hoverPoint.y <= padT + ph;

    if (hovered) {
      ctx.fillStyle = pal.barHover;
      ctx.fillRect(cx - slotW * 0.45, padT, slotW * 0.9, ph);
      const k = dark?.k ?? Math.round(darkRate * 30);
      tooltip = `X6 · Criticism + Firelit (${rd}d rain)\nDark at end: ${k}/30 (${(darkRate * 100).toFixed(1)}% [${((dark?.ciLow ?? darkRate) * 100).toFixed(1)}, ${((dark?.ciHigh ?? darkRate) * 100).toFixed(1)}%])\nL100 Uptime: ${((l100?.value ?? 0) * 100).toFixed(1)}%`;
    }

    ctx.fillStyle = pal.rain;
    ctx.globalAlpha = hovered ? 0.92 : 0.72;
    ctx.fillRect(bx, by, barW, bh);
    ctx.globalAlpha = 1;

    // Wilson 95% CI whisker
    if (dark && dark.ciLow !== undefined && dark.ciHigh !== undefined) {
      const yLo = padT + ph * (1 - dark.ciLow);
      const yHi = padT + ph * (1 - dark.ciHigh);
      ctx.strokeStyle = pal.text;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, yHi);
      ctx.lineTo(cx, yLo);
      ctx.moveTo(cx - 5, yHi);
      ctx.lineTo(cx + 5, yHi);
      ctx.moveTo(cx - 5, yLo);
      ctx.lineTo(cx + 5, yLo);
      ctx.stroke();
    }

    // k/30 label above whisker
    const k = dark?.k ?? Math.round(darkRate * 30);
    ctx.fillStyle = pal.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${k}/30`, cx, Math.min(by - 4, padT + ph * (1 - (dark?.ciHigh ?? darkRate)) - 3));

    // X label
    ctx.fillStyle = pal.muted;
    ctx.textBaseline = 'top';
    ctx.fillText(`${rd}d rain`, cx, padT + ph + 8);

    if (l100) {
      linePts.push({ x: cx, y: padT + ph * (1 - l100.value) });
    }
  }

  // L100 Uptime line overlay
  if (linePts.length > 1) {
    ctx.strokeStyle = pal.ember;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < linePts.length; i++) {
      if (i === 0) ctx.moveTo(linePts[i].x, linePts[i].y);
      else ctx.lineTo(linePts[i].x, linePts[i].y);
    }
    ctx.stroke();
    for (const pt of linePts) {
      ctx.fillStyle = pal.ember;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Live simulation overlay marker if connected
  if (c.state && c.metrics) {
    const rainShocks = c.state.shocks.filter((s) => s.type === 'rain');
    const maxRain = rainShocks.reduce((m, s) => Math.max(m, s.type === 'rain' ? s.days : 0), 0);
    const liveUp = typeof c.metrics.uptime === 'number' ? c.metrics.uptime : 1;
    // Map rain duration (0..10) onto the X axis slots
    const durations = rows.map((r) => Number(r.meta.rainDays ?? 0));
    let slotIdx = 0;
    for (let i = 0; i < durations.length; i++) {
      if (maxRain >= durations[i]) slotIdx = i;
    }
    const lx = padL + slotW * (slotIdx + 0.5);
    const ly = padT + ph * (1 - Math.min(1, Math.max(0, liveUp)));
    ctx.strokeStyle = pal.gold;
    ctx.fillStyle = c.state.fire.mode === 'OUT' ? pal.crimson : pal.sage;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(lx, ly, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.text;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(
      `● Live run (${maxRain}d storm): ${(liveUp * 100).toFixed(0)}% · ${c.state.fire.mode}`,
      padL + pw,
      8,
    );
  }

  // Axes
  ctx.strokeStyle = pal.axis;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, padT + ph);
  ctx.lineTo(padL + pw, padT + ph);
  ctx.stroke();

  // Legend
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = pal.rain;
  ctx.fillText('■ Dark at End (30-seed Wilson CI)', padL, 8);
  ctx.fillStyle = pal.ember;
  ctx.fillText('● L100 Uptime', padL + 215, 8);

  return { tooltip, cursor: tooltip ? 'crosshair' : 'default' };
}

function renderX8Sensitivity(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  c: ChartRenderContext<Sim, Config, HearthkeeperMetrics>,
  pal: EmbedChartPalette,
): ChartRenderResult {
  const manifest = c.manifest ?? RESULTS_MANIFEST;
  const rows = manifest.x8Sensitivity;
  if (!rows || rows.length === 0) {
    drawEmptyNotice(ctx, w, h, pal, 'X8 sensitivity data unavailable');
    return {};
  }

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, w, h);

  const narrow = w < 520;
  const padL = narrow ? 132 : 192;
  const padR = 54;
  const padT = 34;
  const padB = 28;
  const pw = Math.max(80, w - padL - padR);
  const ph = h - padT - padB;

  const baseUptime = rows[0].baseUptime; // 0.8885
  const xOf = (u: number) => padL + Math.min(1, Math.max(0, u)) * pw;
  const baseX = xOf(baseUptime);

  // Vertical grid (0%, 25%, 50%, 75%, 100%)
  ctx.font = '10px ui-monospace, monospace';
  for (const pct of [0, 0.25, 0.5, 0.75, 1.0]) {
    const x = xOf(pct);
    ctx.strokeStyle = pal.grid;
    ctx.beginPath();
    ctx.moveTo(x, padT);
    ctx.lineTo(x, padT + ph);
    ctx.stroke();

    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`${Math.round(pct * 100)}%`, x, padT + ph + 7);
  }

  // Baseline dashed line
  ctx.strokeStyle = pal.gold;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(baseX, padT - 4);
  ctx.lineTo(baseX, padT + ph);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = pal.gold;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`Base ${(baseUptime * 100).toFixed(1)}%`, Math.min(padL + pw - 22, baseX), padT - 6);

  const rowH = ph / rows.length;
  const halfBar = Math.max(4, Math.min(9, rowH * 0.34));
  let tooltip: string | null = null;
  let hoveredAny = false;

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const ry = padT + i * rowH;
    const midY = ry + rowH / 2;

    const lowX = xOf(r.lowUptime);
    const highX = xOf(r.highUptime);

    const lowRect = {
      x: Math.min(lowX, baseX),
      y: midY - halfBar,
      w: Math.max(6, Math.abs(baseX - lowX)),
      h: halfBar,
    };
    const highRect = {
      x: Math.min(highX, baseX),
      y: midY,
      w: Math.max(6, Math.abs(highX - baseX)),
      h: halfBar,
    };

    const rowHit =
      c.hoverPoint && c.hoverPoint.y >= ry && c.hoverPoint.y < ry + rowH && c.hoverPoint.x >= 4;
    const hitHighHover = rowHit && c.hoverPoint && c.hoverPoint.y >= midY;

    const clickHit =
      c.clickPoint && c.clickPoint.y >= ry && c.clickPoint.y < ry + rowH && c.clickPoint.x >= 4;

    if (rowHit) {
      hoveredAny = true;
      ctx.fillStyle = pal.barHover;
      ctx.fillRect(2, ry + 1, w - 4, rowH - 2);
      const dir = hitHighHover ? 'high' : 'low';
      const val = dir === 'high' ? r.highValue : r.lowValue;
      const up = dir === 'high' ? r.highUptime : r.lowUptime;
      const d = dir === 'high' ? r.highDelta : r.lowDelta;
      const sign = d >= 0 ? '+' : '';
      tooltip = `#${r.rank} ${r.label} (${dir === 'high' ? '+50%' : '−50%'})\n${r.param}: ${r.baseValue} → ${val} ${r.unit}\nUptime: ${(up * 100).toFixed(1)}% (${sign}${(d * 100).toFixed(1)} pp) · Click to load in Sandbox`;
    }

    if (clickHit && c.onSelect) {
      const dir = c.clickPoint!.y >= midY ? 'high' : 'low';
      const targetVal = dir === 'high' ? r.highValue : r.lowValue;
      const up = dir === 'high' ? r.highUptime : r.lowUptime;
      const d = dir === 'high' ? r.highDelta : r.lowDelta;
      const sign = d >= 0 ? '+' : '';
      const spec: SimSpec<Config> = {
        model: 'hearthkeeper',
        version: 2,
        scenario: 'criticism-firelit',
        name: `${r.label} (${dir === 'high' ? '+50%' : '−50%'})`,
        seed: 1,
        days: 365,
        config: {
          [r.param]: targetVal,
        },
        shocks: [],
      };
      c.onSelect(
        {
          label: `${r.label} (${dir === 'high' ? '+50%' : '−50%'} → ${targetVal} ${r.unit})`,
          detail: `30-seed uptime ${(up * 100).toFixed(1)}% (${sign}${(d * 100).toFixed(1)} pp vs. 88.9% baseline)`,
          spec,
        },
        `${r.param}:${dir}`,
      );
    }

    const isLowSel = c.selectedKey === `${r.param}:low`;
    const isHighSel = c.selectedKey === `${r.param}:high`;

    // Low (−50%) bar (top half)
    ctx.fillStyle = r.lowDelta < 0 ? pal.ochre : pal.sage;
    ctx.globalAlpha = isLowSel ? 1 : 0.82;
    ctx.fillRect(lowRect.x, lowRect.y, lowRect.w, lowRect.h - 0.5);
    if (isLowSel) {
      ctx.strokeStyle = pal.text;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lowRect.x, lowRect.y, lowRect.w, lowRect.h);
    }

    // High (+50%) bar (bottom half)
    ctx.fillStyle = r.highDelta < 0 ? pal.flint : pal.sage;
    ctx.globalAlpha = isHighSel ? 1 : 0.85;
    ctx.fillRect(highRect.x, highRect.y + 0.5, highRect.w, highRect.h - 0.5);
    if (isHighSel) {
      ctx.strokeStyle = pal.text;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(highRect.x, highRect.y, highRect.w, highRect.h);
    }
    ctx.globalAlpha = 1;

    // Parameter label (left)
    ctx.fillStyle = pal.text;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const labelText = narrow ? r.param : r.label;
    ctx.fillText(labelText, padL - 8, midY);

    // Swing span (right)
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'left';
    ctx.fillText(`${(r.span * 100).toFixed(1)}pp`, padL + pw + 6, midY);
  }

  // Top legend
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = pal.ochre;
  ctx.fillText('■ −50% drop', padL, 7);
  ctx.fillStyle = pal.flint;
  ctx.fillText('■ +50% drop', padL + 82, 7);
  ctx.fillStyle = pal.sage;
  ctx.fillText('■ Lift · Click any bar → Sandbox', padL + 164, 7);

  return { tooltip, cursor: hoveredAny ? 'pointer' : 'default' };
}

function renderX4Scarcity(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  c: ChartRenderContext<Sim, Config, HearthkeeperMetrics>,
  pal: EmbedChartPalette,
): ChartRenderResult {
  const manifest = c.manifest ?? RESULTS_MANIFEST;
  const x4 = manifest.experiments.x4;
  if (!x4) {
    drawEmptyNotice(ctx, w, h, pal, 'X4 wood scarcity data unavailable');
    return {};
  }

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, w, h);

  const padL = 44;
  const padR = 18;
  const padT = 30;
  const padB = 32;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const stocks = [3000, 1500, 800, 400, 200, 100];
  const xOfIdx = (i: number) => padL + (i / (stocks.length - 1)) * pw;
  const yOf = (u: number) => padT + ph * (1 - Math.min(1, Math.max(0, u)));

  ctx.font = '10px ui-monospace, monospace';
  for (let i = 0; i <= 4; i++) {
    const frac = i / 4;
    const y = padT + ph * (1 - frac);
    ctx.strokeStyle = pal.grid;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + pw, y);
    ctx.stroke();
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(frac * 100)}%`, padL - 6, y);
  }

  const series: { key: string; label: string; color: string }[] = [
    { key: 'criticism-firelit', label: 'Criticism + Firelit', color: pal.ember },
    { key: 'rota', label: 'Daily Rota', color: pal.sage },
    { key: 'no-rules', label: 'No Rules', color: pal.muted },
  ];

  for (const s of series) {
    const pts = stocks.map((st, idx) => {
      const r = x4.rows.find((row) => row.meta.ruleSet === s.key && Number(row.meta.woodStockKgPerHa) === st);
      return { x: xOfIdx(idx), y: yOf(r?.metrics.uptime?.value ?? 0), v: r?.metrics.uptime?.value ?? 0 };
    });

    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
      else ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();

    for (const pt of pts) {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Live marker overlay
  if (c.state && c.metrics) {
    const stock = c.state.config.woodStockKgPerHa;
    const up = typeof c.metrics.uptime === 'number' ? c.metrics.uptime : 0;
    // Interpolate log-spaced stock position across stocks
    let idx = 0;
    for (let i = 0; i < stocks.length - 1; i++) {
      if (stock <= stocks[i] && stock >= stocks[i + 1]) {
        const t = (Math.log(stocks[i]) - Math.log(Math.max(1, stock))) / (Math.log(stocks[i]) - Math.log(stocks[i + 1]));
        idx = i + t;
        break;
      }
      if (stock < stocks[stocks.length - 1]) idx = stocks.length - 1;
    }
    const lx = xOfIdx(idx);
    const ly = yOf(up);
    ctx.fillStyle = pal.gold;
    ctx.strokeStyle = pal.text;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(lx, ly, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // X labels
  ctx.strokeStyle = pal.axis;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, padT + ph);
  ctx.lineTo(padL + pw, padT + ph);
  ctx.stroke();

  ctx.fillStyle = pal.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let i = 0; i < stocks.length; i++) {
    ctx.fillText(`${stocks[i]}`, xOfIdx(i), padT + ph + 7);
  }
  ctx.textAlign = 'right';
  ctx.fillText('kg/ha', padL + pw, padT + ph + 18);

  // Legend
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  let lx = padL;
  for (const s of series) {
    ctx.fillStyle = s.color;
    ctx.fillText(`■ ${s.label}`, lx, 8);
    lx += s.label.length * 6.5 + 24;
  }

  return {};
}

// ---------------------------------------------------------------------------
// Hearthkeeper SimAdapter implementation
// ---------------------------------------------------------------------------

export const hearthkeeperAdapter: SimAdapter<Sim, Config, HearthkeeperMetrics> = {
  id: 'hearthkeeper',
  name: 'Hearthkeeper',
  version: 2,
  ticksPerDay: 144,
  params: buildParamsMap(),
  scenarios: buildScenariosMap(),
  manifest: RESULTS_MANIFEST,

  create(spec: SimSpec<Config>): Sim {
    const overrides: ConfigOverrides = {};
    if (spec.scenario) {
      const sc = SCENARIOS.find((s) => s.id === spec.scenario);
      if (sc) Object.assign(overrides, sc.overrides);
    }
    if (spec.config) {
      Object.assign(overrides, spec.config);
    }
    const coreShocks = toCoreShocks(spec.shocks ?? []);
    return createSim(overrides, Math.floor(spec.seed || 1), coreShocks);
  },

  stepTick(sim: Sim): void {
    stepTick(sim);
  },

  getTick(sim: Sim): number {
    return sim.tick;
  },

  getDay(sim: Sim): number {
    return Math.floor(sim.tick / sim.ticksPerDay);
  },

  getTimeString(sim: Sim): string {
    return formatTickTime(sim.tick, sim.config.ticksPerHour).time;
  },

  getConfig(sim: Sim): Config {
    return sim.config;
  },

  getInitialConfig(sim: Sim): Config {
    return sim.initialConfig;
  },

  getShocks(sim: Sim): SimShock[] {
    return sim.shocks.map((s) => ({ ...s }));
  },

  getSeed(sim: Sim): number {
    return sim.seed;
  },

  getHash(sim: Sim): string {
    return computeStateHash(sim);
  },

  getMetrics(sim: Sim): HearthkeeperMetrics {
    return computeMetrics(sim);
  },

  getAtmosphere(sim: Sim): SimViewAtmosphere {
    const mode = sim.fire.mode;
    const kw = currentFirePowerKW(sim.fire, sim.config);
    const rain = isRaining(sim);
    const phase = getDayPhase(sim);
    const statusText =
      mode === 'LIT'
        ? `LIT · ${kw.toFixed(1)} kW`
        : mode === 'BANKED'
          ? `BANKED · ${kw.toFixed(1)} kW`
          : mode === 'EMBERS'
            ? `EMBERS · ${sim.fire.emberHoursLeft.toFixed(1)}h`
            : 'OUT';

    return {
      fireMode: mode,
      weather: rain ? 'rain' : 'clear',
      phase,
      statusText,
    };
  },

  applyParam(sim: Sim, key: string, value: number | boolean): void {
    if (!VALID_PARAM_SET.has(key)) return;
    if (sim.tick === 0) {
      (sim.config as Record<string, unknown>)[key] = value;
      (sim.initialConfig as Record<string, unknown>)[key] = value;
    } else {
      // Coalesce any unapplied 'set' shock for the same (tick, key) so slider drags keep URL hashes compact
      for (let i = sim.shocks.length - 1; i >= sim.nextShockIdx; i--) {
        const s = sim.shocks[i];
        if (s.tick === sim.tick && s.type === 'set' && s.key === key) {
          sim.shocks.splice(i, 1);
        }
      }
      scheduleShockNow(sim, { type: 'set', key: key as keyof Config, value });
      // Reflect immediately in sim.config so paused UI controls show the live value
      (sim.config as Record<string, unknown>)[key] = value;
    }
  },

  applyAction(sim: Sim, action: SimAction): void {
    switch (action.type) {
      case 'rain':
        scheduleShockNow(sim, { type: 'rain', days: action.days ?? 5 });
        break;
      case 'cold':
        scheduleShockNow(sim, {
          type: 'cold',
          days: action.days ?? 5,
          ...(action.dropC !== undefined ? { dropC: action.dropC } : {}),
        });
        break;
      case 'illness':
        scheduleShockNow(sim, {
          type: 'illness',
          days: action.days ?? 5,
          ...(action.agentId !== undefined ? { agentId: action.agentId } : {}),
        });
        break;
      case 'douse':
        scheduleShockNow(sim, { type: 'douse' });
        break;
      case 'removePile':
        scheduleShockNow(sim, { type: 'removePile' });
        break;
      case 'set':
        if (action.key && VALID_PARAM_SET.has(action.key) && (typeof action.value === 'number' || typeof action.value === 'boolean')) {
          this.applyParam(sim, action.key, action.value);
        }
        break;
    }
  },

  serializeRunSpec(sim: Sim, name?: string): string {
    return serializeRunSpec(sim, name);
  },

  formatCliCommand(spec: SimSpec<Config>, targetDay?: number): string {
    const scenario = spec.scenario || 'no-rules';
    const seed = Math.floor(spec.seed || 1);
    const days = Math.max(1, Math.floor(targetDay ?? spec.days ?? 730));
    return `npm run sim -- --scenario ${scenario} --seed ${seed} --days ${days}`;
  },

  renderView(
    canvas: HTMLCanvasElement,
    sim: Sim,
    view: string,
    theme: EmbedTheme,
    animTimeSec: number,
    selectedAgentId: number | null = null,
  ): void {
    const renderer = getMapRenderer(canvas);
    const mapView = view === 'camp' ? 'camp' : 'territory';
    const mapTheme = theme === 'firelight' ? 'dark' : 'light';
    renderer.render(sim, mapView, mapTheme, selectedAgentId, animTimeSec);
  },

  describeViewPoint(
    canvas: HTMLCanvasElement,
    sim: Sim,
    view: string,
    x: number,
    y: number,
  ): { agentId?: number | null; text: string } | null {
    const renderer = getMapRenderer(canvas);
    const mapView = view === 'camp' ? 'camp' : 'territory';
    return renderer.describePointAt(sim, mapView, x, y);
  },

  renderChart(
    chart: string,
    ctx: ChartRenderContext<Sim, Config, HearthkeeperMetrics>,
  ): ChartRenderResult | void {
    const prepped = prepCanvas(ctx.canvas);
    if (!prepped) return;
    const pal = getChartPalette(ctx.theme);

    switch (chart) {
      case 'uptime-pile':
        renderUptimePile(prepped.ctx, prepped.w, prepped.h, ctx.state, pal);
        return;
      case 'wellbeing-gap':
        renderWellbeingGap(prepped.ctx, prepped.w, prepped.h, ctx.state, pal);
        return;
      case 'grievance-trait':
        renderGrievanceTrait(prepped.ctx, prepped.w, prepped.h, ctx.state, pal);
        return;
      case 'wood-bars':
        renderWoodBars(prepped.ctx, prepped.w, prepped.h, ctx.state, pal);
        return;
      case 'x6-hysteresis':
        return renderX6Hysteresis(prepped.ctx, prepped.w, prepped.h, ctx, pal);
      case 'x8-sensitivity':
        return renderX8Sensitivity(prepped.ctx, prepped.w, prepped.h, ctx, pal);
      case 'x4-scarcity':
        return renderX4Scarcity(prepped.ctx, prepped.w, prepped.h, ctx, pal);
      default:
        drawEmptyNotice(prepped.ctx, prepped.w, prepped.h, pal, `Unknown chart: ${chart}`);
    }
  },

  disposeView(canvas: HTMLCanvasElement): void {
    rendererCache.delete(canvas);
  },
};

export function registerHearthkeeper(opts?: { defineComponents?: boolean; injectStyles?: boolean }): void {
  registerManifest(RESULTS_MANIFEST);
  registerAdapter(hearthkeeperAdapter);
  if (opts?.defineComponents !== false) {
    defineSimComponents({ injectStyles: opts?.injectStyles });
  }
}
