# Hearthkeeper v2

Hearthkeeper is an interactive scientific monograph, embeddable simulation framework, and deterministic agent-based testbed exploring Terrence Twomey's (2013, 2014) hypothesis that keeping a shared campfire created one of the earliest strict public-goods dilemmas in human evolution, paired with Polly Wiessner's (2014) day/night social split and Robin Dunbar's (2014) time-budget framework.

> **Scientific framing:** Hearthkeeper is a computational testbed for studying how physical fire constraints, common-pool wood depletion, social learning, and social institutions interact. It is **not** proof of any claim about real human prehistory. Every parameter in `src/core/config.ts` is explicitly tagged `sourced`, `assumed`, or `scenario`.

## Four Ways to Explore

All build outputs in `dist/` are **100% self-contained and offline** (open directly from `file://` with zero external requests):

1. **Interactive 6-Chapter Monograph (`dist/chapters.html`)** — Narrative academic chapters (`chapters/01-*.md`..`06-*.md`) with Tufte marginalia, live inline `<sim-value>` readouts, verified 30-seed `<sim-result>` provenance badges, constrained interactive plates, synchronized A/B night comparisons, storm hysteresis triggers, clickable X8 sensitivity tornado, and live Daylight/Firelight + 4 self-hosted typography presets.
2. **Full Sandbox (`dist/index.html`)** — Full parameter workbench with Territory (2 km) and Camp (18 m) views, all 12 scenarios, shock injection, live charts, Agent Inspector, Assumptions modal, Side-by-Side A/B Compare modal, `#spec=...` URL permalink handoff, and bit-exact CLI JSON export/import.
3. **30-Seed Experiment Report (`dist/report.html` & `RESULTS.md`)** — Aggregated results from 3,030 runs across Experiments X1–X8 (30 seeds × 730 days each) with 95% Student-*t* and Wilson confidence intervals.
4. **Embed Anywhere (`dist/hearthkeeper-embed.js`, `dist/sim-embed.js`, `dist/embed.html`)** — Zero-dependency Web Components (`<sim-model>`, `<sim-view>`, `<sim-chart>`, `<sim-compare>`, `<sim-control>`, `<sim-value>`, `<sim-result>`, `<sim-action>`, `<sim-gate>`, `<sim-card>`) for embedding constrained, replayable simulations into external essays, blogs, or courses.

### Drop-in 2-Line Embed Example

```html
<script src="hearthkeeper-embed.js"></script>
<sim-card scenario="criticism-firelit" view="camp" seed="1" allow="seatPriority"></sim-card>
```

Or embed as a standalone iframe (for Substack, Notion, or CMS hosts):

```html
<iframe src="embed.html?scenario=criticism-firelit&view=camp&seed=1" width="100%" height="560" style="border:0"></iframe>
```

## Core Model

- **Threshold public good with 1/*d*² crowding:** Keeping a shared hearth lit through the evening (18:00–22:00) and banked overnight (22:00–06:00) requires daily firewood hauling paid privately in time and calories, while warmth, cooking, and night safety reach the whole camp across concentric seating rings (12, 20, 29, 37 seats).
- **Depleting common-pool woodland:** Agents collect deadwood on a 2 km × 2 km (25 m cell) territory with slow annual regrowth, organically forming an expanding bare ring around camp while strictly conserving wood mass (`< 1e-5 kg` ledger error).
- **Toggleable social mechanisms:** Independently switchable `seatPriority` (M0), `kinship` (M1), `matching` (M2), `reputation` gossip (M3), `criticism` (M4), `seatExclusion` (M5), daily `rota` (M6), firelit evening `nightCooling` / `nightLearning` / `nightTies` (M7a–c), habitual `fireMaking` (M8), and an explicitly quarantined baked-in bonding hypothesis toggle `bondingLiftsEffort` (M9, off by default).

## Quick Start

Requires Node.js >= 20.

```bash
npm install
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Launch Vite dev server (`/` Sandbox, `/chapters.html` Monograph, `/embed.html`, `/report.html`) |
| `npm run build` | Compile chapters and build all offline deliverables into `dist/` |
| `npm run chapters` | Compile `chapters/01-*.md`..`06-*.md` into `src/generated/chapters-html.ts` |
| `npm run manifest` | Rebuild `results/manifest.json` & `src/generated/results-manifest.ts` from `results/x1.csv`–`x8.csv` |
| `npm run sim -- --scenario no-rules --seed 1 --days 730` | Run a single deterministic simulation from the CLI (`--out <file.json>` saves a replayable run) |
| `npm run experiments` | Run the full 30-seed × 730-day X1–X8 suite, generating `results/x1.csv`–`x8.csv`, `report/index.html`, and `RESULTS.md` |
| `npm test` | Run the Vitest physics, invariant, determinism, X1 null-check, and embed framework test suite |
| `npm run verify` | Run `manifest`, `chapters`, `typecheck`, `test`, and full multi-target `build` end-to-end |

## Project Layout

- `src/core/` — Pure, deterministic TypeScript simulation core (zero external dependencies).
- `src/embed/` — Model-agnostic Web Components simulation runtime (`<sim-*>`, safe expression evaluator, constraints, `#spec=` hash codec).
- `src/adapters/` — Hearthkeeper adapter (`hearthkeeper.ts`) and standalone drop-in bundle entry (`hearthkeeper-bundle.ts`).
- `chapters/` — Six interactive monograph chapters authored in clean Markdown + Tufte sidenotes + `<sim-*>` tags.
- `src/chapters/` — Markdown compiler (`build.ts`), monograph runtime (`runtime.ts`), bespoke SVG ornaments (`ornaments.ts`), typography/theme controls (`theme-controls.ts`), styles & vendored OFL fonts.
- `src/web/` & `index.html` — Full interactive Sandbox with `#spec=...` URL handoff and A/B Compare modal.
- `src/cli/` — Single-run CLI (`sim.ts`), 30-seed experiment suite (`experiments.ts`), and verified result manifest generator (`manifest.ts`).
- `results/`, `report/index.html`, `RESULTS.md` — Verified 30-seed CSV datasets and offline report.
- `tests/` — Vitest core and embed framework test suites.
