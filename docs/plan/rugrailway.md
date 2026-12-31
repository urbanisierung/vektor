# Rug Railway: a toy railway for young children

`apps/rugrailway`. Adam's wish, 2026-12-26: a 3D game for younger kids. Approved was the concept: draw a line on a bedroom rug, it becomes wooden track, a
small train drives over it, one tap gets in. One bedroom, two trains, six passengers. That it is for children from about four to seven is our own reading.

## Rules that must hold

- Nothing to read, no points, nothing to lose. Every touch is answered; every line becomes track that works.
- A hand shows how, without a word (`src/play/show.ts`): it draws a line, taps on the train, points at the button to get in, each until the child has
  done it. What a child finds out alone is not shown. `?learn` or "Show it again" on the grown-ups' page begins anew; words are only there and at `?`.
- No account, ads, chat, tracking, links or purchases. Only `localStorage` is written (`rug-railway`: railway, settings, seconds played today).
- Buttons have a touch area of about 2 x 2 cm. Settings are behind a button that is held for three seconds.
- It ends: after the play time of a day (20 minutes, grown-ups choose) evening comes, a shed is set over the train, the room sleeps until tomorrow.
- Blocks can fall, never break or get lost: what slips out of the room comes back, and the train is never stopped by them.
- One unit is **ten centimetres**, not a metre: so a toy is as large to the engine as a car, and its effects work.

## Where things are

| Folder       | What                                                                                                                                                                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/`  | the whole game without a picture, 60 steps a second. `room.ts` places and obstacles, `line.ts` a shaky line becomes track, `network.ts` switches, `train.ts`, `passengers.ts`, `world.ts`, `blocks.ts` wooden blocks that fall and stack |
| `src/look/`  | stuffs (`paint.wgsl`), the rug's picture, `Kit`                                                                                                                                                                                          |
| `src/scene/` | the picture: `shell.ts` room, `furniture.ts`, `rug.ts` tufts, `track.ts`, `trains.ts`, `toys.ts`, `shed.ts`, `blocks.ts`, `light.ts` day and night                                                                                       |
| `src/play/`  | `eye.ts` camera, `fingers.ts`, `ui.ts`, `icons.ts`, `sound.ts`, `keep.ts` what is saved                                                                                                                                                  |

What happened in `world` comes out as `events`; picture and sound only listen. A new wish: `PLACES` in `room.ts`, `HOME` in `passengers.ts`, a picture in `icons.ts`, a toy in `toys.ts`.

## See and play it

```bash
pnpm --filter @vektor/rugrailway build
pnpm --filter @vektor/rugrailway test
pnpm --filter @vektor/rugrailway play          # the whole game with a mouse, 90 s; with a folder it takes pictures, over ten minutes
pnpm --filter @vektor/rugrailway touch         # by fingers on the emulated phone
cd apps/rugrailway && node ../../packages/shell/shot.mjs out.png "shot=room&texels=256&ticks=200&settle=4" 640x360
```

Stills (`src/views.ts`, `src/still.ts`): `shot=game` is the game's own camera, with `ride=1` that of the train. `night`, `second`, `stars`, `asleep`, `lines=0..3` how much
is built, `put=x,z` where the train's nose is, `focus=x,y,z`, `aperture`, `fov`,
`through` sends the train through the castle, `wait` seconds of the room's time before the picture. `shot=castle`, `shot=blocks`. Close to the rug one still takes up to a minute in software.

## Worth knowing

- Lamps and glowing stars burn only at night (`Material.atNight`). They count as moving things, or the light that bounces off what stands still would have them lit all day.
- Our `vite.config.ts` strips comments from shaders. The engine looks for the comment `// after_dark.wgsl`: it must stay, or nothing goes out by day.
- Two wishes at most at a time, riders included: as many as there are seats, so nobody ever waits for a seat that never gets free.
- A finger may begin its line on a wish: the pictures over heads let touches through, taps on them are found by `Ui.hit`.
- The blocks are the only thing here that the physics library moves (`packages/physics`, its `README.md`). Trains and passengers go their own way as before and are sent
  into that world as `moved` bodies. Without the Wasm the game runs without blocks. Its build puts `LICENSES.txt` beside the page: it must stay.
- A new block: a line in `ALL` in `core/blocks.ts`, behind the rug: on the rug children draw, in front of it are the buttons. An old save has another number of blocks and
  begins with all of them at home.
- A tap means the block, although the finger points past it as soon as the block has risen: `Hand.down`.
- Never tried: a real iPhone or iPad, a real child, the sound by ear.
