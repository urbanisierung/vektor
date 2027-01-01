# Thaw: a palace of ice, and the sun is coming up

`apps/thaw`, no wasm, no server. A jump-and-run from the side with a figure that has weight. The palace was built for one winter night;
one hour after midnight it is water. Sunniva, a glass-blower, fetches her brother Eskil out of its heart, where the Host has frozen him in
as the last ornament. She carries an ember in a lantern.

## Rules that must hold

- **The hour is the melting.** Everything of ice has a minute at which it comes or goes (`from`, `to`, `crack`, `level`). A hall is a pure
  function of its plan, the minute, and what was melted by hand. Nothing else may change it. The hour is one of the player's own: 60 minutes.
- **No minute leaves a place without a way out.** `palace.test.ts` takes every place that can be reached at any minute until then, and
  asks for a way out at all 60 minutes; then the computer player leaves every hall by the real rules (it needs about nine minutes for the palace).
- **Early and late open different things.** Every bird and guest can be got at some time, at least six of them not at all times (`hidden.test.ts`).
- **Always fair.** A key counts up to 11 steps too early and 7 too late (`MOVE.early`, `late`); a leap waits for the edge; a careful step
  never goes over one; an edge in reach is caught. A fall costs 15 seconds of the hour and nothing else, in the gentle palace not even that.
- **The hour stands still** in breaks, menus, panes and while a hall is built. It is saved at fires, doors, birds, guests, every 20 seconds.
- **Everything is by steps of 1/60 s and a seed** (`core/`): no clock, no `Math.random`. The same keys give the same run.
- **No long texts.** The story is in twelve panes scratched into frost (`play/frost.ts`). They can be clicked away.
- Similar to nobody by name, figure, place, text or sound: [README](README.md).

## Folders

| Where                                     | What                                                                                                                                                      |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/halls.ts`                       | the twelve halls and the lesson's yard, drawn letter by letter; `hall.ts` says what a thing can be                                                        |
| `src/core/wings.ts`                       | the second half of every hall, put beside the first by `halls.ts` (`left`: before it, then `Hall.shift` says how far)                                     |
| `src/core/world.ts`, `tuning.ts`          | the rules, one hall at a time; all numbers                                                                                                                |
| `src/core/journey.ts`                     | from hall to hall, arrivals one may go back to, endings                                                                                                   |
| `src/core/climb.ts`                       | the climb of the day: eleven kinds of floor, drawn by the date                                                                                            |
| `src/core/trial.ts`                       | halls against the clock; medals are measured by the computer's own time                                                                                   |
| `src/core/reach.ts`, `solve.ts`, `bot.ts` | the computer player: a map of ways, then a search with copies of the real world                                                                           |
| `src/core/keep.ts`                        | what stays in the browser, read as if a stranger had written it                                                                                           |
| `src/look/`                               | the picture: `rig`, `body`, `motion` (figure by code), `set` (rooms), `wingset` (their second halves), `things` (what changes), `day` (light of the hour) |
| `src/play/`                               | camera, hands, display, menu, sound, lesson, panes, words                                                                                                 |
| `src/scene.ts`, `game.ts`                 | joins the picture; joins everything                                                                                                                       |

## Modes

The hour (from midnight; after the first run also from minute 15 or 30), the unhurried hour (clock stands where one sets it), against the
clock (one hall at a fixed minute), the climb of the day, the lesson. Seven endings: by guests thawed (none, some, all twelve), each with
the Host spared or not, and too late. Glass birds bring other lights for the lantern.

## The picture

- **Ice** is in layers (`iceBlock` in `look/set.ts`): a shell with slanting edges, a deep inside with cracks and bubbles (`ice_at` in
  `paint.wgsl`), a clear front, planes on which it has split, and in some blocks a thing that the lake kept. On phones shell and inside only.
- **Light** of its own: ember, a rim of sky on her, the ember in the ice below her, a wash behind her that has the colour of the hour
  (`look/day.ts`). They are the first `OWN` lights in `scene.ts`; then come the lamps of things, then those of the room.
- **Wet** by the minute: `day.melt` drives puddles, and what drips from the edges.
- What has a texture that is translucent throws no shadow and has no shade in `uv.x` (`Kit.thin`).

## Adding

- **A hall**: a plan in `PLANS`, its name in `HallId` and `ORDER`, an exit that leads to it, a theme and a backdrop in `look/set.ts`, a line
  in `TRIALS`. `PARS=1 npx vp test run --silent=false src/core/trial.test.ts` prints the computer's times.
- **A second half**: `Wing` in `wings.ts`; its letters may be those of the hall. Its look: `WINGSET`, with x from the seam.
  Water kills in 16 s, about 27 m: a longer pool needs something to climb out on at every minute (the kitchen's drift ice).
- **A kind of thing**: `Thing` in `hall.ts`, its rule in `World`, its place in `reach.ts` so that the computer knows of it, its look in
  `things.ts`, a happening for sound and sparks.
- **A floor of the climb**: `KINDS` in `climb.ts`; `DAYS=60 npx vp test run src/core/climb.test.ts` plays towers.

## Commands

```bash
pnpm --filter @vektor/thaw test                      # about 30 s
FULL=1 TELL=1 npx vp test run --silent=false src/core/palace.test.ts src/core/hidden.test.ts   # every minute; some minutes
pnpm --filter @vektor/thaw build
pnpm --filter @vektor/thaw play [out/]               # real keys in the real page; HALLS=12 the palace whole
pnpm --filter @vektor/thaw touch [out/] [phone]      # thumbs on the emulated phone, drawn: minutes
FIRST=KeyD node ../../packages/shell/learn.mjs       # in apps/thaw, after a build
```

Stills, in `apps/thaw` after a build (a hall takes a minute in software; `texels=128` while trying):

```bash
node ../../packages/shell/shot.mjs out.png "shot=play@ball:5:29:3&hud=0"          # hall, minute, place
node ../../packages/shell/shot.mjs out.png "shot=play&hall=organ&min=30&px=40&py=9&keys=1:40,17:8&hud=0"
node ../../packages/shell/shot.mjs out.png "shot=lab&move=run,leap&n=8&every=4"   # a figure in frames
node ../../packages/shell/shot.mjs out.png "shot=play&hall=tower&day=2027-01-05&px=4&py=1"
```

`keys` are the bits of `core/solve.ts` with a number of steps. More of it at the top of `src/still.ts` and `src/lab.ts`.
