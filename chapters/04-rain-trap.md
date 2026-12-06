---
num: 4
roman: IV
id: rain-trap
kicker: Caput IV · Emergent Dark-Camp Hysteresis
title: The Five-Day Rain Trap
subtitle: When evening firelight is what cools daytime friction, a temporary storm can snap a thriving camp into a permanent dark equilibrium.
site: Barometric Storm Shock · Day 200 Wet-Wood & Cooling Failure
---

> "When the fire goes out, you do not merely lose heat; you lose the social hour that keeps tomorrow's complaints from turning into next month's feud."
> — Hearthkeeper Model Notes, X6 Shock & Recovery

Chapter III revealed an unexpected symmetry: daytime criticism polices free-riding, and firelit evenings repair the resentment that policing creates. Yet coupled feedback loops carry a notorious dynamical signature—**hysteresis**. A system held upright by its own output can appear rock-solid during fair weather, then collapse irreversibly when an external shock knocks that output offline long enough for internal friction to run away.[^hysteresis-def]

Consider a pre-400 kya **fire-keeping** band (`fireMaking = false`) relying on `criticism + firelit nights`. Before any storm hits, the camp runs smoothly near `94%` uptime. Now bring in rain. Rain attacks the hearth on two physical fronts simultaneously:

1. **Wet-wood thermal collapse:** Fresh deliveries soaked to `50%` moisture (`wetMoisture = 0.50`) drop usable combustion energy from `15.44 MJ/kg` down to `8.61 MJ/kg`—nearly halving fire power per kilogram burned.[^wet-heat]
2. **Douse risk & ember loss:** Each rainy hour carries a moisture-scaled chance of knocking an untended flame down from `LIT` to `EMBERS` to `OUT`. Once extinguished, a fire-keeping band cannot simply strike a spark; a volunteer must spend **18 daylight hours** trekking for distant embers (`emberFetchHours = 18`).

While the fire sits cold, evening cooling (`nightCooling`) pauses completely. Daylight, however, continues—and so does daytime criticism (`M4`). Haulers and critics keep scoring perceived shirkers, planting fresh bilateral grievance every afternoon with no lit hearth at 18:00 to dissolve it. By the time the clouds clear, resentment can exceed the hauling threshold, locking the band into a **persistent dark equilibrium** long after the rain stops.

<sim-model id="m-ch4" model="hearthkeeper" scenario="criticism-firelit" seed="3" autorun="day:40" max-days="365" speed="120"></sim-model>

<div class="action-deck">
  <span class="action-deck-label">Summon weather shock at current day:</span>
  <sim-action for="m-ch4" action="rain" days="2" label="2-Day Shower"></sim-action>
  <sim-action for="m-ch4" action="rain" days="5" label="5-Day Rainstorm"></sim-action>
  <sim-action for="m-ch4" action="rain" days="10" label="10-Day Monsoon"></sim-action>
  <sim-action for="m-ch4" action="reset" label="Reset Dry Camp"></sim-action>
</div>

<sim-view for="m-ch4" view="camp" height="390" plate="PLATE IV" caption="Fire-keeping band under criticism + firelit nights (N = 15, fireMaking OFF, seed 3). Press a storm button above once the camp settles, then run +30d to watch whether evening cooling recovers—or snaps into permanent dark-camp hysteresis."></sim-view>

Track your live storm test at Day <sim-value for="m-ch4" metric="day" fmt="int">1</sim-value>: trailing 30-day uptime is <sim-value for="m-ch4" metric="uptime30" fmt="pct">—</sim-value>, mean bilateral grievance stands at <sim-value for="m-ch4" metric="meanGrievance" fmt="2f">0.00</sim-value>, and the camp woodpile holds <sim-value for="m-ch4" metric="pileKg" fmt="kg">45.0 kg</sim-value>. Notice how the plate's border shifts to rain-slate while the storm falls—and drains to cold ash-slate if the hearth fails to relight.

<sim-chart for="m-ch4" chart="x6-hysteresis" height="250" title="Experiment X6 · 30-Seed Rain Hysteresis Curve (Live Overlay)"></sim-chart>

<sim-gate for="m-ch4" when="meanGrievance >= 0.35" label="Field Note IV · Unlocked once storm-induced grievance crosses 0.35">
### Field Note IV — How Transient Weather Leaves Permanent Institutional Scars

When grievance crosses roughly `0.35–0.50` while the fire is dark, you are watching hysteresis in real time. Nothing permanent changed in the forest: the storm ended days ago, the ground wood dried back toward `20%` moisture, and 15 able-bodied foragers still live in the same camp.

Yet the *social state* crossed a ridge. With high bilateral grievance suppressing trip probability (`−6.5 × meanGrievance`), nobody volunteers for the exhausting 18-hour ember trek—and without a lit fire, nobody sits together at night to cool the resentment that prevents anyone from fetching embers. A five-day weather event has flipped the camp's long-run attractor.
</sim-gate>

---

## Experiment X6: The Thirty-Seed Hysteresis Curve

To verify that this trap is a systematic dynamical phase transition rather than a quirk of a single seed, Experiment X6 injected `0`, `2`, `5`, and `10` days of rain on Day 200 across 30 independent seeds in three rule regimes (`730` simulated days each):

| Regime × Day-200 Rain (X6, *N* = 15) | Pre-Shock | 730-Day Uptime | Last-100d Uptime | Recovery (Survivors) | Dark at End | Grievance (L100) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Criticism + firelit — `0d` rain | 94.0% | <sim-result exp="x6" row="criticism-firelit-r0" metric="uptime_mean">88.9%</sim-result> | <sim-result exp="x6" row="criticism-firelit-r0" metric="uptime_last100_mean">84.1%</sim-result> | 0.0 d (*n* = 26) | 4/30 (13.3%) | <sim-result exp="x6" row="criticism-firelit-r0" metric="grievance_last100_mean">0.136</sim-result> |
| Criticism + firelit — `2d` rain | 94.0% | <sim-result exp="x6" row="criticism-firelit-r2" metric="uptime_mean">83.1%</sim-result> | <sim-result exp="x6" row="criticism-firelit-r2" metric="uptime_last100_mean">76.5%</sim-result> | 0.9 d (*n* = 24) | 7/30 (23.3%) | <sim-result exp="x6" row="criticism-firelit-r2" metric="grievance_last100_mean">0.223</sim-result> |
| Criticism + firelit — `5d` rain | 94.0% | <sim-result exp="x6" row="criticism-firelit-r5" metric="uptime_mean">73.4%</sim-result> | <sim-result exp="x6" row="criticism-firelit-r5" metric="uptime_last100_mean">66.0%</sim-result> | 18.0 d (*n* = 21) | 10/30 (33.3%) | <sim-result exp="x6" row="criticism-firelit-r5" metric="grievance_last100_mean">0.322</sim-result> |
| Criticism + firelit — `10d` rain | 94.0% | <sim-result exp="x6" row="criticism-firelit-r10" metric="uptime_mean">53.7%</sim-result> | <sim-result exp="x6" row="criticism-firelit-r10" metric="uptime_last100_mean">42.9%</sim-result> | 58.8 d (*n* = 13) | 17/30 (56.7%) | <sim-result exp="x6" row="criticism-firelit-r10" metric="grievance_last100_mean">0.548</sim-result> |
| No rules — `5d` rain (comparison) | 17.0% | <sim-result exp="x6" row="no-rules-r5" metric="uptime_mean">21.0%</sim-result> | <sim-result exp="x6" row="no-rules-r5" metric="uptime_last100_mean">14.5%</sim-result> | 45.1 d (*n* = 7) | 21/30 (70.0%) | 0.000 |
| Criticism (dark) — `5d` rain | 0.0% | <sim-result exp="x6" row="criticism-dark-r5" metric="uptime_mean">2.1%</sim-result> | <sim-result exp="x6" row="criticism-dark-r5" metric="uptime_last100_mean">0.0%</sim-result> | — (*n* = 0) | 30/30 (100.0%) | <sim-result exp="x6" row="criticism-dark-r5" metric="grievance_last100_mean">0.963</sim-result> |

Look at that monotonic climb in permanent collapse: **4/30 → 7/30 → 10/30 → 17/30** camps remain extinguished at Day 730—more than 500 dry days after the Day-200 storm ended. Even among the minority of camps that *do* claw back from a 10-day storm (`13/30`), mean recovery stretches to `58.8` days while late-run grievance jumps fourfold (`0.136 → 0.548`).[^hysteresis-controls]

Notice what does *not* show hysteresis: `no-rules` camps are already collapsing before Day 200 (`17.0%` pre-shock, ending `21/30` to `22/30` dark across every rain duration), and `criticism-dark` camps are already `30/30` dead before the first raindrop falls. Dark-camp hysteresis is a distinctive vulnerability of **fire-mediated social order**—specifically because fire-keeping bands suffer long dark intervals whenever a flame goes out.

Which poses a crisp archaeological question for Chapter V: roughly 400,000 years ago, hominins began making fire on demand with flint and iron pyrite. When you can spark a fresh flame in thirty minutes instead of trekking eighteen hours for embers, does technology finally conquer the campfire trap?

[^hysteresis-def]: In dynamical systems, hysteresis occurs when two stable attractors coexist under identical environmental parameters: here, a high-uptime / low-grievance lit attractor and a zero-uptime / high-grievance dark attractor. Which one the band occupies depends on its history of shocks.
[^wet-heat]: Plugging `M = 0.50` into $H(M) = 20.0(1 - M) - 2.79 M$ gives `8.605 MJ/kg`, versus `15.442 MJ/kg` at `M = 0.20` (a `44.3%` loss of usable thermal energy per kilogram of wood hauled). Stacked camp wood dries back at `dryingPerDay = 0.10` moisture fraction per dry day.
[^hysteresis-controls]: Full Wilson 95% confidence intervals for dark-at-end rates (`13.3% [5.3, 29.7]` at 0d rising to `56.7% [39.2, 72.6]` at 10d) and Student-*t* CIs for recovery times live in `results/x6.csv`.
