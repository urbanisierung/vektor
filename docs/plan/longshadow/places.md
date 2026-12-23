# places: west and east

Two sessions, one brief. West: Haverley, the Glasswater, Corrie Wood, Saltreach. East: the Needle, the Stair, Sallow with the Quarter, the Burn. Each place
is one file (or folder) in `crates/longshadow/src/places/` for what stands there (solids, held things, puzzle logic by flags) and one folder in
`apps/longshadow/src/places/` for how it looks. Starts after `valley` V1 and `hero` H1. Read `quests.md` of `story`.

Agree in the first hour on a shared kit and split it: west builds `places/kit/` for houses (stone walls with real stones, timber frames, thatch, slate, windows, doors, curtains),
east for ruins and rock (ashlar, fallen drums, steps, scaffolds, bronze works, frost). Surfaces from code (`createSurfaceTextures`); all layers of the game go
into one array, so number them together with `valley`.

Order for each: **one place finished before the next begins**: home first in the west, the Needle and Sallow first in the east.

A place is finished when it has: an outline you recognise from a kilometre away; 40 to 120 solids that climb, block and shade well; the traces of 23 years of
afternoon (bleached on one side, moss on the other); at least three props that tell who lives here; its people's spots; its bell with a puzzle of
three to four rooms or steps that uses light in a way no other place does; its share of the lost minutes; its reading; its light at all six
hours checked in stills; levels of detail (`near`, `far`); at most 300,000 triangles near by and 8 draws.

Puzzles: teach without words, one new thought per step, at least two solutions where possible, never a wait, and a way back out. Write a test for each that
plays the solution in the sim.

- Sallow is the heart: a village in one second of its life, under a hanging slope of rocks as large as houses, blue frost, twenty held people. It must
  make people whisper.
- The end (east): the works in the Needle, the Escapement's hall, and the last sequence: the slope comes down for real, seen from the top, and what the
  readings changed.

## Shared by both places sessions

- **Parts.** A place lists what is drawn in detail in Rust, through `places::kit::Site` (`house`, `wall`, `fence`, `steps`, `deck`, `part`, ...): solids for the simulation and a
  `Part` for the page, so that no coordinate is written twice. The page reads them with `piecesOf(valley, place)`. Kinds 0-63 west (`kit::part`), 64-127 east.
- **Puzzles.** `Built.zones` (her feet set a flag), `spots`, `bells`, `lamps` (hero), and `places::step(valley, &mut Deeds)` for what no table can say; it may
  also move held things that lie in shade. `Held::look(n)`: 0 a plain box, otherwise the place draws it itself, same number ranges.
- **Look.** `apps/longshadow/src/places/kit`: `Stock` (triangles with UVs, beams, turned pieces), `Site` (one batch per material and level of detail). Materials come by name with a
  `surface` from `surfaces.ts`. Layers `h_` are the west's, `r_` the east's. A finished place goes into `FINISHED` in `places/index.ts`.

## The eastern places, as built

- **Shapes** (`crates/longshadow/src/places/`): `needle.rs`, `sallow.rs`, `stair.rs`, `burn.rs`, helpers in `ruin.rs`. A solid's `kind` is what it is made of (three bits) and its
  role in the place (`ruin::part`). `tests/east.rs` plays every puzzle with real keys.
- **Look** (`apps/longshadow/src/places/`): `kit/ruin.ts` dresses solids by role (worn masonry, broken rock, boards, stairs), `kit/east.ts` draws held things by `EastLook`,
  one folder for each place. Sallow's houses are the west's, under rime (`STUFF` in `sallow/index.ts`).
- **See one place:** `node lab.mjs out.png "place=5&view=x:y:z:x:y:z,..." 640x360` (`src/places/lab.ts`), about a minute, on plain ground. `hour=`, `lamp`, `flags=238`, `ticks=`.
  The whole page: `shot=street`, `green`, `sallow`, `needle`, with `texels=128` where there is no graphics card.
- **The slope** hangs until `SLOPE_FALLS` (238). `needle/ending.ts` sets it in the beat `slope`, turns the light to dusk in `sun` and holds the camera while `story.beat` is
  set; `EVENING` lets it fall for whoever skipped the sequence.
- **Changed in other people's files:** a stream through Sallow and the pit of the Burn in `map.rs` and `land.rs`; a bell warden wakes only for somebody on its own height.

Added later:

- **Heliographs** (`crates/longshadow/src/places/heliographs.rs`, `places/heliographs/index.ts`): `use` turns the mirror. It stays, and sets
  `HELIOGRAPHS`+i, once it looks at the next within 3 degrees while the sun itself is on it and not behind it. Which hours are right differs: 0 at
  the held hour and dusk, 1 from six to noon, 2 at every hour but six and midnight, 3 at every hour but midnight. No tree stands within 30 m. The third
  hill moved to (348, -528): the old spot lay in the Quarter, where no sun counts. Whether two of them wake the lighthouse is decided at Saltreach.
- The Needle's dial is milk glass and casts a shadow: before, the sun shone through it onto Sallow's street at the held hour.
- The small stones of the slope fall to the ground with it; the display hides during the last sequence.
- Open: a few small patches of sun still reach Sallow's street at the held hour, through the openings in the Needle's hall. The rules are not
  affected, nothing goes on there. A caster that is not drawn would close them; the engine has none.
- **Day and night.** A stuff with a little light of its own (smoke, leaf steps) would glow at midnight: give the table a second one with `Night` at the end of its name, and add
  the batch with `addByHour`. `onlyNear` hides a batch beyond a distance.
- **Size.** `src/places/budget.test.ts` prints draws, near triangles and megabytes per place. What repeats (the beech's sprays) is one mesh with many instances.
- **Stills.** `node lab.mjs out.png "place=3&local&view=x:y:z:x:y:z:hour"`; `texels` must be a power of two.
