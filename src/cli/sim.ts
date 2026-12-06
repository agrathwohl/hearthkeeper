import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import {
  SCENARIOS,
  createSim,
  currentWoodLedgerKg,
  getScenario,
  parseRunSpec,
  runDays,
  summarizeRun,
  type Config,
  type ConfigOverrides,
  type Shock,
} from '../core/index';

interface CliArgs {
  scenario: string;
  seed?: number;
  days?: number;
  out?: string;
  list: boolean;
  help: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    scenario: 'no-rules',
    list: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (tok === '--help' || tok === '-h') {
      args.help = true;
    } else if (tok === '--list' || tok === '-l') {
      args.list = true;
    } else if (tok === '--scenario' || tok === '-s') {
      const val = argv[++i];
      if (!val) throw new Error('Missing value for --scenario');
      args.scenario = val;
    } else if (tok.startsWith('--scenario=')) {
      args.scenario = tok.slice('--scenario='.length);
    } else if (tok === '--seed') {
      const val = Number(argv[++i]);
      if (!Number.isFinite(val)) throw new Error('Invalid integer for --seed');
      args.seed = Math.floor(val);
    } else if (tok.startsWith('--seed=')) {
      const val = Number(tok.slice('--seed='.length));
      if (!Number.isFinite(val)) throw new Error('Invalid integer for --seed');
      args.seed = Math.floor(val);
    } else if (tok === '--days' || tok === '-d') {
      const val = Number(argv[++i]);
      if (!Number.isFinite(val) || val <= 0) throw new Error('Invalid positive integer for --days');
      args.days = Math.floor(val);
    } else if (tok.startsWith('--days=')) {
      const val = Number(tok.slice('--days='.length));
      if (!Number.isFinite(val) || val <= 0) throw new Error('Invalid positive integer for --days');
      args.days = Math.floor(val);
    } else if (tok === '--out' || tok === '-o') {
      const val = argv[++i];
      if (!val) throw new Error('Missing value for --out');
      args.out = val;
    } else if (tok.startsWith('--out=')) {
      args.out = tok.slice('--out='.length);
    } else {
      throw new Error(`Unknown argument: ${tok}. Run with --help for usage.`);
    }
  }
  return args;
}

function printHelp(): void {
  console.log(`Hearthkeeper v2 — Single-run CLI

Usage:
  npm run sim -- [--scenario <id|path.json>] [--seed <n>] [--days <n>] [--out <path>]

Options:
  -s, --scenario <id|path>  Built-in scenario ID or JSON RunSpec/saved-run path (default: no-rules)
      --seed <n>            PRNG seed (default: spec seed or 1)
  -d, --days <n>            Simulation length in days (default: spec days or 730)
  -o, --out <path>          Save replayable JSON (config, seed, shocks, summary, daily metrics, hash)
  -l, --list                List built-in scenarios
  -h, --help                Show this help`);
}

function printScenarios(): void {
  console.log('Built-in scenarios:\n');
  for (const sc of SCENARIOS) {
    console.log(`  ${sc.id.padEnd(20)} ${sc.name} — ${sc.description}`);
  }
}

function activeMechanisms(cfg: Config): string {
  const list: string[] = [];
  if (cfg.seatPriority > 0) list.push(`seatPriority(${cfg.seatPriority.toFixed(2)})`);
  if (cfg.seatExclusion) list.push('seatExclusion');
  if (cfg.kinship) list.push('kinship');
  if (cfg.matching) list.push('matching');
  if (cfg.reputation) list.push('reputation');
  if (cfg.criticism) list.push(`criticism(${cfg.criticismStrength})`);
  if (cfg.rota) list.push('rota');
  if (cfg.nightCooling) list.push('nightCooling');
  if (cfg.nightLearning) list.push('nightLearning');
  if (cfg.nightTies) list.push('nightTies');
  if (cfg.fireMaking) list.push('fireMaking');
  if (cfg.bondingLiftsEffort) list.push('bondingLiftsEffort[M9]');
  return list.length > 0 ? list.join(', ') : 'none';
}

function formatTable(rows: [string, string][]): string {
  const labelW = Math.max(...rows.map(([k]) => k.length));
  const valW = Math.max(...rows.map(([, v]) => v.length));
  const sep = `+-${'-'.repeat(labelW)}-+-${'-'.repeat(valW)}-+`;
  const lines = [sep];
  for (const [k, v] of rows) {
    lines.push(`| ${k.padEnd(labelW)} | ${v.padStart(valW)} |`);
  }
  lines.push(sep);
  return lines.join('\n');
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    printHelp();
    return;
  }
  if (args.list) {
    printScenarios();
    return;
  }

  let label = args.scenario;
  let overrides: ConfigOverrides = {};
  let shocks: Shock[] = [];
  let seed = 1;
  let days = 730;

  const isFilePath =
    existsSync(args.scenario) ||
    args.scenario.endsWith('.json') ||
    args.scenario.includes('/') ||
    args.scenario.includes('\\');

  if (isFilePath) {
    const abs = resolve(args.scenario);
    if (!existsSync(abs)) {
      throw new Error(`Scenario file not found: ${abs}`);
    }
    const raw = readFileSync(abs, 'utf8');
    const spec = parseRunSpec(raw);
    overrides = spec.overrides;
    shocks = spec.shocks;
    seed = spec.seed;
    if (spec.days !== undefined) days = spec.days;
    label = spec.name ? `${spec.name} (${args.scenario})` : args.scenario;
  } else {
    const sc = getScenario(args.scenario);
    overrides = sc.overrides;
    shocks = sc.shocks ?? [];
    label = `${sc.id} — ${sc.name}`;
  }

  if (args.seed !== undefined) seed = args.seed;
  if (args.days !== undefined) days = args.days;

  const t0 = performance.now();
  const sim = createSim(overrides, seed, shocks);
  runDays(sim, days);
  const summary = summarizeRun(sim);
  const elapsedMs = performance.now() - t0;
  const woodErrKg = Math.abs(currentWoodLedgerKg(sim) - sim.initialWoodKg);

  console.log(`\nHearthkeeper v2 Simulation Summary`);
  console.log(`  Scenario:    ${label}`);
  console.log(`  Band & Seed: N=${sim.initialConfig.groupSize}, seed=${seed}, days=${days}, shocks=${sim.shocks.length}`);
  console.log(`  Mechanisms:  ${activeMechanisms(sim.initialConfig)}`);
  console.log(`  Elapsed:     ${elapsedMs.toFixed(1)} ms\n`);

  const rows: [string, string][] = [
    ['Uptime (all days)', `${(summary.uptime * 100).toFixed(1)}% (${summary.uptime.toFixed(3)})`],
    ['Uptime (last 100d)', `${(summary.uptimeLast100 * 100).toFixed(1)}% (${summary.uptimeLast100.toFixed(3)})`],
    ['Evening lit', `${(summary.eveningLit * 100).toFixed(1)}%`],
    ['Dark at end', summary.darkAtEnd ? 'yes' : 'no'],
    ['Fire-outs', `${summary.fireOuts} (mean ${summary.meanFireOutHours.toFixed(1)} h)`],
    ['Ember fetches / Relights', `${summary.emberFetches} / ${summary.relights}`],
    ['Wood delivered', `${summary.deliveredKgPerDay.toFixed(1)} kg/day (wasted ${(summary.wastedShare * 100).toFixed(1)}%)`],
    ['Camp pile at bed', `${summary.pileAtBedKg.toFixed(1)} kg`],
    ['Trip distance / Bare ring', `${summary.meanTripDistM.toFixed(0)} m / ${summary.bareRingEndM.toFixed(0)} m`],
    ['Hauling Gini', summary.gini.toFixed(3)],
    ['Mean wellbeing', summary.meanWellbeing.toFixed(3)],
    ['Mean base trait (end)', summary.meanBaseEnd.toFixed(3)],
    ['Grievance (last 100d)', summary.meanGrievanceLast100.toFixed(3)],
    ['Criticisms / Belief error', `${summary.criticismsPerDay.toFixed(2)}/day / ${summary.beliefError.toFixed(3)}`],
    ['Wood ledger drift', `${woodErrKg.toExponential(2)} kg`],
    ['State hash', summary.hash],
  ];

  console.log(formatTable(rows));

  if (args.out) {
    const outPath = resolve(args.out);
    mkdirSync(dirname(outPath), { recursive: true });
    const payload = {
      version: 2,
      name: label,
      seed,
      days,
      config: sim.initialConfig,
      shocks: sim.shocks,
      hash: summary.hash,
      summary,
      daily: sim.days,
    };
    writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    console.log(`\nSaved replayable run JSON to ${outPath}`);
  }
}

try {
  main();
} catch (err) {
  console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
