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

## The look (W4)

`apps/longshadow/src/wardens/`: `rig.ts` (`Kit`: bones, parts, UVs, limbs), `shapes.ts` (beams, gears, blades, springs, chains, nests), `puppet.ts` (smooth poses,
feet that plant themselves, reaching arms, swinging weights, falling apart), one file per machine (`build` and `pose`), `machines.ts` (the list, how many at
once, from which distance coarse), `index.ts` (the `Part`: who gets which model, lights, dust, clay balls).

- In shade a warden's own time stands still, because nothing of its puppet is updated; it then wears a second, colder material.
- Broken, every `loose` bone falls by a formula from its last pose, so a heap needs no memory and looks the same after loading.
- Two layers of the shared surfaces, 5.6 MB: `wardenmetal`, and `wardendull` with strips for ash, iron, leather, rope and straw.
- One warden is two draw calls (three with something that shines), the same again in every shadow map that it stands in.

|            | triangles near / far | bones |            | triangles near / far | bones |
| ---------- | -------------------- | ----- | ---------- | -------------------- | ----- |
| mower      | 15,446 / 3,392       | 21    | dipper     | 17,076 / 4,476       | 22    |
| picker     | 14,742 / 3,286       | 29    | leveller   | 23,116 / 4,032       | 25    |
| roller     | 15,948 / 3,404       | 15    | rake       | 18,708 / 3,924       | 22    |
| scarer     | 13,054 / 3,182       | 20    | sinker     | 23,926 / 4,928       | 39    |
| lampbearer | 14,438 / 3,306       | 22    | escapement | 20,792 / 4,298       | 22    |
| topper     | 22,274 / 4,302       | 29    |            |                      |       |

Main thread, measured on a busy cloud processor: 17 to 45 us a warden and frame, so 0.3 ms for the seven that a camp can have awake. All models are built while
the game loads (about 0.3 s each there). Memory on the graphics card, counted: 46 MB, of which the bent copies are 31 MB.

See your work, from `apps/longshadow`:

- `node sheet.mjs out.png "foe=2&rows=1:0:8,18:0:10,7:0:10&strip=8&view=side&size=5" 1400x240`: poses in 3 s, on the CPU. Rows are act:first tick:ticks apart.
- `node lab.mjs out.png "foe=2&act=18&since=26&view=front,works&settle=2" 960x540`: the real picture of one alone, 20 s. Parameters: `src/wardens/lab.ts`.
- In the valley: `shot out.png "shot=own&foe=1&act=16&since=38&place=1&hour=2&texels=256&settle=2&tier=low&eye=..&at=.."`; `texels` because painting all
  surfaces at full size takes minutes in software.
- `src/wardens/wardens.test.ts` checks size, budgets, that nothing goes through the ground, that standing feet do not slide.
