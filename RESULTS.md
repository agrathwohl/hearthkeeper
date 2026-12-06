# Hearthkeeper v2 — Experiment Results

All eight experiments (X1–X8) were executed with **30 independent seeds** and **730 simulated days** per run (3,030 total runs in 31.2s). Continuous metrics report mean and 95% Student-*t* confidence intervals; binary collapse rates report exact 95% Wilson score intervals. Full CSV outputs live in `results/x1.csv`–`results/x8.csv` and interactive charts live in [report/index.html](report/index.html).

> **Framing & integrity checks:** Hearthkeeper is a computational testbed for public-goods mechanisms, not proof of any claim about human prehistory. Across all 3,030 runs, wood mass conservation held within **8.92e-8 kg** and camp wood piles remained strictly bounded (maximum observed bedtime pile: **403.8 kg**). The baked-in bonding toggle (`bondingLiftsEffort`, M9) remained OFF throughout.

## X1. Null Checks & Directional Sanity

| Condition | Uptime [95% CI] | L100 Uptime | Wood (kg/d) | First→Last 100d (kg/d) | Wasted % | Wellbeing [95% CI] |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Free trips (N=15) | 100.0% [100.0, 100.0] | 100.0% | 46.1 | 46.5 → 46.2 | 100.0% | 2.041 [2.040, 2.041] |
| Zero fire benefit (N=15) | 21.4% [13.7, 29.2] | 12.6% | 8.5 | 24.8 → 5.1 | 42.1% | 1.050 [1.045, 1.055] |
| Lone steady hauler (N=1, fire benefit) | 10.2% [10.0, 10.4] | 9.3% | 3.4 | 4.1 → 3.3 | 45.4% | 0.859 [0.855, 0.863] |
| Lone free rider (N=1, fire benefit) | 0.3% [0.3, 0.3] | 0.0% | 0.0 | 0.0 → 0.0 | 0.0% | 0.613 [0.608, 0.618] |
| Lone steady hauler (N=1, zero benefit) | 10.8% [10.6, 11.0] | 10.0% | 3.7 | 4.4 → 3.6 | 46.0% | 0.442 [0.439, 0.445] |
| Lone free rider (N=1, zero benefit) | 0.3% [0.2, 0.3] | 0.0% | 0.0 | 0.0 → 0.0 | 0.0% | 1.067 [1.066, 1.068] |
| All steady haulers, no learning (N=15) | 100.0% [100.0, 100.0] | 100.0% | 46.0 | 46.4 → 46.0 | 99.4% | 1.988 [1.987, 1.989] |

- **Free trips** maintain **100.0%** uptime, showing that baseline failure comes from real private hauling costs.
- **Zero fire benefit** causes social learning to extinguish hauling: deliveries fall from **24.8** to **5.1 kg/day** and last-100 uptime drops to **12.6%**.
- **Lone agent sign-flip**: at N=1, a steady hauler beats a free rider with fire benefits (**0.859** vs. **0.613**) and loses without them (**0.442** vs. **1.067**).
- **All steady haulers (no learning)** keep **100.0%** uptime, but **99.4%** of delivered wood arrives after the camp pile already covers expected daily need (redundant uncoordinated trips).

## X2. Band Size Without Rules

| Band Size | Outer Ring | Need/Person (kg/d) | Uptime [95% CI] | L100 Uptime | Dark at End | Trip Dist (m) | Wellbeing (All / Hauler / FR) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| N=4 | Ring 1 | 6.97 | 15.4% [7.0, 23.8] | 11.4% | 21/30 (70.0% [52.1, 83.3]) | 52 | 0.819 / 0.818 / 0.820 |
| N=8 | Ring 1 | 3.48 | 16.8% [7.0, 26.6] | 14.1% | 24/30 (80.0% [62.7, 90.5]) | 51 | 0.830 / 0.827 / 0.832 |
| N=12 | Ring 1 | 2.32 | 16.8% [9.3, 24.3] | 9.4% | 24/30 (80.0% [62.7, 90.5]) | 53 | 0.834 / 0.832 / 0.837 |
| N=20 | Ring 2 | 2.15 | 29.0% [20.4, 37.5] | 17.1% | 19/30 (63.3% [45.5, 78.1]) | 75 | 0.984 / 0.978 / 0.991 |
| N=30 | Ring 2 | 1.43 | 40.7% [31.9, 49.5] | 28.0% | 10/30 (33.3% [19.2, 51.2]) | 87 | 1.077 / 1.069 / 1.083 |
| N=50 | Ring 3 | 0.86 | 66.5% [56.9, 76.2] | 56.3% | 2/30 (6.7% [1.8, 21.3]) | 108 | 1.225 / 1.217 / 1.233 |

- Because hearth fuel demand is largely fixed, per-person wood burden falls from **6.97** kg/day at N=4 to **0.86** kg/day at N=50, lifting raw 730-day uptime from **15.4%** to **66.5%**.
- Even so, lottery seating gives free riders a strict wellbeing edge at every band size (at N=20: **0.991** vs. **0.978**), so social learning pulls last-100 uptime below overall uptime everywhere.
- Mean wellbeing rises with uptime (**0.819** at N=4 → **1.077** at N=30 → **1.225** at N=50), but 1/*d*² Ring 2/3 crowding flattens the marginal wellbeing gain per uptime point while mean trip distance more than doubles (**52 m → 108 m**).

## X3. Mechanism Ladder (N=20) & Small-Band Kinship Check

| Mechanism / Stack (N=20) | Uptime [95% CI] | L100 Uptime | Dark at End | Wood (kg/d) | Pile (kg) | Gini | Grievance L100 | Wellbeing |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No rules (baseline) | 29.0% [20.4, 37.5] | 17.1% | 19/30 (63.3% [45.5, 78.1]) | 11.5 | 29.8 | 0.270 | 0.000 | 0.984 |
| Kinship alone (M1) | 43.5% [32.2, 54.9] | 33.6% | 13/30 (43.3% [27.4, 60.8]) | 17.4 | 32.5 | 0.208 | 0.000 | 1.159 |
| Matching alone (M2) | 40.0% [26.5, 53.5] | 24.0% | 23/30 (76.7% [59.1, 88.2]) | 17.0 | 40.2 | 0.274 | 0.000 | 1.108 |
| Reputation gossip alone (M3) | 29.0% [20.4, 37.5] | 17.1% | 19/30 (63.3% [45.5, 78.1]) | 11.5 | 29.8 | 0.270 | 0.000 | 0.984 |
| Seat priority 0.85 alone (M0) | 100.0% [100.0, 100.0] | 100.0% | 0/30 (0.0% [0.0, 11.4]) | 45.5 | 90.9 | 0.069 | 0.000 | 1.868 |
| Seat exclusion alone (M5) | 98.9% [97.9, 99.9] | 98.9% | 0/30 (0.0% [0.0, 11.4]) | 42.1 | 63.8 | 0.073 | 0.000 | 1.798 |
| Criticism alone (M4) | 2.4% [2.2, 2.5] | 0.0% | 30/30 (100.0% [88.6, 100.0]) | 0.9 | 21.8 | 0.616 | 0.954 | 0.495 |
| Daily rota alone (M6) | 65.8% [52.4, 79.2] | 56.3% | 9/30 (30.0% [16.7, 47.9]) | 26.3 | 35.2 | 0.134 | 0.000 | 1.419 |
| Night talk alone (M7a+b+c) | 35.8% [25.4, 46.2] | 26.7% | 15/30 (50.0% [33.2, 66.8]) | 14.2 | 30.5 | 0.246 | 0.000 | 1.068 |
| Matching + gossip | 37.3% [23.7, 50.9] | 24.0% | 23/30 (76.7% [59.1, 88.2]) | 16.0 | 38.7 | 0.300 | 0.000 | 1.078 |
| Seat priority 0.85 + gossip | 97.1% [91.1, 100.0] | 96.8% | 1/30 (3.3% [0.6, 16.7]) | 44.2 | 90.5 | 0.076 | 0.000 | 1.831 |
| Seat exclusion + gossip | 98.6% [97.4, 99.9] | 98.7% | 0/30 (0.0% [0.0, 11.4]) | 41.6 | 58.9 | 0.070 | 0.000 | 1.799 |
| Daily rota + gossip | 65.8% [52.4, 79.2] | 56.3% | 9/30 (30.0% [16.7, 47.9]) | 26.3 | 35.2 | 0.134 | 0.000 | 1.419 |
| Criticism + gossip (dark nights) | 2.4% [2.2, 2.5] | 0.0% | 30/30 (100.0% [88.6, 100.0]) | 0.9 | 25.7 | 0.653 | 0.964 | 0.494 |
| Criticism + gossip + firelit nights | 98.5% [96.3, 100.0] | 93.9% | 1/30 (3.3% [0.6, 16.7]) | 44.3 | 71.7 | 0.036 | 0.054 | 1.798 |
| Full stack (all mechanisms, no M9) | 100.0% [100.0, 100.0] | 100.0% | 0/30 (0.0% [0.0, 11.4]) | 46.2 | 169.7 | 0.058 | 0.002 | 1.769 |

**Small-band kinship dilution check (N=8 vs. N=20):**

| Condition | Mean Relatedness | Uptime [95% CI] | L100 Uptime | Dark at End | Wellbeing |
| --- | ---: | ---: | ---: | ---: | ---: |
| N=8 No rules | 0.171 | 16.8% [7.0, 26.6] | 14.1% | 24/30 (80.0% [62.7, 90.5]) | 0.830 |
| N=8 Kinship (2 families) | 0.171 | 20.4% [12.1, 28.6] | 15.6% | 23/30 (76.7% [59.1, 88.2]) | 0.877 |
| N=8 Kinship (1 extended family) | 0.400 | 46.0% [30.7, 61.3] | 40.3% | 16/30 (53.3% [36.1, 69.8]) | 1.187 |
| N=20 No rules | 0.084 | 29.0% [20.4, 37.5] | 17.1% | 19/30 (63.3% [45.5, 78.1]) | 0.984 |
| N=20 Kinship (4 families) | 0.084 | 43.5% [32.2, 54.9] | 33.6% | 13/30 (43.3% [27.4, 60.8]) | 1.159 |

- **Excludable warmth reverses the free-rider payoff gap**: `seatPriority = 0.85` reaches **100.0%** alone (**97.1%** with gossip) and `seatExclusion` reaches **98.9%** alone vs. **29.0%** baseline, flipping wellbeing so haulers out-earn free riders (**1.931** vs. **1.567**).
- **Reputation gossip alone** is bit-identical to baseline (**29.0%**) while cutting belief error (**0.134 → 0.100**); it matters only when consumed by another rule.
- **Matching + gossip** stays strictly bounded (**38.7 kg** pile) at **37.3%** uptime (L100 **24.0%**), while **daily rota** reaches **65.8%** (same with or without gossip) and halves hauling Gini (**0.270 → 0.134**).
- **Criticism + gossip** collapses without cooling (**2.4%**, grievance **0.964**), flips to **98.5%** when paired with firelit evening cooling/talk, and combining all mechanisms (**full-stack**) reaches **100.0%** (L100 **100.0%**, wellbeing **1.769**).
- **Extended-family kinship vs. multi-family dilution**: kinship jumps sharply in a single extended family at N=8 (**16.8% → 46.0%**, r̄ = 0.40), whereas multi-family bands show weaker gains (N=8 two-family: **16.8% → 20.4%**, r̄ = 0.17; N=20 four-family: **29.0% → 43.5%**, r̄ = 0.08) and still leave **13/30–23/30** camps dark.

## X4. Wood Scarcity

| Initial Stock (kg/ha) | Regrowth (kg/ha/yr) | No Rules Uptime | Daily Rota Uptime | Criticism + Firelit Uptime | Crit+Firelit Trip (m) |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 3000 | 800.0 | 24.2% [13.3, 35.0] | 57.3% [42.6, 72.0] | 86.7% [76.5, 96.9] | 94 |
| 1500 | 400.0 | 20.0% [12.1, 27.9] | 52.1% [37.6, 66.7] | 88.9% [78.7, 99.0] | 133 |
| 800 | 213.3 | 17.0% [11.9, 22.0] | 43.5% [29.6, 57.3] | 67.7% [53.1, 82.3] | 160 |
| 400 | 106.7 | 12.9% [9.3, 16.4] | 34.5% [22.4, 46.7] | 57.4% [42.3, 72.5] | 207 |
| 200 | 53.3 | 10.0% [6.6, 13.5] | 34.3% [23.7, 45.0] | 38.0% [25.5, 50.4] | 309 |
| 100 | 26.7 | 6.9% [5.5, 8.4] | 19.1% [12.7, 25.5] | 12.6% [9.0, 16.3] | 290 |

- Depleting deadwood expands the bare ring around camp organically, raising walk times and calorie drain until every regime breaks down around 100–200 kg/ha. Institutions push the viable threshold lower (**67.7%** at 800 kg/ha under criticism+firelit vs. **17.0%** without rules); at extreme scarcity (100 kg/ha), daily rota (**19.1%**) slightly outlasts criticism+firelit (**12.6%**) because ecological outages stop cooling and trigger grievance blowback.

## X5. Fire-Keepers vs. Fire-Makers

| Regime × Technology | Uptime [95% CI] | L100 Uptime | Dark at End | Fire-Outs | Mean Out (h) | Ember Fetches / Relights | Wellbeing |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No rules — Fire-keepers | 20.0% [12.1, 27.9] | 10.8% | 21/30 (70.0% [52.1, 83.3]) | 37.2 | 651.2 | 36.4 / 0.0 | 0.896 |
| No rules — Fire-makers | 31.3% [22.2, 40.3] | 23.7% | 12/30 (40.0% [24.6, 57.7]) | 328.9 | 55.8 | 0.0 / 328.4 | 1.192 |
| Daily rota — Fire-keepers | 52.1% [37.6, 66.7] | 45.1% | 11/30 (36.7% [21.9, 54.5]) | 10.7 | 818.5 | 10.2 / 0.0 | 1.314 |
| Daily rota — Fire-makers | 58.4% [44.7, 72.1] | 51.0% | 6/30 (20.0% [9.5, 37.3]) | 231.5 | 26.4 | 0.0 / 231.1 | 1.511 |
| Criticism + firelit — Fire-keepers | 88.9% [78.7, 99.0] | 84.1% | 4/30 (13.3% [5.3, 29.7]) | 1.8 | 1479.6 | 1.7 / 0.0 | 1.774 |
| Criticism + firelit — Fire-makers | 98.7% [97.7, 99.8] | 97.7% | 0/30 (0.0% [0.0, 11.4]) | 12.9 | 7.1 | 0.0 / 12.9 | 1.918 |

- Habitual fire-making lifts uptime across all three rule sets: No Rules (**20.0% → 31.3%**), Daily Rota (**52.1% → 58.4%**), and Criticism + Firelit (**88.9% → 98.7%**).
- Under criticism + firelit nights, removing the 18-hour ember trek slashes dark-at-end collapse from **4/30** to **0/30**. Yet without social rules, fire-makers still erode to **23.7%** in the last 100 days because sparks do not haul wood.

## X6. Shock & Recovery (Dark-Camp Trap)

| Regime × Day-200 Rain | Pre-Shock | Uptime [95% CI] | L100 Uptime | Recovery Days | Never Recovered | Dark at End | Grievance L100 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No rules — 0d rain | 17.0% | 20.0% [12.1, 27.9] | 10.8% | 54.8 [0.0, 120.6] (n=8) | 22/30 (73.3% [55.6, 85.8]) | 21/30 (70.0% [52.1, 83.3]) | 0.000 |
| No rules — 2d rain | 17.0% | 21.1% [11.7, 30.4] | 13.5% | 58.8 [0.0, 122.0] (n=8) | 22/30 (73.3% [55.6, 85.8]) | 22/30 (73.3% [55.6, 85.8]) | 0.000 |
| No rules — 5d rain | 17.0% | 21.0% [11.8, 30.3] | 14.5% | 45.1 [0.0, 114.9] (n=7) | 23/30 (76.7% [59.1, 88.2]) | 21/30 (70.0% [52.1, 83.3]) | 0.000 |
| No rules — 10d rain | 17.0% | 20.9% [12.0, 29.8] | 13.7% | 39.9 [0.0, 108.9] (n=7) | 23/30 (76.7% [59.1, 88.2]) | 22/30 (73.3% [55.6, 85.8]) | 0.000 |
| Criticism (dark) — 0d rain | 0.0% | 2.1% [2.0, 2.3] | 0.0% | — | 30/30 (100.0% [88.6, 100.0]) | 30/30 (100.0% [88.6, 100.0]) | 0.963 |
| Criticism (dark) — 2d rain | 0.0% | 2.1% [2.0, 2.3] | 0.0% | — | 30/30 (100.0% [88.6, 100.0]) | 30/30 (100.0% [88.6, 100.0]) | 0.963 |
| Criticism (dark) — 5d rain | 0.0% | 2.1% [2.0, 2.3] | 0.0% | — | 30/30 (100.0% [88.6, 100.0]) | 30/30 (100.0% [88.6, 100.0]) | 0.963 |
| Criticism (dark) — 10d rain | 0.0% | 2.1% [2.0, 2.3] | 0.0% | — | 30/30 (100.0% [88.6, 100.0]) | 30/30 (100.0% [88.6, 100.0]) | 0.963 |
| Criticism + firelit — 0d rain | 94.0% | 88.9% [78.7, 99.0] | 84.1% | 0.0 [0.0, 0.0] (n=26) | 4/30 (13.3% [5.3, 29.7]) | 4/30 (13.3% [5.3, 29.7]) | 0.136 |
| Criticism + firelit — 2d rain | 94.0% | 83.1% [71.4, 94.7] | 76.5% | 0.9 [0.3, 1.4] (n=24) | 6/30 (20.0% [9.5, 37.3]) | 7/30 (23.3% [11.8, 40.9]) | 0.223 |
| Criticism + firelit — 5d rain | 94.0% | 73.4% [60.5, 86.4] | 66.0% | 18.0 [0.0, 52.9] (n=21) | 9/30 (30.0% [16.7, 47.9]) | 10/30 (33.3% [19.2, 51.2]) | 0.322 |
| Criticism + firelit — 10d rain | 94.0% | 53.7% [41.0, 66.4] | 42.9% | 58.8 [0.0, 128.6] (n=13) | 17/30 (56.7% [39.2, 72.6]) | 17/30 (56.7% [39.2, 72.6]) | 0.548 |

- Prolonged rain triggers **emergent dark-camp hysteresis** in fire-keeping bands relying on criticism + firelit cooling: dark-at-end climbs from **4/30** (0d rain) to **10/30** (5d rain) and **17/30** (10d rain), with L100 uptime dropping from **84.1%** to **42.9%**.
- Once wet wood and rain douse the hearth, evening cooling pauses while daytime criticism keeps accumulating grievance—locking unlucky camps into a persistent dark equilibrium long after the storm passes.

## X7. Criticism Strength × Firelit Cooling

| Cooling × Strength | Uptime [95% CI] | L100 Uptime | Dark at End | Criticisms/d | Grievance L100 [95% CI] | Wellbeing |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Dark (cooling OFF) — 0.25× | 3.3% [3.1, 3.5] | 0.0% | 30/30 (100.0% [88.6, 100.0]) | 58.58 | 0.926 [0.896, 0.957] | 0.518 |
| Dark (cooling OFF) — 0.5× | 2.5% [2.4, 2.7] | 0.0% | 30/30 (100.0% [88.6, 100.0]) | 57.39 | 0.953 [0.941, 0.965] | 0.504 |
| Dark (cooling OFF) — 1× | 2.0% [2.0, 2.1] | 0.0% | 30/30 (100.0% [88.6, 100.0]) | 59.85 | 0.966 [0.958, 0.973] | 0.495 |
| Dark (cooling OFF) — 2× | 1.7% [1.6, 1.7] | 0.0% | 30/30 (100.0% [88.6, 100.0]) | 55.61 | 0.955 [0.941, 0.969] | 0.492 |
| Firelit (cooling ON) — 0.25× | 88.7% [80.8, 96.6] | 79.2% | 5/30 (16.7% [7.3, 33.6]) | 17.73 | 0.116 [0.015, 0.218] | 1.770 |
| Firelit (cooling ON) — 0.5× | 88.5% [78.9, 98.1] | 81.3% | 5/30 (16.7% [7.3, 33.6]) | 16.15 | 0.148 [0.023, 0.272] | 1.767 |
| Firelit (cooling ON) — 1× | 88.9% [78.7, 99.0] | 84.1% | 4/30 (13.3% [5.3, 29.7]) | 14.31 | 0.136 [0.013, 0.259] | 1.774 |
| Firelit (cooling ON) — 2× | 74.0% [59.6, 88.3] | 66.7% | 10/30 (33.3% [19.2, 51.2]) | 24.60 | 0.334 [0.165, 0.502] | 1.549 |

- Holding every other switch constant, toggling only `nightCooling` flips 1.0× criticism from **2.0%** (grievance **0.966**) to **88.9%** (grievance **0.136**). Cooling sustains an ~88.5–88.9% plateau from 0.25× to 1.0× before 2.0× criticism overloads evening cooling (**74.0%**, grievance **0.334**); without cooling, every intensity collapses 30/30 dark.

## X8. One-at-a-Time Sensitivity Analysis (±50% on Criticism + Firelit Nights)

Baseline (`criticism-firelit`, N=15): **88.9% [78.7, 99.0]** uptime.

| Rank | Parameter | Baseline | −50% Uptime (Δ) | +50% Uptime (Δ) | Total Swing |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1 | Criticism fair-share threshold (`criticThreshold`) | 0.7 fair share | 27.7% (-61.2 pp) | 93.5% (+4.7 pp) | **65.9 pp** |
| 2 | Wood load per haul trip (`loadKg`) | 15 kg | 94.9% (+6.0 pp) | 43.7% (-45.1 pp) | **51.1 pp** |
| 3 | Overnight banking fuel (`bankKg`) | 10 kg | 54.9% (-34.0 pp) | 83.4% (-5.4 pp) | **34.0 pp** |
| 4 | Decision noise temperature (`temperature`) | 0.5 score | 66.1% (-22.7 pp) | 92.5% (+3.6 pp) | **26.3 pp** |
| 5 | Wellbeing leisure weight (`wellbeingLeisureWeight`) | 1 weight | 92.6% (+3.8 pp) | 78.0% (-10.8 pp) | **14.6 pp** |
| 6 | Firelit cooling rate (`coolingPerHour`) | 0.14 per h | 76.0% (-12.9 pp) | 83.4% (-5.5 pp) | **12.9 pp** |
| 7 | Grievance hauling penalty (`grievanceWeight`) | 6.5 score | 94.9% (+6.0 pp) | 82.4% (-6.4 pp) | **12.4 pp** |
| 8 | Grievance per criticism (`grievanceFromCriticism`) | 0.45 per event | 87.6% (-1.2 pp) | 78.8% (-10.1 pp) | **10.1 pp** |
| 9 | Fermi learning sharpness (β) (`beta`) | 10 1/wellbeing | 80.3% (-8.6 pp) | 86.8% (-2.0 pp) | **8.6 pp** |
| 10 | Learning imitation rate (`learnProb`) | 0.45 prob | 82.6% (-6.3 pp) | 80.4% (-8.5 pp) | **8.5 pp** |
| 11 | Wellbeing warmth weight (`wellbeingWarmthWeight`) | 1.2 weight | 81.7% (-7.1 pp) | 84.3% (-4.6 pp) | **7.1 pp** |
| 12 | Ember-fetch trek duration (`emberFetchHours`) | 18 h | 88.2% (-0.6 pp) | 88.7% (-0.2 pp) | **0.6 pp** |

- The largest uptime swings come from **Criticism fair-share threshold** (65.9 pp), **Wood load per haul trip** (51.1 pp), and **Overnight banking fuel** (34.0 pp), confirming that outcomes reflect a genuine balance between fuel-hauling physics, criticism friction, and firelit cooling rather than a flat ceiling.

