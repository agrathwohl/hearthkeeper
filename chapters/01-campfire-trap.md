---
num: 1
roman: I
id: campfire-trap
kicker: Caput I · Public Goods & the Volunteer's Dilemma
title: The Campfire Trap
subtitle: Why keeping a shared hearth alive is harder than lighting a spark — and why unpoliced generosity quietly freezes in the dark.
site: Qesem Cave, ~300 kya · Superimposed Central Hearth Ash Lens
---

> "Keeping a fire going is not an individual feat of dexterity; it is a recurring social contract paid in deadwood before sundown."
> — After Terrence Twomey (2014)[^twomey2014]

Three hundred thousand years ago, inside Qesem Cave in the Levant, a small band of Middle Pleistocene hominins built a hearth nearly two meters across and fed it repeatedly in the exact same spot, leaving behind thick, cemented lenses of wood ash and burnt bone.[^shahack2014] Excavating those pale strata feels deceptively domestic—as though once our ancestors mastered flame, warmth simply persisted. Yet anyone who has tended an outdoor fire through a cool night knows the harder truth: a fire is a hungry organism. At `10°C` ambient night air, keeping a camp of fifteen adults warm through four evening hours and banked until dawn burns roughly **43 kilograms of seasoned deadwood every single day**.[^burn-budget]

That recurring fuel bill turns a campfire into one of the earliest strict **threshold public goods** in human prehistory.[^twomey2013] Every log hauled from the surrounding woodland is paid *privately* in walking time, back-loaded calories (`420 kcal/h` carrying `15 kg`), and lost daylight foraging. Once that wood hits the hearth, however, the rewards—radiant heat, cooked calories that boost nutritional yield by roughly 30%,[^wrangham2009] and a lit perimeter that slashes nighttime predator and injury risk—spill over indiscriminately to everyone at camp. If enough neighbors haul wood, the fire burns bright whether you helped or rested in the shade. If nobody hauls, the embers die.

Economists recognize this geometry as a **volunteer's dilemma** embedded inside a depleting commons.[^olson1965] Even without malice, social learning pushes a group toward collapse: campers observe who looks well-fed, rested, and warm over the past week, and gradually imitate higher-wellbeing peers. When seating around the hearth is assigned at random, the free rider enjoys the *exact same* warmth and cooked food as the steady hauler while skipping the woodland trek.

<sim-model id="m-ch1" model="hearthkeeper" scenario="no-rules" seed="1" autorun="day:90" max-days="365" speed="120"></sim-model>

<sim-view for="m-ch1" view="territory" height="390" plate="PLATE I" caption="Baseline band (N = 15, lottery seating, no social rules, seed 1). Green cells hold deadwood; watch the pale bare ring widen around camp as haulers pay rising walk costs while free riders rest and copy the highest-wellbeing peers."></sim-view>

Watch the live run above advance to Day <sim-value for="m-ch1" metric="day" fmt="int">1</sim-value>. In this single realization, trailing 30-day fire uptime stands at <sim-value for="m-ch1" metric="uptime30" fmt="pct">—</sim-value>, the camp woodpile holds <sim-value for="m-ch1" metric="pileKg" fmt="kg">45.0 kg</sim-value>, and the depleted bare ring around camp has reached <sim-value for="m-ch1" metric="bareRingM" fmt="m">25 m</sim-value>. Look closely at the wellbeing ledger driving imitation: haulers average <sim-value for="m-ch1" metric="haulerWellbeing" fmt="2f">—</sim-value> against <sim-value for="m-ch1" metric="freeRiderWellbeing" fmt="2f">—</sim-value> for free riders.

<sim-chart for="m-ch1" chart="uptime-pile" height="210" title="Live Run — 30-Day Uptime (%) &amp; Camp Firewood Pile (kg)"></sim-chart>

<sim-gate for="m-ch1" when="day >= 60 && freeRiderWellbeing >= haulerWellbeing" label="Field Note I · Unlocked once free riders out-earn haulers past Day 60">
### Field Note I — Why Good Intentions Extinguish the Hearth

Once the simulation passes its second month, the mechanism behind the campfire trap stands in plain sight. Nothing in the code forces campers to be selfish. The initial band is an even mix of seven behavioral archetypes—steady haulers, last-minute emergency workers, conditional matchers, kin helpers, rule followers, enforcers, and free riders.

Yet under lottery seating, every time the fire stays lit, free riders bank extra daylight leisure and avoid carrying `15 kg` loads through expanding scrubland. Their seven-day wellbeing stays strictly ahead of the haulers who kept the hearth alive. Under Fermi social learning, steady haulers intermittently copy the rested free riders, mean baseline willingness drifts downward, and the camp drops into chronic darkness—only flickering back when an exhausted survivor occasionally makes an 18-hour trek for distant embers.
</sim-gate>

---

## Verifying the Model Is Not Rigged

Before drawing any conclusion from a computational testbed, a skeptical reader should ask whether failure was quietly wired into the rules. Experiment X1 runs four directional null checks across 30 independent seeds for 730 simulated days each (all numbers throughout this monograph are anchored directly to verified 30-seed CSV runs; click any double-ruled statistic to inspect its confidence interval and provenance):

| Null Check (X1, 30 seeds × 730d) | 730-Day Uptime | Last-100d Uptime | Wood (kg/d) | Wellbeing |
| --- | ---: | ---: | ---: | ---: |
| Free trips (`freeTrips = true`, *N* = 15) | <sim-result exp="x1" row="free-trips" metric="uptime_mean">100.0%</sim-result> | <sim-result exp="x1" row="free-trips" metric="uptime_last100_mean">100.0%</sim-result> | 46.1 | 2.041 |
| Zero fire benefit (`zeroFireBenefit = true`, *N* = 15) | <sim-result exp="x1" row="zero-benefit" metric="uptime_mean">21.4%</sim-result> | <sim-result exp="x1" row="zero-benefit" metric="uptime_last100_mean">12.6%</sim-result> | 8.5 | 1.050 |
| Lone steady hauler (*N* = 1, fire benefit ON) | <sim-result exp="x1" row="lone-steady" metric="uptime_mean">10.2%</sim-result> | <sim-result exp="x1" row="lone-steady" metric="uptime_last100_mean">9.3%</sim-result> | 3.4 | 0.859 |
| Lone free rider (*N* = 1, fire benefit ON) | <sim-result exp="x1" row="lone-free-rider" metric="uptime_mean">0.3%</sim-result> | <sim-result exp="x1" row="lone-free-rider" metric="uptime_last100_mean">0.0%</sim-result> | 0.0 | 0.613 |
| All steady haulers, no learning (*N* = 15) | <sim-result exp="x1" row="all-steady-no-learn" metric="uptime_mean">100.0%</sim-result> | <sim-result exp="x1" row="all-steady-no-learn" metric="uptime_last100_mean">100.0%</sim-result> | 46.0 | 1.988 |

The sign flips cleanly where physics demands it. Remove private hauling costs and uptime locks at <sim-result exp="x1" row="free-trips" metric="uptime_mean">100.0%</sim-result>. Remove fire's warmth and cooking benefits and social learning extinguishes deliveries from `24.8` to `5.1 kg/day`, collapsing last-100-day uptime to <sim-result exp="x1" row="zero-benefit" metric="uptime_last100_mean">12.6%</sim-result>. At *N* = 1—where there is nobody else to free-ride on—a lone hauler strictly beats a lone free rider when fire yields real benefits (`0.859` vs. `0.613`) and strictly loses when fire yields none (`0.442` vs. `1.067`).[^null-waste]

## Does Band Size—or Family Blood—Save the Fire?

A classic intuition from Mancur Olson's *Logic of Collective Action* is that small groups solve public-goods dilemmas while large ones drown in free-riding. Fire physics complicates that intuition in an instructive way. Because a hearth's baseline fuel demand is largely fixed by the size of the flame rather than the headcount, per-person wood burden plunges from `6.97 kg/day` at *N* = 4 to `0.86 kg/day` at *N* = 50. Across 30 seeds in Experiment X2, larger unruled bands actually sustain higher raw uptime—rising from <sim-result exp="x2" row="n4" metric="uptime_mean">15.4%</sim-result> at *N* = 4 and <sim-result exp="x2" row="n20" metric="uptime_mean">29.0%</sim-result> at *N* = 20 up to <sim-result exp="x2" row="n50" metric="uptime_mean">66.5%</sim-result> at *N* = 50—simply because fifty independent coin-flips produce more trips per day than four.

Yet the underlying disease never vanishes. At *every* band size tested, lottery seating leaves free riders strictly better off than haulers (at *N* = 20: `0.991` vs. `0.978`; at *N* = 50: `1.233` vs. `1.217`), so last-100-day uptime steadily erodes below the two-year average (`29.0% → 17.1%` at *N* = 20; `66.5% → 56.3%` at *N* = 50) while crowding pushes outer campers into cold rings and more than doubles walk distances (`52 m → 108 m`).[^kinship-dilution]

What about kinship? In Experiment X3, switching on relatedness-weighted helping (M1) inside a single extended family of eight (*r̄* = 0.40) lifts uptime from <sim-result exp="x3" row="n8-none" metric="uptime_mean">16.8%</sim-result> to <sim-result exp="x3" row="n8-single-family-kinship" metric="uptime_mean">46.0%</sim-result>—a real boost, yet `16/30` camps still end dark. Split even an eight-person camp into two families (*r̄* = 0.17) and kinship gains shrink to <sim-result exp="x3" row="n8-kinship" metric="uptime_mean">20.4%</sim-result>; in a four-family band of twenty (*r̄* = 0.084), kinship reaches <sim-result exp="x3" row="n20-kinship" metric="uptime_mean">43.5%</sim-result> and leaves `13/30` hearths extinguished.

Neither goodwill, nor headcount, nor family ties alone reliably keep the hearth burning. To reverse the free-rider payoff edge, something must change *who* captures the fire's warmth—or *how* the camp answers a shirker. We begin with the simplest institution of all: the inverse-square law of radiant heat.

[^twomey2014]: Terrence Twomey, "How Domesticating Fire Facilitated the Evolution of Human Cooperation," *Biology & Philosophy* 29(1): 89–99 (2014). Twomey argues that maintaining a hearth over repeated nights required future-oriented planning and solutions to free-riding well before agriculture.
[^shahack2014]: Ruth Shahack-Gross et al., "Evidence for the Repeated Use of a Central Hearth at Middle Pleistocene (300 ky ago) Qesem Cave, Israel," *Journal of Archaeological Science* 44: 12–21 (2014). Micromorphology reveals repeated burning episodes within a ~4 m² central hearth area.
[^burn-budget]: At default `N = 15` (two seating rings, outer radius `2.0 m`) and `10°C` night air, Hearthkeeper computes `expectedDailyWoodKg ≈ 43 kg/day`: 4 evening hours burning up to `8.0 kg/h`, `10 kg` banked overnight, and a `1 kg` dusk ember revival buffer.
[^twomey2013]: Terrence Twomey, "The Cognitive Implications of Controlled Fire Use by Early Humans," *Cambridge Archaeological Journal* 23(1): 113–128 (2013).
[^wrangham2009]: Richard Wrangham, *Catching Fire: How Cooking Made Us Human* (Basic Books, 2009). Hearthkeeper models cooking's net caloric gain with `cookingMultiplier = 1.3` (`assumed`, direction sourced to Wrangham 2009).
[^olson1965]: Mancur Olson, *The Logic of Collective Action: Public Goods and the Theory of Groups* (Harvard University Press, 1965). Olson noted that even when every member values a collective good above its individual cost, voluntary provision fails whenever non-contributors cannot be excluded.
[^null-waste]: Notice the fifth row of X1: fifteen steady haulers with learning turned off maintain `100.0%` uptime, yet `99.4%` of delivered wood arrives after the camp pile already covers expected daily demand—uncoordinated altruism solves uptime only by wasting massive labor.
[^kinship-dilution]: Full 30-seed rows for *N* = 4, 8, 12, 20, 30, 50 live in `results/x2.csv` and the offline [30-Seed Report](report.html). Across all 3,030 runs in X1–X8, strict wood mass conservation held within `8.92e-8 kg`.
