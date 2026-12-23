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
