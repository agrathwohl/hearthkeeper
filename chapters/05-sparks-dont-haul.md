---
num: 5
roman: V
id: sparks-dont-haul
kicker: Caput V · Fire-Making Technology & Ecological Scarcity
title: Sparks Don't Haul Wood
subtitle: Mastering flint-and-pyrite fire-making cures dark-camp hysteresis—yet never eliminates free-riding. And when deadwood runs thin, a boring daily rota outlasts fiery enforcement.
site: Barnham, Suffolk, ~400 kya · Pyrite Strike-a-Light & Woodland Bare Ring
---

> "Technology slashes the cost of a spark; it never carries forty-three kilograms of timber back to camp before dusk."
> — Hearthkeeper Model Notes, X4 & X5 Synthesis

Recent archaeological excavations at Barnham in Suffolk, dated to roughly **400,000 years ago**, have yielded heated hearth sediments alongside fragments of iron pyrite—mineral strike-a-lights pointing to the earliest habitual **fire-making** in the hominin record.[^davis2025] Across the same Middle Pleistocene window, archaeologists trace a continent-wide horizon of persistent fire sites suggesting rapid cultural diffusion of pyrotechnology.[^macdonald2021]

It is tempting to imagine that once humans could summon flame on command, the ancient collective-action problem of the hearth disappeared. After all, if a rainstorm douses tonight's coals, a fire-maker (`fireMaking = true`, M8) spends half an hour sparking a fresh blaze instead of losing a whole day trekking eighteen hours for distant embers.

Experiment X5 tests that intuition systematically across a **3 × 2 matrix** of social institutions (`No Rules`, `Daily Rota`, `Criticism + Firelit`) crossed with technology (`Fire-Keepers` vs. `Fire-Makers`, 30 seeds × 730 days, *N* = 15):

| Regime × Technology (X5, *N* = 15) | 730-Day Uptime | Last-100d Uptime | Dark at End | Fire-Outs (Mean h) | Relights / Fetches |
| --- | ---: | ---: | ---: | ---: | ---: |
| No rules — Fire-keepers | <sim-result exp="x5" row="no-rules-keepers" metric="uptime_mean">20.0%</sim-result> | <sim-result exp="x5" row="no-rules-keepers" metric="uptime_last100_mean">10.8%</sim-result> | 21/30 (70.0%) | 37.2 (651.2 h) | 0.0 / 36.4 |
| No rules — Fire-makers | <sim-result exp="x5" row="no-rules-makers" metric="uptime_mean">31.3%</sim-result> | <sim-result exp="x5" row="no-rules-makers" metric="uptime_last100_mean">23.7%</sim-result> | 12/30 (40.0%) | 328.9 (55.8 h) | 328.4 / 0.0 |
| Daily rota — Fire-keepers | <sim-result exp="x5" row="rota-keepers" metric="uptime_mean">52.1%</sim-result> | <sim-result exp="x5" row="rota-keepers" metric="uptime_last100_mean">45.1%</sim-result> | 11/30 (36.7%) | 10.7 (818.5 h) | 0.0 / 10.2 |
| Daily rota — Fire-makers | <sim-result exp="x5" row="rota-makers" metric="uptime_mean">58.4%</sim-result> | <sim-result exp="x5" row="rota-makers" metric="uptime_last100_mean">51.0%</sim-result> | 6/30 (20.0%) | 231.5 (26.4 h) | 231.1 / 0.0 |
| Criticism + firelit — Fire-keepers | <sim-result exp="x5" row="criticism-firelit-keepers" metric="uptime_mean">88.9%</sim-result> | <sim-result exp="x5" row="criticism-firelit-keepers" metric="uptime_last100_mean">84.1%</sim-result> | 4/30 (13.3%) | 1.8 (1,479.6 h) | 0.0 / 1.7 |
| Criticism + firelit — Fire-makers | <sim-result exp="x5" row="criticism-firelit-makers" metric="uptime_mean">98.7%</sim-result> | <sim-result exp="x5" row="criticism-firelit-makers" metric="uptime_last100_mean">97.7%</sim-result> | 0/30 (0.0%) | 12.9 (7.1 h) | 12.9 / 0.0 |

Read both halves of that result together. First, **fire-making completely cures the hysteresis trap when paired with working social norms**: under `criticism + firelit nights`, dark-at-end collapses drop from `4/30` to **`0/30`**, mean outage length plunges from `1,479.6` hours down to `7.1` hours, evening grievance virtually vanishes (`0.136 → 0.0003`), and uptime jumps from <sim-result exp="x5" row="criticism-firelit-keepers" metric="uptime_mean">88.9%</sim-result> to <sim-result exp="x5" row="criticism-firelit-makers" metric="uptime_mean">98.7%</sim-result>. Because the hearth restarts the very next evening, cooling never stalls long enough for daytime resentment to run away.

Second, **without social rules, fire-makers still collapse**. They spark `328.4` fresh fires over two years—almost every other night!—yet 730-day uptime rises only from <sim-result exp="x5" row="no-rules-keepers" metric="uptime_mean">20.0%</sim-result> to <sim-result exp="x5" row="no-rules-makers" metric="uptime_mean">31.3%</sim-result>, eroding to <sim-result exp="x5" row="no-rules-makers" metric="uptime_last100_mean">23.7%</sim-result> in the last 100 days (`12/30` dark). Why? **Sparks don't haul wood.** A strike-a-light removes the *restart* penalty, not the private caloric cost of carrying deadwood home from an expanding bare ring.

---

## Explore Technology × Institutions × Woodland Scarcity

Use the constrained laboratory below to flip between **Fire-Keepers** and **Fire-Makers**, switch among the three institutional regimes, and drag **Wood stock** down from lush forest (`3,000 kg/ha`) toward barren steppe (`100 kg/ha`). Watch the bare ring widen across the 2 km territory as deadwood depletes.

<sim-model id="m-ch5" model="hearthkeeper" scenario="criticism-firelit" seed="1" allow="fireMaking,rota,criticism,nightCooling,nightLearning,nightTies,reputation,woodStockKgPerHa" bounds='{"woodStockKgPerHa":[100,3000]}' autorun="day:45" max-days="365" speed="120"></sim-model>

<div class="action-deck">
  <span class="action-deck-label">2 × 3 Regime Presets:</span>
  <sim-action for="m-ch5" action="set" replay overrides='{"criticism":false,"nightCooling":false,"nightLearning":false,"nightTies":false,"reputation":false,"rota":false}' label="No Rules"></sim-action>
  <sim-action for="m-ch5" action="set" replay overrides='{"criticism":false,"nightCooling":false,"nightLearning":false,"nightTies":false,"reputation":true,"rota":true}' label="Daily Rota"></sim-action>
  <sim-action for="m-ch5" action="set" replay overrides='{"criticism":true,"nightCooling":true,"nightLearning":true,"nightTies":true,"reputation":true,"rota":false}' label="Criticism + Firelit"></sim-action>
</div>

<div class="control-deck control-deck-grid">
  <div class="control-group">
    <span class="action-deck-label">Technology &amp; Social Switches:</span>
    <sim-control for="m-ch5" param="fireMaking" replay label="Habitual fire-making (M8)"></sim-control>
    <sim-control for="m-ch5" param="rota" replay label="Daily turn-taking rota (M6)"></sim-control>
    <sim-control for="m-ch5" param="criticism" replay label="Daytime criticism (M4)"></sim-control>
    <sim-control for="m-ch5" param="nightCooling" replay label="Firelit evening cooling (M7a)"></sim-control>
  </div>
  <div class="control-group">
    <sim-control for="m-ch5" param="woodStockKgPerHa" replay label="Initial woodland deadwood (kg/ha)" min="100" max="3000" step="100"></sim-control>
  </div>
</div>

<sim-view for="m-ch5" view="territory" height="390" plate="PLATE V" caption="2 km × 2 km depleting woodland (N = 15, seed 1). Toggle fire-making, switch between Daily Rota and Criticism + Firelit, and drag woodStockKgPerHa down toward 100–200 kg/ha to watch walk distances explode and institutional dominance invert."></sim-view>

Live territory telemetry at Day <sim-value for="m-ch5" metric="day" fmt="int">1</sim-value>: nearest viable wood is <sim-value for="m-ch5" metric="bareRingM" fmt="m">25 m</sim-value> from camp, trailing 30-day uptime is <sim-value for="m-ch5" metric="uptime30" fmt="pct">—</sim-value>, mean grievance is <sim-value for="m-ch5" metric="meanGrievance" fmt="2f">0.00</sim-value>, and the camp pile holds <sim-value for="m-ch5" metric="pileKg" fmt="kg">45.0 kg</sim-value>.

<sim-chart for="m-ch5" chart="x4-scarcity" height="250" title="Experiment X4 · Wood Scarcity Crossover (30 seeds × 730d)"></sim-chart>

<sim-gate for="m-ch5" when="bareRingM >= 140 || woodStockKgPerHa <= 400" label="Field Note V · Unlocked once the bare ring exceeds 140 m or wood stock drops to ≤ 400 kg/ha">
### Field Note V — Why Institutions Invert Under Scarcity

Drag woodland density down to `100–200 kg/ha` and notice what happens to the bare ring: a `15 kg` haul trip stretches past `250–300 meters` each way, turning a brisk chore into an exhausting caloric drain. Under severe ecological deprivation, *some* dark nights become physically unavoidable.

In a criticism-based regime, unavoidable dark nights are fatal: critics still punish haulers who fall short of fair share, dark nights shut down evening cooling, and ecological scarcity triggers a social grievance spiral. A turn-taking rota has no grievance engine to blow up—so when the woods thin out, boring predictability outlives high-pressure enforcement.
</sim-gate>

---

## Experiment X4: The Scarcity Crossover at 100 kg/ha

Experiment X4 sweeps initial deadwood stock from `3,000` down to `100 kg/ha` (scaling annual regrowth proportionally from `800` to `26.7 kg/ha/yr`) across all three regimes (30 seeds × 730 days, *N* = 15):

| Woodland Stock (Regrowth/yr) | No Rules Uptime | Daily Rota Uptime | Criticism + Firelit Uptime | Crit+Firelit Trip | Crit+Firelit Grievance |
| ---: | ---: | ---: | ---: | ---: | ---: |
| `3,000 kg/ha` (`800.0`) | <sim-result exp="x4" row="no-rules-w3000" metric="uptime_mean">24.2%</sim-result> | <sim-result exp="x4" row="rota-w3000" metric="uptime_mean">57.3%</sim-result> | <sim-result exp="x4" row="criticism-firelit-w3000" metric="uptime_mean">86.7%</sim-result> | 94 m | 0.193 |
| `1,500 kg/ha` (`400.0`) | <sim-result exp="x4" row="no-rules-w1500" metric="uptime_mean">20.0%</sim-result> | <sim-result exp="x4" row="rota-w1500" metric="uptime_mean">52.1%</sim-result> | <sim-result exp="x4" row="criticism-firelit-w1500" metric="uptime_mean">88.9%</sim-result> | 133 m | 0.136 |
| `800 kg/ha` (`213.3`) | <sim-result exp="x4" row="no-rules-w800" metric="uptime_mean">17.0%</sim-result> | <sim-result exp="x4" row="rota-w800" metric="uptime_mean">43.5%</sim-result> | <sim-result exp="x4" row="criticism-firelit-w800" metric="uptime_mean">67.7%</sim-result> | 160 m | 0.415 |
| `400 kg/ha` (`106.7`) | <sim-result exp="x4" row="no-rules-w400" metric="uptime_mean">12.9%</sim-result> | <sim-result exp="x4" row="rota-w400" metric="uptime_mean">34.5%</sim-result> | <sim-result exp="x4" row="criticism-firelit-w400" metric="uptime_mean">57.4%</sim-result> | 207 m | 0.547 |
| `200 kg/ha` (`53.3`) | <sim-result exp="x4" row="no-rules-w200" metric="uptime_mean">10.0%</sim-result> | <sim-result exp="x4" row="rota-w200" metric="uptime_mean">34.3%</sim-result> | <sim-result exp="x4" row="criticism-firelit-w200" metric="uptime_mean">38.0%</sim-result> | 309 m | 0.767 |
| `100 kg/ha` (`26.7`) | <sim-result exp="x4" row="no-rules-w100" metric="uptime_mean">6.9%</sim-result> | <sim-result exp="x4" row="rota-w100" metric="uptime_mean">19.1%</sim-result> | <sim-result exp="x4" row="criticism-firelit-w100" metric="uptime_mean">12.6%</sim-result> | 290 m | 0.859 |

Look at the bottom row (`100 kg/ha`): **the two curves cross**. Across abundant and moderate woods (`3,000` down to `400 kg/ha`), `criticism + firelit nights` dominates—sustaining <sim-result exp="x4" row="criticism-firelit-w800" metric="uptime_mean">67.7%</sim-result> at `800 kg/ha` where `no-rules` manages just <sim-result exp="x4" row="no-rules-w800" metric="uptime_mean">17.0%</sim-result>. By `100 kg/ha`, however, a plain **daily rota** (<sim-result exp="x4" row="rota-w100" metric="uptime_mean">19.1%</sim-result>) outlasts criticism + firelit nights (<sim-result exp="x4" row="criticism-firelit-w100" metric="uptime_mean">12.6%</sim-result>), because ecological outages freeze cooling and push criticism's grievance to `0.859` (`26/30` dark).[^mobility-note]

No single institution—and no single technology—dominates every ecology. In abundant woodland, firelight repair makes egalitarian verbal enforcement astonishingly effective (`88.9%` for fire-keepers, `98.7%` for fire-makers). On the edge of ecological exhaustion, however, high-pressure norms turn brittle—while low-friction coordination fails far more gracefully.

In our final chapter, we turn the skepticism inward: we attack Hearthkeeper's own parameters with a full sensitivity sweep, hand you the live Sandbox to break every assumption yourself, and map out what a v3 model would still need to earn its keep.

[^davis2025]: Rob Davis, Nick Ashton, Simon G. Lewis, et al., "Earliest Evidence of Making Fire," *Nature* (2025), reporting ~400 kya heated sediments and iron pyrite fragments at Barnham, Suffolk—pushing habitual percussion fire-making deep into the Middle Pleistocene.
[^macdonald2021]: Katharine MacDonald, Fulco Scherjon, Eva van Veen, Krist Vaesen, and Wil Roebroeks, "Middle Pleistocene Fire Use: The First Signal of Widespread Cultural Diffusion in Human Evolution," *PNAS* 118(31): e2101108118 (2021), showing a sharp uptick in archaeological fire signals across Eurasia and Africa after ~400 kya.
[^mobility-note]: Real mobile hunter-gatherers rarely stay in one camp for 730 consecutive days after stripping deadwood out to 300 m; residential camp moves reset the local bare ring. Keeping camp location fixed in X4 isolates the pure ecological cost of wood depletion.
