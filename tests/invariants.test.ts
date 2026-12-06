import { describe, expect, it } from 'vitest';
import {
  SCENARIOS,
  computeStateHash,
  computeTripScore,
  createSim,
  currentWoodLedgerKg,
  formatDaysCsv,
  parseRunSpec,
  runDays,
  scheduleShockNow,
  serializeRunSpec,
  stepTick,
  summarizeRun,
  tripProbability,
  type ConfigOverrides,
  type Shock,
} from '../src/core/index';

describe('Wood conservation & bounded pile invariants', () => {
  it('conserves wood to < 1e-5 kg across scenarios and shocks', () => {
    const cases: { name: string; overrides: ConfigOverrides; shocks?: Shock[] }[] = [
      { name: 'no-rules', overrides: {} },
      { name: 'freeTrips', overrides: { freeTrips: true } },
      { name: 'crit-firelit + rain', overrides: { reputation: true, criticism: true, nightCooling: true, nightTies: true }, shocks: [{ tick: 30 * 144, type: 'rain', days: 5 }] },
      { name: 'front-row + douse + removePile', overrides: { groupSize: 20, seatPriority: 0.85, reputation: true }, shocks: [{ tick: 20 * 144, type: 'douse' }, { tick: 40 * 144, type: 'removePile' }] },
      { name: 'thin-woods + cold + illness', overrides: { woodStockKgPerHa: 200, woodFallKgPerHaPerYear: 50, rota: true }, shocks: [{ tick: 15 * 144, type: 'cold', days: 5 }, { tick: 25 * 144, type: 'illness', days: 5, agentId: 0 }] },
    ];

    for (const c of cases) {
      const sim = createSim(c.overrides, 7, c.shocks ?? []);
      runDays(sim, 120);
      const err = Math.abs(currentWoodLedgerKg(sim) - sim.initialWoodKg);
      expect(err, `wood conservation error in ${c.name}`).toBeLessThan(1e-5);
    }
  });

  it('keeps camp wood pile strictly bounded (no 136-tonne wood explosions)', () => {
    const ids = ['matchers', 'front-row', 'criticism-firelit', 'rota'];
    for (const id of ids) {
      const sc = SCENARIOS.find((s) => s.id === id)!;
      const sim = createSim(sc.overrides, 3, sc.shocks ?? []);
      runDays(sim, 365);
      const maxPileSeen = Math.max(...sim.days.map((d) => d.pileAtBedKg));
      // Storage cap is 2 * expectedNeedKg (~86 kg) + at most one day's simultaneous arrivals
      expect(maxPileSeen, `max pile in ${id}`).toBeLessThan(350);
    }
  });
});

describe('Determinism, live shock replay, and RunSpec serialization', () => {
  it('produces identical hashes for same config/seed/shocks and diverges for different seeds', () => {
    const shocks: Shock[] = [
      { tick: 15 * 144, type: 'rain', days: 3 },
      { tick: 30 * 144, type: 'cold', days: 2 },
    ];
    const a = runDays(createSim({ reputation: true, criticism: true, nightCooling: true }, 42, shocks), 60);
    const b = runDays(createSim({ reputation: true, criticism: true, nightCooling: true }, 42, shocks), 60);
    const c = runDays(createSim({ reputation: true, criticism: true, nightCooling: true }, 43, shocks), 60);

    expect(computeStateHash(a)).toBe(computeStateHash(b));
    expect(computeStateHash(a)).not.toBe(computeStateHash(c));
  });

  it('matches live scheduleShockNow (including FIFO multi-shock & mid-run set) against scheduled replay', () => {
    const live = createSim({ groupSize: 15 }, 11);
    runDays(live, 20);
    // Schedule two shocks at the exact same tick (testing FIFO ordering + distributive ShockInput)
    scheduleShockNow(live, { type: 'set', key: 'seatPriority', value: 0.85 });
    scheduleShockNow(live, { type: 'set', key: 'reputation', value: true });
    scheduleShockNow(live, { type: 'rain', days: 3 });
    runDays(live, 40);

    // Round-trip through JSON RunSpec (must export initialConfig, not mutated post-set config!)
    const json = serializeRunSpec(live, 'live-test');
    const parsed = parseRunSpec(json);
    expect(parsed.overrides.seatPriority).toBe(0);
    expect(parsed.overrides.reputation).toBe(false);
    expect(parsed.shocks.map((s) => s.type)).toEqual(['set', 'set', 'rain']);

    const replayed = runDays(createSim(parsed.overrides, parsed.seed, parsed.shocks), parsed.days ?? 60);
    expect(computeStateHash(replayed)).toBe(computeStateHash(live));
    expect(summarizeRun(replayed).hash).toBe(summarizeRun(live).hash);
  });

  it('formats daily metrics to valid CSV', () => {
    const sim = runDays(createSim({}, 1), 5);
    const csv = formatDaysCsv(sim.days);
    const lines = csv.trim().split('\n');
    expect(lines.length).toBe(6); // header + 5 days
    expect(lines[0]).toContain('day,uptime,eveningLit,pileAtBedKg');
    expect(lines[5].startsWith('5,')).toBe(true);
  });
});

describe('Decision monotonicity', () => {
  it('never lowers trip score or probability when pile shortfall increases', () => {
    const sim = createSim(
      {
        kinship: true,
        matching: true,
        reputation: true,
        criticism: true,
        rota: true,
        nightCooling: true,
        nightTies: true,
      },
      5,
    );
    runDays(sim, 30);

    const shortfalls = [0, 0.1, 0.25, 0.5, 0.75, 1.0];
    for (const agent of sim.agents) {
      let prevScore = -Infinity;
      let prevProb = -Infinity;
      for (const sf of shortfalls) {
        const sc = computeTripScore(sim, agent, sf);
        const p = tripProbability(sc, sim.config.temperature);
        expect(sc).toBeGreaterThanOrEqual(prevScore - 1e-12);
        expect(p).toBeGreaterThanOrEqual(prevProb - 1e-12);
        prevScore = sc;
        prevProb = p;
      }
    }
  });
});

describe('Switch isolation', () => {
  it('leaves mechanism-specific state untouched when switches are off', () => {
    const sim = runDays(createSim({}, 9), 90);
    // With criticism off: no grievance, no criticisms, zero critPressure
    expect(sim.grievance.every((v) => v === 0)).toBe(true);
    expect(sim.agents.every((a) => a.critPressure === 0)).toBe(true);
    expect(sim.days.every((d) => d.criticisms === 0)).toBe(true);

    // With nightTies off: zero ties
    expect(sim.ties.every((v) => v === 0)).toBe(true);

    // With rota off: no agent ever placed on rota
    expect(sim.agents.every((a) => !a.onRotaToday)).toBe(true);

    // With fireMaking off: zero relights
    expect(sim.days.every((d) => d.relights === 0)).toBe(true);
  });

  it('ensures reputation alone (with no consumer mechanism) does not perturb seating or fire outcomes', () => {
    const base = runDays(createSim({ groupSize: 20, reputation: false }, 3), 120);
    const rep = runDays(createSim({ groupSize: 20, reputation: true }, 3), 120);
    const sBase = summarizeRun(base);
    const sRep = summarizeRun(rep);

    expect(sRep.uptime).toBeCloseTo(sBase.uptime, 10);
    expect(sRep.deliveredKgPerDay).toBeCloseTo(sBase.deliveredKgPerDay, 10);
    expect(sRep.fireOuts).toBe(sBase.fireOuts);
    // Gossip does sharpen belief accuracy
    expect(sRep.beliefError).toBeLessThan(sBase.beliefError);
  });

  it('ensures nightCooling and nightTies do nothing when fire is OUT', () => {
    const sim = createSim({ groupSize: 6, nightCooling: true, nightTies: true, fireMaking: false }, 1);
    sim.grievance.fill(0.5);
    for (let i = 0; i < 6; i++) sim.grievance[i * 6 + i] = 0;
    sim.hasGrievance = true;
    // Advance to dusk, extinguish fire, step through evening
    while (sim.tick < sim.duskTick) stepTick(sim);
    sim.fire.mode = 'OUT';
    sim.fire.fuelKg = 0;
    sim.fire.emberHoursLeft = 0;

    for (let t = 0; t < sim.config.eveningHours * sim.config.ticksPerHour; t++) stepTick(sim);
    expect(sim.ties.every((v) => v === 0)).toBe(true);
    // Grievance should still be 0.5 (not cooled during dark evening)
    expect(sim.grievance[1]).toBeCloseTo(0.5, 6);
  });
});
