# tag-sim: movement, courtyard, rules, bots

Owns `crates/tag`, `packages/tag-wasm`. The feel of the movement decides whether this game is fun, so
spend most of the time there. Runners do not collide with each other.

## M1: the courtyard (first, others wait for it)

`level.rs`: about 48 x 48 m, walls to 14 m, three tiers (plaza 0 m, terraces about 3 m, balconies about
6 m) joined by stair flights (steps up to 0.3 m), ramps, steel beams, glass catwalks. Only boxes, turned
where needed; `Solid.kind` says the material. At most 512 solids.

- Several closed loops above the plaza, so that Lava can be played for minutes without touching it.
- Wall-run stretches (flat, at least 6 m long, 3 m high) that end at a ledge, a catwalk or a second wall
  for a wall-kick. Mantle ledges 1.2 to 2.2 m high. A long slope to slide down.
- No dead ends without a way up. Eight spawns, none on the plaza in Lava.
- It should read as real brutalist architecture (deep overhangs, repeated fins, big calm walls), since
  the client draws exactly these boxes. No thin walls below 0.2 m.
- Tests: no spawn inside a solid; a flood fill of walk, jump and mantle reaches every terrace.

## M2: movement

A kinematic capsule (radius 0.35, height 1.8, sliding 1.0) with `Solids::slide`, all constants in one
block in `movement.rs`. Extend `Runner` as needed.

| State                | Rule                                                                                                                                                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ground               | high acceleration, stops fast, coyote time 120 ms, jump buffered 100 ms, steps up to 0.35 m without losing speed                                                                                                         |
| Air                  | crisp control: turns quickly, does not add speed beyond the run speed                                                                                                                                                    |
| Slide                | crouch above a threshold speed: lower capsule, faster down slopes, decays by friction; stands up only where there is room                                                                                                |
| WallLeft / WallRight | airborne, a 0.6 m side ray hits a vertical wall, forward speed above the threshold: no gravity (it returns gradually), lean 12° away from the wall, jump kicks off with a high impulse; not the same wall twice in a row |
| Mantle               | jumping at a ledge: chest ray hits, head ray is clear, a probe down finds a flat top: up in 200 ms, keeps some speed                                                                                                     |
| Lunge                | a short dash forward, 4 s cooldown, usable in the air                                                                                                                                                                    |

Everything a replay needs is in `write`/`read`. `predict` and `step` must move a seat bit for bit the
same way. Tests: one per rule in the table, at 60 Hz, in a small level of its own; no state leaves the
capsule in a solid; 20,000 ticks of random input never fall out of the world.

## M3: rules

Lobby (until two seats are taken) → countdown 5 s → 3 minutes → results 10 s → next match with the other
mode and new hunters (from `seed` and the match number).

- **Hot Potato:** one is It, a little faster (+8 %). A tag passes it on; no tag-back for 1.5 s. Least time as
  It wins. If It leaves, the next seat is It.
- **Lava:** touching `kind::PLAZA` drains 2 s of grace (it refills off the plaza); empty means caught. The caught and the tagged
  join the hunters. Hunters may use the plaza. Last one free wins; at the end of the clock all free ones.
- **Tag:** a sphere cast forward (radius 0.6, reach 1.2 m, 2.2 m during a lunge) from the hunter's chest
  against where the others were on the hunter's screen: `turn.seen_by(seat)`. Walls block it.

Cues: jump, land, wall-run start, wall kick, slide, mantle, lunge, tag, caught, countdown. Add
`CueKind` to `packages/tag-wasm`. Footsteps come from `stride`.

## M4: bots

Three skill levels, fair (they press the same buttons, human-like turn rates). Navigation over a graph of
the courtyard's ledges and jumps, built by hand or at start; hunters chase and cut off, runners flee along
loops with a way out. Example program like `crates/sim/examples/bots.rs` that plays matches and prints the
time as It per skill and how often bots get stuck. Goal: a normal bot is stuck less than 2 % of the time.

Finish with a room of 8 at 100 ms delay and 2 % loss: no correction above 1 cm while nobody lunges.

## State (2026-12-23)

- Computer runners in Lava plan the whole way so that they arrive before any hunter. At normal skill half of the
  matches last longer than 115 s with 8 seats and 108 s with 4, and about a quarter goes to the clock. Easy
  runners still flee late: about 35 s.
- Hot Potato with 4 computer players: It changes about every 8 s, stuck 0.45 % of the time.
