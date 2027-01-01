# Karlsruhe to the Riviera

The fourth way from Karlsruhe, about 590 km. `venice.md` says how a way works, `barcelona-rome.md` what the maps can do since.
Begin it in the menu, "Fly", "Journeys", or open `?city=jungfrau&route=riviera&stage=2`.

## Choices

- **Four stages**: Karlsruhe; the Jungfrau region (`jungfrau`: high over Lake Brienz, along the Eiger's north face, across the Jungfraujoch to the
  middle of the Aletsch glacier, back over the Lötschenlücke and a second saddle, down between the cliffs of Lauterbrunnen to Interlaken); the Matterhorn (`matterhorn`: Zermatt, Gornergrat, the glacier before Monte Rosa, once round the mountain);
  the coast (`riviera`: Menton, Monte Carlo, Èze, Cap Ferrat, the Bay of Angels).
- The Kite and the Wasp land at Nice on the runway by the sea, the Heron on the bay before the Promenade.
- **The hour goes with the place** (`hours` in `ROUTES`): Karlsruhe 10:30, noon at the Eiger (only then the sun reaches into the valley of the falls), the Matterhorn at nine
  the next morning, the coast at half past three. Who has set another hour keeps the distance to these. The other ways have `DAY`.
- Every way has `character`, `minutes` and `title` for the menu and the end.

## Where what is

| What                                  | Where                                                                                            |
| ------------------------------------- | ------------------------------------------------------------------------------------------------ |
| The ways, their stages, hours, texts  | `ROUTES` in `apps/hudson/src/play/route.ts`                                                      |
| The choice in the menu: map and cards | `play/ways.ts`, `ways-map.ts` (a small drawn Europe; a new end needs room on it: `ways.test.ts`) |
| Flight: starts, runways, tasks        | `crates/hudson/src/{place,tasks,traffic}.rs`, tasks `riviera-*`, `land-*`                        |
| Maps, 11 to 14 MB each                | `packages/cities/{places,data}/{jungfrau,matterhorn,riviera}`                                    |
| Models                                | `apps/hudson/src/landmarks/{jungfrau,matterhorn,riviera}/`                                       |

Three tools for mountains, in `landmarks/kit/`, for any place:

- `massif.ts`: a summit that the map knows only every 40 m, drawn over the map's own heights (`ground.ts`, read from `land.bin`) with its ridges as lines of distance and height.
  It lies 16 m over the map and dives under it at its edge. Ridges bring the height that the map has rounded off.
- `cliff.ts`: the wall of a valley, upright where the map leans, a meadow on top; and `waterfall`.
- `rack.ts`: mountain railways as the map has them, and trains on them.

## Traps

- `lakes` once dug the river between two lakes down to their level, a trench through Interlaken: `build.py` leaves out what is narrower than 90 m.
- The shapes of the summits stand up to 130 m over the map: after a change there `solids.mjs` and `cargo test --release -p hudson`.

## See it

- Stills: views `trio`, `falls`, `staubbach`, `northface`, `scheidegg`, `joch`, `aletsch`, `interlaken`, `gloria`; `horn`, `zermatt`, `hornclose`, `gornergrat`, `gorner`, `kleinm`;
  `monaco`, `hercule`, `casino`, `rock`, `eze`, `trophy`, `ferrat`, `angels`, `promenade`, `marina`, `carre`, `nicholas`.
- The whole way in the page: `PART=riviera pnpm --filter @vektor/hudson play out/`.

## Open

- Never seen on a real graphics card or a real phone.
