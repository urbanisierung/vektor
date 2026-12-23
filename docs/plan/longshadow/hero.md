# hero: Tam, the light, held things

`crates/longshadow/src/{hero,held,light}*` and `apps/longshadow/src/play/camera*`. How it feels to move is the game.

## H1: moving (first, wave 2 waits for it)

- Ground: quick start, soft stop, turns with weight, steps up to 45 cm and stairs without a hop, slopes slow her down, sliding on scree. Jump with a
  short press and a long press, a little grace at edges. Rolling out of a fall; falls hurt from 7 m.
- Climbing on land **and** solids: any direction, round corners, over edges, leaping, resting on ledges; a clear end when breath runs
  out. Held water can be climbed.
- Gliding: heavy, banked turns, stall, landing run; rises over warm ground in the sun (`Land::lifts` of `valley`, any table until then).
- Swimming, diving under water briefly, currents.
- Collision with held things that move: she can stand on a hanging stone and rides a gate.
- Table of all numbers at the top of the file. Tests for each move; a bot that crosses the valley.

## H2: tools

- Lamp: on the belt, set down, picked up; more than one light source (`Light::lit` takes a list: set lamp, lamps of places, mirror beams).
- Parasol: guard (stops blows and bolts, costs breath), planted in the ground: shade 2 m wide, which holds whatever is in it.
  The picture and `lit` agree.
- Striker: light and heavy blow, charge, dodge with a moment of safety, lock-on, throwing the lamp. Hit events that wardens and bells use. Losing all embers:
  she wakes at the last lamp she rested at, the world stays.
- Use: one key, the nearest sensible thing (`draw.rs`: what it is, for the display).

## H3: held things

The behaviour in `held.rs`, so that places only list them: rock (falls, stays down until it is out of sight and the hour changed), fall and stream (push,
climb), wheel (drives another thing), gate, lift, bridge, turnleaf (a leaf as large as a table that faces the sun), mirror (turns, passes a beam on), sail.
A thing may ask for a flag, set a flag, and drive another. Held things are solid. At most 0.1 ms per tick: only near ones are looked at.

## H4: camera

Third person; never inside a wall, never jumps, leaves room when running and gliding, frames lock-on fights, looks up when she climbs, shakes little. Gamepad and
touch give it angles as the mouse does.

## What the others can use (after H1)

- Every step gets a `Now` (`now.rs`): `lit(p)` with all lamps, `shapes()` walls and near held things for sweeps, `feel(from, dir, max)` the first wall,
  held thing, boulder or ground with its normal, `flags`, `tick`. `Foes::step(&Now, &mut Hero)`; hurt her with `Hero::hurt(embers)`.
- `Held::new(kind, at, size, time)` with `.yaw .travel .needs(flag) .sets(flag) .by(index)`: all are solid boxes round `at`; she stands on them, rides and climbs them.
- The page reads turn and place of held things (`Thing.turn`, a quaternion; `thingMatrix` in `places/index.ts`), and of Tam the smoothed
  normal, bank and bits. All numbers of `Act`, `CueKind`, `UseKind` and `HeldKind` are fixed now, also those of H2 and H3.
- `cargo run --release -p longshadow --example cross [from] [to]`: a plain bot goes from place to place, all 56 ways in 3 s. `TRACE=1`, `JOLTS=1` print more.
- She climbs about 20 m with one breath (steep walls), steps up 45 cm, jumps 1.1 m high, vaults 1.35 m, glides 9.5 m/s sinking 1.6. Falls hurt from 7 m.
  A ledge for the feet needs 10 cm.
