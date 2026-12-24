# motion: how they move

`apps/football/src/squad/motion.ts`, `squad/moves/`. No recordings exist: all movement comes from code, so it is the hardest part and the one people notice first. Today: a plain run. Learn from `apps/longshadow/src/people/{gait,moves,cloth}.ts`.

- **N1, running**: gait by speed from walking to sprint with real stride length and rate, flight phases, arm drive, trunk lean from `Body.push`, banking into curves, side steps, backwards, starts, stops with braking steps, turns planted on the outer foot. **Feet never slide**: planted feet stay where they are on the grass, legs by inverse kinematics. Head follows the ball, eyes too.
- **N2, the ball**: `Meet` tells part, place and seconds until contact: the swing arrives there in exactly that moment, from any stride, with planted foot, hip turn, follow-through of the right length. Inside pass, laces, loft, chip, outside, volley, trap with sole, thigh, chest; header standing, jumping, diving; dribbling touches in the stride; tricks. Test: the foot is within 4 cm of the ball at contact over a whole match.
- **N3, contact**: tackles, slides, shoulder charges, stumbles, falls that roll and get up, jumping duels, keepers: set, side steps, low and high dives by reach, catches that hold the ball in both hands, punches, throws, goal kicks.
- **N4, people between play**: breathing by `Body.breath`, hands on hips, calling, pointing, protest, six celebrations, kneeling, consoling, warm-up, walk-out in line, referee with whistle and cards, assistants with flags, coaches, all with own temper: idle never loops in step.
- **N5, secondary**: shirt, shorts, hair, weight in the shoulders, small delays; blend everything, no jump ever. A filter that springs towards the pose is allowed for the trunk, not for feet and contact.

Lab: strips of poses in half a minute as Longshadow's `lab.mjs` does. Judge in strips of 12 frames, from the side and from the gantry. Write moves as functions of phase and few numbers, no lists of keyframes per joint without need. Budget: 25 people, 0.05 ms each on the main thread; far or hidden ones at half rate.
Needs from the sim (foot plants, body contact, look targets): ask `match` and `brains` early.
