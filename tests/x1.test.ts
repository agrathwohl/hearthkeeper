import { describe, expect, it } from 'vitest';
import { createSim, runDays, summarizeRun } from '../src/core/index';

describe('X1 null checks & core directional validity', () => {
  it('X1(a): freeTrips yields uptime >= 0.98', () => {
    let uptimeSum = 0;
    const seeds = 5;
    for (let s = 1; s <= seeds; s++) {
      const sim = runDays(createSim({ freeTrips: true }, s), 365);
      const sum = summarizeRun(sim);
      expect(sum.uptime).toBeGreaterThanOrEqual(0.98);
      uptimeSum += sum.uptime;
    }
    expect(uptimeSum / seeds).toBeGreaterThanOrEqual(0.99);
  });

  it('X1(b): zeroFireBenefit collapses hauling under social learning', () => {
    let first100Kg = 0;
    let last100Kg = 0;
    let last100Up = 0;
    const seeds = 6;
    for (let s = 1; s <= seeds; s++) {
      const sim = runDays(createSim({ zeroFireBenefit: true }, s), 730);
      const d = sim.days;
      first100Kg += d.slice(0, 100).reduce((acc, x) => acc + x.deliveredKg, 0) / 100;
      last100Kg += d.slice(-100).reduce((acc, x) => acc + x.deliveredKg, 0) / 100;
      last100Up += summarizeRun(sim).uptimeLast100;
    }
    expect(last100Kg / seeds).toBeLessThan((first100Kg / seeds) * 0.5);
    expect(last100Up / seeds).toBeLessThan(0.25);
  });

  it('X1(c): single agent steady hauler beats free rider with fire benefits, and loses without', () => {
    const seeds = 5;
    let wbSteadyBen = 0;
    let wbFreeBen = 0;
    let wbSteadyNoBen = 0;
    let wbFreeNoBen = 0;

    for (let s = 1; s <= seeds; s++) {
      wbSteadyBen += summarizeRun(
        runDays(createSim({ groupSize: 1, initialArchetype: 'steady', learningEnabled: false }, s), 365),
      ).meanWellbeing;
      wbFreeBen += summarizeRun(
        runDays(createSim({ groupSize: 1, initialArchetype: 'free-rider', learningEnabled: false }, s), 365),
      ).meanWellbeing;
      wbSteadyNoBen += summarizeRun(
        runDays(
          createSim({ groupSize: 1, initialArchetype: 'steady', learningEnabled: false, zeroFireBenefit: true }, s),
          365,
        ),
      ).meanWellbeing;
      wbFreeNoBen += summarizeRun(
        runDays(
          createSim({ groupSize: 1, initialArchetype: 'free-rider', learningEnabled: false, zeroFireBenefit: true }, s),
          365,
        ),
      ).meanWellbeing;
    }

    expect(wbSteadyBen / seeds).toBeGreaterThan(wbFreeBen / seeds + 0.15);
    expect(wbSteadyNoBen / seeds).toBeLessThan(wbFreeNoBen / seeds - 0.3);
  });

  it('X1(d): all steady haulers (no learning) sustain uptime >= 0.98 with substantial wasted trips', () => {
    const seeds = 5;
    let upSum = 0;
    let wasteSum = 0;
    for (let s = 1; s <= seeds; s++) {
      const sum = summarizeRun(runDays(createSim({ initialArchetype: 'steady', learningEnabled: false }, s), 365));
      expect(sum.uptime).toBeGreaterThanOrEqual(0.98);
      upSum += sum.uptime;
      wasteSum += sum.wastedShare;
    }
    expect(upSum / seeds).toBeGreaterThanOrEqual(0.99);
    expect(wasteSum / seeds).toBeGreaterThan(0.5);
  });

  it('criticism + firelit cooling beats criticism without cooling, and seat priority beats no rules', () => {
    const seeds = 5;
    let upDark = 0;
    let upLit = 0;
    let upNone = 0;
    let upSeat = 0;

    for (let s = 1; s <= seeds; s++) {
      upDark += summarizeRun(
        runDays(createSim({ reputation: true, criticism: true, nightCooling: false }, s), 365),
      ).uptime;
      upLit += summarizeRun(
        runDays(
          createSim({ reputation: true, criticism: true, nightCooling: true, nightLearning: true, nightTies: true }, s),
          365,
        ),
      ).uptime;
      upNone += summarizeRun(runDays(createSim({ groupSize: 20 }, s), 365)).uptime;
      upSeat += summarizeRun(
        runDays(createSim({ groupSize: 20, seatPriority: 0.85, reputation: true }, s), 365),
      ).uptime;
    }

    expect(upLit / seeds).toBeGreaterThan(upDark / seeds + 0.5);
    expect(upSeat / seeds).toBeGreaterThan(upNone / seeds + 0.4);
  });
});
