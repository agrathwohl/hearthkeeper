import {
  ARCHETYPE_NAMES,
  ARCHETYPE_TRAITS,
  createConfig,
  type ArchetypeName,
  type Config,
  type ConfigOverrides,
  type Traits,
} from './config';
import {
  addFuelToFire,
  comfortBurnKgPerHour,
  expectedDailyWoodKg,
  outermostRingForGroup,
  ringCapacity,
  ringRadiusM,
  type FireState,
} from './physics';
import { createStreams, type RngStreams } from './rng';
import {
  cellCenterX,
  cellCenterY,
  createWoodGrid,
  findNearestWoodFromCamp,
  findNearestWoodFromPoint,
  regrowWoodDaily,
  totalWoodOnLandKg,
  type WoodGrid,
} from './world';

export type AgentTask = 'SLEEP' | 'REST' | 'FORAGE' | 'WALK_WOOD' | 'COLLECT_WOOD' | 'RETURN_WOOD' | 'FETCH_EMBERS';

export interface Agent {
  id: number;
  familyId: number;
  archetype: ArchetypeName;
  traits: Traits;
  x: number;
  y: number;
  task: AgentTask;
  targetCell: number;
  carryKg: number;
  energyKcal: number;
  foragedTodayKcal: number;
  leisureHoursToday: number;
  campDayTicks: number;
  deliveredTodayKg: number;
  delivered14Kg: number;
  totalDeliveredKg: number;
  hauledToday: boolean;
  onRotaToday: boolean;
  critPressure: number;
  injuryDaysLeft: number;
  fetchHoursLeft: number;
  sleepSpeedFactor: number;
  seatRing: number;
  seatX: number;
  seatY: number;
  seatDistM: number;
  inv4PiSeatDistSq: number;
  todayForageRate: number;
  morningRestUntilTick: number;
  warmthShortfallSum: number;
  warmthTicks: number;
  protectedNightTicks: number;
  nightTicksTotal: number;
  firesideHoursToday: number;
  wellbeingRing: Float64Array;
  wellbeingIdx: number;
  wellbeingCount: number;
  wellbeing7: number;
}

export type Shock =
  | { tick: number; type: 'rain'; days: number }
  | { tick: number; type: 'cold'; days: number; dropC?: number }
  | { tick: number; type: 'illness'; days: number; agentId?: number }
  | { tick: number; type: 'douse' }
  | { tick: number; type: 'removePile' }
  | { tick: number; type: 'set'; key: keyof Config; value: number | boolean };

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type ShockInput = DistributiveOmit<Shock, 'tick'>;

export interface SimEvent {
  tick: number;
  day: number;
  time: string;
  kind: 'fire' | 'shock' | 'social' | 'control';
  text: string;
}

export interface DayMetrics {
  day: number;
  uptime: number;
  eveningLit: number;
  pileAtBedKg: number;
  deliveredKg: number;
  wastedKg: number;
  trips: number;
  meanTripDistM: number;
  gini: number;
  shirkerShare: number;
  meanBase: number;
  meanUrgency: number;
  meanWellbeing: number;
  haulerWellbeing: number;
  freeRiderWellbeing: number;
  firesideHoursPerAgent: number;
  meanGrievance: number;
  criticisms: number;
  meanTie: number;
  beliefError: number;
  fireOuts: number;
  emberFetches: number;
  relights: number;
  injuries: number;
  bareRingM: number;
}

export interface RunSummary {
  days: number;
  uptime: number;
  uptimeLast100: number;
  eveningLit: number;
  darkAtEnd: boolean;
  fireOuts: number;
  meanFireOutHours: number;
  deliveredKgPerDay: number;
  wastedShare: number;
  pileAtBedKg: number;
  meanTripDistM: number;
  gini: number;
  meanBaseEnd: number;
  meanWellbeing: number;
  meanGrievanceLast100: number;
  criticismsPerDay: number;
  meanTieLast100: number;
  beliefError: number;
  emberFetches: number;
  relights: number;
  injuries: number;
  bareRingEndM: number;
  hash: string;
}

export interface Sim {
  config: Config;
  /** Unmutated starting config snapshot (used for exact replay export even after live 'set' shocks). */
  initialConfig: Config;
  seed: number;
  tick: number;
  ticksPerDay: number;
  dawnTick: number;
  middayTick: number;
  duskTick: number;
  cookEndTick: number;
  bedTick: number;

  rng: RngStreams;
  grid: WoodGrid;
  agents: Agent[];
  relatedness: Float32Array;
  meanRelatedness: Float32Array;

  // Pairwise matrices (n * n): row i = observer/holder, col j = target
  beliefKg: Float64Array;
  seenToday: Float64Array;
  grievance: Float64Array;
  ties: Float64Array;
  sharedFireside: Float64Array;
  criticizedToday: Uint8Array;

  fire: FireState;
  pileKg: number;
  pileMoisture: number;
  expectedNeedKg: number;
  bandUse14Kg: number;
  nearestWoodM: number;
  numFamilies: number;
  hasGrievance: boolean;
  hasTies: boolean;

  // Preallocated scratch buffers (zero-alloc hot loops)
  socialCampBuf: Int32Array;
  socialFamBuf: Int32Array;
  socialFamCounts: Int32Array;
  inLightBuf: Int32Array;
  giniBuf: Float64Array;
  seatKeys: Float64Array;
  seatOrder: Int32Array;
  seatExcl: Uint8Array;

  // Conservation ledger
  initialWoodKg: number;
  burnedKg: number;
  lostKg: number;
  regrownKg: number;

  // Active environment & state
  rainUntilTick: number;
  coldUntilTick: number;
  coldDropC: number;
  rotaCursor: number;
  relightProgressH: number;
  litInCookWindow: boolean;
  yesterdayCooked: boolean;
  familyForageX: Float64Array;
  familyForageY: Float64Array;
  outerSeatedRing: number;

  // Fire-out tracking
  fireOutSinceTick: number;
  fireOutDurationsH: number[];

  // Daily accumulators
  dayNightTicks: number;
  dayUpTicks: number;
  dayEveningTicks: number;
  dayEveningLitTicks: number;
  dayDeliveredKg: number;
  dayWastedKg: number;
  dayFedKg: number;
  dayTrips: number;
  dayTripDistM: number;
  dayPileAtBedKg: number;
  dayCriticisms: number;
  dayFireOuts: number;
  dayEmberFetches: number;
  dayRelights: number;
  dayInjuries: number;

  shocks: Shock[];
  nextShockIdx: number;
  days: DayMetrics[];
  events: SimEvent[];
}

const EPS = 1e-9;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Fast in-module copy of physics.stepFire to avoid 105k cross-module calls per 730-day run. */
function stepFireFast(fire: FireState, dtHours: number, cfg: Config): number {
  const mode = fire.mode;
  if (mode === 'OUT') return 0;
  if (mode === 'EMBERS') {
    const left = fire.emberHoursLeft - dtHours;
    if (left <= 0) {
      fire.emberHoursLeft = 0;
      fire.mode = 'OUT';
      fire.wasBanked = false;
    } else {
      fire.emberHoursLeft = left;
    }
    return 0;
  }
  let rate: number;
  if (mode === 'LIT') {
    const f = cfg.burnFractionPerHour * fire.fuelKg;
    rate = f < cfg.minBurnKgPerHour ? cfg.minBurnKgPerHour : f > cfg.maxBurnKgPerHour ? cfg.maxBurnKgPerHour : f;
  } else {
    rate = cfg.bankedBurnKgPerHour;
  }
  const wantBurn = rate * dtHours;
  if (fire.fuelKg - wantBurn <= cfg.lowFuelKg) {
    const burned = fire.fuelKg;
    fire.fuelKg = 0;
    const banked = mode === 'BANKED';
    fire.mode = 'EMBERS';
    fire.wasBanked = banked;
    fire.emberHoursLeft = banked ? cfg.bankedEmberLifeHours : cfg.emberLifeHours;
    return burned;
  }
  fire.fuelKg -= wantBurn;
  return wantBurn;
}

function firePowerKWFast(fire: FireState, cfg: Config): number {
  const mode = fire.mode;
  let rate: number;
  if (mode === 'LIT') {
    const f = cfg.burnFractionPerHour * fire.fuelKg;
    rate = f < cfg.minBurnKgPerHour ? cfg.minBurnKgPerHour : f > cfg.maxBurnKgPerHour ? cfg.maxBurnKgPerHour : f;
  } else if (mode === 'BANKED') {
    rate = cfg.bankedBurnKgPerHour;
  } else {
    return 0;
  }
  let m = fire.moisture;
  if (m < 0) m = 0;
  else if (m > 0.9) m = 0.9;
  const heat = cfg.dryHeatMJPerKg * (1 - m) - cfg.waterCostMJPerKg * m;
  return (rate * (heat > 0.1 ? heat : 0.1)) / 3.6;
}

function sigmoid(x: number): number {
  if (x >= 20) return 1;
  if (x <= -20) return 0;
  return 1 / (1 + Math.exp(-x));
}

export function formatTickTime(tick: number, ticksPerHour: number): { day: number; time: string } {
  const ticksPerDay = ticksPerHour * 24;
  const day = Math.floor(tick / ticksPerDay) + 1;
  const tod = tick % ticksPerDay;
  const totalMin = Math.floor((tod * 60) / ticksPerHour);
  const hh = Math.floor(totalMin / 60)
    .toString()
    .padStart(2, '0');
  const mm = (totalMin % 60).toString().padStart(2, '0');
  return { day, time: `${hh}:${mm}` };
}

function pushEvent(sim: Sim, kind: SimEvent['kind'], text: string): void {
  const { day, time } = formatTickTime(sim.tick, sim.config.ticksPerHour);
  sim.events.push({ tick: sim.tick, day, time, kind, text });
  if (sim.events.length > 400) sim.events.shift();
}

export function computeGini(values: number[]): number {
  const n = values.length;
  if (n <= 1) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  let total = 0;
  let weighted = 0;
  for (let i = 0; i < n; i++) {
    total += sorted[i];
    weighted += (2 * (i + 1) - n - 1) * sorted[i];
  }
  if (total <= EPS) return 0;
  return clamp(weighted / (n * total), 0, 1);
}

/** Create a brand-new simulation instance. Pure deterministic function of (overrides, seed, shocks). */
export function createSim(overrides: ConfigOverrides = {}, seed = 1, shocks: Shock[] = []): Sim {
  const cfg = createConfig(overrides);
  const rng = createStreams(seed);
  const grid = createWoodGrid(cfg, rng.world);

  const ticksPerDay = cfg.ticksPerHour * 24;
  const dawnTick = 6 * cfg.ticksPerHour;
  const middayTick = 12 * cfg.ticksPerHour;
  const duskTick = (6 + cfg.daylightHours) * cfg.ticksPerHour;
  const cookEndTick = duskTick + 2 * cfg.ticksPerHour;
  const bedTick = duskTick + cfg.eveningHours * cfg.ticksPerHour;

  const n = cfg.groupSize;
  const numFamilies = cfg.singleFamily ? 1 : Math.max(1, Math.round(n / cfg.familySize));
  const expectedNeedKg = expectedDailyWoodKg(n, cfg);
  const fairShare14 = Math.max(1, (expectedNeedKg * cfg.standingMemoryDays) / n);

  // Build balanced archetype assignments (shuffled deterministically across seeds)
  const archList: ArchetypeName[] = [];
  if (cfg.initialArchetype === 'steady') {
    for (let i = 0; i < n; i++) archList.push('Steady hauler');
  } else if (cfg.initialArchetype === 'free-rider') {
    for (let i = 0; i < n; i++) archList.push('Free rider');
  } else {
    const offset = rng.agents.int(ARCHETYPE_NAMES.length);
    for (let i = 0; i < n; i++) archList.push(ARCHETYPE_NAMES[(i + offset) % ARCHETYPE_NAMES.length]);
    for (let i = n - 1; i > 0; i--) {
      const j = rng.agents.int(i + 1);
      const tmp = archList[i];
      archList[i] = archList[j];
      archList[j] = tmp;
    }
  }

  const agents: Agent[] = [];
  for (let i = 0; i < n; i++) {
    const familyId = Math.min(numFamilies - 1, Math.floor((i * numFamilies) / n));
    const archetype = archList[i];
    const baseT = ARCHETYPE_TRAITS[archetype];
    const jitter = cfg.initialArchetype === 'mixed' ? 0.12 : 0;
    const traits: Traits = {
      base: clamp(baseT.base + (jitter ? rng.agents.normal(0, jitter) : 0), -6, 4),
      urgency: clamp(baseT.urgency + (jitter ? rng.agents.normal(0, jitter) : 0), 0, 6),
      reciprocity: clamp(baseT.reciprocity + (jitter ? rng.agents.normal(0, jitter) : 0), 0, 6),
      kin: clamp(baseT.kin + (jitter ? rng.agents.normal(0, jitter) : 0), 0, 7),
      duty: clamp(baseT.duty + (jitter ? rng.agents.normal(0, jitter) : 0), 0, 7),
      shame: clamp(baseT.shame + (jitter ? rng.agents.normal(0, jitter) : 0), 0, 6),
      critic: clamp(baseT.critic + (jitter ? rng.agents.normal(0, jitter * 0.25) : 0), 0, 1),
    };
    const wbRing = new Float64Array(7);
    wbRing.fill(2.0);
    agents.push({
      id: i,
      familyId,
      archetype,
      traits,
      x: grid.campX,
      y: grid.campY,
      task: 'SLEEP',
      targetCell: -1,
      carryKg: 0,
      energyKcal: cfg.energyCapKcal * 0.9,
      foragedTodayKcal: 0,
      leisureHoursToday: 0,
      campDayTicks: 0,
      deliveredTodayKg: 0,
      delivered14Kg: fairShare14,
      totalDeliveredKg: 0,
      hauledToday: false,
      onRotaToday: false,
      critPressure: 0,
      injuryDaysLeft: 0,
      fetchHoursLeft: 0,
      sleepSpeedFactor: 1.0,
      seatRing: 1,
      seatX: grid.campX,
      seatY: grid.campY,
      seatDistM: cfg.ring1RadiusM,
      inv4PiSeatDistSq: 1 / (4 * Math.PI * cfg.ring1RadiusM * cfg.ring1RadiusM),
      todayForageRate: cfg.forageMeanKcalPerHour,
      morningRestUntilTick: dawnTick,
      warmthShortfallSum: 0,
      warmthTicks: 0,
      protectedNightTicks: 0,
      nightTicksTotal: 0,
      firesideHoursToday: 0,
      wellbeingRing: wbRing,
      wellbeingIdx: 0,
      wellbeingCount: 1,
      wellbeing7: 2.0,
    });
  }

  // Pairwise relatedness (0.4 within family, 0 across families)
  const relatedness = new Float32Array(n * n);
  const meanRelatedness = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const r = agents[i].familyId === agents[j].familyId ? 0.4 : 0;
      relatedness[i * n + j] = r;
      sum += r;
    }
    meanRelatedness[i] = n > 1 ? sum / (n - 1) : 0;
  }

  const beliefKg = new Float64Array(n * n);
  beliefKg.fill(fairShare14);
  for (let i = 0; i < n; i++) beliefKg[i * n + i] = fairShare14;

  const fire: FireState = {
    mode: 'BANKED',
    fuelKg: cfg.bankKg,
    moisture: cfg.dryMoisture,
    emberHoursLeft: 0,
    wasBanked: true,
  };

  const pileKg = cfg.initialPileKg;
  const initialWoodKg = totalWoodOnLandKg(grid) + pileKg + fire.fuelKg;
  const initNearCell = findNearestWoodFromCamp(grid, cfg.loadKg);
  const nearestWoodM = initNearCell >= 0 ? grid.distFromCamp[initNearCell] : cfg.worldSizeM * 0.5;

  const sortedShocks = [...shocks].sort((a, b) => a.tick - b.tick);

  const sim: Sim = {
    config: cfg,
    initialConfig: { ...cfg },
    seed,
    tick: 0,
    ticksPerDay,
    dawnTick,
    middayTick,
    duskTick,
    cookEndTick,
    bedTick,
    rng,
    grid,
    agents,
    relatedness,
    meanRelatedness,
    beliefKg,
    seenToday: new Float64Array(n * n),
    grievance: new Float64Array(n * n),
    ties: new Float64Array(n * n),
    sharedFireside: new Float64Array(n * n),
    criticizedToday: new Uint8Array(n * n),
    fire,
    pileKg,
    pileMoisture: cfg.dryMoisture,
    expectedNeedKg,
    bandUse14Kg: expectedNeedKg * cfg.standingMemoryDays,
    nearestWoodM,
    numFamilies,
    hasGrievance: false,
    hasTies: false,
    socialCampBuf: new Int32Array(n),
    socialFamBuf: new Int32Array(numFamilies * n),
    socialFamCounts: new Int32Array(numFamilies),
    inLightBuf: new Int32Array(n),
    giniBuf: new Float64Array(n),
    seatKeys: new Float64Array(n),
    seatOrder: new Int32Array(n),
    seatExcl: new Uint8Array(n),
    initialWoodKg,
    burnedKg: 0,
    lostKg: 0,
    regrownKg: 0,
    rainUntilTick: -1,
    coldUntilTick: -1,
    coldDropC: 0,
    rotaCursor: 0,
    relightProgressH: 0,
    litInCookWindow: false,
    yesterdayCooked: true,
    familyForageX: new Float64Array(numFamilies),
    familyForageY: new Float64Array(numFamilies),
    outerSeatedRing: outermostRingForGroup(n, cfg),
    fireOutSinceTick: -1,
    fireOutDurationsH: [],
    dayNightTicks: 0,
    dayUpTicks: 0,
    dayEveningTicks: 0,
    dayEveningLitTicks: 0,
    dayDeliveredKg: 0,
    dayWastedKg: 0,
    dayFedKg: 0,
    dayTrips: 0,
    dayTripDistM: 0,
    dayPileAtBedKg: pileKg,
    dayCriticisms: 0,
    dayFireOuts: 0,
    dayEmberFetches: 0,
    dayRelights: 0,
    dayInjuries: 0,
    shocks: sortedShocks,
    nextShockIdx: 0,
    days: [],
    events: [],
  };

  seatBand(sim);
  return sim;
}

/** Schedule a shock at the current tick (used by live viewer controls for exact replay, preserving FIFO order). */
export function scheduleShockNow(sim: Sim, shock: ShockInput): void {
  const full = { ...shock, tick: sim.tick } as Shock;
  let insertAt = sim.nextShockIdx;
  while (insertAt < sim.shocks.length && sim.shocks[insertAt].tick <= sim.tick) {
    insertAt++;
  }
  sim.shocks.splice(insertAt, 0, full);
}

/** Wood conservation check: should equal sim.initialWoodKg to floating-point rounding. */
export function currentWoodLedgerKg(sim: Sim): number {
  let total = totalWoodOnLandKg(sim.grid) + sim.pileKg + sim.fire.fuelKg + sim.burnedKg + sim.lostKg - sim.regrownKg;
  for (let i = 0; i < sim.agents.length; i++) total += sim.agents[i].carryKg;
  return total;
}

export function isRaining(sim: Sim): boolean {
  return sim.tick < sim.rainUntilTick;
}

export function currentNightTempC(sim: Sim): number {
  return sim.config.nightAirTempC - (sim.tick < sim.coldUntilTick ? sim.coldDropC : 0);
}

export function fairShare14Kg(sim: Sim): number {
  return Math.max(1.0, sim.bandUse14Kg / sim.agents.length);
}

export function believedStanding(sim: Sim, observerId: number, targetId: number): number {
  const n = sim.agents.length;
  return clamp(sim.beliefKg[observerId * n + targetId] / fairShare14Kg(sim), 0, 2.0);
}

export function meanBelievedStandingOf(sim: Sim, targetId: number): number {
  const n = sim.agents.length;
  if (n <= 1) return 1.0;
  const fs = fairShare14Kg(sim);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    if (i === targetId) continue;
    sum += clamp(sim.beliefKg[i * n + targetId] / fs, 0, 2.0);
  }
  return sum / (n - 1);
}

export function meanGrievanceHeld(sim: Sim, agentId: number): number {
  const n = sim.agents.length;
  if (n <= 1) return 0;
  let sum = 0;
  const row = agentId * n;
  for (let j = 0; j < n; j++) {
    if (j !== agentId) sum += sim.grievance[row + j];
  }
  return sum / (n - 1);
}

export function meanTieStrength(sim: Sim, agentId: number): number {
  const n = sim.agents.length;
  if (n <= 1) return 0;
  let sum = 0;
  const row = agentId * n;
  for (let j = 0; j < n; j++) {
    if (j !== agentId) sum += sim.ties[row + j];
  }
  return sum / (n - 1);
}

/** Trip decision score for agent i given current pile shortfall. */
export function computeTripScore(sim: Sim, agent: Agent, shortfall: number): number {
  const cfg = sim.config;
  const n = sim.agents.length;
  const t = agent.traits;

  // Negative base trait represents aversion to paying the private trip cost.
  // Scales organically with real trip duration (walking + collecting); vanishes when freeTrips is true.
  const distKm = sim.nearestWoodM * 0.001;
  const tripH = cfg.freeTrips
    ? 0
    : distKm / cfg.walkSpeedEmptyKmh + cfg.loadKg / cfg.collectRateKgPerHour + distKm / cfg.walkSpeedLoadedKmh;
  const costScale = cfg.freeTrips ? 0 : tripH / 0.65;
  const baseTerm = t.base < 0 ? t.base * costScale : t.base;

  let score = baseTerm + t.urgency * shortfall;

  if (cfg.kinship) {
    score += t.kin * sim.meanRelatedness[agent.id];
  }

  if (cfg.matching && n > 1) {
    // Share of peers pulling at least 75% of fair share, centered at 0.45 -> [-0.45, +0.55].
    // Strictly bounded so conditional cooperation cannot ignite an unbounded wood race.
    const invThresh = 1 / (0.75 * fairShare14Kg(sim));
    const row = agent.id * n;
    let sumCoop = 0;
    for (let j = 0; j < n; j++) {
      if (j === agent.id) continue;
      const s = sim.beliefKg[row + j] * invThresh;
      sumCoop += s < 1.0 ? s : 1.0;
    }
    const othersCoop = sumCoop / (n - 1) - 0.4;
    score += t.reciprocity * othersCoop;
  }

  if (cfg.rota && agent.onRotaToday) {
    score += t.duty;
  }

  if (cfg.criticism) {
    score += t.shame * agent.critPressure;
    score -= cfg.grievanceWeight * meanGrievanceHeld(sim, agent.id);
  }

  if (cfg.bondingLiftsEffort && cfg.nightTies) {
    score += cfg.bondingStrength * meanTieStrength(sim, agent.id);
  }

  const energyFrac = agent.energyKcal / cfg.energyCapKcal;
  const hunger = cfg.freeTrips || energyFrac >= 0.75 ? 0 : clamp((0.75 - energyFrac) / 0.75, 0, 1);
  score -= cfg.hungerWeight * hunger;
  return score;
}

export function tripProbability(score: number, temperature: number): number {
  return sigmoid(score / Math.max(0.05, temperature));
}

function applyScheduledShocks(sim: Sim): void {
  const cfg = sim.config;
  while (sim.nextShockIdx < sim.shocks.length && sim.shocks[sim.nextShockIdx].tick <= sim.tick) {
    const s = sim.shocks[sim.nextShockIdx++];
    if (s.type === 'rain') {
      sim.rainUntilTick = Math.max(sim.rainUntilTick, sim.tick + s.days * sim.ticksPerDay);
      pushEvent(sim, 'shock', `Rain began (${s.days} day${s.days === 1 ? '' : 's'}).`);
    } else if (s.type === 'cold') {
      sim.coldUntilTick = Math.max(sim.coldUntilTick, sim.tick + s.days * sim.ticksPerDay);
      sim.coldDropC = s.dropC ?? cfg.coldSnapDropC;
      pushEvent(sim, 'shock', `Cold snap began (-${sim.coldDropC}°C for ${s.days} days).`);
    } else if (s.type === 'illness') {
      const targetId = s.agentId !== undefined ? clamp(s.agentId, 0, sim.agents.length - 1) : sim.rng.social.int(sim.agents.length);
      sim.agents[targetId].injuryDaysLeft = Math.max(sim.agents[targetId].injuryDaysLeft, s.days);
      pushEvent(sim, 'shock', `Agent ${targetId} fell ill for ${s.days} days.`);
    } else if (s.type === 'douse') {
      if (sim.fire.mode !== 'OUT') {
        sim.lostKg += sim.fire.fuelKg;
        sim.fire.fuelKg = 0;
        sim.fire.mode = 'OUT';
        sim.fire.emberHoursLeft = 0;
        sim.fire.wasBanked = false;
        recordFireOut(sim, 'Fire was doused.');
      }
    } else if (s.type === 'removePile') {
      sim.lostKg += sim.pileKg;
      sim.pileKg = 0;
      pushEvent(sim, 'shock', 'Camp firewood pile was cleared.');
    } else if (s.type === 'set') {
      (sim.config as Record<string, unknown>)[s.key] = s.value;
      pushEvent(sim, 'control', `Set ${s.key} = ${String(s.value)}.`);
    }
  }
}

function recordFireOut(sim: Sim, reason: string): void {
  sim.dayFireOuts++;
  if (sim.fireOutSinceTick < 0) sim.fireOutSinceTick = sim.tick;
  pushEvent(sim, 'fire', `${reason} (pile: ${sim.pileKg.toFixed(1)} kg).`);
}

function closeFireOutIfActive(sim: Sim): void {
  if (sim.fireOutSinceTick >= 0) {
    const durH = (sim.tick - sim.fireOutSinceTick) / sim.config.ticksPerHour;
    sim.fireOutDurationsH.push(durH);
    sim.fireOutSinceTick = -1;
  }
}

function assignDailyForagePatches(sim: Sim): void {
  const numF = sim.familyForageX.length;
  for (let f = 0; f < numF; f++) {
    const angle = sim.rng.forage.next() * Math.PI * 2;
    const r = 180 + sim.rng.forage.next() * 220;
    sim.familyForageX[f] = clamp(sim.grid.campX + Math.cos(angle) * r, 25, sim.config.worldSizeM - 25);
    sim.familyForageY[f] = clamp(sim.grid.campY + Math.sin(angle) * r, 25, sim.config.worldSizeM - 25);
  }
}

function isAnyoneFetchingEmbers(sim: Sim): boolean {
  for (let i = 0; i < sim.agents.length; i++) {
    if (sim.agents[i].task === 'FETCH_EMBERS') return true;
  }
  return false;
}

function deliverWoodToPile(sim: Sim, agent: Agent, kg: number): void {
  if (kg <= EPS) return;
  const wet = isRaining(sim);
  const incomingM = wet ? sim.config.wetMoisture : sim.config.dryMoisture;
  const total = sim.pileKg + kg;
  sim.pileMoisture = (sim.pileKg * sim.pileMoisture + kg * incomingM) / total;

  // Wasted wood = portion landing when pile already covered daily expected need
  const alreadyNeed = Math.max(0, sim.expectedNeedKg - sim.pileKg);
  const wasted = Math.max(0, kg - alreadyNeed);
  sim.pileKg = total;
  sim.dayDeliveredKg += kg;
  sim.dayWastedKg += wasted;

  agent.deliveredTodayKg += kg;
  agent.totalDeliveredKg += kg;
  agent.carryKg = 0;

  // Local observation: everyone currently at camp sees who brought wood
  const n = sim.agents.length;
  const campX = sim.grid.campX;
  const campY = sim.grid.campY;
  for (let obs = 0; obs < n; obs++) {
    if (obs === agent.id) continue;
    const o = sim.agents[obs];
    if (o.task === 'FETCH_EMBERS') continue;
    const dx = o.x - campX;
    const dy = o.y - campY;
    if (dx * dx + dy * dy <= 1225) {
      sim.seenToday[obs * n + agent.id] += kg;
    }
  }
}

function startWoodTrip(sim: Sim, agent: Agent): void {
  const cfg = sim.config;
  const cell = findNearestWoodFromCamp(sim.grid, cfg.loadKg);
  if (cell < 0) {
    agent.task = 'FORAGE';
    return;
  }
  sim.nearestWoodM = sim.grid.distFromCamp[cell];
  agent.hauledToday = true;
  sim.dayTrips++;
  sim.dayTripDistM += sim.nearestWoodM;

  if (cfg.freeTrips) {
    // Null check X1(a): instant, zero-cost delivery from land (still conserves wood!)
    const take = Math.min(cfg.loadKg, sim.grid.cells[cell]);
    sim.grid.cells[cell] -= take;
    deliverWoodToPile(sim, agent, take);
    agent.task = 'FORAGE';
    return;
  }

  agent.targetCell = cell;
  agent.task = 'WALK_WOOD';
}

function runWoodDecisions(sim: Sim, isDawn: boolean): void {
  const cfg = sim.config;
  const maxPile = sim.expectedNeedKg * cfg.maxPileDays;
  const pileFull = sim.pileKg >= maxPile;
  const sf = clamp((sim.expectedNeedKg - sim.pileKg) / Math.max(1, sim.expectedNeedKg), 0, 1);

  // At midday, only decide if pile is actually short
  if (!isDawn && sf <= 0.05) return;

  // Simultaneous decision from the same pile reading (allows coordination failures!)
  const chosen: Agent[] = [];
  for (let i = 0; i < sim.agents.length; i++) {
    const a = sim.agents[i];
    if (a.task === 'FETCH_EMBERS' || a.injuryDaysLeft > 0 || a.energyKcal <= 200) {
      if (isDawn && a.task !== 'FETCH_EMBERS') a.task = 'FORAGE';
      continue;
    }
    if (!isDawn && (a.task === 'WALK_WOOD' || a.task === 'COLLECT_WOOD' || a.task === 'RETURN_WOOD')) {
      continue;
    }
    if (pileFull) {
      if (isDawn) a.task = 'FORAGE';
      continue;
    }
    const score = computeTripScore(sim, a, sf);
    const prob = tripProbability(score, cfg.temperature);
    if (sim.rng.decide.chance(prob)) {
      chosen.push(a);
    } else if (isDawn) {
      a.task = 'FORAGE';
    }
  }

  for (let i = 0; i < chosen.length; i++) {
    startWoodTrip(sim, chosen[i]);
  }
}

function seatBand(sim: Sim): void {
  const cfg = sim.config;
  const agents = sim.agents;
  const n = agents.length;
  const order = sim.seatOrder;
  const keys = sim.seatKeys;
  const excl = sim.seatExcl;
  let atCampCount = 0;

  for (let i = 0; i < n; i++) {
    if (agents[i].task !== 'FETCH_EMBERS') {
      order[atCampCount++] = i;
      excl[i] = 0;
    }
  }
  if (atCampCount === 0) {
    sim.outerSeatedRing = 1;
    return;
  }

  const fs = fairShare14Kg(sim);
  if (cfg.seatExclusion && n > 1) {
    const threshKg = cfg.exclusionThreshold * fs;
    const beliefKg = sim.beliefKg;
    const majority = (n - 1) * 0.5;
    for (let k = 0; k < atCampCount; k++) {
      const target = order[k];
      let lowVotes = 0;
      for (let obs = 0; obs < n; obs++) {
        if (obs !== target && beliefKg[obs * n + target] < threshKg) lowVotes++;
      }
      if (lowVotes > majority) excl[target] = 1;
    }
  }

  const sp = cfg.seatPriority;
  const invSp = 1 - sp;
  const rng = sim.rng.agents;
  let normalCount = 0;
  let exclCount = 0;

  for (let k = 0; k < atCampCount; k++) {
    const id = order[k];
    const randKey = rng.next();
    const stand = sp > 0 ? meanBelievedStandingOf(sim, id) : 0;
    keys[id] = sp * stand + invSp * randKey;
    if (excl[id]) exclCount++;
    else normalCount++;
  }

  // Insertion sort (tiny N <= 60, zero allocations): normal descending first, then excluded descending
  for (let i = 1; i < atCampCount; i++) {
    const id = order[i];
    const idExcl = excl[id];
    const idKey = keys[id];
    let j = i - 1;
    while (j >= 0) {
      const prev = order[j];
      const prevExcl = excl[prev];
      if (prevExcl < idExcl || (prevExcl === idExcl && keys[prev] >= idKey)) break;
      order[j + 1] = prev;
      j--;
    }
    order[j + 1] = id;
  }

  let ring = 1;
  let slot = 0;
  let cap = ringCapacity(ring, cfg);
  let r = ringRadiusM(ring, cfg);
  let inv4Pi = 1 / (4 * Math.PI * Math.max(0.25, r) * Math.max(0.25, r));
  let maxNonExcludedRing = 1;
  const campX = sim.grid.campX;
  const campY = sim.grid.campY;
  const twoPi = Math.PI * 2;

  for (let idx = 0; idx < normalCount; idx++) {
    if (slot >= cap) {
      ring++;
      slot = 0;
      cap = ringCapacity(ring, cfg);
      r = ringRadiusM(ring, cfg);
      const dEff = r > 0.25 ? r : 0.25;
      inv4Pi = 1 / (4 * Math.PI * dEff * dEff);
    }
    const agent = agents[order[idx]];
    const angle = (slot / cap) * twoPi;
    agent.seatRing = ring;
    agent.seatX = campX + Math.cos(angle) * r;
    agent.seatY = campY + Math.sin(angle) * r;
    agent.seatDistM = r;
    agent.inv4PiSeatDistSq = inv4Pi;
    agent.x = agent.seatX;
    agent.y = agent.seatY;
    if (ring > maxNonExcludedRing) maxNonExcludedRing = ring;
    slot++;
  }

  if (exclCount > 0 && slot > 0) {
    ring = ring + 1 > 2 ? ring + 1 : 2;
    slot = 0;
    cap = ringCapacity(ring, cfg);
    r = ringRadiusM(ring, cfg);
    const dEff = r > 0.25 ? r : 0.25;
    inv4Pi = 1 / (4 * Math.PI * dEff * dEff);
  }

  for (let idx = normalCount; idx < atCampCount; idx++) {
    if (slot >= cap) {
      ring++;
      slot = 0;
      cap = ringCapacity(ring, cfg);
      r = ringRadiusM(ring, cfg);
      const dEff = r > 0.25 ? r : 0.25;
      inv4Pi = 1 / (4 * Math.PI * dEff * dEff);
    }
    const agent = agents[order[idx]];
    const angle = (slot / cap) * twoPi;
    agent.seatRing = ring;
    agent.seatX = campX + Math.cos(angle) * r;
    agent.seatY = campY + Math.sin(angle) * r;
    agent.seatDistM = r;
    agent.inv4PiSeatDistSq = inv4Pi;
    agent.x = agent.seatX;
    agent.y = agent.seatY;
    slot++;
  }

  sim.outerSeatedRing = maxNonExcludedRing;
}

function handleDawn(sim: Sim): void {
  const cfg = sim.config;
  const n = sim.agents.length;

  sim.seenToday.fill(0);
  sim.criticizedToday.fill(0);
  sim.litInCookWindow = false;
  sim.relightProgressH = 0;
  assignDailyForagePatches(sim);
  const nearCell = findNearestWoodFromCamp(sim.grid, cfg.loadKg);
  sim.nearestWoodM = nearCell >= 0 ? sim.grid.distFromCamp[nearCell] : cfg.worldSizeM * 0.5;
  const maxMorningRestTicks = Math.floor(cfg.daylightHours * cfg.ticksPerHour * 0.375);

  for (let i = 0; i < n; i++) {
    const a = sim.agents[i];
    // Roll night injury from last night's exposure
    if (!cfg.zeroFireBenefit && a.nightTicksTotal > 0 && a.injuryDaysLeft === 0) {
      const protFrac = a.protectedNightTicks / a.nightTicksTotal;
      const pInj = (1 - protFrac) * cfg.nightInjuryDark + protFrac * cfg.nightInjuryLit;
      if (sim.rng.fire.chance(pInj)) {
        a.injuryDaysLeft = cfg.injuryDays;
        sim.dayInjuries++;
        pushEvent(sim, 'social', `Agent ${a.id} suffered a night injury (${cfg.injuryDays} days).`);
      }
    } else if (a.injuryDaysLeft > 0) {
      a.injuryDaysLeft--;
    }

    const dailyForageSd = cfg.forageSdKcalPerHour / Math.sqrt(cfg.ticksPerHour * 5);
    a.todayForageRate = Math.max(0, sim.rng.forage.normal(cfg.forageMeanKcalPerHour, dailyForageSd));
    a.morningRestUntilTick =
      a.energyKcal > cfg.energyCapKcal * 0.45 ? sim.dawnTick + sim.rng.forage.int(maxMorningRestTicks + 1) : sim.dawnTick;

    a.foragedTodayKcal = 0;
    a.leisureHoursToday = 0;
    a.campDayTicks = 0;
    a.deliveredTodayKg = 0;
    a.hauledToday = false;
    a.onRotaToday = false;
    a.firesideHoursToday = 0;
    a.warmthShortfallSum = 0;
    a.warmthTicks = 0;
    a.protectedNightTicks = 0;
    a.nightTicksTotal = 0;
  }

  // If fire is OUT and band cannot make fire, seek a volunteer to trek for embers
  // (A lone agent with no firewood must haul wood first before fetching embers.)
  if (sim.fire.mode === 'OUT' && !cfg.fireMaking && (n > 1 || sim.pileKg >= 2.0) && !isAnyoneFetchingEmbers(sim)) {
    const volunteers: Agent[] = [];
    for (let i = 0; i < n; i++) {
      const a = sim.agents[i];
      if (a.injuryDaysLeft > 0 || a.energyKcal <= 500) continue;
      // 18h ember-fetch trek carries much higher private effort than a routine wood trip
      const score = computeTripScore(sim, a, 1.0) - 1.3;
      if (sim.rng.decide.chance(tripProbability(score, cfg.temperature))) {
        volunteers.push(a);
      }
    }
    if (volunteers.length > 0) {
      const chosen = volunteers[sim.rng.decide.int(volunteers.length)];
      chosen.task = 'FETCH_EMBERS';
      chosen.fetchHoursLeft = cfg.emberFetchHours;
      chosen.hauledToday = true;
      sim.dayEmberFetches++;
      pushEvent(sim, 'fire', `Agent ${chosen.id} set out to fetch embers (${cfg.emberFetchHours}h trek).`);
    }
  }

  // Rota (M6): assign exact number of healthy haulers needed to cover shortfall
  if (cfg.rota) {
    const deficit = Math.max(0, sim.expectedNeedKg - sim.pileKg);
    const needCount = deficit > 1 ? Math.min(n, Math.ceil(deficit / cfg.loadKg)) : 0;
    let assigned = 0;
    for (let tries = 0; tries < n && assigned < needCount; tries++) {
      const idx = (sim.rotaCursor + tries) % n;
      const a = sim.agents[idx];
      if (a.injuryDaysLeft === 0 && a.task !== 'FETCH_EMBERS') {
        a.onRotaToday = true;
        assigned++;
        sim.rotaCursor = (idx + 1) % n;
      }
    }
  }

  runWoodDecisions(sim, true);
}

function stepDaylightAgents(sim: Sim, dtHours: number, tod: number): void {
  const cfg = sim.config;
  const grid = sim.grid;
  const campX = grid.campX;
  const campY = grid.campY;
  const hoursLeftDay = (sim.duskTick - tod) * dtHours;
  const stepEmptyM = cfg.walkSpeedEmptyKmh * 1000 * dtHours;
  const stepLoadedM = cfg.walkSpeedLoadedKmh * 1000 * dtHours;
  const kcalRestDt = cfg.kcalRest * dtHours;
  const kcalWalkDt = cfg.kcalWalk * dtHours;
  const kcalForageDt = cfg.kcalForage * dtHours;
  const kcalCarryDt = cfg.kcalCarry * dtHours;
  const cookMult = sim.yesterdayCooked && !cfg.zeroFireBenefit ? cfg.cookingMultiplier : 1.0;
  const targetReserve = cfg.energyCapKcal * 0.96;
  const agents = sim.agents;
  const n = agents.length;

  for (let i = 0; i < n; i++) {
    const a = agents[i];
    const task = a.task;

    if (task === 'REST') {
      a.x = campX;
      a.y = campY;
      a.campDayTicks++;
      a.leisureHoursToday += dtHours;
      a.energyKcal = a.energyKcal > kcalRestDt ? a.energyKcal - kcalRestDt : 0;
      continue;
    }

    if (task === 'FORAGE') {
      // Staggered morning rest at camp so camp observation spans all daylight hours
      if (tod < a.morningRestUntilTick) {
        const cdx = a.x - campX;
        const cdy = a.y - campY;
        if (cdx * cdx + cdy * cdy <= 1225) {
          a.campDayTicks++;
          a.leisureHoursToday += dtHours;
          a.energyKcal = a.energyKcal > kcalRestDt ? a.energyKcal - kcalRestDt : 0;
          continue;
        }
      }

      const projected = a.energyKcal + a.foragedTodayKcal * cookMult;
      if (projected >= targetReserve) {
        const dx = campX - a.x;
        const dy = campY - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 <= stepEmptyM * stepEmptyM) {
          a.x = campX;
          a.y = campY;
          a.task = 'REST';
          a.campDayTicks++;
          a.leisureHoursToday += dtHours;
          a.energyKcal = a.energyKcal > kcalRestDt ? a.energyKcal - kcalRestDt : 0;
        } else {
          const invD = stepEmptyM / Math.sqrt(d2);
          a.x += dx * invD;
          a.y += dy * invD;
          a.energyKcal = a.energyKcal > kcalWalkDt ? a.energyKcal - kcalWalkDt : 0;
        }
        continue;
      }

      const fx = sim.familyForageX[a.familyId];
      const fy = sim.familyForageY[a.familyId];
      const dx = fx - a.x;
      const dy = fy - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > stepEmptyM * stepEmptyM) {
        const invD = stepEmptyM / Math.sqrt(d2);
        a.x += dx * invD;
        a.y += dy * invD;
        a.energyKcal = a.energyKcal > kcalWalkDt ? a.energyKcal - kcalWalkDt : 0;
      } else {
        a.x = fx;
        a.y = fy;
        const speed = (a.injuryDaysLeft > 0 ? 0.5 : 1.0) * a.sleepSpeedFactor;
        a.foragedTodayKcal += a.todayForageRate * speed * dtHours;
        a.energyKcal = a.energyKcal > kcalForageDt ? a.energyKcal - kcalForageDt : 0;
      }
      continue;
    }

    if (task === 'WALK_WOOD') {
      const tx = cellCenterX(grid, a.targetCell);
      const ty = cellCenterY(grid, a.targetCell);
      const dx = tx - a.x;
      const dy = ty - a.y;
      const d2 = dx * dx + dy * dy;
      a.energyKcal = a.energyKcal > kcalWalkDt ? a.energyKcal - kcalWalkDt : 0;
      if (d2 <= stepEmptyM * stepEmptyM) {
        a.x = tx;
        a.y = ty;
        a.task = 'COLLECT_WOOD';
      } else {
        const invD = stepEmptyM / Math.sqrt(d2);
        a.x += dx * invD;
        a.y += dy * invD;
      }
      continue;
    }

    if (task === 'COLLECT_WOOD') {
      const dxH = a.x - campX;
      const dyH = a.y - campY;
      const distHome = Math.sqrt(dxH * dxH + dyH * dyH);
      const returnHours = distHome / (cfg.walkSpeedLoadedKmh * 1000);
      if (returnHours + dtHours >= hoursLeftDay && a.carryKg > 0) {
        a.task = 'RETURN_WOOD';
        continue;
      }

      const avail = grid.cells[a.targetCell];
      const slow = avail < 10 ? Math.max(0.2, avail * 0.1) : 1.0;
      const want = Math.min(cfg.loadKg - a.carryKg, cfg.collectRateKgPerHour * slow * dtHours);
      const take = Math.min(avail, want);
      grid.cells[a.targetCell] -= take;
      a.carryKg += take;
      a.energyKcal = a.energyKcal > kcalForageDt ? a.energyKcal - kcalForageDt : 0;

      if (a.carryKg >= cfg.loadKg - 1e-4) {
        a.task = 'RETURN_WOOD';
      } else if (grid.cells[a.targetCell] < 0.5) {
        const nextCell = findNearestWoodFromPoint(grid, a.x, a.y);
        if (nextCell >= 0) {
          a.targetCell = nextCell;
          a.task = 'WALK_WOOD';
        } else {
          a.task = a.carryKg > 0 ? 'RETURN_WOOD' : 'FORAGE';
        }
      }
      continue;
    }

    if (task === 'RETURN_WOOD') {
      const dx = campX - a.x;
      const dy = campY - a.y;
      const d2 = dx * dx + dy * dy;
      a.energyKcal = a.energyKcal > kcalCarryDt ? a.energyKcal - kcalCarryDt : 0;
      if (d2 <= stepLoadedM * stepLoadedM) {
        a.x = campX;
        a.y = campY;
        deliverWoodToPile(sim, a, a.carryKg);
        a.task = 'FORAGE';
      } else {
        const invD = stepLoadedM / Math.sqrt(d2);
        a.x += dx * invD;
        a.y += dy * invD;
      }
      continue;
    }

    if (task === 'FETCH_EMBERS') {
      a.fetchHoursLeft -= dtHours;
      // Net energy drain on trek (assuming light trail rations/snacking; exhausting without starving to 0)
      const trekDrain = Math.max(0, (cfg.kcalWalk - cfg.kcalRest) * 0.7) * dtHours;
      a.energyKcal = a.energyKcal > trekDrain ? a.energyKcal - trekDrain : 0;
      // Visual position: walk outward toward north-east edge and return
      const frac = clamp(1 - a.fetchHoursLeft / Math.max(1, cfg.emberFetchHours), 0, 1);
      const out = frac < 0.5 ? frac * 2 : (1 - frac) * 2;
      a.x = campX + out * (cfg.worldSizeM * 0.45);
      a.y = campY - out * (cfg.worldSizeM * 0.35);
      if (a.fetchHoursLeft <= 0) {
        a.x = campX;
        a.y = campY;
        a.task = 'FORAGE';
        if (sim.fire.mode === 'OUT') {
          const wet = isRaining(sim);
          sim.fire.mode = 'EMBERS';
          sim.fire.fuelKg = 0;
          sim.fire.moisture = wet ? cfg.wetMoisture : cfg.dryMoisture;
          sim.fire.emberHoursLeft = wet ? cfg.emberLifeHours : cfg.bankedEmberLifeHours;
          sim.fire.wasBanked = !wet;
          closeFireOutIfActive(sim);
          pushEvent(sim, 'fire', `Agent ${a.id} returned with live embers.`);
        }
      }
      continue;
    }
  }
}

function processSocialGroup(sim: Sim, buf: Int32Array, offset: number, m: number, fs: number): void {
  if (m < 2) return;
  const cfg = sim.config;
  const n = sim.agents.length;
  const rng = sim.rng.social;

  // Reputation / Gossip (M3)
  if (cfg.reputation && n >= 3) {
    const gossipChance = cfg.gossipChance;
    const gossipTrust = cfg.gossipTrust;
    const beliefKg = sim.beliefKg;
    // Uniform noise with exact sd = 0.05 -> half-width sqrt(3)*0.05 = 0.0866025 -> span 0.173205
    const noiseSpan = 0.17320508;
    for (let aIdx = 0; aIdx < m; aIdx++) {
      const i = buf[offset + aIdx];
      const rowI = i * n;
      for (let bIdx = aIdx + 1; bIdx < m; bIdx++) {
        if (!rng.chance(gossipChance)) continue;
        const j = buf[offset + bIdx];
        const rowJ = j * n;
        let k = rng.int(n - 2);
        const lo = i < j ? i : j;
        const hi = i < j ? j : i;
        if (k >= lo) k++;
        if (k >= hi) k++;
        const bi = beliefKg[rowI + k];
        const bj = beliefKg[rowJ + k];
        const noiseI = 1 + (rng.next() - 0.5) * noiseSpan;
        const noiseJ = 1 + (rng.next() - 0.5) * noiseSpan;
        const nextI = bi + gossipTrust * (bj * noiseI - bi);
        const nextJ = bj + gossipTrust * (bi * noiseJ - bj);
        beliefKg[rowI + k] = nextI > 0 ? nextI : 0;
        beliefKg[rowJ + k] = nextJ > 0 ? nextJ : 0;
      }
    }
  }

  // Criticism (M4)
  if (cfg.criticism) {
    const invFs = 1 / fs;
    // When the fire is OUT (dark-camp crisis), camp tensions are raw and tolerance tightens
    const critThresh = sim.fire.mode === 'OUT' ? Math.max(cfg.criticThreshold, 0.85) : cfg.criticThreshold;
    const critPressAdd = 0.35 * cfg.criticismStrength;
    const grievAdd = cfg.grievanceFromCriticism * cfg.criticismStrength;
    const beliefKg = sim.beliefKg;
    const critToday = sim.criticizedToday;
    const grievance = sim.grievance;
    const agents = sim.agents;

    for (let aIdx = 0; aIdx < m; aIdx++) {
      const criticId = buf[offset + aIdx];
      const critic = agents[criticId];
      const criticProb = critic.traits.critic;
      const rowC = criticId * n;
      for (let bIdx = 0; bIdx < m; bIdx++) {
        if (aIdx === bIdx) continue;
        const targetId = buf[offset + bIdx];
        const pairIdx = rowC + targetId;
        if (critToday[pairIdx]) continue;
        if (beliefKg[pairIdx] * invFs >= critThresh) continue;
        if (!rng.chance(criticProb)) continue;

        critToday[pairIdx] = 1;
        const target = agents[targetId];
        target.critPressure = Math.min(1.0, target.critPressure + critPressAdd);
        const gIdx = targetId * n + criticId;
        const nextG = grievance[gIdx] + grievAdd;
        grievance[gIdx] = nextG < 1.0 ? nextG : 1.0;
        // Bilateral friction: public confrontation also sours the critic's feeling toward the shirker
        const gRev = grievance[pairIdx] + grievAdd * 0.35;
        grievance[pairIdx] = gRev < 1.0 ? gRev : 1.0;
        sim.hasGrievance = true;
        critic.leisureHoursToday = critic.leisureHoursToday > 0.1 ? critic.leisureHoursToday - 0.1 : 0;
        sim.dayCriticisms++;
      }
    }
  }
}

function runDaylightSocialHour(sim: Sim): void {
  const cfg = sim.config;
  if (!cfg.reputation && !cfg.criticism) return;

  const n = sim.agents.length;
  const campX = sim.grid.campX;
  const campY = sim.grid.campY;
  const fs = fairShare14Kg(sim);

  const campBuf = sim.socialCampBuf;
  const famBuf = sim.socialFamBuf;
  const famCounts = sim.socialFamCounts;
  famCounts.fill(0);
  let campCount = 0;

  for (let i = 0; i < n; i++) {
    const a = sim.agents[i];
    const task = a.task;
    if (task === 'FETCH_EMBERS' || task === 'WALK_WOOD' || task === 'COLLECT_WOOD' || task === 'RETURN_WOOD') continue;
    const dx = a.x - campX;
    const dy = a.y - campY;
    if (dx * dx + dy * dy <= 1225) {
      campBuf[campCount++] = i;
    } else if (task === 'FORAGE') {
      const f = a.familyId;
      famBuf[f * n + famCounts[f]++] = i;
    }
  }

  processSocialGroup(sim, campBuf, 0, campCount, fs);
  for (let f = 0; f < sim.numFamilies; f++) {
    if (famCounts[f] >= 2) processSocialGroup(sim, famBuf, f * n, famCounts[f], fs);
  }
}

function handleDusk(sim: Sim): void {
  const cfg = sim.config;
  const n = sim.agents.length;

  // Everyone except active ember fetchers returns to camp & delivers any partial wood
  for (let i = 0; i < n; i++) {
    const a = sim.agents[i];
    if (a.task === 'FETCH_EMBERS') continue;
    a.x = sim.grid.campX;
    a.y = sim.grid.campY;
    if (a.carryKg > 0) deliverWoodToPile(sim, a, a.carryKg);
    a.task = 'REST';
  }

  // Rota skip penalty: visible to everyone at camp
  if (cfg.rota) {
    for (let i = 0; i < n; i++) {
      const a = sim.agents[i];
      if (a.onRotaToday && a.deliveredTodayKg < cfg.loadKg * 0.5) {
        for (let obs = 0; obs < n; obs++) {
          if (obs === i) continue;
          sim.beliefKg[obs * n + i] *= cfg.rotaSkipFactor;
        }
        pushEvent(sim, 'social', `Agent ${a.id} skipped their rota turn.`);
      }
    }
  }

  // Eat raw foraged calories now (cooking bonus added at 20:00 if fire was lit)
  for (let i = 0; i < n; i++) {
    const a = sim.agents[i];
    if (a.task === 'FETCH_EMBERS') continue;
    a.energyKcal = Math.min(cfg.energyCapKcal, a.energyKcal + a.foragedTodayKcal);
  }

  // Seat everyone around hearth
  seatBand(sim);

  // Stir banked fire or revive embers with 1 kg from pile
  if (sim.fire.mode === 'BANKED') {
    sim.fire.mode = 'LIT';
    sim.fire.wasBanked = false;
  } else if (sim.fire.mode === 'EMBERS' && sim.pileKg >= 1.0) {
    const canRevive = !isRaining(sim) || sim.rng.fire.chance(clamp((1 - sim.pileMoisture) * 0.4, 0.05, 0.4));
    if (canRevive) {
      sim.pileKg -= 1.0;
      sim.dayFedKg += 1.0;
      addFuelToFire(sim.fire, 1.0, sim.pileMoisture);
      sim.fire.mode = 'LIT';
      sim.fire.emberHoursLeft = 0;
      sim.fire.wasBanked = false;
    }
  }
}

function rainWetFactor(moisture: number, cfg: Config): number {
  const span = Math.max(0.01, cfg.wetMoisture - cfg.dryMoisture);
  return 1 + 2 * clamp((moisture - cfg.dryMoisture) / span, 0, 1);
}

function stepEveningTick(sim: Sim, dtHours: number, tod: number): void {
  const cfg = sim.config;
  const n = sim.agents.length;
  const raining = isRaining(sim);

  sim.dayEveningTicks++;
  sim.dayNightTicks++;

  // Try fire-making relight if OUT and fireMaking is on
  if (sim.fire.mode === 'OUT' && cfg.fireMaking && sim.pileKg >= 1.0) {
    sim.relightProgressH += dtHours;
    if (sim.relightProgressH >= cfg.relightHours - 1e-6) {
      sim.relightProgressH = 0;
      const pRelight = raining ? cfg.relightSuccessProb * Math.max(0.15, 1 - sim.pileMoisture) : cfg.relightSuccessProb;
      if (sim.rng.fire.chance(pRelight)) {
        sim.pileKg -= 1.0;
        sim.dayFedKg += 1.0;
        addFuelToFire(sim.fire, 1.0, sim.pileMoisture);
        sim.fire.mode = 'LIT';
        sim.fire.emberHoursLeft = 0;
        sim.dayRelights++;
        closeFireOutIfActive(sim);
        pushEvent(sim, 'fire', 'Band sparked a new fire.');
      }
    }
  } else if (sim.fire.mode === 'EMBERS' && sim.pileKg >= 1.0) {
    const canRevive = !raining || sim.rng.fire.chance(clamp((1 - sim.pileMoisture) * 0.35, 0.05, 0.35));
    if (canRevive) {
      sim.pileKg -= 1.0;
      sim.dayFedKg += 1.0;
      addFuelToFire(sim.fire, 1.0, sim.pileMoisture);
      sim.fire.mode = 'LIT';
      sim.fire.emberHoursLeft = 0;
      sim.fire.wasBanked = false;
    }
  }

  // Feed active fire toward comfort burn rate for outermost non-excluded seated ring
  const airTemp = currentNightTempC(sim);
  if (sim.fire.mode === 'LIT' && sim.pileKg > EPS) {
    const rawTarget = clamp(
      comfortBurnKgPerHour(sim.outerSeatedRing, sim.fire.moisture, airTemp, cfg),
      cfg.minBurnKgPerHour,
      cfg.maxBurnKgPerHour,
    );
    const thrift = clamp(sim.pileKg / Math.max(1, sim.expectedNeedKg), 0, 1);
    const targetBurn = Math.max(cfg.minBurnKgPerHour, rawTarget * thrift);
    const targetFuel = targetBurn / cfg.burnFractionPerHour;
    const needAdd = Math.max(0, targetFuel - sim.fire.fuelKg);
    const add = Math.min(sim.pileKg, needAdd);
    if (add > EPS) {
      sim.pileKg -= add;
      sim.dayFedKg += add;
      addFuelToFire(sim.fire, add, sim.pileMoisture);
    }
  }

  // Burn fire
  const prevMode = sim.fire.mode;
  const burned = stepFireFast(sim.fire, dtHours, cfg);
  sim.burnedKg += burned;

  // Rain hazard (lower while awake tending than overnight, scales with wood moisture)
  if (raining && sim.fire.mode !== 'OUT') {
    const wf = rainWetFactor(sim.fire.moisture, cfg);
    const pDouse = (sim.fire.mode === 'LIT' ? 0.45 : 1.5) * cfg.rainDouseProbPerHour * wf * dtHours;
    if (sim.rng.fire.chance(pDouse)) {
      if (sim.fire.mode === 'LIT') {
        sim.lostKg += sim.fire.fuelKg;
        sim.fire.fuelKg = 0;
        sim.fire.mode = 'EMBERS';
        sim.fire.emberHoursLeft = cfg.emberLifeHours;
        pushEvent(sim, 'fire', 'Rain beat the fire down to embers.');
      } else if (sim.fire.mode === 'EMBERS') {
        sim.fire.mode = 'OUT';
        sim.fire.emberHoursLeft = 0;
        recordFireOut(sim, 'Rain put out the embers.');
      }
    }
  }

  if (prevMode !== 'OUT' && sim.fire.mode === 'OUT') {
    recordFireOut(sim, 'The fire died out.');
  }

  const isLit = sim.fire.mode === 'LIT';
  if (isLit) {
    sim.dayEveningLitTicks++;
    sim.dayUpTicks++;
    if (tod < sim.cookEndTick) sim.litInCookWindow = true;
  } else if (sim.fire.mode === 'BANKED') {
    sim.dayUpTicks++;
  }

  // Apply cooking bonus at 20:00 if fire was LIT during 18:00-20:00
  if (tod === sim.cookEndTick) {
    sim.yesterdayCooked = sim.litInCookWindow;
    if (sim.litInCookWindow && !cfg.zeroFireBenefit) {
      const bonusFactor = cfg.cookingMultiplier - 1;
      for (let i = 0; i < n; i++) {
        const a = sim.agents[i];
        if (a.task === 'FETCH_EMBERS') continue;
        a.energyKcal = Math.min(cfg.energyCapKcal, a.energyKcal + a.foragedTodayKcal * bonusFactor);
      }
    }
  }

  // Warmth, light, cold drain, and fireside hours (hoisted per-tick constants)
  const pKW = isLit ? firePowerKWFast(sim.fire, cfg) : 0;
  const litR = isLit ? cfg.lightRadiusMPerSqrtKW * Math.sqrt(pKW > 0 ? pKW : 0) : 0;
  const diffTemp = cfg.comfortTempC - airTemp;
  const needed = diffTemp > 0 ? diffTemp * cfg.fluxPerDegC : 0;
  const invNeeded = needed > EPS ? 1 / needed : 0;
  const fluxScale = isLit ? cfg.radiantFraction * pKW : 0;
  const zeroBen = cfg.zeroFireBenefit;
  const coldMax = cfg.coldMaxKcalPerHour;
  const kcalRest = cfg.kcalRest;
  const agents = sim.agents;

  for (let i = 0; i < n; i++) {
    const a = agents[i];
    if (a.task === 'FETCH_EMBERS') continue;
    let sf = 0;
    if (invNeeded > 0) {
      if (isLit) {
        const flux = fluxScale * a.inv4PiSeatDistSq;
        sf = flux < needed ? (needed - flux) * invNeeded : 0;
      } else {
        sf = 1;
      }
    }
    a.warmthShortfallSum += sf;
    a.warmthTicks++;
    a.nightTicksTotal++;
    if (isLit && a.seatDistM <= litR) {
      a.protectedNightTicks++;
      a.firesideHoursToday += dtHours;
    }
    const drain = (kcalRest + (zeroBen ? 0 : coldMax * sf)) * dtHours;
    a.energyKcal = a.energyKcal > drain ? a.energyKcal - drain : 0;
  }

  // Night talk at the end of each evening hour (only when fire is LIT!)
  if (isLit && (tod + 1) % cfg.ticksPerHour === 0) {
    const inLight = sim.inLightBuf;
    let count = 0;
    for (let i = 0; i < n; i++) {
      const a = agents[i];
      if (a.task === 'FETCH_EMBERS') continue;
      if (a.seatDistM <= litR) inLight[count++] = i;
    }
    const doCool = cfg.nightCooling;
    const doTies = cfg.nightTies;
    const coolStep = cfg.coolingPerHour;
    const tieStep = cfg.tieGainPerHour;
    const shared = sim.sharedFireside;
    const griev = sim.grievance;
    const ties = sim.ties;

    for (let aIdx = 0; aIdx < count; aIdx++) {
      const i = inLight[aIdx];
      const rowI = i * n;
      for (let bIdx = aIdx + 1; bIdx < count; bIdx++) {
        const j = inLight[bIdx];
        const ij = rowI + j;
        const ji = j * n + i;
        shared[ij] += 1;
        shared[ji] += 1;
        if (doCool) {
          griev[ij] = griev[ij] > coolStep ? griev[ij] - coolStep : 0;
          griev[ji] = griev[ji] > coolStep ? griev[ji] - coolStep : 0;
        }
        if (doTies) {
          const t1 = ties[ij] + tieStep;
          const t2 = ties[ji] + tieStep;
          ties[ij] = t1 < 1.0 ? t1 : 1.0;
          ties[ji] = t2 < 1.0 ? t2 : 1.0;
          sim.hasTies = true;
        }
      }
    }
  }
}

function handleBedtime(sim: Sim): void {
  const cfg = sim.config;
  sim.dayPileAtBedKg = sim.pileKg;
  for (let i = 0; i < sim.agents.length; i++) {
    if (sim.agents[i].task !== 'FETCH_EMBERS') sim.agents[i].task = 'SLEEP';
  }
  if ((sim.fire.mode === 'LIT' || sim.fire.mode === 'EMBERS') && sim.pileKg >= cfg.bankKg) {
    sim.pileKg -= cfg.bankKg;
    sim.dayFedKg += cfg.bankKg;
    addFuelToFire(sim.fire, cfg.bankKg, sim.pileMoisture);
    sim.fire.mode = 'BANKED';
    sim.fire.emberHoursLeft = 0;
    sim.fire.wasBanked = true;
  }
}

function stepNightTick(sim: Sim, dtHours: number): void {
  const cfg = sim.config;
  sim.dayNightTicks++;

  const prevMode = sim.fire.mode;
  const burned = stepFireFast(sim.fire, dtHours, cfg);
  sim.burnedKg += burned;

  // Untended fire in rain
  if (sim.tick < sim.rainUntilTick && sim.fire.mode !== 'OUT') {
    const wf = rainWetFactor(sim.fire.moisture, cfg);
    const pDouse = cfg.rainDouseProbPerHour * wf * dtHours;
    if (sim.rng.fire.chance(pDouse)) {
      if (sim.fire.mode === 'LIT' || sim.fire.mode === 'BANKED') {
        sim.lostKg += sim.fire.fuelKg;
        sim.fire.fuelKg = 0;
        const wasB = sim.fire.mode === 'BANKED';
        sim.fire.mode = 'EMBERS';
        sim.fire.wasBanked = wasB;
        sim.fire.emberHoursLeft = wasB ? cfg.bankedEmberLifeHours * 0.5 : cfg.emberLifeHours * 0.5;
      } else if (sim.fire.mode === 'EMBERS') {
        sim.fire.mode = 'OUT';
        sim.fire.emberHoursLeft = 0;
        recordFireOut(sim, 'Rain put out the untended embers overnight.');
      }
    }
  }

  if (prevMode !== 'OUT' && sim.fire.mode === 'OUT') {
    recordFireOut(sim, 'The fire went out overnight.');
  }

  const mode = sim.fire.mode;
  const isUp = mode === 'LIT' || mode === 'BANKED';
  if (isUp) sim.dayUpTicks++;

  const airTemp = cfg.nightAirTempC - (sim.tick < sim.coldUntilTick ? sim.coldDropC : 0);
  const diffTemp = cfg.comfortTempC - airTemp;
  const needed = diffTemp > 0 ? diffTemp * cfg.fluxPerDegC : 0;
  const invNeeded = needed > EPS ? 1 / needed : 0;
  const zeroBen = cfg.zeroFireBenefit;
  const coldMax = cfg.coldMaxKcalPerHour;
  const kcalSleep = cfg.kcalSleep;
  const agents = sim.agents;
  const n = agents.length;

  if (!isUp) {
    const sf = invNeeded > 0 ? 1 : 0;
    const drain = (kcalSleep + (zeroBen ? 0 : coldMax * sf)) * dtHours;
    for (let i = 0; i < n; i++) {
      const a = agents[i];
      if (a.task === 'FETCH_EMBERS') continue;
      a.warmthShortfallSum += sf;
      a.warmthTicks++;
      a.nightTicksTotal++;
      a.energyKcal = a.energyKcal > drain ? a.energyKcal - drain : 0;
    }
    return;
  }

  const pKW = firePowerKWFast(sim.fire, cfg);
  const litR = mode === 'LIT' ? cfg.lightRadiusMPerSqrtKW * Math.sqrt(pKW > 0 ? pKW : 0) : 2.5;
  const fluxScale = cfg.radiantFraction * (mode === 'BANKED' ? pKW * 2.5 : pKW);

  for (let i = 0; i < n; i++) {
    const a = agents[i];
    if (a.task === 'FETCH_EMBERS') continue;
    let sf = 0;
    if (invNeeded > 0) {
      const flux = fluxScale * a.inv4PiSeatDistSq;
      sf = flux < needed ? (needed - flux) * invNeeded : 0;
    }
    a.warmthShortfallSum += sf;
    a.warmthTicks++;
    a.nightTicksTotal++;
    if (a.seatDistM <= litR) a.protectedNightTicks++;
    const drain = (kcalSleep + (zeroBen ? 0 : coldMax * sf)) * dtHours;
    a.energyKcal = a.energyKcal > drain ? a.energyKcal - drain : 0;
  }
}

function runSocialLearning(sim: Sim): void {
  const cfg = sim.config;
  const n = sim.agents.length;
  if (!cfg.learningEnabled || n <= 1) return;

  // Simultaneous update from snapshot of current traits and wellbeing
  const oldTraits: Traits[] = sim.agents.map((a) => ({ ...a.traits }));
  const oldWb = sim.agents.map((a) => a.wellbeing7);

  for (let i = 0; i < n; i++) {
    let prob = cfg.learnProb;
    let modelId = -1;

    if (cfg.nightLearning) {
      let totalShared = 0;
      const row = i * n;
      for (let j = 0; j < n; j++) {
        if (j !== i) totalShared += sim.sharedFireside[row + j];
      }
      if (totalShared > EPS) {
        let r = sim.rng.learn.next() * totalShared;
        for (let j = 0; j < n; j++) {
          if (j === i) continue;
          r -= sim.sharedFireside[row + j];
          if (r <= 0) {
            modelId = j;
            break;
          }
        }
        if (modelId < 0) modelId = (i + 1) % n;
      } else {
        // Fire was dark: learning slows down to dayLearnFactor
        prob *= cfg.dayLearnFactor;
      }
    }

    if (sim.rng.learn.chance(prob)) {
      if (modelId < 0) {
        modelId = sim.rng.learn.int(n - 1);
        if (modelId >= i) modelId++;
      }
      const pCopy = sigmoid(cfg.beta * (oldWb[modelId] - oldWb[i]));
      if (sim.rng.learn.chance(pCopy)) {
        const dst = sim.agents[i].traits;
        const src = oldTraits[modelId];
        const blend = 0.8;
        dst.base += blend * (src.base - dst.base);
        dst.urgency += blend * (src.urgency - dst.urgency);
        dst.reciprocity += blend * (src.reciprocity - dst.reciprocity);
        dst.kin += blend * (src.kin - dst.kin);
        dst.duty += blend * (src.duty - dst.duty);
        dst.shame += blend * (src.shame - dst.shame);
        dst.critic += blend * (src.critic - dst.critic);
      }
    }

    // Exploration / mutation
    if (sim.rng.learn.chance(cfg.mutationProb)) {
      const dst = sim.agents[i].traits;
      const which = sim.rng.learn.int(7);
      const delta = sim.rng.learn.normal(0, cfg.mutationSize);
      if (which === 0) dst.base = clamp(dst.base + delta, -6, 4);
      else if (which === 1) dst.urgency = clamp(dst.urgency + delta, 0, 6);
      else if (which === 2) dst.reciprocity = clamp(dst.reciprocity + delta, 0, 6);
      else if (which === 3) dst.kin = clamp(dst.kin + delta, 0, 7);
      else if (which === 4) dst.duty = clamp(dst.duty + delta, 0, 7);
      else if (which === 5) dst.shame = clamp(dst.shame + delta, 0, 6);
      else dst.critic = clamp(dst.critic + delta * 0.25, 0, 1);
    }
  }

  sim.sharedFireside.fill(0);
}

function handleEndOfDay(sim: Sim): void {
  const cfg = sim.config;
  const n = sim.agents.length;
  const day = Math.floor(sim.tick / sim.ticksPerDay) + 1;
  const decay = 1 - 1 / cfg.standingMemoryDays;

  // Update band wood use & expected need (only on days fire actually ran, so dark camps remember what a fire needs)
  if (sim.dayEveningLitTicks > 0 && sim.dayFedKg > 0) {
    sim.bandUse14Kg = sim.bandUse14Kg * decay + sim.dayFedKg;
    sim.expectedNeedKg = sim.expectedNeedKg * 0.85 + sim.dayFedKg * 0.15;
  }

  const fs = fairShare14Kg(sim);

  // Unfairness grievance (M4)
  if (cfg.criticism && n > 1) {
    for (let i = 0; i < n; i++) {
      if (sim.agents[i].delivered14Kg < 0.8 * fs) continue;
      const row = i * n;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        if (sim.beliefKg[row + j] < 0.5 * fs) {
          const g = sim.grievance[row + j] + cfg.grievanceFromUnfairness;
          sim.grievance[row + j] = g < 1.0 ? g : 1.0;
          sim.hasGrievance = true;
        }
      }
    }
  }

  // Update true 14-day deliveries, unbiased local beliefs, passive decays, and wellbeing
  let wbSum = 0;
  let haulerWbSum = 0;
  let haulerCount = 0;
  let frWbSum = 0;
  let frCount = 0;
  let baseSum = 0;
  let urgSum = 0;
  let firesideSum = 0;
  let shirkerCount = 0;
  const giniBuf = sim.giniBuf;
  const invFs = 1 / fs;
  const beliefKg = sim.beliefKg;
  const seenToday = sim.seenToday;
  const grievance = sim.grievance;
  const ties = sim.ties;
  const agents = sim.agents;
  const tieFade = cfg.tieFadePerDay;
  const trackGriev = sim.hasGrievance;
  const trackTies = sim.hasTies;

  // Update true 14-day deliveries first so beliefError can be computed in the single O(n^2) pass below
  for (let i = 0; i < n; i++) {
    const a = agents[i];
    a.delivered14Kg = a.delivered14Kg * decay + a.deliveredTodayKg;
    giniBuf[i] = a.delivered14Kg;
    if (a.delivered14Kg < 0.5 * fs) shirkerCount++;
    a.critPressure *= 0.75;
  }

  let grievSum = 0;
  let tieSum = 0;
  let errSum = 0;
  const pairs = n * (n - 1);

  for (let i = 0; i < n; i++) {
    const a = agents[i];

    // Unbiased local belief update from camp watching (normalized to observed camp pile growth)
    const row = i * n;
    const otherDeliv = sim.dayDeliveredKg - a.deliveredTodayKg;
    let seenTotal = 0;
    if (otherDeliv > EPS) {
      for (let j = 0; j < n; j++) {
        if (j !== i) seenTotal += seenToday[row + j];
      }
    }
    const seenScale = seenTotal > EPS ? otherDeliv / seenTotal : 0;
    const uninformativeShare = n > 1 && otherDeliv > EPS ? otherDeliv / (n - 1) : 0;

    for (let j = 0; j < n; j++) {
      const idx = row + j;
      if (i === j) {
        beliefKg[idx] = a.delivered14Kg;
        continue;
      }
      let b: number;
      if (otherDeliv <= EPS) {
        b = beliefKg[idx] * decay;
      } else if (seenTotal > EPS) {
        b = beliefKg[idx] * decay + seenToday[idx] * seenScale;
      } else {
        b = beliefKg[idx] * decay + uninformativeShare;
      }
      beliefKg[idx] = b;
      errSum += Math.abs(b - agents[j].delivered14Kg) * invFs;

      if (trackGriev) {
        const g = grievance[idx];
        if (g > 0) {
          const ng = g > 0.005 ? g - 0.005 : 0;
          grievance[idx] = ng;
          grievSum += ng;
        }
      }
      if (trackTies) {
        const t = ties[idx];
        if (t > 0) {
          const nt = t > tieFade ? t - tieFade : 0;
          ties[idx] = nt;
          tieSum += nt;
        }
      }
    }

    // Wellbeing calculation (includes social stress penalty of public criticism when M4 is active)
    const meanWarmthShortfall = a.warmthTicks > 0 ? a.warmthShortfallSum / a.warmthTicks : 0;
    const energyScore = clamp(a.energyKcal / cfg.energyCapKcal, 0, 1);
    const warmthScore = cfg.zeroFireBenefit ? 0 : 1 - meanWarmthShortfall;
    const leisureScore = clamp(a.leisureHoursToday / cfg.daylightHours, 0, 1);
    const injPen = a.injuryDaysLeft > 0 && !cfg.zeroFireBenefit ? cfg.wellbeingInjuryPenalty : 0;
    const shameCost = cfg.criticism ? 0.16 * a.critPressure : 0;
    const todayWb =
      cfg.wellbeingEnergyWeight * energyScore +
      cfg.wellbeingWarmthWeight * warmthScore +
      cfg.wellbeingLeisureWeight * leisureScore -
      injPen -
      shameCost;

    a.wellbeingRing[a.wellbeingIdx] = todayWb;
    a.wellbeingIdx = (a.wellbeingIdx + 1) % 7;
    if (a.wellbeingCount < 7) a.wellbeingCount++;
    let sum7 = 0;
    for (let k = 0; k < a.wellbeingCount; k++) sum7 += a.wellbeingRing[k];
    a.wellbeing7 = sum7 / a.wellbeingCount;

    // Next-day work speed mild penalty from cold/poor sleep
    a.sleepSpeedFactor = 1 - (cfg.zeroFireBenefit ? 0 : 0.15 * meanWarmthShortfall);

    wbSum += todayWb;
    if (a.delivered14Kg >= 0.5 * fs) {
      haulerWbSum += todayWb;
      haulerCount++;
    } else {
      frWbSum += todayWb;
      frCount++;
    }
    baseSum += a.traits.base;
    urgSum += a.traits.urgency;
    firesideSum += a.firesideHoursToday;
  }

  if (trackGriev && grievSum === 0) sim.hasGrievance = false;
  if (trackTies && tieSum === 0) sim.hasTies = false;

  // Regrow deadwood & update pile moisture (rain wets uncovered pile; dry days season it)
  sim.regrownKg += regrowWoodDaily(sim.grid, cfg);
  if (isRaining(sim)) {
    sim.pileMoisture = Math.min(cfg.wetMoisture, sim.pileMoisture + cfg.dryingPerDay * 1.5);
  } else {
    sim.pileMoisture = Math.max(cfg.dryMoisture, sim.pileMoisture - cfg.dryingPerDay);
  }

  const nearCell = findNearestWoodFromCamp(sim.grid, cfg.loadKg);
  const bareRingM = nearCell >= 0 ? sim.grid.distFromCamp[nearCell] : cfg.worldSizeM * 0.5;
  sim.nearestWoodM = bareRingM;

  // Fast in-place Gini on giniBuf
  giniBuf.sort();
  let giniTotal = 0;
  let giniWeighted = 0;
  for (let i = 0; i < n; i++) {
    giniTotal += giniBuf[i];
    giniWeighted += (2 * (i + 1) - n - 1) * giniBuf[i];
  }
  const dayGini = n > 1 && giniTotal > EPS ? clamp(giniWeighted / (n * giniTotal), 0, 1) : 0;

  sim.days.push({
    day,
    uptime: sim.dayNightTicks > 0 ? sim.dayUpTicks / sim.dayNightTicks : 0,
    eveningLit: sim.dayEveningTicks > 0 ? sim.dayEveningLitTicks / sim.dayEveningTicks : 0,
    pileAtBedKg: sim.dayPileAtBedKg,
    deliveredKg: sim.dayDeliveredKg,
    wastedKg: sim.dayWastedKg,
    trips: sim.dayTrips,
    meanTripDistM: sim.dayTrips > 0 ? sim.dayTripDistM / sim.dayTrips : 0,
    gini: dayGini,
    shirkerShare: shirkerCount / n,
    meanBase: baseSum / n,
    meanUrgency: urgSum / n,
    meanWellbeing: wbSum / n,
    haulerWellbeing: haulerCount > 0 ? haulerWbSum / haulerCount : wbSum / n,
    freeRiderWellbeing: frCount > 0 ? frWbSum / frCount : wbSum / n,
    firesideHoursPerAgent: firesideSum / n,
    meanGrievance: pairs > 0 ? grievSum / pairs : 0,
    criticisms: sim.dayCriticisms,
    meanTie: pairs > 0 ? tieSum / pairs : 0,
    beliefError: pairs > 0 ? errSum / pairs : 0,
    fireOuts: sim.dayFireOuts,
    emberFetches: sim.dayEmberFetches,
    relights: sim.dayRelights,
    injuries: sim.dayInjuries,
    bareRingM,
  });

  // Reset daily counters
  sim.dayNightTicks = 0;
  sim.dayUpTicks = 0;
  sim.dayEveningTicks = 0;
  sim.dayEveningLitTicks = 0;
  sim.dayDeliveredKg = 0;
  sim.dayWastedKg = 0;
  sim.dayFedKg = 0;
  sim.dayTrips = 0;
  sim.dayTripDistM = 0;
  sim.dayCriticisms = 0;
  sim.dayFireOuts = 0;
  sim.dayEmberFetches = 0;
  sim.dayRelights = 0;
  sim.dayInjuries = 0;

  if (day % cfg.learningIntervalDays === 0) {
    runSocialLearning(sim);
  }
}

/** Advance the simulation by exactly one tick (10 minutes by default). */
export function stepTick(sim: Sim): void {
  const cfg = sim.config;
  const dtHours = 1 / cfg.ticksPerHour;
  const tod = sim.tick % sim.ticksPerDay;

  if (sim.nextShockIdx < sim.shocks.length && sim.shocks[sim.nextShockIdx].tick <= sim.tick) {
    applyScheduledShocks(sim);
  }

  if (tod === sim.dawnTick) {
    handleDawn(sim);
  } else if (tod === sim.middayTick) {
    runWoodDecisions(sim, false);
  } else if (tod === sim.duskTick) {
    handleDusk(sim);
  } else if (tod === sim.bedTick) {
    handleBedtime(sim);
  }

  if (tod >= sim.dawnTick && tod < sim.duskTick) {
    // Daylight: burn banked/ember fire too so banked fuel drains realistically by day!
    const prevMode = sim.fire.mode;
    const burned = stepFireFast(sim.fire, dtHours, cfg);
    sim.burnedKg += burned;
    if (sim.tick < sim.rainUntilTick && sim.fire.mode !== 'OUT') {
      const wf = rainWetFactor(sim.fire.moisture, cfg);
      const pDouse = 0.8 * cfg.rainDouseProbPerHour * wf * dtHours;
      if (sim.rng.fire.chance(pDouse)) {
        if (sim.fire.mode === 'LIT' || sim.fire.mode === 'BANKED') {
          sim.lostKg += sim.fire.fuelKg;
          sim.fire.fuelKg = 0;
          sim.fire.mode = 'EMBERS';
          sim.fire.emberHoursLeft = cfg.emberLifeHours;
        } else if (sim.fire.mode === 'EMBERS') {
          sim.fire.mode = 'OUT';
          sim.fire.emberHoursLeft = 0;
          recordFireOut(sim, 'Rain put out the daytime embers.');
        }
      }
    }
    if (prevMode !== 'OUT' && sim.fire.mode === 'OUT') {
      recordFireOut(sim, 'The fire died during the day.');
    }

    stepDaylightAgents(sim, dtHours, tod);

    if (tod > sim.dawnTick && tod % cfg.ticksPerHour === 0) {
      runDaylightSocialHour(sim);
    }
  } else if (tod >= sim.duskTick && tod < sim.bedTick) {
    stepEveningTick(sim, dtHours, tod);
  } else {
    stepNightTick(sim, dtHours);
  }

  if (tod === sim.ticksPerDay - 1) {
    handleEndOfDay(sim);
  }

  sim.tick++;
}

export function runDays(sim: Sim, days: number): Sim {
  const totalTicks = days * sim.ticksPerDay;
  for (let i = 0; i < totalTicks; i++) stepTick(sim);
  return sim;
}

/** Deterministic FNV-1a 64-bit state hash (as 16-char hex) for reproducibility and parity tests. */
export function computeStateHash(sim: Sim): string {
  let h = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  const mixInt = (v: number) => {
    h ^= BigInt(v >>> 0);
    h = (h * prime) & mask;
  };
  const mixFloat = (v: number) => {
    mixInt(Math.round(v * 1e4));
  };

  mixInt(sim.tick);
  mixInt(sim.seed);
  mixFloat(sim.pileKg);
  mixFloat(sim.fire.fuelKg);
  mixInt(sim.fire.mode === 'LIT' ? 1 : sim.fire.mode === 'BANKED' ? 2 : sim.fire.mode === 'EMBERS' ? 3 : 4);
  mixFloat(sim.burnedKg);
  mixFloat(sim.regrownKg);
  mixInt(sim.rng.decide.getState());
  mixInt(sim.rng.social.getState());
  mixInt(sim.rng.learn.getState());

  for (let i = 0; i < sim.agents.length; i++) {
    const a = sim.agents[i];
    mixFloat(a.energyKcal);
    mixFloat(a.totalDeliveredKg);
    mixFloat(a.traits.base);
    mixFloat(a.traits.urgency);
    mixFloat(a.wellbeing7);
  }
  return h.toString(16).padStart(16, '0');
}

export function summarizeRun(sim: Sim): RunSummary {
  const days = sim.days;
  const dCount = Math.max(1, days.length);
  const lastN = Math.min(100, dCount);
  const lastStart = dCount - lastN;

  let upSum = 0;
  let upLastSum = 0;
  let evLitSum = 0;
  let delivSum = 0;
  let wastedSum = 0;
  let pileSum = 0;
  let tripDistWeighted = 0;
  let tripsTotal = 0;
  let wbSum = 0;
  let grievLastSum = 0;
  let critSum = 0;
  let tieLastSum = 0;
  let errSum = 0;
  let fireOuts = 0;
  let emberFetches = 0;
  let relights = 0;
  let injuries = 0;

  for (let i = 0; i < days.length; i++) {
    const d = days[i];
    upSum += d.uptime;
    evLitSum += d.eveningLit;
    delivSum += d.deliveredKg;
    wastedSum += d.wastedKg;
    pileSum += d.pileAtBedKg;
    tripDistWeighted += d.meanTripDistM * d.trips;
    tripsTotal += d.trips;
    wbSum += d.meanWellbeing;
    critSum += d.criticisms;
    errSum += d.beliefError;
    fireOuts += d.fireOuts;
    emberFetches += d.emberFetches;
    relights += d.relights;
    injuries += d.injuries;
    if (i >= lastStart) {
      upLastSum += d.uptime;
      grievLastSum += d.meanGrievance;
      tieLastSum += d.meanTie;
    }
  }

  // Include any still-ongoing fire-out at run end
  const durs = [...sim.fireOutDurationsH];
  if (sim.fireOutSinceTick >= 0) {
    durs.push((sim.tick - sim.fireOutSinceTick) / sim.config.ticksPerHour);
  }
  const meanFireOutHours = durs.length > 0 ? durs.reduce((a, b) => a + b, 0) / durs.length : 0;

  const uptimeLast100 = upLastSum / lastN;
  const totalDelivByAgent = sim.agents.map((a) => a.totalDeliveredKg);
  const lastDay = days[days.length - 1];

  return {
    days: days.length,
    uptime: upSum / dCount,
    uptimeLast100,
    eveningLit: evLitSum / dCount,
    darkAtEnd: uptimeLast100 < 0.1,
    fireOuts,
    meanFireOutHours,
    deliveredKgPerDay: delivSum / dCount,
    wastedShare: delivSum > EPS ? wastedSum / delivSum : 0,
    pileAtBedKg: pileSum / dCount,
    meanTripDistM: tripsTotal > 0 ? tripDistWeighted / tripsTotal : 0,
    gini: computeGini(totalDelivByAgent),
    meanBaseEnd: lastDay ? lastDay.meanBase : 0,
    meanWellbeing: wbSum / dCount,
    meanGrievanceLast100: grievLastSum / lastN,
    criticismsPerDay: critSum / dCount,
    meanTieLast100: tieLastSum / lastN,
    beliefError: errSum / dCount,
    emberFetches,
    relights,
    injuries,
    bareRingEndM: lastDay ? lastDay.bareRingM : 0,
    hash: computeStateHash(sim),
  };
}
