import type { CiStats, PropStats } from './stats';

export interface ConditionSummary {
  id: string;
  label: string;
  group?: string;
  meta?: Record<string, string | number | boolean>;
  seeds: number;
  uptime: CiStats;
  uptimeLast100: CiStats;
  eveningLit: CiStats;
  darkAtEnd: PropStats;
  fireOuts: CiStats;
  meanFireOutHours: CiStats;
  deliveredKgPerDay: CiStats;
  deliveredFirst100: CiStats;
  deliveredLast100: CiStats;
  wastedShare: CiStats;
  pileAtBedKg: CiStats;
  maxPileAtBedKg: number;
  meanTripDistM: CiStats;
  bareRingEndM: CiStats;
  gini: CiStats;
  meanBaseEnd: CiStats;
  meanWellbeing: CiStats;
  haulerWellbeing: CiStats;
  freeRiderWellbeing: CiStats;
  meanGrievanceLast100: CiStats;
  criticismsPerDay: CiStats;
  meanTieLast100: CiStats;
  beliefError: CiStats;
  emberFetches: CiStats;
  relights: CiStats;
  injuries: CiStats;
  expectedNeedPerPerson: number;
  outerSeatedRing: number;
  meanRelatedness: number;
  maxWoodErrorKg: number;
  // Optional X6 shock fields
  uptimeBeforeShock?: CiStats;
  recoveryDays?: CiStats;
  neverRecovered?: PropStats;
}

export interface SensitivityRow {
  param: string;
  label: string;
  unit: string;
  baseValue: number;
  lowValue: number;
  highValue: number;
  low: ConditionSummary;
  high: ConditionSummary;
  lowDelta: number;
  highDelta: number;
  span: number;
}

export interface ExperimentSuite {
  seeds: number;
  days: number;
  totalRuns: number;
  elapsedSec: number;
  workersUsed: number;
  maxWoodErrorKg: number;
  maxPileKgAcrossAll: number;
  x1: ConditionSummary[];
  x2: ConditionSummary[];
  x3Ladder: ConditionSummary[];
  x3KinshipSize: ConditionSummary[];
  x4: ConditionSummary[];
  x5: ConditionSummary[];
  x6: ConditionSummary[];
  x7: ConditionSummary[];
  x8Baseline: ConditionSummary;
  x8Rows: SensitivityRow[];
}
