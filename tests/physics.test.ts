import { describe, expect, it } from 'vitest';
import {
  addFuelToFire,
  createConfig,
  createSim,
  litRadiusM,
  powerKW,
  radiantFluxKWPerM2,
  ringCapacity,
  ringRadiusM,
  stepFire,
  stepTick,
  usableHeatMJPerKg,
  type FireState,
} from '../src/core/index';

describe('Sourced heat physics & concentric seating geometry', () => {
  const cfg = createConfig();

  it('matches sourced hardwood combustion & inverse-square radiant heat within 1%', () => {
    // 10 lb/h = 4.536 kg/h at M = 0.20 (EPA seasoned hardwood):
    // H(0.20) = 20.0 * 0.80 - 2.79 * 0.20 = 15.442 MJ/kg
    // P = 4.536 * 15.442 / 3.6 = 19.457 kW (~19.46 kW)
    const heat = usableHeatMJPerKg(0.20, cfg);
    expect(heat).toBeCloseTo(15.442, 3);

    const pKW = powerKW(4.536, 0.20, cfg);
    expect(Math.abs(pKW - 19.46) / 19.46).toBeLessThan(0.01);

    // Radiant flux at 3 ft (0.9144 m) and 6 ft (1.8288 m) with radiantFraction = 0.30
    const flux3ft = radiantFluxKWPerM2(pKW, 0.9144, cfg.radiantFraction);
    const flux6ft = radiantFluxKWPerM2(pKW, 1.8288, cfg.radiantFraction);
    expect(Math.abs(flux3ft - 0.556) / 0.556).toBeLessThan(0.01);
    expect(Math.abs(flux6ft - 0.139) / 0.139).toBeLessThan(0.01);

    // Exact 1/d^2 scaling (doubling distance quarters radiant flux)
    expect(flux3ft / flux6ft).toBeCloseTo(4.0, 6);
  });

  it('reduces usable heat sharply when firewood is rain-soaked', () => {
    const dryHeat = usableHeatMJPerKg(cfg.dryMoisture, cfg);
    const wetHeat = usableHeatMJPerKg(cfg.wetMoisture, cfg);
    expect(wetHeat).toBeCloseTo(20 * 0.5 - 2.79 * 0.5, 4);
    expect(wetHeat).toBeLessThan(dryHeat * 0.6);
  });

  it('produces default concentric seating ring capacities 12, 20, 29, 37', () => {
    expect(ringRadiusM(1, cfg)).toBeCloseTo(1.2, 6);
    expect(ringRadiusM(2, cfg)).toBeCloseTo(2.0, 6);
    expect(ringRadiusM(3, cfg)).toBeCloseTo(2.8, 6);
    expect(ringCapacity(1, cfg)).toBe(12);
    expect(ringCapacity(2, cfg)).toBe(20);
    expect(ringCapacity(3, cfg)).toBe(29);
    expect(ringCapacity(4, cfg)).toBe(37);
  });

  it('scales lit radius monotonically as sqrt(powerKW)', () => {
    expect(litRadiusM(0, cfg.lightRadiusMPerSqrtKW)).toBe(0);
    expect(litRadiusM(16, cfg.lightRadiusMPerSqrtKW)).toBeCloseTo(4 * cfg.lightRadiusMPerSqrtKW, 6);
    expect(litRadiusM(36, cfg.lightRadiusMPerSqrtKW)).toBeGreaterThan(litRadiusM(16, cfg.lightRadiusMPerSqrtKW));
  });
});

describe('Fire state machine transitions', () => {
  const cfg = createConfig();

  it('transitions LIT -> EMBERS -> OUT when unfed', () => {
    const fire: FireState = {
      mode: 'LIT',
      fuelKg: 1.5,
      moisture: cfg.dryMoisture,
      emberHoursLeft: 0,
      wasBanked: false,
    };

    let totalBurned = 0;
    let sawEmbers = false;
    for (let i = 0; i < 60; i++) {
      totalBurned += stepFire(fire, 1 / 6, cfg);
      if (fire.mode === 'EMBERS') sawEmbers = true;
      if (fire.mode === 'OUT') break;
    }

    expect(sawEmbers).toBe(true);
    expect(fire.mode).toBe('OUT');
    expect(fire.fuelKg).toBe(0);
    expect(totalBurned).toBeCloseTo(1.5, 6);
  });

  it('blends fuel moisture by mass when wood is added', () => {
    const fire: FireState = { mode: 'LIT', fuelKg: 2.0, moisture: 0.2, emberHoursLeft: 0, wasBanked: false };
    addFuelToFire(fire, 2.0, 0.5);
    expect(fire.fuelKg).toBeCloseTo(4.0, 6);
    expect(fire.moisture).toBeCloseTo(0.35, 6);
  });

  it('revives EMBERS to LIT at dusk with 1 kg from the pile', () => {
    const sim = createSim({ groupSize: 4, initialPileKg: 20 }, 1);
    // Advance just before dusk on day 1
    while (sim.tick < sim.duskTick - 1) stepTick(sim);
    // Force fire into EMBERS with ample ember life and known pile
    sim.fire.mode = 'EMBERS';
    sim.fire.fuelKg = 0;
    sim.fire.emberHoursLeft = 3.0;
    sim.pileKg = 10.0;

    // Step to duskTick (18:00): handleDusk revives EMBERS with 1 kg, then stepEveningTick feeds/burns
    stepTick(sim); // tick = duskTick - 1
    stepTick(sim); // tick = duskTick
    expect(sim.fire.mode).toBe('LIT');
    expect(sim.pileKg).toBeLessThan(10.0);
  });

  it('does NOT revive OUT without fireMaking or ember-fetch, even with a huge pile', () => {
    const sim = createSim({ groupSize: 4, fireMaking: false, initialPileKg: 80 }, 1);
    // Advance to dusk on day 1 and set fire OUT
    while (sim.tick < sim.duskTick) stepTick(sim);
    sim.fire.mode = 'OUT';
    sim.fire.fuelKg = 0;
    sim.fire.emberHoursLeft = 0;
    sim.pileKg = 80;

    // Step through entire evening (18:00 -> 22:00)
    for (let t = 0; t < cfg.eveningHours * cfg.ticksPerHour; t++) stepTick(sim);
    expect(sim.fire.mode).toBe('OUT');
    expect(sim.pileKg).toBe(80);
  });

  it('banks LIT fire overnight at bedtime when pile >= bankKg', () => {
    const sim = createSim({ groupSize: 6, initialPileKg: 60 }, 1);
    while (sim.tick < sim.bedTick) stepTick(sim);
    expect(sim.fire.mode).toBe('LIT');
    expect(sim.pileKg).toBeGreaterThanOrEqual(cfg.bankKg);
    const pileBeforeBed = sim.pileKg;

    // Step bedtime tick
    stepTick(sim);
    expect(sim.fire.mode).toBe('BANKED');
    expect(sim.fire.wasBanked).toBe(true);
    expect(sim.pileKg).toBeCloseTo(pileBeforeBed - cfg.bankKg, 6);
  });

  it('revives OUT during evening when fireMaking is enabled', () => {
    const sim = createSim({ groupSize: 4, fireMaking: true, relightSuccessProb: 1.0, initialPileKg: 30 }, 1);
    while (sim.tick < sim.duskTick) stepTick(sim);
    sim.fire.mode = 'OUT';
    sim.fire.fuelKg = 0;
    sim.fire.emberHoursLeft = 0;

    for (let t = 0; t < cfg.ticksPerHour; t++) stepTick(sim);
    expect(sim.fire.mode).toBe('LIT');
    expect(sim.dayRelights).toBeGreaterThanOrEqual(1);
  });
});
