import type { Config } from './config';

export type FireMode = 'LIT' | 'BANKED' | 'EMBERS' | 'OUT';

export interface FireState {
  mode: FireMode;
  fuelKg: number;
  moisture: number;
  emberHoursLeft: number;
  wasBanked: boolean;
}

/**
 * Usable heat of wood in MJ/kg (SOURCED):
 * H(M) = 20.0 * (1 - M) - 2.79 * M
 * 20.0 MJ/kg oven-dry hardwood (Missouri Extension G5450);
 * 2.79 MJ/kg water vaporization cost (Maine Forest Service).
 */
export function usableHeatMJPerKg(moisture: number, cfg: Pick<Config, 'dryHeatMJPerKg' | 'waterCostMJPerKg'>): number {
  const m = Math.max(0, Math.min(0.9, moisture));
  return Math.max(0.1, cfg.dryHeatMJPerKg * (1 - m) - cfg.waterCostMJPerKg * m);
}

/** Fire thermal power in kW = burnRate (kg/h) * usableHeat (MJ/kg) / 3.6. */
export function powerKW(burnRateKgPerHour: number, moisture: number, cfg: Pick<Config, 'dryHeatMJPerKg' | 'waterCostMJPerKg'>): number {
  return (Math.max(0, burnRateKgPerHour) * usableHeatMJPerKg(moisture, cfg)) / 3.6;
}

/** Radiant heat flux (kW/m²) at distance d meters from the fire. */
export function radiantFluxKWPerM2(firePowerKW: number, distanceM: number, radiantFraction: number): number {
  const d = Math.max(0.25, distanceM);
  return (radiantFraction * Math.max(0, firePowerKW)) / (4 * Math.PI * d * d);
}

/** Lit radius in meters = lightRadiusMPerSqrtKW * sqrt(powerKW). */
export function litRadiusM(firePowerKW: number, lightRadiusMPerSqrtKW: number): number {
  return lightRadiusMPerSqrtKW * Math.sqrt(Math.max(0, firePowerKW));
}

/** Radius (m) of concentric seating ring k (1-indexed). */
export function ringRadiusM(ring: number, cfg: Pick<Config, 'ring1RadiusM' | 'ringSpacingM'>): number {
  return cfg.ring1RadiusM + (ring - 1) * cfg.ringSpacingM;
}

/** Capacity of seating ring k (1-indexed). Defaults yield 12, 20, 29, 37. */
export function ringCapacity(ring: number, cfg: Pick<Config, 'ring1RadiusM' | 'ringSpacingM' | 'seatWidthM'>): number {
  const r = ringRadiusM(ring, cfg);
  return Math.max(1, Math.floor((2 * Math.PI * r) / cfg.seatWidthM));
}

/** Required radiant flux (kW/m²) for full thermal comfort at given ambient night temperature. */
export function neededFluxKWPerM2(airTempC: number, cfg: Pick<Config, 'comfortTempC' | 'fluxPerDegC'>): number {
  return Math.max(0, cfg.comfortTempC - airTempC) * cfg.fluxPerDegC;
}

/** Burn rate (kg/h) required to fully warm seating ring k at given moisture and night temp. */
export function comfortBurnKgPerHour(ring: number, moisture: number, airTempC: number, cfg: Config): number {
  const needed = neededFluxKWPerM2(airTempC, cfg);
  if (needed <= 0) return cfg.minBurnKgPerHour;
  const d = ringRadiusM(ring, cfg);
  const reqPowerKW = (needed * 4 * Math.PI * d * d) / cfg.radiantFraction;
  const heat = usableHeatMJPerKg(moisture, cfg);
  return (reqPowerKW * 3.6) / heat;
}

/** Current burn rate (kg/h) of the fire in its current state. */
export function currentBurnRateKgPerHour(fire: FireState, cfg: Config): number {
  if (fire.mode === 'LIT') {
    return Math.min(cfg.maxBurnKgPerHour, Math.max(cfg.minBurnKgPerHour, cfg.burnFractionPerHour * fire.fuelKg));
  }
  if (fire.mode === 'BANKED') {
    return cfg.bankedBurnKgPerHour;
  }
  return 0;
}

/** Current thermal power (kW) of the fire. */
export function currentFirePowerKW(fire: FireState, cfg: Config): number {
  return powerKW(currentBurnRateKgPerHour(fire, cfg), fire.moisture, cfg);
}

/** Outermost seating ring occupied by a group of n agents. */
export function outermostRingForGroup(n: number, cfg: Config): number {
  let rem = n;
  let ring = 1;
  while (rem > ringCapacity(ring, cfg)) {
    rem -= ringCapacity(ring, cfg);
    ring++;
  }
  return ring;
}

/** Estimated daily dry-wood requirement (kg) for a band of n agents at baseline temperature. */
export function expectedDailyWoodKg(n: number, cfg: Config): number {
  const outer = outermostRingForGroup(n, cfg);
  const targetBurn = Math.min(
    cfg.maxBurnKgPerHour,
    Math.max(cfg.minBurnKgPerHour, comfortBurnKgPerHour(outer, cfg.dryMoisture, cfg.nightAirTempC, cfg)),
  );
  // Evening active burn + overnight banking wood + 1 kg dusk revive buffer
  return targetBurn * cfg.eveningHours + cfg.bankKg + 1.0;
}

/** Add fuel from pile onto fire, blending moisture by mass. */
export function addFuelToFire(fire: FireState, kg: number, moisture: number): void {
  if (kg <= 0) return;
  const total = fire.fuelKg + kg;
  fire.moisture = (fire.fuelKg * fire.moisture + kg * moisture) / total;
  fire.fuelKg = total;
}

/** Advance fire physics by dtHours; returns kg actually burned this step. */
export function stepFire(fire: FireState, dtHours: number, cfg: Config): number {
  if (fire.mode === 'OUT') return 0;

  if (fire.mode === 'EMBERS') {
    fire.emberHoursLeft -= dtHours;
    if (fire.emberHoursLeft <= 0) {
      fire.emberHoursLeft = 0;
      fire.mode = 'OUT';
      fire.wasBanked = false;
    }
    return 0;
  }

  const rate = currentBurnRateKgPerHour(fire, cfg);
  const wantBurn = rate * dtHours;

  if (fire.fuelKg - wantBurn <= cfg.lowFuelKg) {
    // Remaining fuel burns down to embers
    const burned = fire.fuelKg;
    fire.fuelKg = 0;
    const banked = fire.mode === 'BANKED';
    fire.mode = 'EMBERS';
    fire.wasBanked = banked;
    fire.emberHoursLeft = banked ? cfg.bankedEmberLifeHours : cfg.emberLifeHours;
    return burned;
  }

  fire.fuelKg -= wantBurn;
  return wantBurn;
}

/** Live "Price of the Fire" summary derived directly from current config and nearest-wood distance. */
export interface FirePriceSummary {
  tripDistanceM: number;
  tripHours: number;
  tripNetKcal: number;
  dailyNeedKg: number;
  dailyTripsNeeded: number;
  privateLitNightKcal: number;
  privateLitNightForageHours: number;
}

export function computeFirePrice(cfg: Config, nearestWoodM: number): FirePriceSummary {
  const dailyNeedKg = expectedDailyWoodKg(cfg.groupSize, cfg);
  const dailyTripsNeeded = dailyNeedKg / cfg.loadKg;
  const distKm = nearestWoodM / 1000;
  const walkOutH = distKm / cfg.walkSpeedEmptyKmh;
  const collectH = cfg.loadKg / cfg.collectRateKgPerHour;
  const walkBackH = distKm / cfg.walkSpeedLoadedKmh;
  const tripHours = cfg.freeTrips ? 0 : walkOutH + collectH + walkBackH;
  const tripNetKcal = cfg.freeTrips
    ? 0
    : walkOutH * (cfg.kcalWalk - cfg.kcalRest) +
      collectH * (cfg.kcalForage - cfg.kcalRest) +
      walkBackH * (cfg.kcalCarry - cfg.kcalRest);

  if (cfg.zeroFireBenefit) {
    return {
      tripDistanceM: nearestWoodM,
      tripHours,
      tripNetKcal,
      dailyNeedKg,
      dailyTripsNeeded,
      privateLitNightKcal: 0,
      privateLitNightForageHours: 0,
    };
  }

  // Cooking bonus on typical daily food (~2100 kcal raw -> +630 kcal) + avoided cold burn (12h * coldMax)
  const coldSavedKcal = (cfg.eveningHours + cfg.sleepHours) * cfg.coldMaxKcalPerHour;
  const cookingGainKcal = 2100 * (cfg.cookingMultiplier - 1);
  const privateLitNightKcal = coldSavedKcal + cookingGainKcal;
  const privateLitNightForageHours = privateLitNightKcal / Math.max(1, cfg.forageMeanKcalPerHour);

  return {
    tripDistanceM: nearestWoodM,
    tripHours,
    tripNetKcal,
    dailyNeedKg,
    dailyTripsNeeded,
    privateLitNightKcal,
    privateLitNightForageHours,
  };
}
