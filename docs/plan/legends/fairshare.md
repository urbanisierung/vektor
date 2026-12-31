# Fair Share: what one gets, another gives

`apps/fairshare`, no wasm, no server. A first-person puzzle game in the Department of Even Distribution. A glove with two fingers takes size from one
thing and gives it to another; the sum of a room never changes. 34 rooms in six wings, six appeals (`rooms/appeals.ts`: a room once more with one line changed, open when the room is done), a room of the day, a lesson.

## Rules that must hold

- **The sum stays.** `World.transfer` is the only place where a size changes, one measure at a time; all of it happens or nothing (`restore`). The bot checks the sum at every step.
- **Boxes, not physics.** Everything is an upright box in `core/world.ts`, 60 fixed steps a second, own numbers: what works once works always, and nothing tips over. Rapier is not used.
- **Growing never pushes anybody through a wall.** What grows looks for room up to one measure aside, moves the player only along a free way, lifts whoever stands on it, or refuses ("There is no room for that").
- **Nobody gets stuck.** Undo goes back 200 deeds, reset is a deed that can be undone, a fall ends where one last stood safely, a lost thing comes back, two rooms ahead are always open.
- **Half of oneself.** One carries up to half of one's size and jumps half of one's size. In the air one also climbs `step(s)`: a size 4 gets 2.76 up, not 2.36. Heights of ledges have to count on that.
- **A hole is meant by its frame**, what stands behind it through it. What one carries is meant when one looks at nothing.
- Weight is size. What owes (below 0) falls up, weighs less than nothing, and pushes scales on the ceiling.
- No copy: no white test halls, no voice that mocks. The voice is paper: Halm (window 1, "the same for everybody") and Varga (window 2, "what each needs").

## Folders

- `src/core/`: `world.ts` rules, `tuning.ts` numbers, `room.ts` what a room is made of, `rooms/wing0..5.ts` the rooms, `bot.ts` the player that is a program, `daily.ts` the room of the day, `keep.ts` what is saved.
- `src/look/`: `kit.ts` materials and slots, `paint.wgsl` surfaces, `house.ts` walls, windows, drawers and clutter out of a room's data, `things.ts` everything that has a size.
- `src/scene.ts` draws the world and nothing else. A room is built in small parts; until `enter` is over the scene shows nothing, a sheet of paper lies over it.
- `src/play/`: hands, sheet, menu, words, sound, lesson. `src/game.ts` joins it, `src/still.ts` is for pictures.

## A new room

1. Data in `src/core/rooms/wing*.ts`. One measure is 0.4 m; x to the right, z towards the way in, y up. A drawer of a ledge is one measure high, so heights can be counted.
2. `solve`: the way through it in the words of `bot.ts` (`go x z`, `hop x z`, `flow a b n`, `pick a`, `put x y z`, `until id`, `exit`). It walks straight lines. `par` is what it needs.
3. `shut`: the short cuts that would spoil it, each a plan that must fail. Try one transfer fewer, and none.
4. `npx vp test run`: plays every room and every `shut`, and every solution with one or two transfers fewer (`par.test.ts`): a par that is too high fails. Things on a scale start at y 0.25, or they are stuck in it. Lamps stand 1.3 from the wall, or they cannot grow.
5. Look at it.

The room of the day is drafted from three kinds of halls and played by the program in the page before it is offered; a draft that fails is thrown away. A new kind: `HALLS` in `daily.ts`.

## Commands

From `apps/fairshare`:

```bash
npx vp test run                                   # rules, all rooms, the lesson, 30 days
DAYS=1000 npx vp test run src/core/daily.test.ts  # many more days
pnpm --filter @vektor/fairshare build
node ../../packages/shell/shot.mjs out.png "shot=play&room=pans&steps=2&texels=128&hud=0" 960x540
pnpm --filter @vektor/fairshare play [out/]       # first room by keys, all others by the program, in the page: about 80 s
pnpm --filter @vektor/fairshare touch [out/] [portrait]
FIRST=KeyW node ../../packages/shell/learn.mjs
```

A still: `steps=n` of the solution are played first, then `rest=n` steps; `px`, `py`, `pz`, `yaw`, `pitch`, `me` (own size), `hand=0`, or `eye=x,y,z&to=x,y,z` in measures.
Every test that plays has a time limit of its own, about ten times what it takes: keep that.
