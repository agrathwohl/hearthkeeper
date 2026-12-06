---
num: 3
roman: III
id: day-night-talk
kicker: Caput III · Wiessner's Diurnal Split
title: Day Talk vs. Night Talk
subtitle: Daytime criticism can police shirkers—or poison the camp into total darkness. Firelit evening conversation is what turns policing from poison into order.
site: Kalahari Field Record · Diurnal Register Split (06:00–18:00 vs. 18:00–22:00)
---

> "Day talk was geared toward economic matters, complaints, and regulation of social relations; firelight talk turned to stories, songs, and journeys that drew the band together."
> — Polly W. Wiessner, *PNAS* (2014)[^wiessner2014]

In 2014, anthropologist Polly Wiessner published a remarkable quantitative census of 174 day and night conversations recorded among the Ju/'hoansi Bushmen of the Kalahari.[^wiessner2014] Across daylight hours—when campmates butchered game, repaired gear, and weighed who had pulled their weight—roughly a third of all talk consisted of complaints, criticisms, and economic score-keeping. After sunset, around the glowing coals, that register vanished. Eighty-one percent of firelight conversation shifted to storytelling, humor, travelogues, and ritual song—extending the usable social day by up to four hours without cutting into daylight foraging.[^dunbar2014] Cross-cultural evidence from Agta foragers in the Philippines echoes the same division of labor: skilled storytellers weave cooperative norms at night and receive greater cooperation from campmates in return.[^smith2017]

Why would a foraging band separate harsh enforcement from evening sociability? Hearthkeeper lets us test the mechanism directly—**without** baking in any magic assumption that "bonding makes people haul wood."[^m9-quarantine] Instead, we wire only two transparent behavioral rules:

1. **Daytime criticism (M4):** When a camper believes a neighbor has hauled less than `70%` of fair share (`criticThreshold`), critics shame the shirker. Shame boosts the target's willingness to haul (`+shame × critPressure`), *but* every accusation plants bilateral **grievance** (`+0.45` per event) between critic and target, and carrying unresolved resentment suppresses hauling willingness (`−6.5 × meanGrievance`).
2. **Firelit evening cooling (M7a):** Active *only* when the hearth is actually `LIT` between 18:00 and 22:00. Shared hours around a lit fire dissolve accumulated daytime grievance (`−0.14/h` per shared evening hour). If the hearth is dark, evening cooling stops completely.

Below, two identical fifteen-person camps run in lockstep on the exact same random seed (`seed = 3`), with identical wood landscapes, identical initial traits, and identical daytime criticism. Only a single switch differs: **left has `nightCooling = false` (dark nights); right has `nightCooling = true` (firelit cooling and hearthside learning)**.

<sim-model id="m-ch3-dark" model="hearthkeeper" scenario="criticism-dark" seed="3" autorun="day:60" max-days="365" speed="120"></sim-model>
<sim-model id="m-ch3-lit" model="hearthkeeper" scenario="criticism-firelit" seed="3" autorun="day:60" max-days="365" speed="120"></sim-model>

<sim-compare left="m-ch3-dark" right="m-ch3-lit" view="camp" height="360" plate="PLATE III" title="Wiessner Diurnal Split — Same Seed, Same Criticism, Opposite Nights" left-label="Dark Nights (cooling OFF)" right-label="Firelit Nights (cooling ON)" shock="rain" shock-days="5" shock-label="Both: 5d Rain" caption="Synchronized A/B experiment on identical seed 3 (N = 15, daytime gossip + criticism ON in both). Left: uncooled dark nights collapse into cold ash and resentment. Right: firelit evening cooling dissolves daytime friction and holds the hearth alive."></sim-compare>

Compare the two live camps side by side at Day <sim-value for="m-ch3-lit" metric="day" fmt="int">1</sim-value>:

- **Dark nights (cooling OFF):** 30-day uptime is <sim-value for="m-ch3-dark" metric="uptime30" fmt="pct">—</sim-value>, mean bilateral grievance sits at <sim-value for="m-ch3-dark" metric="meanGrievance" fmt="2f">0.00</sim-value>, and camp pile is <sim-value for="m-ch3-dark" metric="pileKg" fmt="kg">45.0 kg</sim-value>.
- **Firelit nights (cooling ON):** 30-day uptime is <sim-value for="m-ch3-lit" metric="uptime30" fmt="pct">—</sim-value>, mean bilateral grievance sits at <sim-value for="m-ch3-lit" metric="meanGrievance" fmt="2f">0.00</sim-value>, and camp pile is <sim-value for="m-ch3-lit" metric="pileKg" fmt="kg">45.0 kg</sim-value>.

<sim-chart for="m-ch3-lit" chart="grievance-trait" height="210" title="Firelit Camp — Mean Base Willingness &amp; Bilateral Grievance"></sim-chart>

<sim-gate for="m-ch3-dark" when="meanGrievance >= 0.5 && day >= 15" label="Field Note III · Unlocked once uncooled grievance saturates the left camp">
### Field Note III — Criticism Alone Is Worse Than Anarchy

Look at the left camp: it did not merely fail to improve on Chapter I's unruled baseline—it collapsed *far faster and far harder*. Without evening cooling, each daytime reprimand leaves a scar of resentment. Resentful campers stop hauling, which drops their standing further, which triggers `~60` fresh criticisms per day across the camp, driving grievance close to `1.00` and locking the hearth dead cold.

Meanwhile, on the right, the exact same daytime criticism keeps everyone near fair share because four evening hours beside a lit fire wipe the emotional slate clean before morning. Notice the deep causal loop that has emerged: **firelight is no longer just the output of cooperation—it is part of the social machinery that prevents enforcement from destroying cooperation.**
</sim-gate>

---

## Experiment X7: The Cooling Switch and the 2.0× Overload

Could the left camp's collapse be fixed simply by making daytime criticism gentler? Experiment X7 sweeps `criticismStrength` across an eightfold range (`0.25×`, `0.5×`, `1.0×`, `2.0×`) while toggling only `nightCooling` OFF versus ON (30 seeds × 730 days, *N* = 15):

| Cooling × Criticism Strength (X7) | 730-Day Uptime | Last-100d Uptime | Dark at End | Criticisms / d | Grievance (L100) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Dark (cooling OFF) — `0.25×` | <sim-result exp="x7" row="dark-s0p25" metric="uptime_mean">3.3%</sim-result> | <sim-result exp="x7" row="dark-s0p25" metric="uptime_last100_mean">0.0%</sim-result> | 30/30 | 58.6 | <sim-result exp="x7" row="dark-s0p25" metric="grievance_last100_mean">0.926</sim-result> |
| Dark (cooling OFF) — `0.5×` | <sim-result exp="x7" row="dark-s0p5" metric="uptime_mean">2.5%</sim-result> | <sim-result exp="x7" row="dark-s0p5" metric="uptime_last100_mean">0.0%</sim-result> | 30/30 | 57.4 | <sim-result exp="x7" row="dark-s0p5" metric="grievance_last100_mean">0.953</sim-result> |
| Dark (cooling OFF) — `1.0×` | <sim-result exp="x7" row="dark-s1" metric="uptime_mean">2.0%</sim-result> | <sim-result exp="x7" row="dark-s1" metric="uptime_last100_mean">0.0%</sim-result> | 30/30 | 59.9 | <sim-result exp="x7" row="dark-s1" metric="grievance_last100_mean">0.966</sim-result> |
| Dark (cooling OFF) — `2.0×` | <sim-result exp="x7" row="dark-s2" metric="uptime_mean">1.7%</sim-result> | <sim-result exp="x7" row="dark-s2" metric="uptime_last100_mean">0.0%</sim-result> | 30/30 | 55.6 | <sim-result exp="x7" row="dark-s2" metric="grievance_last100_mean">0.955</sim-result> |
| Firelit (cooling ON) — `0.25×` | <sim-result exp="x7" row="firelit-s0p25" metric="uptime_mean">88.7%</sim-result> | <sim-result exp="x7" row="firelit-s0p25" metric="uptime_last100_mean">79.2%</sim-result> | 5/30 | 17.7 | <sim-result exp="x7" row="firelit-s0p25" metric="grievance_last100_mean">0.116</sim-result> |
| Firelit (cooling ON) — `0.5×` | <sim-result exp="x7" row="firelit-s0p5" metric="uptime_mean">88.5%</sim-result> | <sim-result exp="x7" row="firelit-s0p5" metric="uptime_last100_mean">81.3%</sim-result> | 5/30 | 16.1 | <sim-result exp="x7" row="firelit-s0p5" metric="grievance_last100_mean">0.148</sim-result> |
| Firelit (cooling ON) — `1.0×` | <sim-result exp="x7" row="firelit-s1" metric="uptime_mean">88.9%</sim-result> | <sim-result exp="x7" row="firelit-s1" metric="uptime_last100_mean">84.1%</sim-result> | 4/30 | 14.3 | <sim-result exp="x7" row="firelit-s1" metric="grievance_last100_mean">0.136</sim-result> |
| Firelit (cooling ON) — `2.0×` | <sim-result exp="x7" row="firelit-s2" metric="uptime_mean">74.0%</sim-result> | <sim-result exp="x7" row="firelit-s2" metric="uptime_last100_mean">66.7%</sim-result> | 10/30 | 24.6 | <sim-result exp="x7" row="firelit-s2" metric="grievance_last100_mean">0.334</sim-result> |

Two results deserve careful attention. First, **without cooling, gentler criticism does not rescue the camp**: even at `0.25×` strength, all `30/30` dark-night camps collapse to <sim-result exp="x7" row="dark-s0p25" metric="uptime_mean">3.3%</sim-result> uptime and `0.926` grievance. At `1.0×`, toggling `nightCooling` alone jumps uptime from <sim-result exp="x7" row="dark-s1" metric="uptime_mean">2.0%</sim-result> to <sim-result exp="x7" row="firelit-s1" metric="uptime_mean">88.9%</sim-result>. In X3's 20-person ladder, the same combination (`criticism + gossip + firelit nights`) reaches <sim-result exp="x3" row="criticism+rep+firelit" metric="uptime_mean">98.5%</sim-result> uptime with a hauling Gini of just `0.036`—the most egalitarian workload across the entire suite.[^night-alone]

Second, **evening cooling has a finite ceiling**. Across `0.25×`, `0.5×`, and `1.0×`, firelit bands ride a broad plateau near `88.5–88.9%` uptime. Push criticism to `2.0×`, however, and daytime hostility outpaces what four evening hours beside the flames can repair: grievance more than doubles (`0.136 → 0.334`), uptime falls to <sim-result exp="x7" row="firelit-s2" metric="uptime_mean">74.0%</sim-result>, and dark-at-end collapse climbs from `4/30` to `10/30`.

Even at the sweet spot (`1.0×`), notice that `4/30` firelit camps still go dark by Year 2. Why does a system that can sustain `88.9%` uptime fail completely in four out of thirty worlds? Because it hides a structural vulnerability: **if the fire ever goes out for more than a couple of nights, the cooling valve slams shut.** Next, we summon a rainstorm and watch that trap spring.

[^wiessner2014]: Polly W. Wiessner, "Embers of Society: Firelight Talk Among the Ju/'hoansi Bushmen," *PNAS* 111(39): 14027–14035 (2014). Wiessner found 81% of nighttime firelight conversations centered on stories rather than economic complaints or norm regulation.
[^dunbar2014]: R. I. M. Dunbar, "How Conversations Around Campfires Came to Be," *PNAS* 111(39): 14013–14014 (2014). Dunbar emphasized that evening firelight expanded the hominin social time budget by up to ~4 hours beyond the 12-hour tropical daylight window (`daylightHours = 12`, `eveningHours = 4`, `sleepHours = 8`).
[^smith2017]: Daniel Smith et al., "Cooperation and the Evolution of Hunter-Gatherer Storytelling," *Nature Communications* 8: 1853 (2017). Among Agta hunter-gatherers, camps with a higher proportion of skilled storytellers cooperated significantly more in experimental public-goods games.
[^m9-quarantine]: Hearthkeeper includes an explicit quarantined toggle, `bondingLiftsEffort` (M9), which directly adds social tie strength into wood-hauling willingness. It stays **OFF** throughout all experiments and chapters here—precisely so cooperation must emerge from cooling friction rather than being assumed by decree.
[^night-alone]: Notice in X3 that `night-talk` alone (M7a+b+c without criticism) reaches only `35.8%` uptime (`15/30` dark)—barely above the `29.0%` baseline. Firelit cooling does not magically create haulers out of thin air; it makes *daytime enforcement* sustainable.
