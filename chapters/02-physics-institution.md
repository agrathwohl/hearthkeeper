---
num: 2
roman: II
id: physics-institution
kicker: Caput II · Thermodynamics & Excludable Warmth
title: Physics as an Institution
subtitle: How the inverse-square law of radiant heat turns front-row seating into a club good — reversing the free-rider advantage with a single spatial rule.
site: Concentric Hearth Geometry · 1.2 m / 2.0 m / 2.8 m Flux Rings
---

> "When warmth falls off as the square of distance, a seat two paces closer to the coals is already an institutional reward."
> — Hearthkeeper Model Notes, M0 Geometry

Stand three feet from a brisk hardwood campfire and your shins flush warm; take three feet back and the night air reclaims your jacket. Unlike spoken gossip or group defense, radiant heat obeys unforgiving geometry. In Hearthkeeper, seasoned hardwood releases usable thermal energy according to sourced forestry combustion physics:[^wood-physics]

$$H(M) = 20.0(1 - M) - 2.79\,M\ \text{MJ/kg}$$

At `20%` moisture (`dryMoisture`, seasoned firewood), burning `4.54 kg/h` yields `19.46 kW` of thermal power. Roughly `30%` of that energy radiates outward across a sphere of area $4\pi d^2$, producing a radiant heat flux of $q(d) = f_{\text{rad}} P / (4\pi d^2)$—`0.556 kW/m²` at `0.91 m`, plunging fourfold to `0.139 kW/m²` at `1.83 m`.[^flux-check]

Now seat a human band around that fire. Giving each camper `0.60 m` of shoulder arc along concentric rings spaced `0.80 m` apart yields exact geometric capacities: **Ring 1** (radius `1.2 m`) seats **12 people**; **Ring 2** (`2.0 m`) seats **20**; **Ring 3** (`2.8 m`) seats **29**.[^ring-caps] The moment a camp grows past twelve adults—say, a typical twenty-person band—eight campers *must* sit in Ring 2, where radiant flux is only $(1.2/2.0)^2 = 36\%$ as intense as the front row.

Under lottery seating (`seatPriority = 0`), haulers and shirkers draw inner-ring spots by luck, keeping warmth non-excludable. Turn up **seat priority** (<sim-control for="m-ch2" param="seatPriority" inline replay label="seatPriority" min="0" max="1" step="0.05"></sim-control>) and something remarkable happens: campers with higher believed hauling standing take Ring 1 first, while free riders drift to the chilly second ring. Without a single scolding word, $1/d^2$ thermodynamics transforms an open public good into a **club good**.

<sim-model id="m-ch2" model="hearthkeeper" scenario="front-row" seed="1" allow="seatPriority" bounds='{"seatPriority":[0,1]}' config='{"seatPriority":0}' autorun="day:45" max-days="365" speed="120"></sim-model>

<div class="control-deck">
  <sim-control for="m-ch2" param="seatPriority" replay label="Seat priority (M0 · 0 = lottery, 1 = standing-ranked inner ring)" min="0" max="1" step="0.05"></sim-control>
</div>

<sim-view for="m-ch2" view="camp" height="390" plate="PLATE II" caption="Camp-level seating rings (N = 20, reputation gossip ON, seed 1). Only one parameter is unlocked: slide seatPriority from 0.00 toward 0.85 and watch steady haulers claim the 12 warm Ring 1 seats while shirkers cool in Ring 2."></sim-view>

Move the single slider above from `0.00` to `0.85` and watch the two lines in the payoff chart below cross. Right now, at Day <sim-value for="m-ch2" metric="day" fmt="int">1</sim-value>, 30-day uptime is <sim-value for="m-ch2" metric="uptime30" fmt="pct">—</sim-value>, hauling inequality (Gini) is <sim-value for="m-ch2" metric="gini" fmt="2f">—</sim-value>, haulers average <sim-value for="m-ch2" metric="haulerWellbeing" fmt="2f">—</sim-value> wellbeing, and free riders average <sim-value for="m-ch2" metric="freeRiderWellbeing" fmt="2f">—</sim-value>.

<sim-chart for="m-ch2" chart="wellbeing-gap" height="220" title="Haulers vs. Free Riders — 7-Day Rolling Wellbeing"></sim-chart>

<sim-gate for="m-ch2" when="haulerWellbeing > freeRiderWellbeing && day >= 20" label="Field Note II · Unlocked once haulers out-earn free riders">
### Field Note II — Reversing the Gradient of Social Learning

You have just flipped the evolutionary engine of the simulation. In Chapter I, social learning destroyed the fire because imitating higher-wellbeing peers meant copying shirkers. Once `seatPriority` routes Ring 1 warmth to contributors, the exact same imitation rule works in reverse: cold second-ring free riders look across the flames at warm, well-fed front-row haulers and copy *their* willingness to haul wood.

Notice also how little coercion this requires. No one yells, no bilateral grievance accumulates (`0.000`), and hauling inequality plunges—because nearly everyone prefers paying a modest daily wood tax to shivering on the outside ring.
</sim-gate>

---

## Thirty-Seed Evidence: Excludable Warmth vs. Information Alone

Experiment X3 tests every social mechanism alone and paired with daytime reputation gossip (M3) across 30 independent seeds in a crowded 20-person camp:

| Mechanism at *N* = 20 (X3, 30 seeds × 730d) | 730-Day Uptime | Dark at End | Hauler / FR Wellbeing | Hauling Gini |
| --- | ---: | ---: | ---: | ---: |
| No rules (lottery baseline) | <sim-result exp="x3" row="none" metric="uptime_mean">29.0%</sim-result> | 19/30 | 0.978 / 0.991 | 0.270 |
| Reputation gossip alone (M3) | <sim-result exp="x3" row="reputation" metric="uptime_mean">29.0%</sim-result> | 19/30 | 0.978 / 0.991 | 0.270 |
| Matching + gossip (M2 + M3) | <sim-result exp="x3" row="matching+rep" metric="uptime_mean">37.3%</sim-result> | 23/30 | 1.075 / 1.088 | 0.300 |
| Daily rota alone (M6) | <sim-result exp="x3" row="rota" metric="uptime_mean">65.8%</sim-result> | 9/30 | 1.413 / 1.434 | 0.134 |
| Seat exclusion alone (M5) | <sim-result exp="x3" row="seat-exclusion" metric="uptime_mean">98.9%</sim-result> | 0/30 | 1.851 / 1.578 | 0.073 |
| Seat priority `0.85` alone (M0) | <sim-result exp="x3" row="seat-priority" metric="uptime_mean">100.0%</sim-result> | 0/30 | 1.931 / 1.567 | 0.069 |
| Seat priority `0.85` + gossip (M0 + M3) | <sim-result exp="x3" row="seat-priority+rep" metric="uptime_mean">97.1%</sim-result> | 1/30 | 1.889 / 1.546 | 0.076 |

Two structural lessons jump out of that table. First, **reputation gossip alone is bit-identical to doing nothing** (<sim-result exp="x3" row="reputation" metric="uptime_mean">29.0%</sim-result> vs. <sim-result exp="x3" row="none" metric="uptime_mean">29.0%</sim-result>). Sharing observations sharpens belief accuracy (`beliefError` falls from `0.134` to `0.100`), proving gossip works mechanically—yet sharper knowledge cannot save a hearth unless some rule translates standing into consequences.[^gossip-note]

Second, **both spatial institutions decisively invert the free-rider payoff gap**. Ranking seats by believed standing (`seatPriority = 0.85`) lifts uptime to <sim-result exp="x3" row="seat-priority" metric="uptime_mean">100.0%</sim-result> (`0/30` dark), driving hauler wellbeing (`1.931`) far above free-rider wellbeing (`1.567`). Explicit consensus seat exclusion (`seatExclusion`, M5)—pushing campers below `50%` of fair share out of the warm rings—achieves <sim-result exp="x3" row="seat-exclusion" metric="uptime_mean">98.9%</sim-result> alone and <sim-result exp="x3" row="seat-excl+rep" metric="uptime_mean">98.6%</sim-result> with gossip (`0/30` dark). Meanwhile, conditional matching (M2) remains strictly bounded (`38.7 kg` bedtime pile—no runaway wood mountains) but yields only <sim-result exp="x3" row="matching+rep" metric="uptime_mean">37.3%</sim-result> because shirkers still out-earn haulers (`1.088` vs. `1.075`).[^rota-note]

## The Architectural Limit of Seat Rationing

If spatial seat priority works so effortlessly, why did hunter-gatherer societies ever bother with verbal norms, teasing, and costly policing? Notice the silent assumption inside Plate II: **crowding**. At *N* = 20, eight people do not fit in Ring 1. In a small band of ten or twelve—precisely the intimate residential hearth size documented across many ethnographic camps—everyone already fits inside `1.2 m`.[^wiessner-size] Furthermore, fiercely egalitarian foraging bands often resist rigid spatial hierarchies around a communal fire, sharing warmth even with unlucky or temporarily idle campmates.

When a camp cannot—or will not—freeze shirkers out to the outer rings, enforcement must move from spatial physics into language. And language, as Chapter III demonstrates, carries a volatile fuel of its own.

[^wood-physics]: Oven-dry hardwood lower heating value `20.0 MJ/kg` (8,600 BTU/lb) is sourced from University of Missouri Extension G5450; latent heat of water vaporization `2.79 MJ/kg` (1,200 BTU/lb) is sourced from the Maine Forest Service; seasoned firewood moisture `< 20%` (`dryMoisture = 0.20`) is sourced from US EPA Burn Wise.
[^flux-check]: Verified continuously by Hearthkeeper's Vitest physics suite (`tests/core.test.ts`): `4.536 kg/h` at `M = 0.20` yields `19.46 kW`, giving `0.556 kW/m²` at `0.9144 m` (3 ft) and `0.139 kW/m²` at `1.8288 m` (6 ft) within 1%. The radiant fraction (`0.30`) is tagged `assumed` within the standard open-fire literature range (`0.15–0.60`).
[^ring-caps]: Ring capacity is $\lfloor 2\pi r_k / w \rfloor$ with $r_k = 1.2 + 0.8(k - 1)\ \text{m}$ and shoulder arc $w = 0.60\ \text{m}$, yielding exact capacities `12, 20, 29, 37`.
[^gossip-note]: Interestingly, adding gossip to `seatPriority = 0.85` slightly reduces 30-seed mean uptime from `100.0%` to `97.1%` (`1/30` dark) because consensus beliefs converge faster during a noisy early dip—a reminder that social information amplifies consensus in both directions.
[^rota-note]: Daily rota (M6) coordinates *who* hauls each morning, cutting Gini in half (`0.270 → 0.134`) and lifting uptime to `65.8%`, yet leaves `9/30` camps dark because without a sanction or private perk, social learning still slowly erodes `duty` in favor of free-riding (`1.434 > 1.413`).
[^wiessner-size]: Polly W. Wiessner, "Embers of Society: Firelight Talk Among the Ju/'hoansi Bushmen," *PNAS* 111(39): 14027–14035 (2014), reports typical evening firelight gatherings of up to ~15 individuals—close to the single-ring boundary where spatial exclusion loses leverage.
