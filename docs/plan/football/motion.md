# motion: how they move

`apps/football/src/squad/moves/`. At first all movement came from code; since the realism round walking, running and shots follow recordings of real people (end of this page). It is the hardest part and the one people notice first. Today: a plain run. Learn from `apps/longshadow/src/people/{gait,moves,cloth}.ts`.

- **N1, running**: gait by speed from walking to sprint with real stride length and rate, flight phases, arm drive, trunk lean from `Body.push`, banking into curves, side steps, backwards, starts, stops with braking steps, turns planted on the outer foot. **Feet never slide**: planted feet stay where they are on the grass, legs by inverse kinematics. Head follows the ball, eyes too.
- **N2, the ball**: `Meet` tells part, place and seconds until contact: the swing arrives there in exactly that moment, from any stride, with planted foot, hip turn, follow-through of the right length. Inside pass, laces, loft, chip, outside, volley, trap with sole, thigh, chest; header standing, jumping, diving; dribbling touches in the stride; tricks. Test: the foot is within 4 cm of the ball at contact over a whole match.
- **N3, contact**: tackles, slides, shoulder charges, stumbles, falls that roll and get up, jumping duels, keepers: set, side steps, low and high dives by reach, catches that hold the ball in both hands, punches, throws, goal kicks.
- **N4, people between play**: breathing by `Body.breath`, hands on hips, calling, pointing, protest, six celebrations, kneeling, consoling, warm-up, walk-out in line, referee with whistle and cards, assistants with flags, coaches, all with own temper: idle never loops in step.
- **N5, secondary**: shirt, shorts, hair, weight in the shoulders, small delays; blend everything, no jump ever. A filter that springs towards the pose is allowed for the trunk, not for feet and contact.

Lab: strips of poses in half a minute as Longshadow's `lab.mjs` does. Judge in strips of 12 frames, from the side and from the gantry. Write moves as functions of phase and few numbers, no lists of keyframes per joint without need. Budget: 25 people, 0.05 ms each on the main thread; far or hidden ones at half rate.
Needs from the sim (foot plants, body contact, look targets): ask `match` and `brains` early.

## As built

A `Mover` (`moves/mover.ts`) per person reads `seen` and writes the pose; the order of a frame stands in its head. `gait.ts` steps: feet are planted in the world, the body goes over them. `kick.ts` leads feet to the ball: `Kick` for swings, `Touch` for dribbles, traps, tricks. Every other act is a function in `moves.ts` (`air.ts`, `ground.ts`, `keeper.ts`, `emotions.ts`), `idle.ts` runs beneath, `cloth.ts` last.

- Look: `node strip.mjs out.png "shoot&t=-0.05&gap=0.04&from=90,0"` paints 12 frames in a second, without a browser. Scenes and their numbers: `SCENES` in `src/squad/scenes.ts`. A person in a real match: `"match&seed=3&who=9&ticks=700"`.
- On the real bodies, in under a minute: `node lab.mjs out.png "do=run&v=1.5&gap=0.12&people=3,9,14&along&view=9:1.2:0:0:0.9:0"`; each person plays the scene `gap` seconds further on, `along` puts them one behind the other.
- Measure: `measure()` in `moves/match.ts` gives gaps at the ball, slides, jumps, joints under the grass, cost, each with tick and person to look at. `moves.test.ts` holds the limits.
- Rules that cost time to find: `standOn` moves the hips at most 22 cm, the leg takes the rest, else bodies are dragged by their feet. Speed, yaw and `meetAt` of the sim may jump: `run`, `sprint`, `lead`, `slip`, `turn`, `hurry` take it out of the picture. After the contact a foot goes along with the body, not with the ball. A ball farther off than a leg takes the body along (`settleShift`, up to 70 cm; to chest and head as well). A throw leaves the hand where `throw()` in `crates/football/src/touch.rs` says: 0.5 m ahead, 0.3 m right, 1.95 m up; the picture's hand is there
- Standing and walking: `idle.ts` puts the weight on one leg for long, habits (`habit[]`) make everybody hang, lean and bend a little differently; small gestures are rare and never near the ball. Hips ride high in a walk (`bob` in `gait.ts`), legs may get 0.812 long of 0.827: lower, and people creep.
- For others: `mover.mood` (effort, joy, anger, pain), `mover.holds` (0 nothing, 1 yellow, 2 red, 3 flag, 4 whistle, right hand), `mover.carry` (ball in hands), `mover.gait.feet` (where feet stand), `mover.pause` (every other frame for whom nobody sees). Bones `hem*_0`, `hem*_1` and the hair belong to the cloth.

| Two matches of 90 s, 25 people                          | measured               | wanted  |
| ------------------------------------------------------- | ---------------------- | ------- |
| Gap at the ball: passes 90 %, first touches 90 %, shots | 0.2 cm, 2.3 cm, 3.0 cm | 4 cm    |
| Standing foot slides per frame, 50 % and 99 %           | 0.1 cm, 2.4 cm         | 0       |
| Per person and frame, cloud core, in the test runner    | 0.041 to 0.050 ms      | 0.05 ms |

Open: throws of the keeper miss the hand by 4 to 8 cm; a touch announced 0.02 to 0.03 s ahead still makes a foot fly half a metre in two frames (about one first touch in four); after a shot the leg stays high a little long; tricks other than step-over, feint, drag-back and roulette look like plain touches; never judged on a real graphics card in motion.

## Recorded movement

- `bake/motion.py` turns recordings of people (source and licence: `apps/football/bake/README.md`) into `moves/recorded.ts`; `moves/record.ts` reads them. Nothing plays back as a clip: `gait.ts` still plants
  the feet and `kick.ts` still meets the ball, the recordings say how hips, trunk, arms and the free foot go meanwhile.
- `stride()` blends four speeds from a walk to a run of 4.2 m/s. Faster than that no usable recording was found: the arms stay as they are, the knees go up by code. `habit[]` mixes in how three recorded runners differ, so nobody runs like the next one.
- `strike()` is the mean of six shots with the right foot, mirrored for the left. `LIKE` in `kick.ts` says how much of it a kind of kick takes: all for laces, 0.62 for a pass with the inside, 0 for flicks and heels.
- Shirts: folds are painted by how the chest is turned and bent in this moment (`writePull` in `body/look.ts`, `folds_at` in `body/paint.wgsl`), not by a fixed picture.
