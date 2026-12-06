---
num: 6
roman: VI
id: break-it
kicker: Caput VI · Sensitivity, Provenance & Open Frontiers
title: Try to Break It
subtitle: Every parameter in this testbed is tagged sourced, assumed, or scenario. Here is where the model's own walls bend—and how to embed or stress-test it yourself.
site: Sensitivity Phase Diagram · One-at-a-Time ±50% Perturbations (X8)
---

> "All models are wrong, and an evolutionary simulation is dangerous the moment it starts masquerading as archaeological proof."
> — Hearthkeeper Scientific Framing

Across Chapters I through V, we watched five non-trivial phenomena emerge from a small, strictly conserved set of physical and behavioral rules: free-rider invasion under lottery seating, club-good reversal via $1/d^2$ radiant heat, the knife-edge dependence of daytime criticism on firelit evening cooling, emergent dark-camp hysteresis after rainstorms, and the scarcity crossover where a quiet daily rota outlasts fiery social enforcement. Across all 3,030 runs of Experiments X1–X8, wood mass conservation held within **`8.92e-8 kg`**, camp piles never exploded (maximum observed bedtime pile: `403.8 kg`), and the baked-in bonding hypothesis (`bondingLiftsEffort`, M9) stayed **OFF** throughout.[^integrity-note]

Yet intellectual honesty demands a harder test: **how fragile are these findings when we perturb the parameters we had to assume?** Of the 96 parameters in `src/core/config.ts`, physical combustion constants (`20.0 MJ/kg`, `2.79 MJ/kg`, `20%` moisture) and diurnal time windows (`12 h / 4 h / 8 h`, `N = 15`) are explicitly tagged `sourced`, whereas behavioral thresholds, grievance rates, and utility weights are tagged `assumed`—and every reader can inspect all 96 rows in the Sandbox's *Assumptions* modal.

---

## Experiment X8: Click Any Bar to Break the Model in the Sandbox

Experiment X8 perturbs twelve key `assumed` parameters one at a time by **−50% and +50%** around the `criticism-firelit` baseline (`N = 15`, 30 seeds × 730 days, baseline uptime <sim-result exp="x7" row="firelit-s1" metric="uptime_mean">88.9%</sim-result>). **Click any bar in Plate VI below** to launch the full Hearthkeeper Sandbox preloaded at that exact perturbed configuration and random seed via `#spec=...`.

<sim-model id="m-ch6" model="hearthkeeper" scenario="criticism-firelit" seed="1" max-days="365"></sim-model>

<sim-chart for="m-ch6" chart="x8-sensitivity" height="390" title="Experiment X8 · One-at-a-Time ±50% Sensitivity Tornado" caption="Click any bar to preview the −50% or +50% perturbation and open the full Sandbox preloaded via #spec=..."></sim-chart>

The tornado chart tells a candid story about where Hearthkeeper's balance actually lives:

1. **Criticism fair-share threshold (`criticThreshold`, baseline `0.70`, swing `65.9 pp`):** The single sharpest lever in the model. Cut the threshold in half to `0.35`—letting campers shirk down to a third of fair share before anyone objects—and uptime collapses to <sim-result exp="x8" row="criticThreshold" metric="low_uptime">27.7%</sim-result>. Tighten it to `1.05` and uptime climbs to <sim-result exp="x8" row="criticThreshold" metric="high_uptime">93.5%</sim-result>.
2. **Wood load per haul trip (`loadKg`, baseline `15 kg`, swing `51.1 pp`):** Lighter `7.5 kg` loads make each trip cheap enough that uptime hits <sim-result exp="x8" row="loadKg" metric="low_uptime">94.9%</sim-result>; heavier `22.5 kg` bundles steepen per-trip fatigue and bare-ring search costs so sharply that uptime plunges to <sim-result exp="x8" row="loadKg" metric="high_uptime">43.7%</sim-result>.
3. **Overnight banking fuel (`bankKg`, baseline `10 kg`, swing `34.0 pp`):** Skimping on bedtime banking (`5 kg`) triggers frequent overnight flame-outs, cutting uptime to <sim-result exp="x8" row="bankKg" metric="low_uptime">54.9%</sim-result>, whereas overshooting to `15 kg` raises daily fuel demand (`83.4%`).
4. **Decision noise (`temperature`, `26.3 pp`), leisure weight (`14.6 pp`), and cooling rate (`coolingPerHour`, `12.9 pp`):** All move uptime in smooth, physically legible directions—confirming that the model sits on a genuine behavioral balance rather than a rigged ceiling.
5. **Ember-fetch trek (`emberFetchHours`, baseline `18 h`, swing just `0.6 pp`):** Strikingly insensitive in dry baseline worlds (`88.2%` at `9 h` vs. `88.7%` at `27 h`) because an intact firelit band rarely lets the fire die in the first place—until a rainstorm hits (Chapter IV)!

<div class="action-deck">
  <sim-action for="m-ch6" action="open-sandbox" label="Open Full Sandbox →"></sim-action>
  <a class="sim-action sim-action-link" href="report.html">Inspect Full 30-Seed Report →</a>
</div>

---

## Embed Hearthkeeper Anywhere

Every live plate in this monograph is powered by a zero-dependency, model-agnostic Web Components runtime (`sim-embed.js` + `hearthkeeper-embed.js`). Configure a constrained view below—choose a scenario, canvas view, seed, and allowed controls—preview the live embed, and copy either the **2-line `<script>` snippet** or the **1-line `<iframe>` snippet** for any blog, course page, or research note.

<div id="embed-generator" class="embed-generator">
  <div class="embed-gen-controls">
    <label class="embed-field">
      <span>Scenario</span>
      <select id="eg-scenario">
        <option value="no-rules">No rules (baseline)</option>
        <option value="front-row">Front row seats (M0)</option>
        <option value="criticism-dark">Criticism, dark nights</option>
        <option value="criticism-firelit" selected>Criticism, firelit nights</option>
        <option value="rota">Daily rota (M6)</option>
        <option value="five-days-rain">Five days of rain</option>
        <option value="fire-makers">Fire makers (M8)</option>
        <option value="thin-woods">Thin woods</option>
      </select>
    </label>
    <label class="embed-field">
      <span>View</span>
      <select id="eg-view">
        <option value="camp" selected>Camp (18 m rings)</option>
        <option value="territory">Territory (2 km woods)</option>
      </select>
    </label>
    <label class="embed-field">
      <span>Seed</span>
      <input id="eg-seed" type="number" value="1" min="1" max="999999" />
    </label>
    <label class="embed-field">
      <span>Allowed controls</span>
      <select id="eg-allow">
        <option value="">Read-only (no knobs)</option>
        <option value="seatPriority" selected>seatPriority only</option>
        <option value="criticismStrength,nightCooling">Criticism + Cooling</option>
        <option value="fireMaking,woodStockKgPerHa">Fire-making + Scarcity</option>
      </select>
    </label>
  </div>

  <div class="embed-gen-snippets">
    <div class="embed-snippet-block">
      <div class="embed-snippet-head">
        <span>Drop-in Web Component (2 lines)</span>
        <button type="button" id="eg-copy-script" class="sim-action">Copy HTML</button>
      </div>
      <pre><code id="eg-code-script"></code></pre>
    </div>
    <div class="embed-snippet-block">
      <div class="embed-snippet-head">
        <span>Standalone Iframe (Substack / Notion / Blogs)</span>
        <button type="button" id="eg-copy-iframe" class="sim-action">Copy Iframe</button>
      </div>
      <pre><code id="eg-code-iframe"></code></pre>
    </div>
  </div>

  <div class="embed-gen-preview">
    <div class="embed-snippet-head">
      <span>Live Embed Preview</span>
      <a id="eg-open-embed" class="sim-action sim-action-link" href="embed.html" target="_blank" rel="noopener">Open Standalone Embed ↗</a>
    </div>
    <div id="eg-preview-host"></div>
  </div>
</div>

---

## Open Frontiers for Hearthkeeper v3

To keep v2 transparent, falsifiable, and fast (`3,030` two-year runs in `31.2 s`), we intentionally left five major real-world processes outside the boundary. Each marks a concrete hypothesis for a future v3 model:

1. **Camp fission and private household hearths:** In v2, resentful campers cannot vote with their feet. If a family criticized too harshly can split off to light a smaller private fire—sacrificing economies of scale for autonomy—how tightly does exit option constrain verbal policing?
2. **Multi-band ember networks:** Pre-400 kya fire-keepers did not inhabit an empty continent.[^macdonald2021-ch6] Modeling a landscape of neighboring bands that lend live embers across kin ties turns `emberFetchHours` from an exogenous constant into a regional survival network.
3. **Seasonality and sub-zero fuel crunches:** Holding night air constant at `10°C` hides the brutal winter bottleneck of temperate Pleistocene Europe, where sub-zero nights triple fuel burn just as snow buries deadwood and halts regrowth.
4. **Chronotype variation and asynchronous night sentinels:** Sleep-tracking fieldwork among Hadza hunter-gatherers demonstrates that staggered human chronotypes leave at least one campmate awake during almost every hour of the night.[^samson2017] Adding chronotypes would let bands bank and tend embers continuously without imposing uniform sleep loss.
5. **Residential camp mobility and juvenile demographics:** Foraging bands move camp well before stripping deadwood out to `300 m`, and dependent children simultaneously raise cooking's payoff while keeping observers in camp during daytime deliveries.

Every line of Hearthkeeper—from the `src/core/` physics engine to the 30-seed CSV datasets and this offline monograph—is inspectable and deterministically replayable by state hash. Disbelieve a result, tweak a threshold, inject a ten-day storm, and see whether the hearth survives.

[^integrity-note]: Every experiment in `results/x1.csv`–`x8.csv` can be reproduced from the command line with `npm run experiments`, and any single browser run can be exported as JSON and replayed bit-identically via `npm run sim -- --scenario <file.json>`.
[^macdonald2021-ch6]: Katharine MacDonald et al., "Middle Pleistocene Fire Use: The First Signal of Widespread Cultural Diffusion in Human Evolution," *PNAS* 118(31): e2101108118 (2021).
[^samson2017]: David R. Samson, Alyssa N. Crittenden, Ibrahim A. Mabulla, Audax Z. P. Mabulla, and Charles L. Nunn, "Chronotype Variation Drives Night-Time Sentinel-Like Behaviour in Hunter–Gatherers," *Proceedings of the Royal Society B* 284: 20170967 (2017), showing that among 33 Hadza adults over 20 nights, all members were simultaneously asleep for only 18 minutes total across the entire study.
