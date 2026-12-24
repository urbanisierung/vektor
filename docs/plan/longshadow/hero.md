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

## What the others can use

- Every step gets a `Now` (`now.rs`): `lit(p)` with sun, lamps, beams, parasol and shadows of held things; `shapes()` walls and near held things for sweeps;
  `feel(from, dir, max)` the first wall, held thing, boulder or ground with its normal; `flags`; `tick`.
- **Wardens:** `Foes::step(&Now, &mut Hero)`. Hit her with `hero.strike_at(from, embers, force, breaks)`: it says `Hit`, `Guarded` or `Missed` (dodged, or just hit before). Her own
  blow is `hero.tools.blow`, there for one tick: a ball with `force` 1, or 2 to 3 when drawn back, which stuns; a thrown lamp counts as a light one. Lamps that foes carry: `Foes::light_up`.
  She locks on to foes with `health > 0`.
- **Places** list in `Built`: `held`, `lamps` (`needs` a flag), `bells` (give `BELLS` and `HOURS` in the same tick), `spots` for the use key: `Use::Flag`, `Use::Either` (a lever with two flags), `Use::Rest`, `Use::Turn(mirror)`.
  `Held::new(kind, at, size, time)` with `.yaw .travel .needs(flag) .sets(flag) .by(index)`: solid boxes round `at` that she stands on, rides and climbs.
  Rock and gate go by `travel`; lift there and back; bridge hangs on its hinge `at` and comes down; water pushes by `travel` m/s; a mirror throws its beam where it looks (-z), `travel.x` radians
  up, and so does the next mirror that it meets; `sets` is for good: at the end of its way, or for wheel, sail,
  water, lift and mirror when they first go on (to ask whether something runs now, look at `held.awake`).
  A stone without `sets` hangs again when the hour turns and she is 60 m away. Things farther than 140 m sleep, except mirrors. A driver has to come before what it drives.
  Large held things throw a shadow; the page has to show it too.
- **Held rivers:** `runs.rs` cuts all streams into stretches of 20 m; a fall is one of its own. A stretch runs while the sun gets over the land to its middle, or a lamp
  or beam touches it; else it stands: `now.water()` is None, `now.height()` its surface, no current, and falls are solid (`HeldState::runs`). The page shows the same bits
  (`stands(sim, part)`). Freezing water lifts her on to it. Trees and walls do not count, so that a bridge does not freeze a river. Use `now.height` and `now.water`,
  not those of `land`, for whoever walks. Lakes and the sea always move.
- **The Quarter:** where `map::quarter(p)` no sun counts, only lamps and beams, until `HOUR_STRUCK`.
- **Breath without a gauge:** `Hero.breath` 0..1; with a fifth left her grip slips once (`HeroBit.slips`, `CueKind.slip`), again only after 40 % was back.
- **Page:** all in `packages/longshadow-wasm/src/index.ts`. Set lamp, planted parasol (its canopy turns to the sun), charge, offer of the use key, lock. A beam: from
  the thing along its turn, `valley.ray` for its end, while `awake`. The camera's `yaw` goes into the controls, so that a lock steers.
- Stills in motion: `shot=own&place=4&moves=420,1,330,2;360,1,330;1,0,330,1;20,0,150;1,1,150,128;400,1,150&yaw=150&y=1&ticks=60&settle=4` climbs a cliff and glides away;
  each move is ticks, forward, yaw, buttons. `look=` turns the camera alone, `lamp` lights the lamp. `camera.valley.test.ts` takes the camera through the real valley.
- Keys until `play` has its own: left mouse strikes, right guards, F lamp (hold: set down, with guard: throw), R parasol, Q lock, C dodge, E use.
- `cargo run --release -p longshadow --example cross [from] [to]`: a plain bot goes from place to place, all 56 ways in 3 s. `TRACE=1`, `JOLTS=1` print more.
  `tests/yard/mod.rs` is a flat yard to try moves and things in.
- She climbs about 20 m with one breath on steep walls and more on slopes, steps up 45 cm, jumps 1.1 m high, vaults 1.35 m, glides 9.5 m/s sinking 1.6. Falls hurt
  from 7 m. A ledge for the feet needs 10 cm. A tick costs 2 us, 16 us with 256 held things over the valley.
