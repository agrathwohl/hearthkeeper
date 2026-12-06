import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hearthkeeperAdapter } from '../src/adapters/hearthkeeper';
import { buildResultManifest, parseCsv } from '../src/cli/manifest';
import {
  SCENARIOS,
  computeStateHash,
  createSim,
  formatTickTime,
  parseRunSpec,
  runDays,
  type Shock,
} from '../src/core/index';
import { buildEmbedSnippets } from '../src/embed/components';
import {
  ExprSyntaxError,
  describeExpressionProgress,
  evaluateExpression,
  extractDayTarget,
  parseExpression,
} from '../src/embed/expr';
import {
  SimStore,
  decodeSimSpecHash,
  encodeSimSpec,
  encodeSimSpecHash,
  formatCiRange,
  formatMetricValue,
  lookupResult,
  parseAllowAttr,
  parseAutorunAttr,
  parseBoundsAttr,
} from '../src/embed/store';
import type { ResultManifest, SimSpec } from '../src/embed/types';
import { RESULTS_MANIFEST } from '../src/generated/results-manifest';

describe('ResultManifest integrity against results/x1.csv–x8.csv', () => {
  const resultsDir = resolve(process.cwd(), 'results');

  it('matches live CSV build bit-for-bit across both manifest.json and RESULTS_MANIFEST', () => {
    const fresh = buildResultManifest(resultsDir);
    const jsonDisk = JSON.parse(readFileSync(resolve(resultsDir, 'manifest.json'), 'utf8')) as ResultManifest;

    expect(RESULTS_MANIFEST).toEqual(fresh);
    expect(jsonDisk).toEqual(fresh);
    expect(Object.keys(fresh.experiments)).toEqual(['x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8']);
    expect(fresh.x8Sensitivity.length).toBe(12);
  });

  it('preserves exact CSV row counts, Student-t CIs, and Wilson CIs', () => {
    for (let i = 1; i <= 8; i++) {
      const expId = `x${i}`;
      const csvRows = parseCsv(readFileSync(resolve(resultsDir, `${expId}.csv`), 'utf8'));
      const exp = RESULTS_MANIFEST.experiments[expId];
      expect(exp.rows.length, `${expId} row count`).toBe(csvRows.length);
      expect(exp.seeds).toBe(30);
      expect(exp.days).toBe(730);
    }

    // Spot-check key monograph anchors across experiments
    const x3Seat = lookupResult('x3', 'seat-priority', 'uptime', RESULTS_MANIFEST);
    expect(x3Seat).not.toBeNull();
    expect(x3Seat!.entry.value).toBeCloseTo(1.0, 4);
    expect(x3Seat!.entry.ciType).toBe('t');
    expect(x3Seat!.entry.seeds).toBe(30);
    expect(x3Seat!.entry.days).toBe(730);

    // Lookup by label + case-insensitive experiment + snake_case alias
    const x3Dark = lookupResult('X3', 'Criticism + gossip (dark nights)', 'uptime_mean', RESULTS_MANIFEST);
    expect(x3Dark).not.toBeNull();
    expect(x3Dark!.entry.value).toBeCloseTo(0.0235, 4);
    expect(x3Dark!.entry.ciLow).toBeCloseTo(0.0223, 4);
    expect(x3Dark!.entry.ciHigh).toBeCloseTo(0.0248, 4);

    // Wilson CI on binary dark-at-end rate in X6
    const x6r10 = lookupResult('x6', 'criticism-firelit-r10', 'dark_at_end_rate', RESULTS_MANIFEST);
    expect(x6r10).not.toBeNull();
    expect(x6r10!.entry.ciType).toBe('wilson');
    expect(x6r10!.entry.k).toBe(17);
    expect(x6r10!.entry.n).toBe(30);
    expect(x6r10!.entry.value).toBeCloseTo(0.5667, 4);
    expect(x6r10!.entry.ciLow).toBeCloseTo(0.392, 3);
    expect(x6r10!.entry.ciHigh).toBeCloseTo(0.7262, 4);

    // X7 cooling toggle & X8 rank-1 sensitivity
    const x7Lit = lookupResult('x7', 'firelit-s1', 'uptime', RESULTS_MANIFEST);
    const x7Dark = lookupResult('x7', 'dark-s1', 'uptime', RESULTS_MANIFEST);
    expect(x7Lit!.entry.value).toBeCloseTo(0.8885, 4);
    expect(x7Dark!.entry.value).toBeCloseTo(0.0204, 4);

    const x8Top = lookupResult('x8', 'criticThreshold', 'span', RESULTS_MANIFEST);
    expect(x8Top).not.toBeNull();
    expect(x8Top!.entry.value).toBeCloseTo(0.6585, 4);
    expect(RESULTS_MANIFEST.x8Sensitivity[0].param).toBe('criticThreshold');
  });

  it('formats metrics and confidence intervals cleanly', () => {
    expect(formatMetricValue(0.8885, 'pct')).toBe('88.9%');
    expect(formatMetricValue(1.9312, '3f')).toBe('1.931');
    expect(formatMetricValue(45.48, 'kg')).toBe('45.5 kg');
    expect(formatMetricValue(141.7, 'm')).toBe('142 m');
    expect(formatMetricValue(17, 'frac', { k: 17, n: 30 })).toBe('17/30');
    expect(formatCiRange(0.7872, 0.9898, 'pct')).toBe('[78.7, 99.0%]');
  });
});

describe('Safe recursive-descent expression parser (src/embed/expr.ts)', () => {
  it('evaluates compound boolean, comparison, unary, and arithmetic expressions accurately', () => {
    const vars = {
      day: 75,
      haulerWellbeing: 1.88,
      freeRiderWellbeing: 1.54,
      meanGrievance: 0.12,
      isOut: false,
      fireMode: 'LIT',
    };

    expect(evaluateExpression('haulerWellbeing > freeRiderWellbeing && day >= 60', vars)).toBe(true);
    expect(evaluateExpression('haulerWellbeing < freeRiderWellbeing || day >= 60', vars)).toBe(true);
    expect(evaluateExpression('haulerWellbeing < freeRiderWellbeing && day >= 60', vars)).toBe(false);
    expect(evaluateExpression('!(isOut || meanGrievance >= 0.5)', vars)).toBe(true);
    expect(evaluateExpression('(haulerWellbeing - freeRiderWellbeing) > 0.30', vars)).toBe(true);
    expect(evaluateExpression('fireMode == "LIT" && fireMode != "OUT"', vars)).toBe(true);
    expect(evaluateExpression('day <= 75 && day == 75 && day != 74', vars)).toBe(true);
    expect(evaluateExpression('-5 < -2 && 2 + 3 * 4 == 14', {})).toBe(true);
  });

  it('blocks prototype chain properties cleanly', () => {
    expect(evaluateExpression('constructor == 0', {})).toBe(false);
    expect(evaluateExpression('__proto__ == 0', {})).toBe(false);
    expect(evaluateExpression('toString == "x"', {})).toBe(false);
    expect(evaluateExpression('!constructor', {})).toBe(true);
  });

  it('rejects invalid syntax and injection attempts with ExprSyntaxError', () => {
    const badExprs = [
      '',
      '   ',
      'day >=',
      'day === 60',
      'day = 60',
      'day >= 60; alert(1)',
      '10foo > 5',
      '(day >= 60',
      'day >= 60)',
      'window.location',
      'foo[0] > 1',
      'fireMode == "unclosed',
      '() => true',
    ];
    for (const bad of badExprs) {
      expect(() => parseExpression(bad), `should reject: ${bad}`).toThrow(ExprSyntaxError);
    }
  });

  it('extracts day targets and builds readable gate progress strings', () => {
    const ast = parseExpression('haulerWellbeing > freeRiderWellbeing && day >= 60');
    expect(extractDayTarget(ast)).toBe(60);
    const prog = describeExpressionProgress(ast, {
      haulerWellbeing: 0.95,
      freeRiderWellbeing: 0.99,
      day: 24,
    });
    expect(prog).toContain('day 24 >= 60');
    expect(prog).toContain('haulerWellbeing');
  });
});

describe('Constraint enforcement (allow, bounds, maxDays)', () => {
  function makeStore() {
    const store = new SimStore();
    store.registerAdapter(hearthkeeperAdapter);
    return store;
  }

  it('parses allow, bounds (JSON + shorthand), and autorun attributes accurately', () => {
    expect(parseAllowAttr(null)).toBeUndefined();
    expect(parseAllowAttr('*')).toBeUndefined();
    expect(parseAllowAttr('')).toEqual([]);
    expect(parseAllowAttr('seatPriority, woodStockKgPerHa')).toEqual(['seatPriority', 'woodStockKgPerHa']);

    expect(parseBoundsAttr('seatPriority:0..1, woodStockKgPerHa:100..3000')).toEqual({
      seatPriority: [0, 1],
      woodStockKgPerHa: [100, 3000],
    });
    expect(parseBoundsAttr('{"seatPriority":[0.2,0.8]}')).toEqual({
      seatPriority: [0.2, 0.8],
    });

    expect(parseAutorunAttr('day:120')).toEqual({ mode: 'day', targetDay: 120 });
    expect(parseAutorunAttr('instant:90')).toEqual({ mode: 'instant', targetDay: 90 });
    expect(parseAutorunAttr('play')).toEqual({ mode: 'play' });
    expect(parseAutorunAttr('false')).toBeNull();
  });

  it('rejects disallowed parameters and clamps allowed parameters to bounds', () => {
    const store = makeStore();
    const inst = store.createInstance('ch2', {
      model: 'hearthkeeper',
      version: 2,
      scenario: 'front-row',
      seed: 1,
      config: { groupSize: 20, seatPriority: 0, reputation: true },
      shocks: [],
      constraints: {
        allow: ['seatPriority'],
        bounds: { seatPriority: [0.1, 0.9] },
        maxDays: 90,
      },
    });

    // Disallowed param must be rejected without mutating state
    const denied = inst.setParam('criticism', true);
    expect(denied.applied).toBe(false);
    expect(denied.reason).toBe('disallowed');
    expect(inst.getConfig().criticism).toBe(false);

    const denied2 = inst.setParam('woodStockKgPerHa', 100);
    expect(denied2.applied).toBe(false);
    expect(inst.getConfig().woodStockKgPerHa).toBe(1500);

    // Allowed param clamped cleanly to upper & lower bounds
    const hi = inst.setParam('seatPriority', 5.0);
    expect(hi.applied).toBe(true);
    expect(hi.value).toBe(0.9);
    expect(inst.getConfig().seatPriority).toBe(0.9);

    const lo = inst.setParam('seatPriority', -2.0);
    expect(lo.applied).toBe(true);
    expect(lo.value).toBe(0.1);
    expect(inst.getConfig().seatPriority).toBe(0.1);

    // maxDays ceiling enforced strictly
    inst.stepDays(200);
    expect(inst.getDay()).toBe(90);
    expect(inst.isAtMaxDay()).toBe(true);
  });
});

describe('URL-hash SimSpec codec and embed snippets', () => {
  it('round-trips full SimSpec including config, shocks, constraints, and Unicode names', () => {
    const spec: SimSpec = {
      model: 'hearthkeeper',
      version: 2,
      scenario: 'five-days-rain',
      name: 'Criticism + firelit — ±50% test',
      seed: 17,
      days: 240,
      config: {
        reputation: true,
        criticism: true,
        nightCooling: true,
        criticThreshold: 0.35,
      },
      shocks: [
        { tick: 200 * 144, type: 'rain', days: 5 },
        { tick: 210 * 144, type: 'set', key: 'fireMaking', value: true },
      ],
      constraints: {
        allow: ['seatPriority', 'woodStockKgPerHa'],
        bounds: { seatPriority: [0, 1], woodStockKgPerHa: [100, 3000] },
        maxDays: 365,
      },
    };

    const hash = encodeSimSpecHash(spec);
    expect(hash.startsWith('#spec=')).toBe(true);
    // Strict base64url alphabet after #spec=
    expect(hash.slice('#spec='.length)).toMatch(/^[A-Za-z0-9_-]+$/);

    const decoded = decodeSimSpecHash(hash);
    expect(decoded).toEqual(spec);

    // Also works from full URL and raw base64url token
    expect(decodeSimSpecHash(`https://example.org/firesim/index.html${hash}`)).toEqual(spec);
    expect(decodeSimSpecHash(encodeSimSpec(spec))).toEqual(spec);

    // Embed snippets include both 2-line <script> + <sim-card> and <iframe>
    const snippets = buildEmbedSnippets(spec, { view: 'camp' });
    expect(snippets.scriptSnippet).toContain('<script src="./hearthkeeper-embed.js"></script>');
    expect(snippets.scriptSnippet).toContain('<sim-card ');
    expect(snippets.scriptSnippet).toContain('scenario="five-days-rain"');
    expect(snippets.iframeSnippet).toContain('<iframe src="./embed.html#spec=');
  });

  it('returns null gracefully on invalid or malformed URL hashes', () => {
    expect(decodeSimSpecHash('')).toBeNull();
    expect(decodeSimSpecHash('#spec=!!!not-base64!!!')).toBeNull();
    expect(decodeSimSpecHash('#other=123')).toBeNull();
    expect(decodeSimSpecHash('#spec=e30')).not.toBeNull(); // "{}" produces safe default spec
  });
});

describe('Hearthkeeper adapter determinism & hash parity with src/core/', () => {
  it('produces bit-identical state hashes to direct src/core runs', () => {
    const sc = SCENARIOS.find((s) => s.id === 'criticism-firelit')!;
    const shocks: Shock[] = [{ tick: 30 * 144, type: 'rain', days: 3 }];

    // Direct core run
    const coreSim = runDays(createSim(sc.overrides, 7, shocks), 90);
    const coreHash = computeStateHash(coreSim);

    // Via SimStore + hearthkeeperAdapter
    const store = new SimStore();
    store.registerAdapter(hearthkeeperAdapter);
    const inst = store.createInstance('det', {
      model: 'hearthkeeper',
      version: 2,
      scenario: 'criticism-firelit',
      seed: 7,
      config: {},
      shocks,
    });
    inst.runToDaySync(90);

    expect(inst.getHash()).toBe(coreHash);
    expect(inst.getDay()).toBe(90);

    const metrics = inst.getMetrics();
    expect(metrics.day).toBe(90);
    expect(typeof metrics.uptime).toBe('number');
    expect(Number.isFinite(metrics.uptime as number)).toBe(true);
    expect(metrics.hash).toBe(coreHash);
  });

  it('maintains bit-exact replay parity through URL hash after mid-run setParam & rain shock', () => {
    const store = new SimStore();
    store.registerAdapter(hearthkeeperAdapter);

    const live = store.createInstance('live-replay', {
      model: 'hearthkeeper',
      version: 2,
      scenario: 'no-rules',
      seed: 13,
      config: { groupSize: 15 },
      shocks: [],
    });

    live.stepDays(20);
    // Simulate repeated slider drags on the same tick (should coalesce cleanly!)
    live.setParam('seatPriority', 0.25);
    live.setParam('seatPriority', 0.65);
    live.setParam('seatPriority', 0.85);
    live.applyAction({ type: 'rain', days: 4 });
    live.stepDays(40);

    const liveHash = live.getHash();
    const liveSpec = live.getLiveSpec();

    // Coalesced set shock: only one 'set' shock for seatPriority at day 20
    const setShocks = liveSpec.shocks.filter((s) => s.type === 'set' && s.key === 'seatPriority');
    expect(setShocks.length).toBe(1);
    expect(setShocks[0].value).toBe(0.85);

    // Round-trip through URL hash -> fresh instance -> must match bit-for-bit!
    const encoded = encodeSimSpecHash(liveSpec);
    // Delta-only config keeps #spec=... compact (not 3,000+ chars!)
    expect(encoded.length).toBeLessThan(350);
    expect(Object.keys(liveSpec.config).length).toBe(0);

    const decoded = decodeSimSpecHash(encoded)!;
    const replayed = store.createInstance('replayed', decoded);
    replayed.runToDaySync(60);

    expect(replayed.getHash()).toBe(liveHash);

    // Clock day aligns 1-to-1 with core formatTickTime() (1-indexed calendar day)
    expect(live.getClockDay()).toBe(formatTickTime(live.getTick(), 6).day);
    expect(live.getClockDay()).toBe(61);

    // Also matches core serializeRunSpec / parseRunSpec round-trip
    const coreJson = hearthkeeperAdapter.serializeRunSpec(live.state as Parameters<typeof hearthkeeperAdapter.serializeRunSpec>[0]);
    const parsedCore = parseRunSpec(coreJson);
    const coreReplayed = runDays(createSim(parsedCore.overrides, parsedCore.seed, parsedCore.shocks), 60);
    expect(computeStateHash(coreReplayed)).toBe(liveHash);
  });

  it('preserves multi-key replay overrides across subsequent live toggles and structural rebuilds (Chapter V)', () => {
    const store = new SimStore();
    store.registerAdapter(hearthkeeperAdapter);

    const inst = store.createInstance('ch5-regime', {
      model: 'hearthkeeper',
      version: 2,
      scenario: 'criticism-firelit',
      seed: 1,
      config: {},
      shocks: [],
      constraints: {
        allow: ['fireMaking', 'rota', 'criticism', 'nightCooling', 'woodStockKgPerHa'],
        bounds: { woodStockKgPerHa: [100, 3000] },
        maxDays: 365,
      },
    });
    inst.runToDaySync(45);
    expect(inst.getConfig().criticism).toBe(true);
    expect(inst.getConfig().rota).toBe(false);

    // Click "Daily Rota" preset button (<sim-action action="set" replay overrides="...">)
    const applied = inst.applyAction(
      { type: 'set', overrides: { rota: true, criticism: false, nightCooling: false } },
      { replay: true },
    );
    expect(applied).toBe(true);
    expect(inst.getDay()).toBe(45);
    expect(inst.getConfig().rota).toBe(true);
    expect(inst.getConfig().criticism).toBe(false);
    expect(inst.getConfig().nightCooling).toBe(false);
    expect(inst.spec.config.rota).toBe(true);
    expect(inst.spec.config.criticism).toBe(false);

    // Toggle fireMaking live, then drag structural woodStockKgPerHa -> must NOT revert Daily Rota!
    expect(inst.setParam('fireMaking', true).applied).toBe(true);
    expect(inst.setParam('woodStockKgPerHa', 200).applied).toBe(true);

    expect(inst.getDay()).toBe(45);
    expect(inst.getConfig().rota).toBe(true);
    expect(inst.getConfig().criticism).toBe(false);
    expect(inst.getConfig().nightCooling).toBe(false);
    expect(inst.getConfig().fireMaking).toBe(true);
    expect(inst.getConfig().woodStockKgPerHa).toBe(200);

    // Compact live spec only carries the 5 delta keys + constraints (down from 3,099+ chars)
    const liveSpec = inst.getLiveSpec();
    expect(Object.keys(liveSpec.config).sort()).toEqual([
      'criticism',
      'fireMaking',
      'nightCooling',
      'rota',
      'woodStockKgPerHa',
    ]);
    const liveHash = encodeSimSpecHash(liveSpec);
    expect(liveHash.length).toBeLessThan(500);
  });
});

describe('Synchronized A/B paired simulation groups', () => {
  it('syncs seeds, steps lockstep, dispatches shared shocks, and diverges dark vs. firelit outcomes', () => {
    const store = new SimStore();
    store.registerAdapter(hearthkeeperAdapter);

    const left = store.createInstance('ab-dark', {
      model: 'hearthkeeper',
      version: 2,
      scenario: 'criticism-dark',
      seed: 1,
      config: {},
      shocks: [],
    });
    const right = store.createInstance('ab-lit', {
      model: 'hearthkeeper',
      version: 2,
      scenario: 'criticism-firelit',
      seed: 99, // intentionally mismatched -> createPair syncSeed aligns it to seed 1
      config: {},
      shocks: [],
    });

    const pair = store.createPair('ab-dark', 'ab-lit', { syncSeed: true });
    expect(pair).not.toBeNull();
    expect(right.spec.seed).toBe(1);
    expect(left.getTick()).toBe(0);
    expect(right.getTick()).toBe(0);

    // Lockstep 90-day advance
    pair!.stepDays(90);
    expect(left.getDay()).toBe(90);
    expect(right.getDay()).toBe(90);
    expect(left.getTick()).toBe(right.getTick());

    // Shared shock lands at exact same tick on both
    const shockTick = left.getTick();
    pair!.dispatchAction({ type: 'rain', days: 3 });
    expect(left.getLiveSpec().shocks.some((s) => s.type === 'rain' && s.tick === shockTick)).toBe(true);
    expect(right.getLiveSpec().shocks.some((s) => s.type === 'rain' && s.tick === shockTick)).toBe(true);

    pair!.stepDays(10);
    expect(left.getDay()).toBe(100);
    expect(right.getDay()).toBe(100);

    // Classic Wiessner day/night split divergence on identical seed
    const lMetrics = left.getMetrics();
    const rMetrics = right.getMetrics();
    expect(lMetrics.fireMode).toBe('OUT');
    expect(rMetrics.uptime as number).toBeGreaterThan((lMetrics.uptime as number) + 0.5);
    expect(lMetrics.meanGrievance as number).toBeGreaterThan((rMetrics.meanGrievance as number) + 0.4);
  });

  it('does not recurse infinitely when a subscriber calls createPair() on autorun/playing instances', () => {
    const store = new SimStore();
    store.registerAdapter(hearthkeeperAdapter);

    // Simulate browser requestAnimationFrame so autorun="day:60" leaves pending targetDay + playing=true
    const origRaf = globalThis.requestAnimationFrame;
    const origCaf = globalThis.cancelAnimationFrame;
    const queued: FrameRequestCallback[] = [];
    globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      queued.push(cb);
      return queued.length;
    }) as typeof requestAnimationFrame;
    globalThis.cancelAnimationFrame = (() => {}) as typeof cancelAnimationFrame;

    try {
      const left = store.createInstance(
        'm-ch3-dark',
        { model: 'hearthkeeper', version: 2, scenario: 'criticism-dark', seed: 3, config: {}, shocks: [] },
        { autorun: { mode: 'day', targetDay: 60 } },
      );
      const right = store.createInstance(
        'm-ch3-lit',
        { model: 'hearthkeeper', version: 2, scenario: 'criticism-firelit', seed: 3, config: {}, shocks: [] },
        { autorun: { mode: 'day', targetDay: 60 } },
      );

      let pairRef: ReturnType<typeof store.createPair> = null;
      let calls = 0;

      // Reproduce <sim-compare> subscribing to both instances and calling createPair inside subscriber
      let leftSeen = false;
      let rightSeen = false;
      const maybePair = () => {
        if (!leftSeen || !rightSeen) return;
        calls++;
        pairRef = store.createPair('m-ch3-dark', 'm-ch3-lit', { syncSeed: true });
      };

      store.subscribeInstance('m-ch3-dark', () => {
        leftSeen = true;
        maybePair();
      });
      store.subscribeInstance('m-ch3-lit', () => {
        rightSeen = true;
        maybePair();
      });

      expect(pairRef).not.toBeNull();
      expect(calls).toBeLessThan(10);
      expect(pairRef!.playing).toBe(true);
      expect(pairRef!.targetDay).toBe(60);
      expect(left.pairedGroup).toBe(pairRef);
      expect(right.pairedGroup).toBe(pairRef);

      // Drive queued RAF frames and confirm lockstep arrival at Day 60
      let now = 16;
      let guard = 0;
      while (pairRef!.playing && guard++ < 40) {
        const cb = queued.pop();
        if (!cb) break;
        now += 16;
        cb(now);
      }
      expect(left.getDay()).toBe(60);
      expect(right.getDay()).toBe(60);
      expect(left.getTick()).toBe(right.getTick());
      expect(pairRef!.playing).toBe(false);
    } finally {
      globalThis.requestAnimationFrame = origRaf;
      globalThis.cancelAnimationFrame = origCaf;
    }
  });
});
