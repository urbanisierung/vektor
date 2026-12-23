# wardens: the machines, and fighting them

`crates/longshadow/src/foes*` and `apps/longshadow/src/wardens/` (own `Part`). Starts after `hero` H1.

The wardens are the valley's old field machines: bronze and ash wood, as tall as a door or a house, driven by falling weights, made to mow, pick and
roll, not to fight. Frightening because they are so thorough. No faces, no glowing eyes: you read them by posture and sound.

- **W1:** `Foe` steps: rounds along paths, notice (sees, hears, forgets), chase over real ground, attack with a clear sign beforehand, stagger, fall apart. Shade
  holds them in the pose they are in, light wakes them: use `Light::lit` every few ticks. Only camps within 150 m of Tam are awake; at most 24. Mower and picker first.
- **W2:** roller, crow-scarer, lampbearer. Each teaches one use of light. Camps as a table: place, kinds, rounds; after a hour turn or a
  rest they are back.
- **W3:** five bell wardens and the Escapement, one idea each, two to three phases, three to five minutes, never a sponge. The arena is built with
  `places`. For example: the Glasswater's stands in the drowned belfry and drinks the light off the water; Noon's has no shade to hide in, so you make some.
- **W4:** the look: parts that work mechanically, 10,000 triangles, gears, straps, 23 years of weather, straw birds' nests in the joints; levels of
  detail; animation by code from the same state (`act`, `since`), feet planted; broken ones lie as real parts.
- A test bot that fights each kind and shows that normal play wins with half its embers.

## What the others can use (W1 to W3, the rules)

- **Places:** `Built::camps` (`Camp { x, z, round, kinds }`) for more wardens; the open country has 31 camps in `foes/camps.rs`. A crow-scarer stands on whatever
  solid is above its spot. `Built::arenas[hour]` (0 is the Escapement): `Arena { at, yaw, radius, posts }`; until a place sets it, its warden stands beside the
  place. It wakes when Tam is within `radius` and is whole again when she goes 1.5 times that far. Broken, it sets `BELL_WARDENS + hour`: let the bell need that flag.
  `Foes::rams(at, reach)` is true while a rolling warden goes through a point (the heap on the road out of Sallow).
- What is in the light is the works, 1.1 m above the ground, so that the planted parasol (canopy at 1.5 m) can shade every one of them.
- **Kinds** (`foes/kinds.rs`, all numbers): the mower sweeps low (jump it), the picker is fast and narrow (step aside), the roller is hurt only from behind and
  topples when it runs into a wall, the crow-scarer's clay balls hang in shade and can be struck back, the lampbearer's lamp has to break before shade holds it.
  A warden hit in shade breaks when light finds it. Camps come back after a turn of the light or a rest, when Tam is 60 m away.
- **Bell wardens** (`foes/bells.rs`): six openings each, two per phase; an ended phase gives Tam an ember.

  | Hour, place            | Name           | What opens it                                                                                     |
  | ---------------------- | -------------- | ------------------------------------------------------------------------------------------------- |
  | Six, Corrie Wood       | the Topper     | it reaches out to put out the lamp: strike then, or cover the lamp and shade holds it there       |
  | Nine, the Glasswater   | the Dipper     | drinks light: shade cuts it short, or a heavy blow; undisturbed it throws the light back          |
  | Noon, the Stair        | the Leveller   | plant the parasol in its way: held in mid-charge it can be struck, and jams when it wakes         |
  | Dusk, Saltreach        | the Rake       | strikes at the tip of Tam's shadow: let that fall on a post (`Arena::posts`: put solids there)    |
  | Midnight, the Burn     | the Sinker     | open after every blow; its lamps wake it, and in the last phase only hers does                    |
  | twenty to five, Needle | the Escapement | moves on the beat; shade in the middle of a beat jams it; from the second phase it turns the hour |

- **Page:** `Foe`, `FoeAct`, `MOVES` (ticks of sign, blow, rest), `BoltAt`, cues `foe*`. Stills: `foe=1&extra=0&act=16&since=20` puts one before Tam.
- `tests/foes.rs` fights each kind 16 times with a bot (`foes/bot.rs`) and prints seconds and embers; `KIND=2 SKILL=1` or `BELL=3` with `trace` prints one fight.
