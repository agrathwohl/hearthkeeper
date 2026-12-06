export type ParamStatus = 'sourced' | 'assumed' | 'scenario';

export interface ParamMeta<T extends number | boolean = number | boolean> {
  value: T;
  unit: string;
  status: ParamStatus;
  note: string;
}

const p = <T extends number | boolean>(value: T, unit: string, status: ParamStatus, note: string): ParamMeta<T> => ({
  value,
  unit,
  status,
  note,
});

export const PARAM_DEFS = {
  // Time & Band
  ticksPerHour: p(6, 'ticks/h', 'assumed', '10 minutes per tick (144 ticks/day).'),
  daylightHours: p(12, 'h', 'sourced', 'Dunbar (PNAS 2014): 12h daylight input.'),
  eveningHours: p(4, 'h', 'sourced', 'Dunbar (PNAS 2014): up to ~4h usable evening firelight.'),
  sleepHours: p(8, 'h', 'sourced', 'Dunbar (PNAS 2014): remaining 8h sleep.'),
  groupSize: p(15, 'agents', 'sourced', 'Wiessner (PNAS 2014): evening firelight groups up to ~15.'),
  familySize: p(5, 'agents/family', 'assumed', 'Average nuclear family size; determines kin clustering across band sizes.'),
  singleFamily: p(false, 'bool', 'scenario', 'If true, the entire band belongs to one extended family.'),

  // Wood landscape & hauling
  worldSizeM: p(2000, 'm', 'assumed', 'Width and height of the foraging/woodland territory.'),
  cellSizeM: p(25, 'm', 'assumed', 'Grid resolution (80x80 cells = 0.0625 ha each).'),
  woodStockKgPerHa: p(1500, 'kg/ha', 'assumed', 'Initial deadwood density on the ground.'),
  woodFallKgPerHaPerYear: p(400, 'kg/ha/yr', 'assumed', 'Annual deadwood regrowth rate.'),
  woodPatchiness: p(0.4, 'ratio', 'assumed', 'Spatial patch variation (±40% around mean).'),
  loadKg: p(15, 'kg', 'assumed', 'Wood carried per haul trip.'),
  collectRateKgPerHour: p(25, 'kg/h', 'assumed', 'Wood collection rate in rich cells.'),
  walkSpeedEmptyKmh: p(4.0, 'km/h', 'assumed', 'Walking speed without load.'),
  walkSpeedLoadedKmh: p(2.5, 'km/h', 'assumed', 'Walking speed carrying firewood.'),
  initialPileKg: p(45, 'kg', 'assumed', 'Starting firewood stockpile at camp (~1 day supply).'),
  maxPileDays: p(2.0, 'days', 'assumed', 'Storage cap multiplier on expected daily wood need (prevents unbounded wood mountains).'),
  dryMoisture: p(0.20, 'fraction', 'sourced', 'US EPA Burn Wise: seasoned firewood under 20% moisture.'),
  wetMoisture: p(0.50, 'fraction', 'assumed', 'Moisture fraction of rain-soaked wood.'),
  dryingPerDay: p(0.10, 'fraction/day', 'assumed', 'Moisture lost per dry day on the camp pile.'),

  // Fire physics & heat
  dryHeatMJPerKg: p(20.0, 'MJ/kg', 'sourced', 'Univ. Missouri Extension G5450: 8,600 BTU/lb oven-dry hardwood.'),
  waterCostMJPerKg: p(2.79, 'MJ/kg', 'sourced', 'Maine Forest Service: 1,200 BTU/lb latent heat to boil water.'),
  radiantFraction: p(0.30, 'fraction', 'assumed', 'Share of total fire power emitted as radiant heat (literature range 0.15–0.60).'),
  lightRadiusMPerSqrtKW: p(1.5, 'm/sqrt(kW)', 'assumed', 'Usable firelight radius scaling.'),
  burnFractionPerHour: p(1.5, '1/h', 'assumed', 'Fraction of active fire fuel consumed per hour (~40 min residence time).'),
  minBurnKgPerHour: p(1.0, 'kg/h', 'assumed', 'Minimum active burn rate.'),
  maxBurnKgPerHour: p(8.0, 'kg/h', 'assumed', 'Maximum campfire burn rate (~34 kW roaring hearth; creates real Ring 2/3 crowding).'),
  lowFuelKg: p(0.5, 'kg', 'assumed', 'Fuel threshold where a lit fire drops to embers.'),
  bankKg: p(10.0, 'kg', 'assumed', 'Wood added at bedtime to bank the fire overnight.'),
  bankedBurnKgPerHour: p(0.8, 'kg/h', 'assumed', 'Slow burn rate of a banked fire.'),
  emberLifeHours: p(4.0, 'h', 'assumed', 'Open-fire ember survival time without fuel.'),
  bankedEmberLifeHours: p(10.0, 'h', 'assumed', 'Banked-fire ember survival time after banked wood burns down.'),
  rainDouseProbPerHour: p(0.25, 'prob/h', 'assumed', 'Hourly base chance rain knocks an untended fire down a state (scales with wood moisture).'),

  // Seating & warmth
  ring1RadiusM: p(1.2, 'm', 'assumed', 'Radius of the inner seating ring (12 seats).'),
  ringSpacingM: p(0.8, 'm', 'assumed', 'Radial spacing between concentric rings.'),
  seatWidthM: p(0.6, 'm', 'assumed', 'Arc width occupied per seated person.'),
  nightAirTempC: p(10, '°C', 'assumed', 'Baseline ambient night air temperature.'),
  comfortTempC: p(25, '°C', 'assumed', 'Ambient temperature requiring zero fire warmth.'),
  fluxPerDegC: p(0.02, 'kW/m²/°C', 'assumed', 'Radiant heat flux needed per degree below comfort.'),
  coldMaxKcalPerHour: p(50, 'kcal/h', 'assumed', 'Extra metabolic cost per hour at 100% warmth shortfall.'),
  coldSnapDropC: p(10, '°C', 'assumed', 'Night temperature drop during a cold snap shock.'),

  // Fire restart
  relightHours: p(0.5, 'h', 'assumed', 'Evening time per fire-making attempt (M8 on).'),
  relightSuccessProb: p(0.8, 'prob', 'assumed', 'Success probability per fire-making attempt.'),
  emberFetchHours: p(18, 'h', 'assumed', 'Daylight hours needed to trek for distant embers when fireMaking is off.'),

  // Food, energy & wellbeing
  forageMeanKcalPerHour: p(420, 'kcal/h', 'assumed', 'Mean caloric return per hour of foraging.'),
  forageSdKcalPerHour: p(140, 'kcal/h', 'assumed', 'Foraging return standard deviation.'),
  cookingMultiplier: p(1.3, 'ratio', 'assumed', 'Caloric multiplier for cooked food (direction from Wrangham 2009).'),
  energyCapKcal: p(5000, 'kcal', 'assumed', 'Maximum personal energy reserve.'),
  kcalSleep: p(60, 'kcal/h', 'assumed', 'Metabolic burn sleeping.'),
  kcalRest: p(80, 'kcal/h', 'assumed', 'Metabolic burn resting.'),
  kcalWalk: p(250, 'kcal/h', 'assumed', 'Metabolic burn walking empty.'),
  kcalForage: p(250, 'kcal/h', 'assumed', 'Metabolic burn foraging or collecting wood.'),
  kcalCarry: p(420, 'kcal/h', 'assumed', 'Metabolic burn hauling loaded firewood.'),
  nightInjuryDark: p(0.004, 'prob/night', 'assumed', 'Night injury risk in dark or outside firelight.'),
  nightInjuryLit: p(0.0004, 'prob/night', 'assumed', 'Night injury risk inside firelight.'),
  injuryDays: p(5, 'days', 'assumed', 'Days an injured/ill agent cannot haul wood.'),

  // Decision & Wellbeing weights
  temperature: p(0.5, 'score', 'assumed', 'Logistic decision noise (0.5 keeps free riders genuinely inactive).'),
  hungerWeight: p(2.0, 'score', 'assumed', 'Penalty to hauling willingness when energy reserve drops below healthy level.'),
  grievanceWeight: p(6.5, 'score', 'assumed', 'Penalty to hauling willingness from held bilateral grievance.'),
  wellbeingEnergyWeight: p(0.8, 'weight', 'assumed', 'Wellbeing weight on energy reserve ratio.'),
  wellbeingWarmthWeight: p(1.2, 'weight', 'assumed', 'Wellbeing weight on evening/night warmth.'),
  wellbeingLeisureWeight: p(1.0, 'weight', 'assumed', 'Wellbeing weight on daytime leisure fraction.'),
  wellbeingInjuryPenalty: p(0.8, 'weight', 'assumed', 'Daily wellbeing penalty while injured.'),

  // Social mechanics
  standingMemoryDays: p(14, 'days', 'assumed', 'Exponential memory window for standing beliefs.'),
  gossipChance: p(0.5, 'prob/pair/h', 'assumed', 'Hourly chance co-located agents exchange reputation info (M3).'),
  gossipTrust: p(0.35, 'ratio', 'assumed', 'Weight placed on a peer’s gossiped belief.'),
  criticThreshold: p(0.70, 'fair share', 'assumed', 'Believed standing below which an agent can be criticized (M4).'),
  criticismStrength: p(1.0, 'ratio', 'scenario', 'Scales both shame pressure and grievance generated by criticism.'),
  grievanceFromCriticism: p(0.45, 'per event', 'assumed', 'Bilateral grievance added to target when criticized.'),
  grievanceFromUnfairness: p(0.06, 'per day', 'assumed', 'Daily grievance added by haulers toward perceived shirkers.'),
  coolingPerHour: p(0.14, 'per h', 'assumed', 'Grievance reduced per shared lit fireside hour (M7a).'),
  tieGainPerHour: p(0.025, 'per h', 'assumed', 'Tie strength gained per shared lit fireside hour (M7c).'),
  tieFadePerDay: p(0.01, 'per day', 'assumed', 'Daily passive tie decay.'),
  exclusionThreshold: p(0.5, 'fair share', 'assumed', 'Consensus standing below which an agent is pushed to outer rings (M5).'),
  rotaSkipFactor: p(0.4, 'ratio', 'assumed', 'Standing multiplier when a scheduled rota hauler skips their turn (M6).'),
  bondingStrength: p(2.5, 'score', 'assumed', 'Effort boost from mean tie strength when M9 is explicitly turned on.'),

  // Learning
  learningEnabled: p(true, 'bool', 'scenario', 'Toggle social learning on/off.'),
  learningIntervalDays: p(5, 'days', 'assumed', 'Days between social learning rounds.'),
  learnProb: p(0.45, 'prob', 'assumed', 'Probability an agent considers imitating a peer each learning interval.'),
  beta: p(10.0, '1/wellbeing', 'assumed', 'Selection sharpness in Fermi imitation rule.'),
  mutationProb: p(0.08, 'prob', 'assumed', 'Chance of trait exploration nudge during learning.'),
  mutationSize: p(0.25, 'score', 'assumed', 'Standard deviation of trait mutation.'),
  dayLearnFactor: p(0.2, 'ratio', 'assumed', 'Learning speed multiplier when M7b is on and fire is dark.'),

  // Mechanism switches (all off in baseline)
  seatPriority: p(0.0, '0..1', 'scenario', 'M0: 0 = lottery seats, 1 = inner rings go to highest believed standing.'),
  kinship: p(false, 'bool', 'scenario', 'M1: Relatedness boosts willingness to haul.'),
  matching: p(false, 'bool', 'scenario', 'M2: Conditional cooperation based on whether peers pull their weight.'),
  reputation: p(false, 'bool', 'scenario', 'M3: Daytime gossip shares local standing observations.'),
  criticism: p(false, 'bool', 'scenario', 'M4: Daytime criticism shames shirkers while building grievance.'),
  seatExclusion: p(false, 'bool', 'scenario', 'M5: Consensus shirkers are seated outside the warm rings.'),
  rota: p(false, 'bool', 'scenario', 'M6: Daily turn-taking schedule assigns exact needed haulers.'),
  nightCooling: p(false, 'bool', 'scenario', 'M7a: Lit fireside evenings cool daytime grievance.'),
  nightLearning: p(false, 'bool', 'scenario', 'M7b: Social learning runs mainly via shared fireside peers.'),
  nightTies: p(false, 'bool', 'scenario', 'M7c: Shared fireside hours strengthen social ties.'),
  fireMaking: p(false, 'bool', 'scenario', 'M8: Band can relight a dead fire quickly instead of trekking for embers.'),
  bondingLiftsEffort: p(false, 'bool', 'scenario', 'M9 (WARNING — baked-in hypothesis): Mean tie strength directly boosts hauling.'),
} as const;

type Widen<T> = T extends number ? number : T extends boolean ? boolean : T;

export type ParamKey = keyof typeof PARAM_DEFS;

export type NumericParamKey = {
  [K in ParamKey]: (typeof PARAM_DEFS)[K]['value'] extends number ? K : never;
}[ParamKey];

export type BooleanParamKey = {
  [K in ParamKey]: (typeof PARAM_DEFS)[K]['value'] extends boolean ? K : never;
}[ParamKey];

export type ArchetypeMode = 'mixed' | 'steady' | 'free-rider';

export type Config = {
  [K in ParamKey]: Widen<(typeof PARAM_DEFS)[K]['value']>;
} & {
  initialArchetype: ArchetypeMode;
  freeTrips: boolean;
  zeroFireBenefit: boolean;
};

export type ConfigOverrides = Partial<Config>;

export const PARAM_KEYS = Object.keys(PARAM_DEFS) as ParamKey[];

const DEFAULT_CONFIG: Config = {
  ...(Object.fromEntries(PARAM_KEYS.map((k) => [k, PARAM_DEFS[k].value])) as Record<string, unknown>),
  initialArchetype: 'mixed',
  freeTrips: false,
  zeroFireBenefit: false,
} as Config;

export function createConfig(overrides: ConfigOverrides = {}): Config {
  const c: Config = { ...DEFAULT_CONFIG };
  for (const [k, v] of Object.entries(overrides)) {
    if (v !== undefined) (c as Record<string, unknown>)[k] = v;
  }

  if (c.groupSize < 1 || c.groupSize > 60) throw new Error(`groupSize must be 1..60 (got ${c.groupSize})`);
  if (c.daylightHours + c.eveningHours + c.sleepHours !== 24) throw new Error('daylight+evening+sleep must equal 24');
  if (c.minBurnKgPerHour > c.maxBurnKgPerHour) throw new Error('minBurnKgPerHour > maxBurnKgPerHour');
  if (c.seatPriority < 0 || c.seatPriority > 1) throw new Error('seatPriority must be in [0, 1]');
  if (c.woodStockKgPerHa < 0 || c.woodFallKgPerHaPerYear < 0) throw new Error('wood parameters must be non-negative');
  return c;
}

export type ArchetypeName =
  | 'Free rider'
  | 'Steady hauler'
  | 'Last-minute'
  | 'Matcher'
  | 'Kin helper'
  | 'Rule follower'
  | 'Enforcer';

export interface Traits {
  base: number;
  urgency: number;
  reciprocity: number;
  kin: number;
  duty: number;
  shame: number;
  critic: number;
}

export const ARCHETYPE_TRAITS: Record<ArchetypeName, Traits> = {
  'Free rider': { base: -4.2, urgency: 0.5, reciprocity: 0.5, kin: 1.5, duty: 1.0, shame: 3.0, critic: 0.05 },
  'Steady hauler': { base: -0.2, urgency: 2.5, reciprocity: 1.5, kin: 2.5, duty: 2.5, shame: 3.2, critic: 0.15 },
  'Last-minute': { base: -3.2, urgency: 4.5, reciprocity: 1.5, kin: 2.5, duty: 2.5, shame: 3.2, critic: 0.15 },
  Matcher: { base: -2.2, urgency: 2.0, reciprocity: 4.5, kin: 2.0, duty: 2.0, shame: 3.2, critic: 0.15 },
  'Kin helper': { base: -2.8, urgency: 2.0, reciprocity: 1.5, kin: 5.5, duty: 2.0, shame: 3.2, critic: 0.10 },
  'Rule follower': { base: -3.0, urgency: 1.5, reciprocity: 1.5, kin: 2.0, duty: 5.5, shame: 3.5, critic: 0.15 },
  Enforcer: { base: -1.4, urgency: 2.2, reciprocity: 2.0, kin: 2.5, duty: 2.5, shame: 3.2, critic: 0.75 },
};

export const ARCHETYPE_NAMES: ArchetypeName[] = Object.keys(ARCHETYPE_TRAITS) as ArchetypeName[];
