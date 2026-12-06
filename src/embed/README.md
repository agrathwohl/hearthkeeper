# SimEmbed (`src/embed/`)

A zero-dependency, model-agnostic Web Components framework and declarative specification for embedding deterministic simulations, live metrics, constrained controls, synchronized A/B counterfactuals, and verified multi-seed statistics into any web page.

Works in plain HTML, Markdown/MDX, static blogs, offline single-file builds, or `<iframe>` hosts—no React, Vue, or bundler required by adopters.

---

## Architecture & Files

```text
src/embed/
  types.ts        # Portable SimSpec, ResultManifest, SimAdapter, SimConstraints types
  expr.ts         # Zero-eval recursive-descent expression parser for <sim-gate when="...">
  store.ts        # Reactive SimStore, SimInstance, PairedGroup (A/B sync), URL hash codec
  base-styles.ts  # Zero-specificity (:where) fallback styles using --hk-* CSS tokens
  components.ts   # 11 native Custom Elements (<sim-*>) + snippet generators
  index.ts        # Library barrel export (ESM / TypeScript consumers)
  standalone.ts   # Browser bundle entry -> dist/sim-embed.js (exposes window.SimEmbed)
```

Built outputs (from `npm run build` in the repo root):

| File | Purpose |
| :--- | :--- |
| `dist/sim-embed.js` | Model-agnostic library bundle (`window.SimEmbed`, registers `<sim-*>` tags). Bring your own `SimAdapter`. |
| `dist/hearthkeeper-embed.js` | Drop-in bundle with the Hearthkeeper adapter + 30-seed `RESULTS_MANIFEST` pre-registered (`window.HearthkeeperEmbed`). |
| `dist/embed.html` | Self-contained offline iframe target for hosts that strip `<script>` tags (Substack, Notion, etc.). |

---

## Quick Start

### 1. Two-Line Drop-In Card (Third-Party Pages)

```html
<script src="hearthkeeper-embed.js"></script>
<sim-card
  scenario="criticism-firelit"
  view="camp"
  seed="1"
  allow="seatPriority,criticismStrength"
  bounds="seatPriority:0..1, criticismStrength:0.25..2"
  autorun="day:90"
></sim-card>
```

### 2. Standalone Iframe (No-Script Hosts)

Point an `<iframe>` at `embed.html` using query parameters or a compact `#spec=...` hash:

```html
<iframe
  src="embed.html?scenario=front-row&view=camp&seed=1&allow=seatPriority&autorun=day:75&theme=firelight"
  width="100%"
  height="540"
  style="border:0"
  loading="lazy"
></iframe>
```

Supported `embed.html` query parameters:

| Query Param | Example | Notes |
| :--- | :--- | :--- |
| `model` | `hearthkeeper` | Adapter id (defaults to `hearthkeeper`). |
| `scenario` | `criticism-firelit` | Built-in scenario id. |
| `view` | `camp` \| `territory` | Initial canvas view (defaults to `camp`). |
| `seed` | `3` | Deterministic PRNG seed. |
| `allow` | `seatPriority,fireMaking` | Comma-separated writable parameter whitelist. |
| `bounds` | `seatPriority:0..1` | Shorthand or JSON `[min, max]` parameter bounds. |
| `autorun` | `day:90` \| `instant:60` \| `play` | Auto-step target or continuous playback. |
| `height` | `360` | Canvas height in pixels. |
| `theme` | `daylight` \| `firelight` | Color theme (`dark` aliases to `firelight`). |
| `compare` | `criticism-dark,criticism-firelit` | Renders a synchronized A/B `<sim-compare>` split instead of a single card. |
| `#spec=...` | `#spec=eyJtb2RlbCI...` | Full base64url-encoded `SimSpec` (takes precedence over query defaults). |

### 3. Prose-Bound Interactive Essay (Composable Tags)

Declare one or more `<sim-model>` instances, then bind values, constrained controls, views, charts, shock buttons, verified 30-seed numbers, and conditional reveals anywhere in your prose:

```html
<sim-model
  id="demo"
  model="hearthkeeper"
  scenario="no-rules"
  seed="1"
  allow="seatPriority"
  bounds="seatPriority:0..1"
  autorun="day:75"
  max-days="365"
></sim-model>

<p>
  At Day <sim-value for="demo" metric="day" fmt="int"></sim-value>,
  haulers average <sim-value for="demo" metric="haulerWellbeing" fmt="2f"></sim-value>
  vs. free riders' <sim-value for="demo" metric="freeRiderWellbeing" fmt="2f"></sim-value>.
  Across 30 seeds, seat priority lifts N=20 uptime from
  <sim-result exp="x3" row="no-rules" metric="uptime" ci></sim-result> to
  <sim-result exp="x3" row="seat-priority-gossip" metric="uptime" ci></sim-result>.
</p>

<sim-control for="demo" param="seatPriority" replay></sim-control>
<sim-view for="demo" view="camp" plate="PLATE I" caption="Concentric seating rings." height="360"></sim-view>
<sim-chart for="demo" chart="wellbeing-gap" height="240"></sim-chart>

<sim-gate for="demo" when="haulerWellbeing > freeRiderWellbeing && day >= 60" label="Waiting for payoff flip…">
  <p>Haulers now out-earn free riders through pure 1/d² radiant heat physics.</p>
  <sim-action for="demo" action="open-sandbox" label="Open in full sandbox →"></sim-action>
</sim-gate>
```

---

## Web Components Reference

All custom elements render into Light DOM using semantic classes (`.sim-*`) and zero-specificity `:where(...)` fallback CSS so host stylesheets can theme them cleanly.

### `<sim-model>`
Declares and registers a headless reactive simulation instance in `simStore`. Hidden (`display: none`).

| Attribute | Type / Format | Description |
| :--- | :--- | :--- |
| `id` | string *(required)* | Instance identifier referenced by `for="..."`, `left="..."`, `right="..."`. |
| `model` | string | Registered `SimAdapter` id (default: `'hearthkeeper'`). |
| `scenario` | string | Named scenario from `adapter.scenarios`. |
| `seed` | integer | Deterministic PRNG seed (default: `1`). |
| `config` | JSON object | Extra config overrides merged on top of the scenario. |
| `shocks` | JSON array | Initial scheduled shocks (`[{ "tick": 28800, "type": "rain", "days": 5 }]`). |
| `spec` | base64url / `#spec=...` | Hydrates full `SimSpec` (overrides scenario/config/seed/shocks). |
| `allow` | `a,b` \| `*` \| `""` | Writable parameter whitelist. Omit or `*` = all unlocked; `""` = all locked. |
| `bounds` | `k:min..max, ...` or JSON | Inclusive numeric `[min, max]` clamps per parameter. |
| `max-days` | integer | Upper day cap for playback and stepping (default: `730`). |
| `speed` | number or `Nd` | Ticks/sec (e.g. `144`) or days/sec with `d` suffix (e.g. `0.5d`, `2d`). Default: `72` ticks/s (`0.5d`). |
| `autorun` | `play` \| `day:N` \| `instant:N` \| `off` | `day:N` animates smoothly to day `N` and pauses; `instant:N` jumps synchronously to day `N`; `play` loops continuously. |

### `<sim-value>`
Inline live single-run readout with pulsing status dot and hover/click provenance popover (Day, Seed, State Hash, CLI command).

| Attribute | Description |
| :--- | :--- |
| `for` | Target `<sim-model>` id. |
| `metric` | Key from `adapter.getMetrics(state)` (e.g. `uptime30`, `pileKg`, `haulerWellbeing`). |
| `fmt` | Optional format override: `pct`, `1f`, `2f`, `3f`, `int`, `kg`, `m`, `kW`, `h`, `ratio`, `frac`, `pp`, `raw` (inferred automatically if omitted). |
| `prefix` / `suffix` | Optional static text prepended/appended inside the pill. |

### `<sim-result>`
Inline verified multi-seed statistic pulled from `RESULTS_MANIFEST`, with an archival `n=30` stamp and provenance hover card (experiment title, CI method Student-*t* or Wilson, CSV source).

| Attribute | Description |
| :--- | :--- |
| `exp` | Experiment id (e.g. `x1`..`x8`). |
| `row` | Row id or label inside that experiment (e.g. `no-rules`, `criticism-firelit`, `rain-5d`). |
| `metric` | Metric key inside that row (e.g. `uptime`, `uptimeLast100`, `darkAtEnd`, `gini`, `meanGrievanceLast100`). |
| `ci` | Boolean attribute; when present, prints the 95% confidence interval alongside the mean. |
| `no-badge` | Boolean attribute; hides the compact `n=30` badge. |
| `fmt` | Optional `MetricFormat` override. |

### `<sim-control>`
Constrained parameter slider (numeric) or toggle button (boolean), tagged with `SOURCED`, `ASSUMED`, or `SCENARIO` metadata from `adapter.params`. Automatically locks itself if `param` is excluded by the model's `allow` whitelist and clamps to `bounds`.

| Attribute | Description |
| :--- | :--- |
| `for` | Target `<sim-model>` id. |
| `param` | Parameter key in `adapter.params`. |
| `inline` | Boolean attribute; renders a compact inline pill suitable inside a paragraph. |
| `label` | Custom label (defaults to `paramSpec.label`). |
| `min` / `max` / `step` | Optional range overrides (intersected with model `bounds`). |
| `fmt` | Optional value display format. |
| `replay` | Boolean attribute; changing the parameter resets to Day 0 and replays immediately to the previous day (ideal for clean counterfactual comparisons). |
| `reset-on-change` | Boolean attribute; resets to Day 0 without auto-replaying. |

### `<sim-view>`
Plate-framed Canvas 2D viewport with compact transport controls (Play/Pause, `+1d`, `+30d`, Reset, Speed), provenance footer (`Model · Seed · #Hash`), and action buttons (`Copy CLI`, `Copy Link`, `Open in Sandbox →`, `Embed` snippet modal).

Updates `data-fire-mode="LIT|BANKED|EMBERS|OUT"` and `data-weather="clear|rain"` on the host element in real time so CSS themes can react to simulation state.

| Attribute | Description |
| :--- | :--- |
| `for` | Target `<sim-model>` id. |
| `view` | Initial view id (`camp` or `territory`). |
| `height` | Canvas height in pixels (default: `360`). |
| `plate` | Small-caps plate number (e.g. `PLATE I`). |
| `title` | Plate title (defaults to scenario name). |
| `caption` | Italic scholarly caption below transport bar. |
| `compact` | Boolean attribute; hides footer actions for tight layouts. |
| `allow-view-switch` | `"false"` hides the Territory/Camp switcher (enabled by default). |
| `sandbox-url` / `embed-url` | Override links used by `Open in Sandbox` and the `Embed` modal (defaults: `index.html`, `embed.html`). |

### `<sim-chart>`
Canvas chart bound to a live simulation and/or `RESULTS_MANIFEST`.

| Attribute | Description |
| :--- | :--- |
| `for` | Target `<sim-model>` id (optional for pure manifest charts like `x8-sensitivity`). |
| `chart` | Chart id (Hearthkeeper supports: `uptime-pile`, `wellbeing-gap`, `grievance-trait`, `wood-bars`, `x6-hysteresis`, `x8-sensitivity`, `x4-scarcity`). |
| `height` | Canvas height in pixels (default: `240`). |
| `title` / `caption` | Optional header and caption. |
| `model` | Adapter id when no `for` instance is attached (default: `'hearthkeeper'`). |
| `sandbox-url` | Target URL for interactive selection links (e.g. clicking an X8 tornado bar). |

Dispatches `sim-chart-select` (`CustomEvent<{ label, detail, spec }>`) when a clickable chart bar is selected.

### `<sim-compare>`
Synchronized side-by-side A/B counterfactual plate linking two `<sim-model>` instances under one lockstep clock, shared transport, shared shock button, and independent per-pane `data-fire-mode` / `data-weather` atmosphere attributes.

| Attribute | Description |
| :--- | :--- |
| `left` / `right` | Ids of the two `<sim-model>` instances to pair. |
| `left-label` / `right-label` | Pane header labels. |
| `view` | Initial view (`camp` or `territory`). |
| `height` | Canvas height per pane (default: `300`). |
| `plate` / `title` / `caption` | Plate framing metadata. |
| `shock` / `shock-days` / `shock-label` | Optional shared shock button dispatched to both sims simultaneously (e.g. `shock="rain" shock-days="5" shock-label="Both: 5d Rain"`). |
| `sandbox-url` | Base URL for `Open A in Sandbox →` / `Open B in Sandbox →`. |

### `<sim-action>`
Declarative button (or link for `open-sandbox`) that dispatches shocks, parameter updates, scenario switches, or replay jumps to one or more space/comma-separated model ids.

| Attribute | Description |
| :--- | :--- |
| `for` | One or more target `<sim-model>` ids (`"ch4"` or `"left,right"`). |
| `action` | `rain`, `cold`, `illness`, `douse`, `removePile`, `set`, `scenario`, `run-to`, `reset`, `open-sandbox`. |
| `label` | Button label (falls back to element text content or sensible default). |
| `variant` | `primary` for accented styling. |
| `days` | Duration for `rain` / `cold` / `illness`, or target day for `run-to`. |
| `param` / `key` + `value` | Single parameter edit when `action="set"`. |
| `overrides` | JSON object of multi-key parameter edits when `action="set"` (e.g. `'{"rota":true,"criticism":false}'`). |
| `scenario` | Target scenario id when `action="scenario"`. |
| `replay` / `run-to` | With `replay`, rebuilds from Day 0 and fast-runs to the current day (or `run-to="120"`). |
| `sandbox-url` | Base URL when `action="open-sandbox"`. |

### `<sim-gate>`
Soft conditional unfolding container. Keeps its child HTML collapsed until `when` evaluates to `true` against the model's live metrics, displaying a live progress cue plus `[Run fast]` and `[Reveal now]` buttons so readers are never trapped.

| Attribute | Description |
| :--- | :--- |
| `for` | Target `<sim-model>` id. |
| `when` | Safe boolean expression over live metric keys (see below). |
| `label` | Custom waiting status message. |
| `run-to` | Optional target day for the `[Run fast]` button (inferred from `day >= N` in `when` if omitted). |

**Expression grammar (`src/embed/expr.ts` — zero `eval`, zero prototype traversal):**
- Literals: numbers (`0.25`, `120`), booleans (`true`, `false`), single/double-quoted strings (`'OUT'`, `"LIT"`).
- Identifiers: any key from `adapter.getMetrics(state)` (e.g. `day`, `uptime30`, `haulerWellbeing`, `freeRiderWellbeing`, `meanGrievance`, `fireMode`, `isRaining`).
- Operators (standard precedence): `||`, `&&`, `==`, `!=`, `<`, `<=`, `>`, `>=`, `+`, `-`, `*`, `/`, unary `!`, `-`, `+`, parentheses `(...)`.

### `<sim-card>` & `<sim-embed-builder>`
- **`<sim-card>`**: Self-contained drop-in widget combining an internal `<sim-model>`, `<sim-view>`, auto-generated `<sim-control>` inputs for every key in `allow`, and an optional `<sim-chart>`. Accepts `model`, `scenario`, `spec`, `view`, `seed`, `allow`, `bounds`, `config`, `shocks`, `autorun`, `max-days`, `height`, `chart`, `plate`, `caption`, `theme`, `sandbox-url`, `embed-url`.
- **`<sim-embed-builder>`**: Interactive snippet generator letting readers configure a scenario, view, seed, and allowed knobs, preview a live `<sim-card>`, and copy either the 2-line `<script>` snippet or `<iframe>` embed code. Accepts `model`, `script-src`, `embed-url`, `sandbox-url`.

---

## Portable `SimSpec` URL Hashes & JavaScript API

Every simulation configuration, seed, shock timeline, and constraint set serializes into a compact, URL-safe `#spec=...` hash (storing only config deltas against the scenario defaults so URLs stay short):

```ts
import {
  simStore,
  encodeSimSpecHash,
  decodeSimSpecHash,
  buildSandboxUrl,
  evaluateExpression,
  lookupResult,
  defineSimComponents,
} from './src/embed';
import { registerHearthkeeper } from './src/adapters/hearthkeeper';

registerHearthkeeper(); // registers adapter + 30-seed manifest + <sim-*> tags + base CSS

const inst = simStore.createInstance('my-sim', {
  model: 'hearthkeeper',
  version: 2,
  scenario: 'five-days-rain',
  config: {},
  seed: 3,
  shocks: [],
  constraints: { allow: ['fireMaking'], maxDays: 365 },
});

inst.runFastToDay(220);
console.log(inst.getMetrics().uptime30, inst.getHash());

const hash = encodeSimSpecHash(inst.getLiveSpec()); // "#spec=eyJ..."
const roundTripped = decodeSimSpecHash(hash);       // identical SimSpec
const link = buildSandboxUrl(inst.getLiveSpec(), 'index.html');
```

When using the standalone browser bundle (`dist/hearthkeeper-embed.js`), all exports are available on `window.HearthkeeperEmbed` and `window.SimEmbed`.

---

## Theming & Reactive CSS Hooks

`base-styles.ts` injects `:where(...)` fallback styles so embeds look clean with zero extra CSS while yielding to any host stylesheet. Override any `--hk-*` CSS custom property to match your site:

```css
:root {
  --hk-bg: #f4ede0;
  --hk-surface: #ebe2d1;
  --hk-surface-2: #e3d7c3;
  --hk-surface-elevated: #faf6ee;
  --hk-ink: #1c1815;
  --hk-ink-muted: #5a4f44;
  --hk-rule: rgba(28, 24, 21, 0.22);
  --hk-rule-strong: rgba(28, 24, 21, 0.45);
  --hk-ochre: #a93b22;
  --hk-ochre-soft: rgba(169, 59, 34, 0.11);
  --hk-ember: #c84e1d;
  --hk-umber: #7a4a21;
  --hk-flint: #4c565e;
  --hk-ash: #6e6a65;
  --hk-font-display: Georgia, serif;
  --hk-font-body: Georgia, serif;
  --hk-font-mono: ui-monospace, monospace;
}
```

- **Theme detection:** Canvas renderers read `data-theme="daylight|firelight"` on `<html>` (or nearest ancestor) and automatically repaint when `window.dispatchEvent(new CustomEvent('hk:theme-change'))` fires.
- **Reactive atmosphere selectors:** Style `.sim-plate[data-fire-mode="LIT|BANKED|EMBERS|OUT"]`, `.sim-plate[data-weather="rain"]`, and `.sim-compare-pane[data-fire-mode="..."]` to tie surrounding page chrome to live simulation state.

---

## Plugging In Another Simulation (`SimAdapter`)

`src/embed/` imports zero Hearthkeeper code. To reuse every `<sim-*>` component, URL hash, A/B comparator, conditional gate, and provenance badge with a completely different model, implement `SimAdapter` (`src/embed/types.ts`):

```ts
import {
  registerAdapter,
  registerManifest,
  defineSimComponents,
  type SimAdapter,
} from './src/embed';

const myAdapter: SimAdapter<MyState, MyConfig, MyMetrics> = {
  id: 'my-model',
  name: 'My Model',
  version: 1,
  ticksPerDay: 1,
  params: {
    beta: {
      key: 'beta',
      label: 'Infection rate',
      type: 'number',
      defaultValue: 0.3,
      min: 0,
      max: 1,
      step: 0.05,
      status: 'assumed',
      note: 'Transmission probability per contact.',
    },
  },
  scenarios: {
    baseline: { id: 'baseline', name: 'Baseline', description: 'Default run.', config: {} },
  },
  create(spec) { /* build deterministic state from spec.config, spec.seed, spec.shocks */ },
  stepTick(state) { /* advance 1 tick */ },
  getTick(state) { return state.tick; },
  getDay(state) { return state.tick; },
  getTimeString(state) { return `Step ${state.tick}`; },
  getConfig(state) { return state.config; },
  getInitialConfig(state) { return state.initialConfig; },
  getShocks(state) { return state.shocks; },
  getSeed(state) { return state.seed; },
  getHash(state) { return state.hash(); },
  getMetrics(state) { return { day: state.tick, infected: state.infected }; },
  getAtmosphere(state) { return { statusText: `I=${state.infected}` }; },
  applyParam(state, key, value) { /* update live or schedule set shock */ },
  applyAction(state, action) { /* handle shocks/actions */ },
  serializeRunSpec(state) { return JSON.stringify(/* portable run JSON */); },
  formatCliCommand(spec, day) { return `my-sim --seed ${spec.seed} --days ${day ?? 100}`; },
  renderView(canvas, state, view, theme, animTimeSec) { /* draw Canvas 2D */ },
};

registerAdapter(myAdapter);
// Optional: registerManifest(MY_RESULTS_MANIFEST);
defineSimComponents({ injectStyles: true });
```

Then drop `<sim-model id="m1" model="my-model" scenario="baseline" seed="1"></sim-model>` into any page.

---

## Hearthkeeper Adapter Quick Reference

When using `hearthkeeper-embed.js` or `registerHearthkeeper()`:

- **Scenarios:** `no-rules`, `family-band`, `matchers`, `front-row`, `criticism-dark`, `criticism-firelit`, `rota`, `fire-keepers`, `fire-makers`, `big-camp`, `thin-woods`, `five-days-rain`.
- **Views:** `camp`, `territory`.
- **Charts:** `uptime-pile`, `wellbeing-gap`, `grievance-trait`, `wood-bars`, `x6-hysteresis`, `x8-sensitivity`, `x4-scarcity`.
- **Live metric keys:** `day`, `tick`, `fireMode`, `isLit`, `isOut`, `isRaining`, `firePowerKW`, `pileKg`, `pileMoisture`, `nearestWoodM`, `bareRingM`, `uptime`, `uptime30`, `uptime100`, `eveningLit`, `deliveredKg`, `deliveredKgPerDay`, `wastedShare`, `gini`, `shirkerShare`, `meanBase`, `meanUrgency`, `meanWellbeing`, `haulerWellbeing`, `freeRiderWellbeing`, `wellbeingGap`, `meanGrievance`, `meanTie`, `criticisms`, `criticismsPerDay`, `fireOuts`, `emberFetches`, `relights`, `injuries`.
- **Experiments in `RESULTS_MANIFEST`:** `x1` through `x8` (regenerated from `results/x1.csv`–`x8.csv` via `npm run manifest`).

## Development & Tests

```bash
npm run manifest   # Rebuild results/manifest.json & src/generated/results-manifest.ts from CSVs
npm test           # Runs Vitest suite including tests/embed.test.ts
npm run build      # Builds dist/sim-embed.js, dist/hearthkeeper-embed.js, dist/embed.html, etc.
npm run verify     # Full manifest + chapters + typecheck + tests + build
```
