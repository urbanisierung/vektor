# props: pictures, post-its, memes, clutter

Owns `apps/crashloop/src/props` and pictures in the engine.

- **P1, first, others wait for it:** `createPicture` and `Material.picture` (`packages/engine/src/api.ts`): pictures from a
  canvas on surfaces, lit or glowing, readable from 3 m, sharp at 0.4 m, with mips; an atlas or an array with a budget
  (64 MB on `high`); a picture that changes costs one upload. New files, own pipeline; leave the files alone that
  the README names. Other games: same pixels as before.
- **P2:** paper and screens drawn by canvas: post-its in several hands of writing, curled and with tape; posters,
  whiteboards with arrows, printed mails, stickers on laptops, mugs, signs, screens with dashboards, live terminals and
  the CI wall. From `Prop` of the packs: text, `picture` description, `where`. Every `picture` of the
  directors gets an own drawing in code: a small set of vector figures (the dog in the burning server room as our own toaster in a
  burning kitchen, a cat on a keyboard, the distracted engineer as stick figures) that can be combined.
- **P3:** things: donut boxes (one crumb), coffee machine with an error code, rubber ducks, plants named after deleted
  namespaces, a stuffed penguin, cables, chairs, keyboards, a fax, books on shelves with readable backs, a printer that prints
  postmortems. Real shapes, bevelled, worn.
- Placement of all props of all packs at named spots (`spots` of the building), with a test that each has a place and
  none hangs in the air. Looking closer: `inspect` text through the game's display.

Memes: parodies in our own drawing, no photos, no characters or logos that belong to somebody.
Stills: kitchen, desk, noc, vault door, one of each kind from 0.5 m.

## How it fits together

- **Engine:** `Engine.createPicture` and `Material.picture` (`renderer/{atlas,pictures}.ts`): pages of 2048 x 2048 with mips, 1 to 4 of them by quality.
- **Drawings** (`props/paper`): canvas in millimetres. `drawing.ts` finds the drawing of a prop, `paper/art` has the posters, stickers and mugs by
  prop id. An unknown id still gets something.
- **Things** (`props/things`): `MODELS` by name, `ofprop.ts` says which one a prop is.
- **Places:** `stage-*.ts` furniture and clutter, `where-*.ts` props by id, in the words of `rules.ts`. `node scripts/place.mjs [--area kitchen]`
  puts them on the real triangles of the rooms and writes `places.gen.ts`, all that the page reads. Run it after every change to `building/places`,
  `building/plan.ts`, the machine rows or a pack's props; a test compares. `--probe x,y,z` lists the surfaces around a point.
- **On screen:** `world.ts` merges by room and finish, `sheets.ts` has at most one drawing painted at a time: a thumbnail for each, sharp ones near the eye.
  Bodies and drawings are made in `worker.ts` (`make.ts`, `plan.ts`, `painter.ts`), so no frame waits for them; `client.ts` is the page's side.
  Stills do the same in the page, at once (`still.ts`). Never import `bodies`, `paper/` or `things/` from the page: a test says so.
- **Cost** (no graphics card, 2026-12-23): all pictures together are one indirect draw; 13 indirect draws per frame for the whole building.
  `present.ts`: props of an incident come with it (or with their problem) and stay.
- **Look at it:** `node scripts/gallery.mjs out.png "draw=prop-poster&width=230" 1500x1700` or `"model=duck,mug" 960x540`; in the building
  `shot out.png "shot=x&only=desk&eye=22,5.9,7.6&at=25,4.7,12.5&hud=0"`.
