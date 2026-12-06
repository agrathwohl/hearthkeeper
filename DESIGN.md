# Hearthkeeper v2 — Design

Hearthkeeper is an agent-based simulation exploring Terrence Twomey's (2013, 2014) hypothesis that keeping a shared campfire created one of the earliest strict public-goods dilemmas in human evolution, paired with Polly Wiessner's (2014) and Robin Dunbar's (2014) day/night social structure.

This model is a scientific testbed, not proof of any claim about real human prehistory. Every parameter is tagged `sourced`, `assumed`, or `scenario`.

## Core Structure

1. **Threshold public good with crowding**: A campfire requires a daily wood threshold to heat the camp in the evening (18:00–22:00) and stay banked overnight (22:00–06:00). Radiant heat falls as $1/d^2$ across concentric seating rings (12, 20, 29, 37 seats). Wood hauling costs real time and calories paid privately by the hauler; warmth, cooked food, and safety reach everyone at camp.
2. **Depleting common-pool wood**: A 2 km × 2 km landscape (25 m cells) holds patchy deadwood that regrows slowly. Collectors walk to the nearest viable wood cell, organically creating a growing bare ring around camp and raising trip costs over time. Camp piles have a sensible storage buffer (no unbounded wood mountains).
3. **Social learning**: Agents track 7-day rolling wellbeing (energy reserve + warmth + leisure − injury) and periodically imitate higher-wellbeing peers with small mutation. When the fire stays lit under lottery seating, free riders earn strictly higher wellbeing than haulers, creating a real free-rider invasion pressure without social rules.
4. **Mechanisms (each independently toggleable)**:
   - `seatPriority` (0–1): Ranks evening seats by believed standing instead of lottery, privatizing warm inner-ring seats via $1/d^2$ physics.
   - `seatExclusion`: Pushes consensus shirkers (< 50% fair share) outside the warm inner rings.
   - `kinship`: Adds relatedness-weighted willingness to haul. Bands organize into families (~5 members), so small bands are closely related and large bands mix unrelated families.
   - `matching`: Conditional cooperation — haul when wood is needed if peers are pulling their share; withdraw effort if peers shirk.
   - `reputation`: Daytime gossip shares standing beliefs locally, sharpening noisy camp-only observations.
   - `criticism`: Daytime critics shame perceived shirkers into hauling (`+shame * pressure`), while creating bilateral resentment (`grievance`) that erodes cooperation if left uncooled.
   - `rota`: Daily rotation assigns the exact number of haulers needed for camp shortfall, solving coordination waste and making shirking visible.
   - `nightCooling` / `nightLearning` / `nightTies`: Active *only* when the fire is `LIT` in the evening. Cooling dissolves daytime grievance; night learning concentrates cultural transmission around the hearth; ties track shared fireside hours.
   - `fireMaking`: `false` = fire-keepers (a dead fire requires a costly multi-day ember-fetch trek); `true` = fire-makers (quick evening relight).
   - `bondingLiftsEffort`: Optional baked-in hypothesis toggle (off by default, flagged clearly in UI/results).

## Deliverables

- `src/core/` — Pure, deterministic TypeScript simulation core (zero external dependencies).
- `src/cli/` — Single-run CLI (`npm run sim`) and full 30-seed experiment suite + self-contained HTML/Markdown report generator (`npm run experiments`).
- `src/web/` — Interactive offline single-file HTML viewer (`npm run dev` / `npm run build`).
- `tests/` — Physics, geometry, fire state machine, wood conservation, determinism, switch isolation, and X1 null checks (`npm test`).
