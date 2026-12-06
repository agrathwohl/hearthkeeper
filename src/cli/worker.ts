import { isMainThread, parentPort } from 'node:worker_threads';
import {
  createSim,
  currentWoodLedgerKg,
  expectedDailyWoodKg,
  runDays,
  summarizeRun,
  type ConfigOverrides,
  type RunSummary,
  type Shock,
} from '../core/index';

export interface RunJob {
  jobId: number;
  conditionId: string;
  overrides: ConfigOverrides;
  seed: number;
  days: number;
  shocks?: Shock[];
  shockStartDay?: number;
  shockDays?: number;
}

export interface RunResult {
  jobId: number;
  conditionId: string;
  seed: number;
  summary: RunSummary;
  deliveredFirst100: number;
  deliveredLast100: number;
  haulerWellbeing: number;
  freeRiderWellbeing: number;
  expectedNeedPerPerson: number;
  outerSeatedRing: number;
  meanRelatedness: number;
  maxPileAtBedKg: number;
  woodErrorKg: number;
  uptimeBeforeShock: number;
  recoveryDays: number;
  neverRecovered: boolean;
}

export function executeRunJob(job: RunJob): RunResult {
  const sim = createSim(job.overrides, job.seed, job.shocks ?? []);
  runDays(sim, job.days);
  const summary = summarizeRun(sim);
  const days = sim.days;
  const nDays = Math.max(1, days.length);

  const firstN = Math.min(100, nDays);
  let delivFirst = 0;
  for (let i = 0; i < firstN; i++) delivFirst += days[i].deliveredKg;

  const lastN = Math.min(100, nDays);
  const lastStart = nDays - lastN;
  let delivLast = 0;
  for (let i = lastStart; i < nDays; i++) delivLast += days[i].deliveredKg;

  let haulerWb = 0;
  let frWb = 0;
  let maxPile = 0;
  for (let i = 0; i < days.length; i++) {
    haulerWb += days[i].haulerWellbeing;
    frWb += days[i].freeRiderWellbeing;
    if (days[i].pileAtBedKg > maxPile) maxPile = days[i].pileAtBedKg;
  }

  let relSum = 0;
  for (let i = 0; i < sim.meanRelatedness.length; i++) relSum += sim.meanRelatedness[i];
  const meanRelatedness = sim.meanRelatedness.length > 0 ? relSum / sim.meanRelatedness.length : 0;

  let uptimeBeforeShock = Number.NaN;
  let recoveryDays = Number.NaN;
  let neverRecovered = false;

  if (job.shockStartDay !== undefined) {
    const startIdx = job.shockStartDay;
    const preStart = Math.max(0, startIdx - 100);
    const preEnd = Math.min(days.length, startIdx);
    if (preEnd > preStart) {
      let preSum = 0;
      for (let i = preStart; i < preEnd; i++) preSum += days[i].uptime;
      uptimeBeforeShock = preSum / (preEnd - preStart);
    }

    const shockEndIdx = startIdx + (job.shockDays ?? 0);
    const window = 7;
    let found = -1;
    for (let t = shockEndIdx; t + window <= days.length; t++) {
      let wSum = 0;
      for (let k = 0; k < window; k++) wSum += days[t + k].uptime;
      if (wSum / window >= 0.8) {
        found = t - shockEndIdx;
        break;
      }
    }
    if (found >= 0) {
      recoveryDays = found;
      neverRecovered = false;
    } else {
      recoveryDays = Number.NaN;
      neverRecovered = true;
    }
  }

  return {
    jobId: job.jobId,
    conditionId: job.conditionId,
    seed: job.seed,
    summary,
    deliveredFirst100: delivFirst / firstN,
    deliveredLast100: delivLast / lastN,
    haulerWellbeing: haulerWb / nDays,
    freeRiderWellbeing: frWb / nDays,
    expectedNeedPerPerson: expectedDailyWoodKg(sim.initialConfig.groupSize, sim.initialConfig) / sim.initialConfig.groupSize,
    outerSeatedRing: sim.outerSeatedRing,
    meanRelatedness,
    maxPileAtBedKg: maxPile,
    woodErrorKg: Math.abs(currentWoodLedgerKg(sim) - sim.initialWoodKg),
    uptimeBeforeShock,
    recoveryDays,
    neverRecovered,
  };
}

if (!isMainThread && parentPort) {
  parentPort.on('message', (jobs: RunJob[]) => {
    const out: RunResult[] = new Array(jobs.length);
    for (let i = 0; i < jobs.length; i++) {
      out[i] = executeRunJob(jobs[i]);
    }
    parentPort!.postMessage(out);
  });
}
