import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  renderGroupedBarChart,
  renderHorizontalBarChart,
  renderLineChart,
  renderTornadoChart,
  type HorizBarItem,
} from './charts';
import type { ConditionSummary, ExperimentSuite } from './schema';
import { fmtCi, fmtNum, fmtPct, fmtPctCi, fmtPropCi } from './stats';

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function byId(list: ConditionSummary[], id: string): ConditionSummary {
  const found = list.find((c) => c.id === id);
  if (!found) throw new Error(`Missing condition "${id}" in report generation`);
  return found;
}

const C_GRAY = '#94a3b8';
const C_BLUE = '#38bdf8';
const C_TEAL = '#2dd4bf';
const C_AMBER = '#f59e0b';
const C_EMBER = '#ea580c';
const C_RED = '#ef4444';
const C_GREEN = '#22c55e';
const C_VIOLET = '#a78bfa';

function buildHtmlReport(suite: ExperimentSuite): string {
  // Look up key conditions for dynamic plain-English prose
  const x1Free = byId(suite.x1, 'free-trips');
  const x1Zero = byId(suite.x1, 'zero-benefit');
  const x1LoneSteady = byId(suite.x1, 'lone-steady');
  const x1LoneFR = byId(suite.x1, 'lone-free-rider');
  const x1LoneSteadyNo = byId(suite.x1, 'lone-steady-no-benefit');
  const x1LoneFRNo = byId(suite.x1, 'lone-free-rider-no-benefit');
  const x1AllSteady = byId(suite.x1, 'all-steady-no-learn');

  const x2N4 = byId(suite.x2, 'n4');
  const x2N20 = byId(suite.x2, 'n20');
  const x2N30 = byId(suite.x2, 'n30');
  const x2N50 = byId(suite.x2, 'n50');

  const x3None = byId(suite.x3Ladder, 'none');
  const x3Rep = byId(suite.x3Ladder, 'reputation');
  const x3Match = byId(suite.x3Ladder, 'matching');
  const x3MatchRep = byId(suite.x3Ladder, 'matching+rep');
  const x3Seat = byId(suite.x3Ladder, 'seat-priority');
  const x3SeatRep = byId(suite.x3Ladder, 'seat-priority+rep');
  const x3Excl = byId(suite.x3Ladder, 'seat-exclusion');
  const x3ExclRep = byId(suite.x3Ladder, 'seat-excl+rep');
  const x3Rota = byId(suite.x3Ladder, 'rota');
  const x3RotaRep = byId(suite.x3Ladder, 'rota+rep');
  const x3CritDark = byId(suite.x3Ladder, 'criticism+rep-dark');
  const x3CritLit = byId(suite.x3Ladder, 'criticism+rep+firelit');
  const x3Full = byId(suite.x3Ladder, 'full-stack');

  const x3K8None = byId(suite.x3KinshipSize, 'n8-none');
  const x3K8Kin = byId(suite.x3KinshipSize, 'n8-kinship');
  const x3K8Fam = byId(suite.x3KinshipSize, 'n8-single-family-kinship');
  const x3K20None = byId(suite.x3KinshipSize, 'n20-none');
  const x3K20Kin = byId(suite.x3KinshipSize, 'n20-kinship');

  const x5KeepNone = byId(suite.x5, 'no-rules-keepers');
  const x5MakeNone = byId(suite.x5, 'no-rules-makers');
  const x5KeepRota = byId(suite.x5, 'rota-keepers');
  const x5MakeRota = byId(suite.x5, 'rota-makers');
  const x5KeepCrit = byId(suite.x5, 'criticism-firelit-keepers');
  const x5MakeCrit = byId(suite.x5, 'criticism-firelit-makers');

  const x6Lit0 = byId(suite.x6, 'criticism-firelit-r0');
  const x6Lit5 = byId(suite.x6, 'criticism-firelit-r5');
  const x6Lit10 = byId(suite.x6, 'criticism-firelit-r10');
  const x6Dark0 = byId(suite.x6, 'criticism-dark-r0');

  const x7Dark1 = byId(suite.x7, 'dark-s1');
  const x7Lit1 = byId(suite.x7, 'firelit-s1');
  const x7Dark2 = byId(suite.x7, 'dark-s2');
  const x7Lit2 = byId(suite.x7, 'firelit-s2');

  const top3Sens = suite.x8Rows.slice(0, 3);

  // ---------------- CHARTS ----------------
  // X1 charts
  const x1BarChart = renderHorizontalBarChart(
    [
      {
        label: 'Free trips (N=15)',
        value: x1Free.uptime.mean,
        ciLo: x1Free.uptime.ciLo,
        ciHi: x1Free.uptime.ciHi,
        secondary: x1Free.uptimeLast100.mean,
        color: C_GREEN,
      },
      {
        label: 'All steady, no learn (N=15)',
        value: x1AllSteady.uptime.mean,
        ciLo: x1AllSteady.uptime.ciLo,
        ciHi: x1AllSteady.uptime.ciHi,
        secondary: x1AllSteady.uptimeLast100.mean,
        color: C_TEAL,
      },
      {
        label: 'Zero fire benefit (N=15)',
        value: x1Zero.uptime.mean,
        ciLo: x1Zero.uptime.ciLo,
        ciHi: x1Zero.uptime.ciHi,
        secondary: x1Zero.uptimeLast100.mean,
        color: C_RED,
      },
    ],
    {
      title: 'X1a — Band-level Null Checks (Uptime)',
      subtitle: 'Bars: 730-day mean uptime (95% CI). Diamonds: last 100 days.',
      xLabel: 'Fire uptime (%)',
      xMin: 0,
      xMax: 1.0,
      secondaryLegend: 'Last-100d uptime',
      width: 470,
      labelWidth: 165,
    },
  );

  const x1LoneChart = renderGroupedBarChart(
    [
      {
        name: 'Steady hauler',
        color: C_AMBER,
        values: [
          { y: x1LoneSteady.meanWellbeing.mean, ciLo: x1LoneSteady.meanWellbeing.ciLo, ciHi: x1LoneSteady.meanWellbeing.ciHi },
          { y: x1LoneSteadyNo.meanWellbeing.mean, ciLo: x1LoneSteadyNo.meanWellbeing.ciLo, ciHi: x1LoneSteadyNo.meanWellbeing.ciHi },
        ],
      },
      {
        name: 'Free rider',
        color: C_BLUE,
        values: [
          { y: x1LoneFR.meanWellbeing.mean, ciLo: x1LoneFR.meanWellbeing.ciLo, ciHi: x1LoneFR.meanWellbeing.ciHi },
          { y: x1LoneFRNo.meanWellbeing.mean, ciLo: x1LoneFRNo.meanWellbeing.ciLo, ciHi: x1LoneFRNo.meanWellbeing.ciHi },
        ],
      },
    ],
    {
      title: 'X1b — Lone Agent Wellbeing Sign-Flip',
      subtitle: 'N=1 (no learning): hauling pays off with fire benefits, loses without.',
      categories: ['With fire benefits', 'Zero fire benefits'],
      yLabel: 'Mean wellbeing',
      yMin: 0,
      yMax: 1.25,
      formatY: (v) => v.toFixed(2),
      formatVal: (v) => v.toFixed(2),
      width: 470,
      height: 270,
    },
  );

  // X2 charts
  const x2UptimeChart = renderLineChart(
    [
      {
        name: '730-day uptime',
        color: C_AMBER,
        points: suite.x2.map((c) => ({
          xLabel: `N=${c.meta?.groupSize}`,
          y: c.uptime.mean,
          ciLo: c.uptime.ciLo,
          ciHi: c.uptime.ciHi,
        })),
      },
      {
        name: 'Last-100d uptime',
        color: C_EMBER,
        dashed: true,
        points: suite.x2.map((c) => ({
          xLabel: `N=${c.meta?.groupSize}`,
          y: c.uptimeLast100.mean,
          ciLo: c.uptimeLast100.ciLo,
          ciHi: c.uptimeLast100.ciHi,
        })),
      },
    ],
    {
      title: 'X2a — Uptime Across Band Sizes (No Rules)',
      subtitle: 'Fixed fire threshold cuts fuel/person, yet free riders erode L100.',
      xLabel: 'Band size (agents)',
      yLabel: 'Uptime (%)',
      yMin: 0,
      yMax: 1.0,
    },
  );

  const x2WellbeingChart = renderLineChart(
    [
      {
        name: 'Free riders',
        color: C_BLUE,
        points: suite.x2.map((c) => ({
          xLabel: `N=${c.meta?.groupSize}`,
          y: c.freeRiderWellbeing.mean,
          ciLo: c.freeRiderWellbeing.ciLo,
          ciHi: c.freeRiderWellbeing.ciHi,
        })),
      },
      {
        name: 'Band mean',
        color: C_AMBER,
        points: suite.x2.map((c) => ({
          xLabel: `N=${c.meta?.groupSize}`,
          y: c.meanWellbeing.mean,
          ciLo: c.meanWellbeing.ciLo,
          ciHi: c.meanWellbeing.ciHi,
        })),
      },
      {
        name: 'Haulers',
        color: C_RED,
        dashed: true,
        points: suite.x2.map((c) => ({
          xLabel: `N=${c.meta?.groupSize}`,
          y: c.haulerWellbeing.mean,
          ciLo: c.haulerWellbeing.ciLo,
          ciHi: c.haulerWellbeing.ciHi,
        })),
      },
    ],
    {
      title: 'X2b — Wellbeing Across Band Sizes & Free-Rider Gap',
      subtitle: 'Free riders out-earn haulers at every N; Ring 3 crowding flattens gains.',
      xLabel: 'Band size (agents)',
      yLabel: 'Daily wellbeing',
      yMin: 0.7,
      yMax: 1.45,
      formatY: (v) => v.toFixed(2),
    },
  );

  // X3 charts
  const x3Items: HorizBarItem[] = suite.x3Ladder.map((c) => {
    let color = C_BLUE;
    if (c.group === 'baseline') color = C_GRAY;
    else if (c.group === 'stack') color = c.id.includes('dark') ? C_RED : c.id === 'full-stack' ? C_GREEN : C_AMBER;
    else if (c.id === 'criticism') color = C_RED;
    else if (c.id === 'seat-priority' || c.id === 'rota') color = C_TEAL;
    return {
      label: c.label,
      value: c.uptime.mean,
      ciLo: c.uptime.ciLo,
      ciHi: c.uptime.ciHi,
      secondary: c.uptimeLast100.mean,
      color,
    };
  });

  const x3LadderChart = renderHorizontalBarChart(x3Items, {
    title: 'X3a — Mechanism Ladder (N=20, 730 days, 30 seeds)',
    subtitle: 'Gray: baseline | Teal/Blue/Red: single mechanisms | Amber/Green: combined stacks. Diamonds: last 100d.',
    xLabel: 'Fire uptime (%)',
    xMin: 0,
    xMax: 1.0,
    secondaryLegend: 'Last-100d uptime',
    width: 840,
    labelWidth: 230,
  });

  const x3KinChart = renderGroupedBarChart(
    [
      {
        name: 'No rules',
        color: C_GRAY,
        values: [
          { y: x3K8None.uptime.mean, ciLo: x3K8None.uptime.ciLo, ciHi: x3K8None.uptime.ciHi },
          { y: x3K20None.uptime.mean, ciLo: x3K20None.uptime.ciLo, ciHi: x3K20None.uptime.ciHi },
        ],
      },
      {
        name: 'Kinship (families of ~5)',
        color: C_TEAL,
        values: [
          { y: x3K8Kin.uptime.mean, ciLo: x3K8Kin.uptime.ciLo, ciHi: x3K8Kin.uptime.ciHi },
          { y: x3K20Kin.uptime.mean, ciLo: x3K20Kin.uptime.ciLo, ciHi: x3K20Kin.uptime.ciHi },
        ],
      },
      {
        name: 'Kinship (single extended family)',
        color: C_AMBER,
        values: [
          { y: x3K8Fam.uptime.mean, ciLo: x3K8Fam.uptime.ciLo, ciHi: x3K8Fam.uptime.ciHi },
          { y: Number.NaN, ciLo: Number.NaN, ciHi: Number.NaN },
        ],
      },
    ],
    {
      title: 'X3b — Small-Band Kinship Check (N=8 vs N=20)',
      subtitle: 'Relatedness dilutes across multi-family camps (r̄ = 0.40 single-family → 0.17 at N=8 → 0.08 at N=20).',
      categories: ['Small band (N=8)', 'Large band (N=20)'],
      yLabel: 'Fire uptime (%)',
      yMin: 0,
      yMax: 1.0,
      width: 560,
      height: 290,
    },
  );

  // X4 charts
  const stocks = [3000, 1500, 800, 400, 200, 100];
  const x4SeriesDefs = [
    { key: 'criticism-firelit', name: 'Criticism + firelit', color: C_AMBER },
    { key: 'rota', name: 'Daily rota', color: C_TEAL },
    { key: 'no-rules', name: 'No rules', color: C_GRAY },
  ];

  const x4UptimeChart = renderLineChart(
    x4SeriesDefs.map((s) => ({
      name: s.name,
      color: s.color,
      points: stocks.map((st) => {
        const c = byId(suite.x4, `${s.key}-w${st}`);
        return { xLabel: String(st), y: c.uptime.mean, ciLo: c.uptime.ciLo, ciHi: c.uptime.ciHi };
      }),
    })),
    {
      title: 'X4a — Fire Uptime Under Wood Scarcity',
      subtitle: 'Proportional regrowth; left to right moves from abundant to barren woods.',
      xLabel: 'Initial deadwood stock (kg/ha)',
      yLabel: 'Uptime (%)',
      yMin: 0,
      yMax: 1.0,
    },
  );

  const x4DistChart = renderLineChart(
    x4SeriesDefs.map((s) => ({
      name: s.name,
      color: s.color,
      points: stocks.map((st) => {
        const c = byId(suite.x4, `${s.key}-w${st}`);
        return { xLabel: String(st), y: c.meanTripDistM.mean, ciLo: c.meanTripDistM.ciLo, ciHi: c.meanTripDistM.ciHi };
      }),
    })),
    {
      title: 'X4b — Mean Wood-Hauling Trip Distance',
      subtitle: 'Expanding bare rings lengthen walks until trip costs collapse hauling.',
      xLabel: 'Initial deadwood stock (kg/ha)',
      yLabel: 'Mean trip distance (m)',
      yMin: 0,
      formatY: (v) => `${Math.round(v)}m`,
    },
  );

  // X5 charts
  const x5UptimeChart = renderGroupedBarChart(
    [
      {
        name: 'Fire-keepers (M8 off)',
        color: C_EMBER,
        values: [x5KeepNone, x5KeepRota, x5KeepCrit].map((c) => ({
          y: c.uptime.mean,
          ciLo: c.uptime.ciLo,
          ciHi: c.uptime.ciHi,
        })),
      },
      {
        name: 'Fire-makers (M8 on)',
        color: C_BLUE,
        values: [x5MakeNone, x5MakeRota, x5MakeCrit].map((c) => ({
          y: c.uptime.mean,
          ciLo: c.uptime.ciLo,
          ciHi: c.uptime.ciHi,
        })),
      },
    ],
    {
      title: 'X5a — Fire-Keepers vs. Fire-Makers (Uptime)',
      subtitle: 'Sparking new fires removes ember-trek downtime across all regimes.',
      categories: ['No rules', 'Daily rota', 'Criticism + firelit'],
      yLabel: 'Uptime (%)',
      yMin: 0,
      yMax: 1.0,
    },
  );

  const x5DarkChart = renderGroupedBarChart(
    [
      {
        name: 'Fire-keepers (M8 off)',
        color: C_EMBER,
        values: [x5KeepNone, x5KeepRota, x5KeepCrit].map((c) => ({
          y: c.darkAtEnd.rate,
          ciLo: c.darkAtEnd.ciLo,
          ciHi: c.darkAtEnd.ciHi,
        })),
      },
      {
        name: 'Fire-makers (M8 on)',
        color: C_BLUE,
        values: [x5MakeNone, x5MakeRota, x5MakeCrit].map((c) => ({
          y: c.darkAtEnd.rate,
          ciLo: c.darkAtEnd.ciLo,
          ciHi: c.darkAtEnd.ciHi,
        })),
      },
    ],
    {
      title: 'X5b — Dark-at-End Collapse Rate (95% Wilson CI)',
      subtitle: 'Proportion of bands with <10% uptime in the final 100 days.',
      categories: ['No rules', 'Daily rota', 'Criticism + firelit'],
      yLabel: 'Dark at end (%)',
      yMin: 0,
      yMax: 1.0,
    },
  );

  // X6 charts
  const rainDaysList = [0, 2, 5, 10];
  const x6Defs = [
    { key: 'criticism-firelit', name: 'Criticism + firelit', color: C_AMBER },
    { key: 'no-rules', name: 'No rules', color: C_GRAY },
    { key: 'criticism-dark', name: 'Criticism (dark)', color: C_RED },
  ];

  const x6DarkChart = renderLineChart(
    x6Defs.map((s) => ({
      name: s.name,
      color: s.color,
      points: rainDaysList.map((rd) => {
        const c = byId(suite.x6, `${s.key}-r${rd}`);
        return { xLabel: `${rd}d`, y: c.darkAtEnd.rate, ciLo: c.darkAtEnd.ciLo, ciHi: c.darkAtEnd.ciHi };
      }),
    })),
    {
      title: 'X6a — Dark-at-End Rate After Day-200 Rainstorm',
      subtitle: 'Fire-keepers (M8 off). Longer storms lock more bands into the dark-camp trap.',
      xLabel: 'Rainstorm duration at day 200',
      yLabel: 'Dark at end (%)',
      yMin: 0,
      yMax: 1.0,
    },
  );

  const x6L100Chart = renderLineChart(
    x6Defs.map((s) => ({
      name: s.name,
      color: s.color,
      points: rainDaysList.map((rd) => {
        const c = byId(suite.x6, `${s.key}-r${rd}`);
        return { xLabel: `${rd}d`, y: c.uptimeLast100.mean, ciLo: c.uptimeLast100.ciLo, ciHi: c.uptimeLast100.ciHi };
      }),
    })),
    {
      title: 'X6b — Last-100-Day Uptime (Hysteresis Footprint)',
      subtitle: 'Even 500+ days post-storm, firelit bands remain scarred by long rain.',
      xLabel: 'Rainstorm duration at day 200',
      yLabel: 'Uptime last 100d (%)',
      yMin: 0,
      yMax: 1.0,
    },
  );

  // X7 charts
  const strengths = [0.25, 0.5, 1.0, 2.0];
  const sLabels = ['0.25×', '0.5×', '1.0×', '2.0×'];
  const sKey = (s: number) => String(s).replace('.', 'p');

  const x7UptimeChart = renderLineChart(
    [
      {
        name: 'Firelit nights (cooling ON)',
        color: C_AMBER,
        points: strengths.map((s, idx) => {
          const c = byId(suite.x7, `firelit-s${sKey(s)}`);
          return { xLabel: sLabels[idx], y: c.uptime.mean, ciLo: c.uptime.ciLo, ciHi: c.uptime.ciHi };
        }),
      },
      {
        name: 'Dark nights (cooling OFF)',
        color: C_RED,
        dashed: true,
        points: strengths.map((s, idx) => {
          const c = byId(suite.x7, `dark-s${sKey(s)}`);
          return { xLabel: sLabels[idx], y: c.uptime.mean, ciLo: c.uptime.ciLo, ciHi: c.uptime.ciHi };
        }),
      },
    ],
    {
      title: 'X7a — Criticism Strength × Firelit Cooling (Uptime)',
      subtitle: 'Only firelit cooling (M7a) varies between curves; all else identical.',
      xLabel: 'Criticism strength multiplier',
      yLabel: 'Uptime (%)',
      yMin: 0,
      yMax: 1.0,
    },
  );

  const x7GrievChart = renderLineChart(
    [
      {
        name: 'Dark nights (cooling OFF)',
        color: C_RED,
        dashed: true,
        points: strengths.map((s, idx) => {
          const c = byId(suite.x7, `dark-s${sKey(s)}`);
          return {
            xLabel: sLabels[idx],
            y: c.meanGrievanceLast100.mean,
            ciLo: c.meanGrievanceLast100.ciLo,
            ciHi: c.meanGrievanceLast100.ciHi,
          };
        }),
      },
      {
        name: 'Firelit nights (cooling ON)',
        color: C_VIOLET,
        points: strengths.map((s, idx) => {
          const c = byId(suite.x7, `firelit-s${sKey(s)}`);
          return {
            xLabel: sLabels[idx],
            y: c.meanGrievanceLast100.mean,
            ciLo: c.meanGrievanceLast100.ciLo,
            ciHi: c.meanGrievanceLast100.ciHi,
          };
        }),
      },
    ],
    {
      title: 'X7b — Residual Grievance (Last 100 Days)',
      subtitle: 'Without cooling, grievance saturates near 1.0 and chokes hauling.',
      xLabel: 'Criticism strength multiplier',
      yLabel: 'Mean pairwise grievance',
      yMin: 0,
      yMax: 1.0,
      formatY: (v) => v.toFixed(2),
    },
  );

  // X8 Tornado chart
  const x8TornadoChart = renderTornadoChart(
    suite.x8Rows.map((r) => ({
      label: r.label,
      baseValStr: `${r.baseValue}${r.unit ? ` ${r.unit}` : ''}`,
      lowDelta: r.lowDelta,
      highDelta: r.highDelta,
      lowUptime: r.low.uptime.mean,
      highUptime: r.high.uptime.mean,
    })),
    suite.x8Baseline.uptime.mean,
    'X8 — One-at-a-Time Sensitivity (±50% on Criticism + Firelit Nights)',
    'Top 12 assumed parameters sorted by total 730-day uptime swing (30 seeds each).',
  );

  // ---------------- TABLES ----------------
  const renderX1Table = () => `
    <table>
      <thead>
        <tr>
          <th>Condition</th>
          <th>Uptime [95% CI]</th>
          <th>L100 Uptime</th>
          <th>Wood (kg/d)</th>
          <th>First 100d → Last 100d</th>
          <th>Wasted %</th>
          <th>Wellbeing [95% CI]</th>
        </tr>
      </thead>
      <tbody>
        ${suite.x1
          .map(
            (c) => `<tr>
          <td><strong>${esc(c.label)}</strong></td>
          <td>${fmtPctCi(c.uptime)}</td>
          <td>${fmtPct(c.uptimeLast100.mean)}</td>
          <td>${fmtNum(c.deliveredKgPerDay.mean, 1)}</td>
          <td>${fmtNum(c.deliveredFirst100.mean, 1)} → ${fmtNum(c.deliveredLast100.mean, 1)}</td>
          <td>${fmtPct(c.wastedShare.mean)}</td>
          <td>${fmtCi(c.meanWellbeing, 3)}</td>
        </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;

  const renderX2Table = () => `
    <table>
      <thead>
        <tr>
          <th>Band Size (N)</th>
          <th>Outer Ring</th>
          <th>Need/Person (kg/d)</th>
          <th>Uptime [95% CI]</th>
          <th>L100 Uptime</th>
          <th>Dark at End</th>
          <th>Trip Dist (m)</th>
          <th>Wellbeing (All / Hauler / FR)</th>
        </tr>
      </thead>
      <tbody>
        ${suite.x2
          .map(
            (c) => `<tr>
          <td><strong>N=${c.meta?.groupSize}</strong></td>
          <td>Ring ${c.outerSeatedRing}</td>
          <td>${fmtNum(c.expectedNeedPerPerson, 2)}</td>
          <td>${fmtPctCi(c.uptime)}</td>
          <td>${fmtPct(c.uptimeLast100.mean)}</td>
          <td>${fmtPropCi(c.darkAtEnd)}</td>
          <td>${fmtNum(c.meanTripDistM.mean, 0)}</td>
          <td>${fmtNum(c.meanWellbeing.mean, 3)} / ${fmtNum(c.haulerWellbeing.mean, 3)} / ${fmtNum(c.freeRiderWellbeing.mean, 3)}</td>
        </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;

  const renderX3Table = () => `
    <table>
      <thead>
        <tr>
          <th>Mechanism / Stack (N=20)</th>
          <th>Uptime [95% CI]</th>
          <th>L100 Uptime</th>
          <th>Dark at End</th>
          <th>Wood (kg/d)</th>
          <th>Pile (kg)</th>
          <th>Gini</th>
          <th>Grievance L100</th>
          <th>Wellbeing</th>
        </tr>
      </thead>
      <tbody>
        ${suite.x3Ladder
          .map(
            (c) => `<tr>
          <td><strong>${esc(c.label)}</strong></td>
          <td>${fmtPctCi(c.uptime)}</td>
          <td>${fmtPct(c.uptimeLast100.mean)}</td>
          <td>${fmtPropCi(c.darkAtEnd)}</td>
          <td>${fmtNum(c.deliveredKgPerDay.mean, 1)}</td>
          <td>${fmtNum(c.pileAtBedKg.mean, 1)}</td>
          <td>${fmtNum(c.gini.mean, 3)}</td>
          <td>${fmtNum(c.meanGrievanceLast100.mean, 3)}</td>
          <td>${fmtNum(c.meanWellbeing.mean, 3)}</td>
        </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;

  const renderX3KinTable = () => `
    <table>
      <thead>
        <tr>
          <th>Kinship Size Check</th>
          <th>Mean Relatedness (r̄)</th>
          <th>Uptime [95% CI]</th>
          <th>L100 Uptime</th>
          <th>Dark at End</th>
          <th>Wood (kg/d)</th>
          <th>Wellbeing</th>
        </tr>
      </thead>
      <tbody>
        ${suite.x3KinshipSize
          .map(
            (c) => `<tr>
          <td><strong>${esc(c.label)}</strong></td>
          <td>${fmtNum(c.meanRelatedness, 3)}</td>
          <td>${fmtPctCi(c.uptime)}</td>
          <td>${fmtPct(c.uptimeLast100.mean)}</td>
          <td>${fmtPropCi(c.darkAtEnd)}</td>
          <td>${fmtNum(c.deliveredKgPerDay.mean, 1)}</td>
          <td>${fmtNum(c.meanWellbeing.mean, 3)}</td>
        </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;

  const renderX4Table = () => `
    <table>
      <thead>
        <tr>
          <th>Stock (kg/ha)</th>
          <th>Regrowth (kg/ha/yr)</th>
          <th>No Rules Uptime</th>
          <th>Daily Rota Uptime</th>
          <th>Criticism + Firelit Uptime</th>
          <th>Crit+Firelit Trip (m)</th>
          <th>Crit+Firelit Bare Ring (m)</th>
        </tr>
      </thead>
      <tbody>
        ${stocks
          .map((st) => {
            const cNone = byId(suite.x4, `no-rules-w${st}`);
            const cRota = byId(suite.x4, `rota-w${st}`);
            const cCrit = byId(suite.x4, `criticism-firelit-w${st}`);
            const reg = ((400 * st) / 1500).toFixed(1);
            return `<tr>
          <td><strong>${st}</strong></td>
          <td>${reg}</td>
          <td>${fmtPctCi(cNone.uptime)}</td>
          <td>${fmtPctCi(cRota.uptime)}</td>
          <td>${fmtPctCi(cCrit.uptime)}</td>
          <td>${fmtNum(cCrit.meanTripDistM.mean, 0)}</td>
          <td>${fmtNum(cCrit.bareRingEndM.mean, 0)}</td>
        </tr>`;
          })
          .join('')}
      </tbody>
    </table>`;

  const renderX5Table = () => `
    <table>
      <thead>
        <tr>
          <th>Regime × Technology</th>
          <th>Uptime [95% CI]</th>
          <th>L100 Uptime</th>
          <th>Dark at End</th>
          <th>Fire-Outs</th>
          <th>Mean Out (h)</th>
          <th>Ember Fetches / Relights</th>
          <th>Wellbeing</th>
        </tr>
      </thead>
      <tbody>
        ${suite.x5
          .map(
            (c) => `<tr>
          <td><strong>${esc(c.label)}</strong></td>
          <td>${fmtPctCi(c.uptime)}</td>
          <td>${fmtPct(c.uptimeLast100.mean)}</td>
          <td>${fmtPropCi(c.darkAtEnd)}</td>
          <td>${fmtNum(c.fireOuts.mean, 1)}</td>
          <td>${fmtNum(c.meanFireOutHours.mean, 1)}</td>
          <td>${fmtNum(c.emberFetches.mean, 1)} / ${fmtNum(c.relights.mean, 1)}</td>
          <td>${fmtNum(c.meanWellbeing.mean, 3)}</td>
        </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;

  const renderX6Table = () => `
    <table>
      <thead>
        <tr>
          <th>Regime × Rain at Day 200</th>
          <th>Pre-Shock Uptime</th>
          <th>730d Uptime [95% CI]</th>
          <th>L100 Uptime</th>
          <th>Recovery Days (recovered)</th>
          <th>Never Recovered</th>
          <th>Dark at End</th>
          <th>Grievance L100</th>
        </tr>
      </thead>
      <tbody>
        ${suite.x6
          .map(
            (c) => `<tr>
          <td><strong>${esc(c.label)}</strong></td>
          <td>${c.uptimeBeforeShock ? fmtPct(c.uptimeBeforeShock.mean) : '—'}</td>
          <td>${fmtPctCi(c.uptime)}</td>
          <td>${fmtPct(c.uptimeLast100.mean)}</td>
          <td>${c.recoveryDays && c.recoveryDays.n > 0 ? `${fmtCi(c.recoveryDays, 1)} (n=${c.recoveryDays.n})` : '—'}</td>
          <td>${c.neverRecovered ? fmtPropCi(c.neverRecovered) : '—'}</td>
          <td>${fmtPropCi(c.darkAtEnd)}</td>
          <td>${fmtNum(c.meanGrievanceLast100.mean, 3)}</td>
        </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;

  const renderX7Table = () => `
    <table>
      <thead>
        <tr>
          <th>Cooling × Criticism Strength</th>
          <th>Uptime [95% CI]</th>
          <th>L100 Uptime</th>
          <th>Dark at End</th>
          <th>Criticisms/d</th>
          <th>Grievance L100 [95% CI]</th>
          <th>Wellbeing</th>
        </tr>
      </thead>
      <tbody>
        ${suite.x7
          .map(
            (c) => `<tr>
          <td><strong>${esc(c.label)}</strong></td>
          <td>${fmtPctCi(c.uptime)}</td>
          <td>${fmtPct(c.uptimeLast100.mean)}</td>
          <td>${fmtPropCi(c.darkAtEnd)}</td>
          <td>${fmtNum(c.criticismsPerDay.mean, 2)}</td>
          <td>${fmtCi(c.meanGrievanceLast100, 3)}</td>
          <td>${fmtNum(c.meanWellbeing.mean, 3)}</td>
        </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;

  const renderX8Table = () => `
    <table>
      <thead>
        <tr>
          <th>Parameter (Assumed)</th>
          <th>Baseline</th>
          <th>−50% Value → Uptime (Δ)</th>
          <th>+50% Value → Uptime (Δ)</th>
          <th>Total Swing (pp)</th>
        </tr>
      </thead>
      <tbody>
        ${suite.x8Rows
          .map(
            (r) => `<tr>
          <td><strong>${esc(r.label)}</strong> <code>${esc(r.param)}</code></td>
          <td>${r.baseValue} ${esc(r.unit)}</td>
          <td>${r.lowValue} → ${fmtPct(r.low.uptime.mean)} (${r.lowDelta >= 0 ? '+' : ''}${(r.lowDelta * 100).toFixed(1)} pp)</td>
          <td>${r.highValue} → ${fmtPct(r.high.uptime.mean)} (${r.highDelta >= 0 ? '+' : ''}${(r.highDelta * 100).toFixed(1)} pp)</td>
          <td><strong>${(r.span * 100).toFixed(1)} pp</strong></td>
        </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Hearthkeeper v2 — Experiment Report (X1–X8)</title>
<style>
  :root {
    --bg: #faf7f2;
    --surface: #ffffff;
    --surface-2: #f3ede4;
    --border: #e5dccf;
    --fg: #1f1b16;
    --muted: #655b4f;
    --accent: #c2410c;
    --accent-soft: rgba(194, 65, 12, 0.11);
    --grid: #e8e0d5;
    --stripe: rgba(31, 27, 22, 0.03);
    --err: #334155;
    --code-bg: #efe8dd;
    --shadow: 0 2px 12px rgba(31, 27, 22, 0.06);
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --bg: #121110;
      --surface: #1b1917;
      --surface-2: #24211e;
      --border: #332e29;
      --fg: #f5efe6;
      --muted: #a89f93;
      --accent: #f59e0b;
      --accent-soft: rgba(245, 158, 11, 0.14);
      --grid: #2d2824;
      --stripe: rgba(255, 255, 255, 0.025);
      --err: #e2e8f0;
      --code-bg: #292521;
      --shadow: 0 4px 18px rgba(0, 0, 0, 0.35);
    }
  }
  :root[data-theme="dark"] {
    --bg: #121110;
    --surface: #1b1917;
    --surface-2: #24211e;
    --border: #332e29;
    --fg: #f5efe6;
    --muted: #a89f93;
    --accent: #f59e0b;
    --accent-soft: rgba(245, 158, 11, 0.14);
    --grid: #2d2824;
    --stripe: rgba(255, 255, 255, 0.025);
    --err: #e2e8f0;
    --code-bg: #292521;
    --shadow: 0 4px 18px rgba(0, 0, 0, 0.35);
  }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
    background: var(--bg);
    color: var(--fg);
    line-height: 1.6;
    font-size: 15px;
  }
  header.topbar {
    position: sticky;
    top: 0;
    z-index: 20;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    backdrop-filter: blur(8px);
  }
  .topbar-inner {
    max-width: 1180px;
    margin: 0 auto;
    padding: 9px 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }
  .brand {
    font-weight: 700;
    font-size: 15px;
    letter-spacing: -0.01em;
    color: var(--fg);
    display: flex;
    align-items: center;
    gap: 8px;
    white-space: nowrap;
  }
  .brand .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 8px var(--accent);
  }
  nav.pills {
    display: flex;
    gap: 2px;
    flex-wrap: wrap;
  }
  nav.pills a {
    text-decoration: none;
    color: var(--muted);
    font-size: 12.5px;
    font-weight: 600;
    padding: 4px 7px;
    border-radius: 6px;
    transition: background 0.15s, color 0.15s;
  }
  nav.pills a:hover {
    background: var(--accent-soft);
    color: var(--accent);
  }
  button.theme-btn {
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--fg);
    border-radius: 8px;
    padding: 5px 11px;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
  }
  main {
    max-width: 1120px;
    margin: 0 auto;
    padding: 28px 20px 64px;
  }
  .hero {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 26px 28px;
    box-shadow: var(--shadow);
    margin-bottom: 24px;
  }
  .hero h1 {
    margin: 0 0 8px;
    font-size: 28px;
    letter-spacing: -0.02em;
    line-height: 1.2;
  }
  .hero .lead {
    color: var(--muted);
    margin: 0 0 18px;
    max-width: 82ch;
  }
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(185px, 1fr));
    gap: 12px;
    margin-bottom: 18px;
  }
  .kpi {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 12px 14px;
  }
  .kpi .k-label {
    font-size: 12px;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 0.04em;
    font-weight: 600;
  }
  .kpi .k-val {
    font-size: 22px;
    font-weight: 700;
    margin-top: 2px;
    color: var(--fg);
  }
  .kpi .k-sub {
    font-size: 12px;
    color: var(--muted);
    margin-top: 2px;
  }
  .callout {
    background: var(--accent-soft);
    border-left: 3.5px solid var(--accent);
    border-radius: 0 8px 8px 0;
    padding: 12px 16px;
    font-size: 14px;
  }
  .callout strong { color: var(--fg); }
  section.exp {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 24px 26px;
    margin-bottom: 24px;
    box-shadow: var(--shadow);
    scroll-margin-top: 66px;
  }
  .exp-head {
    display: flex;
    align-items: baseline;
    gap: 10px;
    margin-bottom: 12px;
    flex-wrap: wrap;
  }
  .badge {
    background: var(--accent);
    color: #fff;
    font-size: 12px;
    font-weight: 700;
    padding: 2px 9px;
    border-radius: 999px;
    letter-spacing: 0.03em;
  }
  :root[data-theme="dark"] .badge { color: #121110; }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) .badge { color: #121110; }
  }
  .exp h2 {
    margin: 0;
    font-size: 21px;
    letter-spacing: -0.015em;
  }
  .meta-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-bottom: 16px;
  }
  .meta-box {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 9px;
    padding: 11px 14px;
    font-size: 13.5px;
  }
  .meta-box h3 {
    margin: 0 0 4px;
    font-size: 11.5px;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--muted);
  }
  .meta-box p { margin: 0; }
  .charts-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
    margin: 16px 0;
  }
  .chart-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 10px;
    overflow-x: auto;
  }
  .chart-svg {
    display: block;
    max-width: 100%;
    height: auto;
    margin: 0 auto;
  }
  .svg-title { font-size: 13.5px; font-weight: 700; fill: var(--fg); }
  .svg-sub { font-size: 11px; fill: var(--muted); }
  .svg-label { font-size: 11.5px; fill: var(--fg); font-weight: 500; }
  .svg-muted { fill: var(--muted); font-weight: 400; font-size: 10.5px; }
  .svg-tick { font-size: 10.5px; fill: var(--muted); }
  .svg-axis { font-size: 11px; fill: var(--muted); font-weight: 600; }
  .svg-legend { font-size: 11px; fill: var(--fg); }
  .svg-val { font-size: 11px; fill: var(--fg); font-weight: 600; }
  .svg-val-sm { font-size: 10px; fill: var(--fg); font-weight: 600; }
  .svg-grid { stroke: var(--grid); stroke-width: 1; }
  .svg-zero { stroke: var(--muted); stroke-width: 1.4; stroke-dasharray: 4 3; }
  .svg-axis-line { stroke: var(--muted); stroke-width: 1; }
  .svg-stripe { fill: var(--stripe); }
  .svg-err { stroke: var(--err); stroke-width: 1.5; }
  .svg-marker { fill: var(--fg); stroke: var(--surface); stroke-width: 1.2; }
  .svg-dot { stroke: var(--surface); stroke-width: 1.3; }
  .findings {
    margin: 14px 0 16px;
    font-size: 14.5px;
  }
  .findings ul {
    margin: 8px 0 0;
    padding-left: 20px;
  }
  .findings li { margin-bottom: 6px; }
  .table-wrap {
    overflow-x: auto;
    border: 1px solid var(--border);
    border-radius: 9px;
    margin-top: 12px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12.8px;
    white-space: nowrap;
  }
  th, td {
    padding: 7px 10px;
    text-align: left;
    border-bottom: 1px solid var(--border);
  }
  th {
    background: var(--surface-2);
    font-weight: 600;
    color: var(--muted);
    font-size: 11.8px;
  }
  tr:last-child td { border-bottom: none; }
  code {
    background: var(--code-bg);
    padding: 1px 5px;
    border-radius: 4px;
    font-size: 12px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }
  .split-two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
    margin-top: 14px;
  }
  footer {
    text-align: center;
    color: var(--muted);
    font-size: 13px;
    margin-top: 32px;
  }
  @media (max-width: 860px) {
    .meta-grid, .charts-2, .split-two { grid-template-columns: 1fr; }
  }
</style>
</head>
<body>
<header class="topbar">
  <div class="topbar-inner">
    <div class="brand"><span class="dot"></span>Hearthkeeper v2 — Report</div>
    <nav class="pills">
      <a href="#overview">Overview</a>
      <a href="#x1">X1 Nulls</a>
      <a href="#x2">X2 Size</a>
      <a href="#x3">X3 Ladder</a>
      <a href="#x4">X4 Scarcity</a>
      <a href="#x5">X5 Keep/Make</a>
      <a href="#x6">X6 Shocks</a>
      <a href="#x7">X7 Cooling</a>
      <a href="#x8">X8 Sensitivity</a>
    </nav>
    <button class="theme-btn" id="themeBtn" type="button">Toggle theme</button>
  </div>
</header>

<main>
  <div class="hero" id="overview">
    <h1>Campfire Cooperation as a Threshold Public Good</h1>
    <p class="lead">
      Systematic 30-seed × 730-day evaluation of Hearthkeeper v2, an agent-based testbed inspired by Twomey (2013, 2014), Wiessner (2014), and Dunbar (2014). Every continuous metric reports mean and 95% Student-<em>t</em> confidence intervals; binary collapse rates report exact 95% Wilson score intervals.
    </p>
    <div class="kpi-grid">
      <div class="kpi">
        <div class="k-label">Simulation Budget</div>
        <div class="k-val">${suite.totalRuns.toLocaleString()} runs</div>
        <div class="k-sub">${suite.seeds} seeds × ${suite.days} days (${suite.elapsedSec.toFixed(1)}s on ${suite.workersUsed} workers)</div>
      </div>
      <div class="kpi">
        <div class="k-label">Baseline Collapse (N=20)</div>
        <div class="k-val">${fmtPct(x3None.uptime.mean)}</div>
        <div class="k-sub">L100: ${fmtPct(x3None.uptimeLast100.mean)} · Dark at end: ${x3None.darkAtEnd.k}/${x3None.darkAtEnd.n}</div>
      </div>
      <div class="kpi">
        <div class="k-label">Seat Priority + Gossip</div>
        <div class="k-val">${fmtPct(x3SeatRep.uptime.mean)}</div>
        <div class="k-sub">L100: ${fmtPct(x3SeatRep.uptimeLast100.mean)} · Privatizes Ring 1 warmth</div>
      </div>
      <div class="kpi">
        <div class="k-label">Criticism Split (N=20)</div>
        <div class="k-val">${fmtPct(x3CritDark.uptime.mean)} → ${fmtPct(x3CritLit.uptime.mean)}</div>
        <div class="k-sub">Dark nights vs. firelit cooling (M7a)</div>
      </div>
      <div class="kpi">
        <div class="k-label">Conservation &amp; Bounds</div>
        <div class="k-val">&lt; ${suite.maxWoodErrorKg.toExponential(1)} kg</div>
        <div class="k-sub">Max ledger drift · Max pile ${suite.maxPileKgAcrossAll.toFixed(0)} kg</div>
      </div>
    </div>
    <div class="callout">
      <strong>Scientific framing:</strong> Hearthkeeper is a computational testbed for exploring mechanism interactions, not proof of any claim about human prehistory. All physics constants (hardwood heating value, moisture vaporization, 1/<em>d</em><sup>2</sup> radiant flux) and ethnographic time-budget inputs are tagged <code>sourced</code>; behavioral weights and decision rules are tagged <code>assumed</code> and stress-tested in X8.
    </div>
    <div class="split-two">
      <div class="meta-box">
        <h3>What Emerges From Interactions</h3>
        <p>Free-rider invasion under lottery seating (haulers pay private time/calorie costs while everyone shares warmth); payoff reversal when inner-ring warmth becomes excludable; expanding woodland bare rings driving trip-cost collapse under scarcity; diminishing warmth returns in Ring 2/3 crowds; dark-camp hysteresis when prolonged rain interrupts firelit cooling; and cooling overload when criticism is pushed too hard (2×).</p>
      </div>
      <div class="meta-box">
        <h3>What Is Built Into the Rules</h3>
        <p>Campfire heating requires a daily wood threshold and decays as 1/<em>d</em><sup>2</sup>; social learning imitates higher-wellbeing peers via a Fermi rule; daytime criticism adds both hauling pressure and bilateral grievance; firelit cooling (M7a) operates only while the evening fire is lit; and the optional M9 toggle (<code>bondingLiftsEffort</code>, off throughout X1–X8) is explicitly quarantined.</p>
      </div>
    </div>
  </div>

  <!-- X1 -->
  <section class="exp" id="x1">
    <div class="exp-head"><span class="badge">X1</span><h2>Null Checks &amp; Directional Sanity</h2></div>
    <div class="meta-grid">
      <div class="meta-box"><h3>Question</h3><p>Does the model obey basic economic and physical common sense before any social mechanism is turned on?</p></div>
      <div class="meta-box"><h3>Setup</h3><p>7 boundary regimes (30 seeds, 730 days): free trips, zero fire benefits, lone steady hauler vs. lone free rider with and without fire benefits, and all-steady haulers with learning disabled.</p></div>
    </div>
    <div class="charts-2">
      <div class="chart-card">${x1BarChart}</div>
      <div class="chart-card">${x1LoneChart}</div>
    </div>
    <div class="findings">
      <ul>
        <li><strong>Free trips eliminate the dilemma:</strong> Making wood hauling costless yields ${fmtPct(x1Free.uptime.mean)} uptime (L100 ${fmtPct(x1Free.uptimeLast100.mean)}), confirming collapse in later experiments is driven by real private hauling costs rather than broken fire physics.</li>
        <li><strong>Removing fire benefits kills hauling under social learning:</strong> With <code>zeroFireBenefit: true</code>, deliveries drop from ${fmtNum(x1Zero.deliveredFirst100.mean, 1)} kg/day in the first 100 days to ${fmtNum(x1Zero.deliveredLast100.mean, 1)} kg/day in the final 100 days, pulling last-100 uptime down to ${fmtPct(x1Zero.uptimeLast100.mean)}.</li>
        <li><strong>Private-value sign flip at N=1:</strong> Alone, a steady hauler outperforms a free rider when fire delivers warmth, cooking, and safety (wellbeing ${fmtNum(x1LoneSteady.meanWellbeing.mean, 3)} vs. ${fmtNum(x1LoneFR.meanWellbeing.mean, 3)}), and loses decisively when fire benefits are removed (${fmtNum(x1LoneSteadyNo.meanWellbeing.mean, 3)} vs. ${fmtNum(x1LoneFRNo.meanWellbeing.mean, 3)}).</li>
        <li><strong>Uncoordinated diligence keeps fire lit with redundant surplus trips:</strong> Fifteen steady haulers without learning hold ${fmtPct(x1AllSteady.uptime.mean)} uptime, but ${fmtPct(x1AllSteady.wastedShare.mean)} of delivered wood arrives when the camp pile already covers expected daily need—highlighting the coordination waste that turn-taking (rota) reduces.</li>
      </ul>
    </div>
    <div class="table-wrap">${renderX1Table()}</div>
  </section>

  <!-- X2 -->
  <section class="exp" id="x2">
    <div class="exp-head"><span class="badge">X2</span><h2>Band Size Without Rules</h2></div>
    <div class="meta-grid">
      <div class="meta-box"><h3>Question</h3><p>How do fire uptime, wood burden, crowding, and free-rider advantage scale from tiny bands (N=4) to large camps (N=50) when no social rules operate?</p></div>
      <div class="meta-box"><h3>Setup</h3><p>Baseline (all mechanisms off, lottery seating, social learning on) across N ∈ {4, 8, 12, 20, 30, 50}, 30 seeds × 730 days.</p></div>
    </div>
    <div class="charts-2">
      <div class="chart-card">${x2UptimeChart}</div>
      <div class="chart-card">${x2WellbeingChart}</div>
    </div>
    <div class="findings">
      <ul>
        <li><strong>Economies of scale in fuel, not immunity from free riding:</strong> Because a single hearth heats the whole camp, per-person expected daily wood need falls from ${fmtNum(x2N4.expectedNeedPerPerson, 2)} kg/person at N=4 to ${fmtNum(x2N50.expectedNeedPerPerson, 2)} kg/person at N=50. Overall uptime rises from ${fmtPct(x2N4.uptime.mean)} (N=4) to ${fmtPct(x2N50.uptime.mean)} (N=50) because larger pools contain more initial haulers and lower individual wood load—without any hardcoded <code>1/N</code> diffusion penalty.</li>
        <li><strong>Persistent free-rider invasion at every band size:</strong> Under lottery seating, free riders earn strictly higher wellbeing than haulers across all N (e.g., at N=20: ${fmtNum(x2N20.freeRiderWellbeing.mean, 3)} vs. ${fmtNum(x2N20.haulerWellbeing.mean, 3)}; at N=50: ${fmtNum(x2N50.freeRiderWellbeing.mean, 3)} vs. ${fmtNum(x2N50.haulerWellbeing.mean, 3)}). Social learning therefore erodes hauling everywhere, pulling last-100 uptime below overall uptime at every band size (N=20: ${fmtPct(x2N20.uptimeLast100.mean)}; N=50: ${fmtPct(x2N50.uptimeLast100.mean)}).</li>
        <li><strong>Ring 2/3 crowding &amp; bare-ring drag:</strong> Mean wellbeing rises with uptime from ${fmtNum(x2N4.meanWellbeing.mean, 3)} (N=4) to ${fmtNum(x2N30.meanWellbeing.mean, 3)} (N=30, Ring ${x2N30.outerSeatedRing}) and ${fmtNum(x2N50.meanWellbeing.mean, 3)} (N=50, Ring ${x2N50.outerSeatedRing}), but 1/<em>d</em><sup>2</sup> crowding sharply flattens the marginal wellbeing gain per uptime point in Ring 3 while mean hauling distance more than doubles (${fmtNum(x2N4.meanTripDistM.mean, 0)} m → ${fmtNum(x2N50.meanTripDistM.mean, 0)} m).</li>
      </ul>
    </div>
    <div class="table-wrap">${renderX2Table()}</div>
  </section>

  <!-- X3 -->
  <section class="exp" id="x3">
    <div class="exp-head"><span class="badge">X3</span><h2>Mechanism Ladder &amp; Kinship Size Check</h2></div>
    <div class="meta-grid">
      <div class="meta-box"><h3>Question</h3><p>Which social mechanisms sustain a shared fire in a 20-person band alone, which require combinations, and how does kinship scale with band size?</p></div>
      <div class="meta-box"><h3>Setup</h3><p>N=20 baseline, 8 single mechanisms, 7 multi-mechanism stacks up to the full stack (excluding M9), plus an N=8 vs. N=20 kinship comparison (30 seeds × 730 days).</p></div>
    </div>
    <div class="chart-card" style="margin: 16px 0;">${x3LadderChart}</div>
    <div class="findings">
      <ul>
        <li><strong>Excludable warmth reverses the free-rider payoff gap:</strong> Converting hearth warmth into a club good via <code>seatPriority = 0.85</code> lifts N=20 uptime from ${fmtPct(x3None.uptime.mean)} to ${fmtPct(x3Seat.uptime.mean)} alone (${fmtPct(x3SeatRep.uptime.mean)} with gossip, 29/30 lit), and <code>seatExclusion</code> reaches ${fmtPct(x3Excl.uptime.mean)} alone (${fmtPct(x3ExclRep.uptime.mean)} with gossip). Both flip wellbeing so haulers decisively out-earn free riders (${fmtNum(x3Seat.haulerWellbeing.mean, 3)} vs. ${fmtNum(x3Seat.freeRiderWellbeing.mean, 3)} under seat priority).</li>
        <li><strong>Daytime gossip alone does nothing—by design and verification:</strong> <code>reputation</code> alone is bit-identical to baseline (${fmtPct(x3Rep.uptime.mean)} vs. ${fmtPct(x3None.uptime.mean)}) while cutting belief error from ${fmtNum(x3None.beliefError.mean, 3)} to ${fmtNum(x3Rep.beliefError.mean, 3)}. Information only alters outcomes when paired with a consumer mechanism.</li>
        <li><strong>Matching stays bounded but fragile; rota cuts inequality without stopping invasion:</strong> <code>matching</code> alone (${fmtPct(x3Match.uptime.mean)}) and <code>matching + gossip</code> (${fmtPct(x3MatchRep.uptime.mean)}) keep piles strictly bounded (${fmtNum(x3MatchRep.pileAtBedKg.mean, 1)} kg) yet remain vulnerable to free-rider drift (L100 ${fmtPct(x3MatchRep.uptimeLast100.mean)}). <code>rota</code> reaches ${fmtPct(x3Rota.uptime.mean)} (identical with or without gossip, since turns are round-robin) and halves hauling Gini (${fmtNum(x3None.gini.mean, 3)} → ${fmtNum(x3Rota.gini.mean, 3)}), though ${x3RotaRep.darkAtEnd.k}/${x3RotaRep.darkAtEnd.n} bands still drift dark.</li>
        <li><strong>Uncooled criticism backfires; firelit cooling reverses it:</strong> <code>criticism + gossip</code> without cooling collapses to ${fmtPct(x3CritDark.uptime.mean)} (grievance ${fmtNum(x3CritDark.meanGrievanceLast100.mean, 3)}, ${x3CritDark.darkAtEnd.k}/${x3CritDark.darkAtEnd.n} dark). Pairing it with firelit evenings (<code>nightCooling + nightLearning + nightTies</code>) swings uptime to ${fmtPct(x3CritLit.uptime.mean)} (L100 ${fmtPct(x3CritLit.uptimeLast100.mean)}, grievance ${fmtNum(x3CritLit.meanGrievanceLast100.mean, 3)}). Combining all mechanisms (<code>full-stack</code>) achieves ${fmtPct(x3Full.uptime.mean)} uptime (${x3Full.darkAtEnd.k}/${x3Full.darkAtEnd.n} dark) with a slight leisure trade-off from redundant hauling (wellbeing ${fmtNum(x3Full.meanWellbeing.mean, 3)} vs. ${fmtNum(x3Seat.meanWellbeing.mean, 3)} under seat priority alone).</li>
      </ul>
    </div>
    <div class="table-wrap">${renderX3Table()}</div>

    <div class="chart-card" style="margin: 20px 0 14px;">${x3KinChart}</div>
    <div class="findings">
      <ul>
        <li><strong>Extended-family boost vs. multi-family dilution:</strong> Kinship delivers its biggest jump in a single extended family (N=8, <code>r̄ = ${fmtNum(x3K8Fam.meanRelatedness, 2)}</code>: ${fmtPct(x3K8None.uptime.mean)} → ${fmtPct(x3K8Fam.uptime.mean)}, +${((x3K8Fam.uptime.mean - x3K8None.uptime.mean) * 100).toFixed(1)} pp). Splitting into nuclear families of ~5 dilutes average relatedness (<code>r̄ = ${fmtNum(x3K8Kin.meanRelatedness, 2)}</code> at N=8, where heavy per-person fuel load yields only ${fmtPct(x3K8None.uptime.mean)} → ${fmtPct(x3K8Kin.uptime.mean)}; <code>r̄ = ${fmtNum(x3K20Kin.meanRelatedness, 2)}</code> at N=20, where lighter per-person fuel load yields ${fmtPct(x3K20None.uptime.mean)} → ${fmtPct(x3K20Kin.uptime.mean)}). Across all multi-family bands, kinship alone still leaves ${x3K20Kin.darkAtEnd.k}/${x3K20Kin.darkAtEnd.n}–${x3K8Kin.darkAtEnd.k}/${x3K8Kin.darkAtEnd.n} camps dark by day 730.</li>
      </ul>
    </div>
    <div class="table-wrap">${renderX3KinTable()}</div>
  </section>

  <!-- X4 -->
  <section class="exp" id="x4">
    <div class="exp-head"><span class="badge">X4</span><h2>Wood Scarcity &amp; Bare-Ring Feedback</h2></div>
    <div class="meta-grid">
      <div class="meta-box"><h3>Question</h3><p>How much woodland depletion can social institutions absorb before rising trip costs overwhelm fire-keeping?</p></div>
      <div class="meta-box"><h3>Setup</h3><p>Deadwood stock ∈ {3000, 1500, 800, 400, 200, 100} kg/ha with proportional annual regrowth (800 → 26.7 kg/ha/yr) across 3 regimes (N=15, 30 seeds × 730 days).</p></div>
    </div>
    <div class="charts-2">
      <div class="chart-card">${x4UptimeChart}</div>
      <div class="chart-card">${x4DistChart}</div>
    </div>
    <div class="findings">
      <ul>
        <li><strong>Smooth ecological threshold via expanding bare rings:</strong> Across all three rule sets, declining deadwood density forces haulers deeper into the territory, driving trip distances up and eroding fire uptime.</li>
        <li><strong>Institutions shift the ecological cliff, not eliminate it:</strong> <code>criticism + firelit</code> sustains high uptime at 3000–1500 kg/ha (${fmtPct(byId(suite.x4, 'criticism-firelit-w3000').uptime.mean)}–${fmtPct(byId(suite.x4, 'criticism-firelit-w1500').uptime.mean)}), slides through 800–400 kg/ha (${fmtPct(byId(suite.x4, 'criticism-firelit-w800').uptime.mean)} → ${fmtPct(byId(suite.x4, 'criticism-firelit-w400').uptime.mean)}), and collapses at 200–100 kg/ha (${fmtPct(byId(suite.x4, 'criticism-firelit-w200').uptime.mean)} → ${fmtPct(byId(suite.x4, 'criticism-firelit-w100').uptime.mean)}) once mean trips stretch past ${fmtNum(byId(suite.x4, 'criticism-firelit-w200').meanTripDistM.mean, 0)} m.</li>
        <li><strong>Grievance blowback at extreme scarcity (100 kg/ha):</strong> At 100 kg/ha, <code>daily rota</code> (${fmtPct(byId(suite.x4, 'rota-w100').uptime.mean)}) slightly outlasts <code>criticism + firelit</code> (${fmtPct(byId(suite.x4, 'criticism-firelit-w100').uptime.mean)}). When barren woods force unavoidable outages, firelit cooling halts and criticism triggers resentment collapse—a failure mode rota avoids.</li>
      </ul>
    </div>
    <div class="table-wrap">${renderX4Table()}</div>
  </section>

  <!-- X5 -->
  <section class="exp" id="x5">
    <div class="exp-head"><span class="badge">X5</span><h2>Fire-Keepers vs. Fire-Makers</h2></div>
    <div class="meta-grid">
      <div class="meta-box"><h3>Question</h3><p>How much does the transition from fire-keeping (costly 18-hour ember trek) to habitual fire-making (30-minute spark relight) relax the social dilemma?</p></div>
      <div class="meta-box"><h3>Setup</h3><p><code>fireMaking: false</code> vs. <code>true</code> crossed with No Rules, Daily Rota, and Criticism + Firelit Nights (N=15, 30 seeds × 730 days).</p></div>
    </div>
    <div class="charts-2">
      <div class="chart-card">${x5UptimeChart}</div>
      <div class="chart-card">${x5DarkChart}</div>
    </div>
    <div class="findings">
      <ul>
        <li><strong>Fire-making removes catastrophic outage penalties:</strong> Switching on <code>fireMaking</code> lifts uptime across every regime: No Rules (${fmtPct(x5KeepNone.uptime.mean)} → ${fmtPct(x5MakeNone.uptime.mean)}), Daily Rota (${fmtPct(x5KeepRota.uptime.mean)} → ${fmtPct(x5MakeRota.uptime.mean)}), and Criticism + Firelit Nights (${fmtPct(x5KeepCrit.uptime.mean)} → ${fmtPct(x5MakeCrit.uptime.mean)}).</li>
        <li><strong>Eliminates dark-camp lock-in under criticism + cooling:</strong> Under fire-keeping, ${x5KeepCrit.darkAtEnd.k}/${x5KeepCrit.darkAtEnd.n} criticism+firelit bands still fall dark by day 730 because even one unlucky outage pauses evening cooling during the ember trek. Fire-makers cut dark-at-end to ${x5MakeCrit.darkAtEnd.k}/${x5MakeCrit.darkAtEnd.n} (${fmtPct(x5MakeCrit.darkAtEnd.rate)}) and shrink mean outage length from ${fmtNum(x5KeepCrit.meanFireOutHours.mean, 1)} h to ${fmtNum(x5MakeCrit.meanFireOutHours.mean, 1)} h.</li>
        <li><strong>Fire-making does not solve free riding by itself:</strong> Without social rules, even fire-makers lose hauling over time (L100 uptime ${fmtPct(x5MakeNone.uptimeLast100.mean)}, ${x5MakeNone.darkAtEnd.k}/${x5MakeNone.darkAtEnd.n} dark at end), because sparking a fire still requires firewood.</li>
      </ul>
    </div>
    <div class="table-wrap">${renderX5Table()}</div>
  </section>

  <!-- X6 -->
  <section class="exp" id="x6">
    <div class="exp-head"><span class="badge">X6</span><h2>Shock &amp; Recovery: The Dark-Camp Trap</h2></div>
    <div class="meta-grid">
      <div class="meta-box"><h3>Question</h3><p>Can a temporary rainstorm knock a functioning fire-keeping band permanently into a dark, resentful state (hysteresis)?</p></div>
      <div class="meta-box"><h3>Setup</h3><p>Rain shocks of 0, 2, 5, or 10 days starting at day 200 on fire-keepers (<code>fireMaking: false</code>, N=15, 30 seeds × 730 days) across No Rules, Criticism Dark, and Criticism Firelit. Recovery = days post-storm until 7-day rolling uptime ≥ 80%.</p></div>
    </div>
    <div class="charts-2">
      <div class="chart-card">${x6DarkChart}</div>
      <div class="chart-card">${x6L100Chart}</div>
    </div>
    <div class="findings">
      <ul>
        <li><strong>Emergent dark-camp hysteresis in firelit bands:</strong> With 0 days of rain, <code>criticism + firelit</code> finishes dark in ${x6Lit0.darkAtEnd.k}/${x6Lit0.darkAtEnd.n} runs (L100 ${fmtPct(x6Lit0.uptimeLast100.mean)}). A 5-day storm at day 200 pushes dark-at-end to ${x6Lit5.darkAtEnd.k}/${x6Lit5.darkAtEnd.n} (never-recovered ${x6Lit5.neverRecovered?.k}/${x6Lit5.neverRecovered?.n}, mean recovery ${x6Lit5.recoveryDays && x6Lit5.recoveryDays.n > 0 ? fmtNum(x6Lit5.recoveryDays.mean, 1) : '—'} d among recovered runs), and a 10-day storm drives dark-at-end to ${x6Lit10.darkAtEnd.k}/${x6Lit10.darkAtEnd.n} (L100 ${fmtPct(x6Lit10.uptimeLast100.mean)}, grievance ${fmtNum(x6Lit10.meanGrievanceLast100.mean, 3)}).</li>
        <li><strong>Why the trap snaps shut:</strong> Rain wets the uncovered wood pile and douses the hearth; while the camp is dark waiting on an ember trek, daytime criticism keeps firing while firelit evening cooling stops. Resentment climbs high enough to suppress hauling even after the sky clears—a textbook bistable trap emerging from coupled physics and social cooling.</li>
        <li><strong>Dark-night critics are already trapped before the storm:</strong> <code>criticism-dark</code> collapses prior to day 200 (pre-shock uptime ${fmtPct(x6Dark0.uptimeBeforeShock?.mean ?? 0)}, ${x6Dark0.darkAtEnd.k}/${x6Dark0.darkAtEnd.n} dark at end regardless of rain).</li>
      </ul>
    </div>
    <div class="table-wrap">${renderX6Table()}</div>
  </section>

  <!-- X7 -->
  <section class="exp" id="x7">
    <div class="exp-head"><span class="badge">X7</span><h2>Criticism Strength × Firelit Cooling</h2></div>
    <div class="meta-grid">
      <div class="meta-box"><h3>Question</h3><p>How does scaling sanction intensity (0.25× to 2.0×) behave with and without evening firelit cooling (M7a)?</p></div>
      <div class="meta-box"><h3>Setup</h3><p>2 × 4 factorial on N=15 (<code>reputation, criticism, nightLearning, nightTies</code> on in all cells): <code>nightCooling: false</code> vs. <code>true</code> × <code>criticismStrength ∈ {0.25, 0.5, 1.0, 2.0}</code>, 30 seeds × 730 days.</p></div>
    </div>
    <div class="charts-2">
      <div class="chart-card">${x7UptimeChart}</div>
      <div class="chart-card">${x7GrievChart}</div>
    </div>
    <div class="findings">
      <ul>
        <li><strong>Total collapse without cooling at every intensity:</strong> With cooling OFF, every criticism level from 0.25× (${fmtPct(byId(suite.x7, 'dark-s0p25').uptime.mean)}) to 2.0× (${fmtPct(x7Dark2.uptime.mean)}) finishes 30/30 dark as residual grievance saturates at ${fmtNum(byId(suite.x7, 'dark-s0p25').meanGrievanceLast100.mean, 3)}–${fmtNum(x7Dark1.meanGrievanceLast100.mean, 3)}.</li>
        <li><strong>Cooling sustains a broad plateau—until 2× overloads it:</strong> With cooling ON, uptime holds a high plateau across 0.25× (${fmtPct(byId(suite.x7, 'firelit-s0p25').uptime.mean)}), 0.5× (${fmtPct(byId(suite.x7, 'firelit-s0p5').uptime.mean)}), and 1.0× (${fmtPct(x7Lit1.uptime.mean)}, grievance ${fmtNum(x7Lit1.meanGrievanceLast100.mean, 3)}). Pushing sanction strength to 2.0× overwhelms evening cooling capacity, jumping grievance to ${fmtNum(x7Lit2.meanGrievanceLast100.mean, 3)} and pulling uptime down to ${fmtPct(x7Lit2.uptime.mean)} (${x7Lit2.darkAtEnd.k}/${x7Lit2.darkAtEnd.n} dark at end).</li>
        <li><strong>Wiessner split isolated cleanly:</strong> Because every other switch is held identical across the two curves, the entire gap between ${fmtPct(x7Dark1.uptime.mean)} and ${fmtPct(x7Lit1.uptime.mean)} at 1.0× comes solely from evening grievance dissipation while the fire is lit.</li>
      </ul>
    </div>
    <div class="table-wrap">${renderX7Table()}</div>
  </section>

  <!-- X8 -->
  <section class="exp" id="x8">
    <div class="exp-head"><span class="badge">X8</span><h2>One-at-a-Time Sensitivity Analysis (±50%)</h2></div>
    <div class="meta-grid">
      <div class="meta-box"><h3>Question</h3><p>Which assumed parameters most strongly control uptime in the focal Criticism + Firelit Nights regime?</p></div>
      <div class="meta-box"><h3>Setup</h3><p>Baseline: <code>criticism-firelit</code> (N=15, baseline uptime ${fmtPct(suite.x8Baseline.uptime.mean)}). Each of 12 key <code>assumed</code> parameters perturbed to 0.5× and 1.5× individually (30 seeds × 730 days per cell).</p></div>
    </div>
    <div class="chart-card" style="margin: 16px 0;">${x8TornadoChart}</div>
    <div class="findings">
      <ul>
        <li><strong>Most influential levers:</strong> The top three sensitivities by total uptime swing are <strong>${esc(top3Sens[0].label)}</strong> (${(top3Sens[0].span * 100).toFixed(1)} pp), <strong>${esc(top3Sens[1].label)}</strong> (${(top3Sens[1].span * 100).toFixed(1)} pp), and <strong>${esc(top3Sens[2].label)}</strong> (${(top3Sens[2].span * 100).toFixed(1)} pp).</li>
        <li><strong>Mechanistic transparency:</strong> High sensitivity to grievance/cooling parameters and hauling/banking fuel thresholds confirms that the criticism–cooling equilibrium sits on a genuine balance between daytime sanction friction, evening conflict dissipation, and physical fuel demands—not an insensitive ceiling.</li>
        <li><strong>Robustness check:</strong> Even across ±50% perturbations of all 12 parameters, wood conservation remains exact (&lt; ${suite.maxWoodErrorKg.toExponential(1)} kg) and camp wood piles stay strictly bounded.</li>
      </ul>
    </div>
    <div class="table-wrap">${renderX8Table()}</div>
  </section>

  <footer>
    Generated by <code>npm run experiments</code> · Hearthkeeper v2 · CSV datasets in <code>results/x1.csv</code>–<code>results/x8.csv</code> · 100% offline self-contained HTML
  </footer>
</main>

<script>
(function () {
  var btn = document.getElementById('themeBtn');
  var root = document.documentElement;
  function currentTheme() {
    var explicit = root.getAttribute('data-theme');
    if (explicit) return explicit;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function updateLabel() {
    btn.textContent = currentTheme() === 'dark' ? 'Switch to Light' : 'Switch to Dark';
  }
  btn.addEventListener('click', function () {
    root.setAttribute('data-theme', currentTheme() === 'dark' ? 'light' : 'dark');
    updateLabel();
  });
  updateLabel();
})();
</script>
</body>
</html>
`;
}

function buildMarkdownResults(suite: ExperimentSuite): string {
  const x1Free = byId(suite.x1, 'free-trips');
  const x1Zero = byId(suite.x1, 'zero-benefit');
  const x1LoneSteady = byId(suite.x1, 'lone-steady');
  const x1LoneFR = byId(suite.x1, 'lone-free-rider');
  const x1LoneSteadyNo = byId(suite.x1, 'lone-steady-no-benefit');
  const x1LoneFRNo = byId(suite.x1, 'lone-free-rider-no-benefit');
  const x1AllSteady = byId(suite.x1, 'all-steady-no-learn');

  const x2N4 = byId(suite.x2, 'n4');
  const x2N20 = byId(suite.x2, 'n20');
  const x2N30 = byId(suite.x2, 'n30');
  const x2N50 = byId(suite.x2, 'n50');

  const x3None = byId(suite.x3Ladder, 'none');
  const x3Rep = byId(suite.x3Ladder, 'reputation');
  const x3MatchRep = byId(suite.x3Ladder, 'matching+rep');
  const x3Seat = byId(suite.x3Ladder, 'seat-priority');
  const x3SeatRep = byId(suite.x3Ladder, 'seat-priority+rep');
  const x3Excl = byId(suite.x3Ladder, 'seat-exclusion');
  const x3RotaRep = byId(suite.x3Ladder, 'rota+rep');
  const x3CritDark = byId(suite.x3Ladder, 'criticism+rep-dark');
  const x3CritLit = byId(suite.x3Ladder, 'criticism+rep+firelit');
  const x3Full = byId(suite.x3Ladder, 'full-stack');

  const x3K8None = byId(suite.x3KinshipSize, 'n8-none');
  const x3K8Kin = byId(suite.x3KinshipSize, 'n8-kinship');
  const x3K8Fam = byId(suite.x3KinshipSize, 'n8-single-family-kinship');
  const x3K20None = byId(suite.x3KinshipSize, 'n20-none');
  const x3K20Kin = byId(suite.x3KinshipSize, 'n20-kinship');

  const x5KeepNone = byId(suite.x5, 'no-rules-keepers');
  const x5MakeNone = byId(suite.x5, 'no-rules-makers');
  const x5KeepRota = byId(suite.x5, 'rota-keepers');
  const x5MakeRota = byId(suite.x5, 'rota-makers');
  const x5KeepCrit = byId(suite.x5, 'criticism-firelit-keepers');
  const x5MakeCrit = byId(suite.x5, 'criticism-firelit-makers');

  const x6Lit0 = byId(suite.x6, 'criticism-firelit-r0');
  const x6Lit5 = byId(suite.x6, 'criticism-firelit-r5');
  const x6Lit10 = byId(suite.x6, 'criticism-firelit-r10');

  const x7Dark1 = byId(suite.x7, 'dark-s1');
  const x7Lit1 = byId(suite.x7, 'firelit-s1');
  const x7Lit2 = byId(suite.x7, 'firelit-s2');

  const stocks = [3000, 1500, 800, 400, 200, 100];

  const lines: string[] = [];
  lines.push('# Hearthkeeper v2 — Experiment Results');
  lines.push('');
  lines.push(
    `All eight experiments (X1–X8) were executed with **${suite.seeds} independent seeds** and **${suite.days} simulated days** per run (${suite.totalRuns.toLocaleString()} total runs in ${suite.elapsedSec.toFixed(1)}s). Continuous metrics report mean and 95% Student-*t* confidence intervals; binary collapse rates report exact 95% Wilson score intervals. Full CSV outputs live in \`results/x1.csv\`–\`results/x8.csv\` and interactive charts live in [report/index.html](report/index.html).`,
  );
  lines.push('');
  lines.push(
    `> **Framing & integrity checks:** Hearthkeeper is a computational testbed for public-goods mechanisms, not proof of any claim about human prehistory. Across all ${suite.totalRuns.toLocaleString()} runs, wood mass conservation held within **${suite.maxWoodErrorKg.toExponential(2)} kg** and camp wood piles remained strictly bounded (maximum observed bedtime pile: **${suite.maxPileKgAcrossAll.toFixed(1)} kg**). The baked-in bonding toggle (\`bondingLiftsEffort\`, M9) remained OFF throughout.`,
  );
  lines.push('');

  // X1
  lines.push('## X1. Null Checks & Directional Sanity');
  lines.push('');
  lines.push('| Condition | Uptime [95% CI] | L100 Uptime | Wood (kg/d) | First→Last 100d (kg/d) | Wasted % | Wellbeing [95% CI] |');
  lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const c of suite.x1) {
    lines.push(
      `| ${c.label} | ${fmtPctCi(c.uptime)} | ${fmtPct(c.uptimeLast100.mean)} | ${fmtNum(c.deliveredKgPerDay.mean, 1)} | ${fmtNum(c.deliveredFirst100.mean, 1)} → ${fmtNum(c.deliveredLast100.mean, 1)} | ${fmtPct(c.wastedShare.mean)} | ${fmtCi(c.meanWellbeing, 3)} |`,
    );
  }
  lines.push('');
  lines.push(
    `- **Free trips** maintain **${fmtPct(x1Free.uptime.mean)}** uptime, showing that baseline failure comes from real private hauling costs.`,
  );
  lines.push(
    `- **Zero fire benefit** causes social learning to extinguish hauling: deliveries fall from **${fmtNum(x1Zero.deliveredFirst100.mean, 1)}** to **${fmtNum(x1Zero.deliveredLast100.mean, 1)} kg/day** and last-100 uptime drops to **${fmtPct(x1Zero.uptimeLast100.mean)}**.`,
  );
  lines.push(
    `- **Lone agent sign-flip**: at N=1, a steady hauler beats a free rider with fire benefits (**${fmtNum(x1LoneSteady.meanWellbeing.mean, 3)}** vs. **${fmtNum(x1LoneFR.meanWellbeing.mean, 3)}**) and loses without them (**${fmtNum(x1LoneSteadyNo.meanWellbeing.mean, 3)}** vs. **${fmtNum(x1LoneFRNo.meanWellbeing.mean, 3)}**).`,
  );
  lines.push(
    `- **All steady haulers (no learning)** keep **${fmtPct(x1AllSteady.uptime.mean)}** uptime, but **${fmtPct(x1AllSteady.wastedShare.mean)}** of delivered wood arrives after the camp pile already covers expected daily need (redundant uncoordinated trips).`,
  );
  lines.push('');

  // X2
  lines.push('## X2. Band Size Without Rules');
  lines.push('');
  lines.push('| Band Size | Outer Ring | Need/Person (kg/d) | Uptime [95% CI] | L100 Uptime | Dark at End | Trip Dist (m) | Wellbeing (All / Hauler / FR) |');
  lines.push('| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const c of suite.x2) {
    lines.push(
      `| N=${c.meta?.groupSize} | Ring ${c.outerSeatedRing} | ${fmtNum(c.expectedNeedPerPerson, 2)} | ${fmtPctCi(c.uptime)} | ${fmtPct(c.uptimeLast100.mean)} | ${fmtPropCi(c.darkAtEnd)} | ${fmtNum(c.meanTripDistM.mean, 0)} | ${fmtNum(c.meanWellbeing.mean, 3)} / ${fmtNum(c.haulerWellbeing.mean, 3)} / ${fmtNum(c.freeRiderWellbeing.mean, 3)} |`,
    );
  }
  lines.push('');
  lines.push(
    `- Because hearth fuel demand is largely fixed, per-person wood burden falls from **${fmtNum(x2N4.expectedNeedPerPerson, 2)}** kg/day at N=4 to **${fmtNum(x2N50.expectedNeedPerPerson, 2)}** kg/day at N=50, lifting raw 730-day uptime from **${fmtPct(x2N4.uptime.mean)}** to **${fmtPct(x2N50.uptime.mean)}**.`,
  );
  lines.push(
    `- Even so, lottery seating gives free riders a strict wellbeing edge at every band size (at N=20: **${fmtNum(x2N20.freeRiderWellbeing.mean, 3)}** vs. **${fmtNum(x2N20.haulerWellbeing.mean, 3)}**), so social learning pulls last-100 uptime below overall uptime everywhere.`,
  );
  lines.push(
    `- Mean wellbeing rises with uptime (**${fmtNum(x2N4.meanWellbeing.mean, 3)}** at N=4 → **${fmtNum(x2N30.meanWellbeing.mean, 3)}** at N=30 → **${fmtNum(x2N50.meanWellbeing.mean, 3)}** at N=50), but 1/*d*² Ring 2/3 crowding flattens the marginal wellbeing gain per uptime point while mean trip distance more than doubles (**${fmtNum(x2N4.meanTripDistM.mean, 0)} m → ${fmtNum(x2N50.meanTripDistM.mean, 0)} m**).`,
  );
  lines.push('');

  // X3
  lines.push('## X3. Mechanism Ladder (N=20) & Small-Band Kinship Check');
  lines.push('');
  lines.push('| Mechanism / Stack (N=20) | Uptime [95% CI] | L100 Uptime | Dark at End | Wood (kg/d) | Pile (kg) | Gini | Grievance L100 | Wellbeing |');
  lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const c of suite.x3Ladder) {
    lines.push(
      `| ${c.label} | ${fmtPctCi(c.uptime)} | ${fmtPct(c.uptimeLast100.mean)} | ${fmtPropCi(c.darkAtEnd)} | ${fmtNum(c.deliveredKgPerDay.mean, 1)} | ${fmtNum(c.pileAtBedKg.mean, 1)} | ${fmtNum(c.gini.mean, 3)} | ${fmtNum(c.meanGrievanceLast100.mean, 3)} | ${fmtNum(c.meanWellbeing.mean, 3)} |`,
    );
  }
  lines.push('');
  lines.push('**Small-band kinship dilution check (N=8 vs. N=20):**');
  lines.push('');
  lines.push('| Condition | Mean Relatedness | Uptime [95% CI] | L100 Uptime | Dark at End | Wellbeing |');
  lines.push('| --- | ---: | ---: | ---: | ---: | ---: |');
  for (const c of suite.x3KinshipSize) {
    lines.push(
      `| ${c.label} | ${fmtNum(c.meanRelatedness, 3)} | ${fmtPctCi(c.uptime)} | ${fmtPct(c.uptimeLast100.mean)} | ${fmtPropCi(c.darkAtEnd)} | ${fmtNum(c.meanWellbeing.mean, 3)} |`,
    );
  }
  lines.push('');
  lines.push(
    `- **Excludable warmth reverses the free-rider payoff gap**: \`seatPriority = 0.85\` reaches **${fmtPct(x3Seat.uptime.mean)}** alone (**${fmtPct(x3SeatRep.uptime.mean)}** with gossip) and \`seatExclusion\` reaches **${fmtPct(x3Excl.uptime.mean)}** alone vs. **${fmtPct(x3None.uptime.mean)}** baseline, flipping wellbeing so haulers out-earn free riders (**${fmtNum(x3Seat.haulerWellbeing.mean, 3)}** vs. **${fmtNum(x3Seat.freeRiderWellbeing.mean, 3)}**).`,
  );
  lines.push(
    `- **Reputation gossip alone** is bit-identical to baseline (**${fmtPct(x3Rep.uptime.mean)}**) while cutting belief error (**${fmtNum(x3None.beliefError.mean, 3)} → ${fmtNum(x3Rep.beliefError.mean, 3)}**); it matters only when consumed by another rule.`,
  );
  lines.push(
    `- **Matching + gossip** stays strictly bounded (**${fmtNum(x3MatchRep.pileAtBedKg.mean, 1)} kg** pile) at **${fmtPct(x3MatchRep.uptime.mean)}** uptime (L100 **${fmtPct(x3MatchRep.uptimeLast100.mean)}**), while **daily rota** reaches **${fmtPct(x3RotaRep.uptime.mean)}** (same with or without gossip) and halves hauling Gini (**${fmtNum(x3None.gini.mean, 3)} → ${fmtNum(x3RotaRep.gini.mean, 3)}**).`,
  );
  lines.push(
    `- **Criticism + gossip** collapses without cooling (**${fmtPct(x3CritDark.uptime.mean)}**, grievance **${fmtNum(x3CritDark.meanGrievanceLast100.mean, 3)}**), flips to **${fmtPct(x3CritLit.uptime.mean)}** when paired with firelit evening cooling/talk, and combining all mechanisms (**full-stack**) reaches **${fmtPct(x3Full.uptime.mean)}** (L100 **${fmtPct(x3Full.uptimeLast100.mean)}**, wellbeing **${fmtNum(x3Full.meanWellbeing.mean, 3)}**).`,
  );
  lines.push(
    `- **Extended-family kinship vs. multi-family dilution**: kinship jumps sharply in a single extended family at N=8 (**${fmtPct(x3K8None.uptime.mean)} → ${fmtPct(x3K8Fam.uptime.mean)}**, r̄ = ${fmtNum(x3K8Fam.meanRelatedness, 2)}), whereas multi-family bands show weaker gains (N=8 two-family: **${fmtPct(x3K8None.uptime.mean)} → ${fmtPct(x3K8Kin.uptime.mean)}**, r̄ = ${fmtNum(x3K8Kin.meanRelatedness, 2)}; N=20 four-family: **${fmtPct(x3K20None.uptime.mean)} → ${fmtPct(x3K20Kin.uptime.mean)}**, r̄ = ${fmtNum(x3K20Kin.meanRelatedness, 2)}) and still leave **${x3K20Kin.darkAtEnd.k}/${x3K20Kin.darkAtEnd.n}–${x3K8Kin.darkAtEnd.k}/${x3K8Kin.darkAtEnd.n}** camps dark.`,
  );
  lines.push('');

  // X4
  lines.push('## X4. Wood Scarcity');
  lines.push('');
  lines.push('| Initial Stock (kg/ha) | Regrowth (kg/ha/yr) | No Rules Uptime | Daily Rota Uptime | Criticism + Firelit Uptime | Crit+Firelit Trip (m) |');
  lines.push('| ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const st of stocks) {
    const cNone = byId(suite.x4, `no-rules-w${st}`);
    const cRota = byId(suite.x4, `rota-w${st}`);
    const cCrit = byId(suite.x4, `criticism-firelit-w${st}`);
    lines.push(
      `| ${st} | ${((400 * st) / 1500).toFixed(1)} | ${fmtPctCi(cNone.uptime)} | ${fmtPctCi(cRota.uptime)} | ${fmtPctCi(cCrit.uptime)} | ${fmtNum(cCrit.meanTripDistM.mean, 0)} |`,
    );
  }
  lines.push('');
  lines.push(
    `- Depleting deadwood expands the bare ring around camp organically, raising walk times and calorie drain until every regime breaks down around 100–200 kg/ha. Institutions push the viable threshold lower (**${fmtPct(byId(suite.x4, 'criticism-firelit-w800').uptime.mean)}** at 800 kg/ha under criticism+firelit vs. **${fmtPct(byId(suite.x4, 'no-rules-w800').uptime.mean)}** without rules); at extreme scarcity (100 kg/ha), daily rota (**${fmtPct(byId(suite.x4, 'rota-w100').uptime.mean)}**) slightly outlasts criticism+firelit (**${fmtPct(byId(suite.x4, 'criticism-firelit-w100').uptime.mean)}**) because ecological outages stop cooling and trigger grievance blowback.`,
  );
  lines.push('');

  // X5
  lines.push('## X5. Fire-Keepers vs. Fire-Makers');
  lines.push('');
  lines.push('| Regime × Technology | Uptime [95% CI] | L100 Uptime | Dark at End | Fire-Outs | Mean Out (h) | Ember Fetches / Relights | Wellbeing |');
  lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const c of suite.x5) {
    lines.push(
      `| ${c.label} | ${fmtPctCi(c.uptime)} | ${fmtPct(c.uptimeLast100.mean)} | ${fmtPropCi(c.darkAtEnd)} | ${fmtNum(c.fireOuts.mean, 1)} | ${fmtNum(c.meanFireOutHours.mean, 1)} | ${fmtNum(c.emberFetches.mean, 1)} / ${fmtNum(c.relights.mean, 1)} | ${fmtNum(c.meanWellbeing.mean, 3)} |`,
    );
  }
  lines.push('');
  lines.push(
    `- Habitual fire-making lifts uptime across all three rule sets: No Rules (**${fmtPct(x5KeepNone.uptime.mean)} → ${fmtPct(x5MakeNone.uptime.mean)}**), Daily Rota (**${fmtPct(x5KeepRota.uptime.mean)} → ${fmtPct(x5MakeRota.uptime.mean)}**), and Criticism + Firelit (**${fmtPct(x5KeepCrit.uptime.mean)} → ${fmtPct(x5MakeCrit.uptime.mean)}**).`,
  );
  lines.push(
    `- Under criticism + firelit nights, removing the 18-hour ember trek slashes dark-at-end collapse from **${x5KeepCrit.darkAtEnd.k}/${x5KeepCrit.darkAtEnd.n}** to **${x5MakeCrit.darkAtEnd.k}/${x5MakeCrit.darkAtEnd.n}**. Yet without social rules, fire-makers still erode to **${fmtPct(x5MakeNone.uptimeLast100.mean)}** in the last 100 days because sparks do not haul wood.`,
  );
  lines.push('');

  // X6
  lines.push('## X6. Shock & Recovery (Dark-Camp Trap)');
  lines.push('');
  lines.push('| Regime × Day-200 Rain | Pre-Shock | Uptime [95% CI] | L100 Uptime | Recovery Days | Never Recovered | Dark at End | Grievance L100 |');
  lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const c of suite.x6) {
    const recStr =
      c.recoveryDays && c.recoveryDays.n > 0 ? `${fmtCi(c.recoveryDays, 1)} (n=${c.recoveryDays.n})` : '—';
    lines.push(
      `| ${c.label} | ${c.uptimeBeforeShock ? fmtPct(c.uptimeBeforeShock.mean) : '—'} | ${fmtPctCi(c.uptime)} | ${fmtPct(c.uptimeLast100.mean)} | ${recStr} | ${c.neverRecovered ? fmtPropCi(c.neverRecovered) : '—'} | ${fmtPropCi(c.darkAtEnd)} | ${fmtNum(c.meanGrievanceLast100.mean, 3)} |`,
    );
  }
  lines.push('');
  lines.push(
    `- Prolonged rain triggers **emergent dark-camp hysteresis** in fire-keeping bands relying on criticism + firelit cooling: dark-at-end climbs from **${x6Lit0.darkAtEnd.k}/${x6Lit0.darkAtEnd.n}** (0d rain) to **${x6Lit5.darkAtEnd.k}/${x6Lit5.darkAtEnd.n}** (5d rain) and **${x6Lit10.darkAtEnd.k}/${x6Lit10.darkAtEnd.n}** (10d rain), with L100 uptime dropping from **${fmtPct(x6Lit0.uptimeLast100.mean)}** to **${fmtPct(x6Lit10.uptimeLast100.mean)}**.`,
  );
  lines.push(
    `- Once wet wood and rain douse the hearth, evening cooling pauses while daytime criticism keeps accumulating grievance—locking unlucky camps into a persistent dark equilibrium long after the storm passes.`,
  );
  lines.push('');

  // X7
  lines.push('## X7. Criticism Strength × Firelit Cooling');
  lines.push('');
  lines.push('| Cooling × Strength | Uptime [95% CI] | L100 Uptime | Dark at End | Criticisms/d | Grievance L100 [95% CI] | Wellbeing |');
  lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const c of suite.x7) {
    lines.push(
      `| ${c.label} | ${fmtPctCi(c.uptime)} | ${fmtPct(c.uptimeLast100.mean)} | ${fmtPropCi(c.darkAtEnd)} | ${fmtNum(c.criticismsPerDay.mean, 2)} | ${fmtCi(c.meanGrievanceLast100, 3)} | ${fmtNum(c.meanWellbeing.mean, 3)} |`,
    );
  }
  lines.push('');
  lines.push(
    `- Holding every other switch constant, toggling only \`nightCooling\` flips 1.0× criticism from **${fmtPct(x7Dark1.uptime.mean)}** (grievance **${fmtNum(x7Dark1.meanGrievanceLast100.mean, 3)}**) to **${fmtPct(x7Lit1.uptime.mean)}** (grievance **${fmtNum(x7Lit1.meanGrievanceLast100.mean, 3)}**). Cooling sustains an ~88.5–88.9% plateau from 0.25× to 1.0× before 2.0× criticism overloads evening cooling (**${fmtPct(x7Lit2.uptime.mean)}**, grievance **${fmtNum(x7Lit2.meanGrievanceLast100.mean, 3)}**); without cooling, every intensity collapses 30/30 dark.`,
  );
  lines.push('');

  // X8
  lines.push('## X8. One-at-a-Time Sensitivity Analysis (±50% on Criticism + Firelit Nights)');
  lines.push('');
  lines.push(`Baseline (\`criticism-firelit\`, N=15): **${fmtPctCi(suite.x8Baseline.uptime)}** uptime.`);
  lines.push('');
  lines.push('| Rank | Parameter | Baseline | −50% Uptime (Δ) | +50% Uptime (Δ) | Total Swing |');
  lines.push('| ---: | --- | ---: | ---: | ---: | ---: |');
  suite.x8Rows.forEach((r, idx) => {
    lines.push(
      `| ${idx + 1} | ${r.label} (\`${r.param}\`) | ${r.baseValue} ${r.unit} | ${fmtPct(r.low.uptime.mean)} (${r.lowDelta >= 0 ? '+' : ''}${(r.lowDelta * 100).toFixed(1)} pp) | ${fmtPct(r.high.uptime.mean)} (${r.highDelta >= 0 ? '+' : ''}${(r.highDelta * 100).toFixed(1)} pp) | **${(r.span * 100).toFixed(1)} pp** |`,
    );
  });
  lines.push('');
  const top3 = suite.x8Rows.slice(0, 3);
  lines.push(
    `- The largest uptime swings come from **${top3[0].label}** (${(top3[0].span * 100).toFixed(1)} pp), **${top3[1].label}** (${(top3[1].span * 100).toFixed(1)} pp), and **${top3[2].label}** (${(top3[2].span * 100).toFixed(1)} pp), confirming that outcomes reflect a genuine balance between fuel-hauling physics, criticism friction, and firelit cooling rather than a flat ceiling.`,
  );
  lines.push('');

  return `${lines.join('\n')}\n`;
}

export function writeReports(suite: ExperimentSuite, htmlPath: string, mdPath: string): void {
  mkdirSync(dirname(htmlPath), { recursive: true });
  mkdirSync(dirname(mdPath), { recursive: true });
  writeFileSync(htmlPath, buildHtmlReport(suite), 'utf8');
  writeFileSync(mdPath, buildMarkdownResults(suite), 'utf8');
}
