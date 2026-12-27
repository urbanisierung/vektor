# Green Wave: Tokyo

9.8 km by night on wet streets, on the left: the crossing at Shibuya, Miyamasuzaka, Roppongi-dori under the expressway, Nishi-Azabu, Roppongi,
Iikura with the tower in the axis of the street for 800 m, Tokyo Tower, Shiba, Tamachi, Shibaura, the loop up to the lower storey of the Rainbow Bridge, to the line behind it.

| What                                                   | Where                                                                                                                                                |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Heights of the land                                    | `ground` in `packages/cities/places/tokyo.json`: the height data has Shibuya's roofs in it, so about 100 known points correct it                     |
| Both storeys of the bridge                             | two `landmarks` there with `not` and `kinds` (kinds of road)                                                                                         |
| Houses: which kind, tiles, heights along the avenues   | `packages/newyork/src/fronts/tokyo.ts`                                                                                                               |
| Fronts 84 (a tenant to a floor) and 85 (flats)         | `apps/greenwave/src/cities/tokyo/fronts.wgsl`                                                                                                        |
| Tower, bridge, expressways                             | `models/` there. The expressways: `overhead/make.ts` takes them from the map, puts piers beside the course, writes `overhead.json`                   |
| Roadways on ramps and bridges                          | `street/deck.ts`: along the course, and the low bridges over the canals as flat ground (`isFlat` in `packages/newyork/src/fronts/tokyo-overhead.ts`) |
| Screens and stripes of the crossing                    | `street/screens.ts`, by hand on the map's fronts                                                                                                     |
| Upright signs, their writing in strokes of our own     | `street/signs.ts`, `script.ts`; where: `make-signs.ts`                                                                                               |
| Red lamps on high roofs, signals, lamps, cab, van, bus | `street/`                                                                                                                                            |

After a new map or course: `overhead/make.ts`, then `street/make-signs.ts`, `make-beacons.ts`, `make-trees.ts` (a second each, `node ...` in `apps/greenwave`), then the tests in
`tokyo.test.ts`: no pier in the course, no sign over it. The corners in `street/screens.ts` are the map's of 2026-12-16.

## Choices

- Which roads the model takes over from the map is `isOverhead` in `packages/newyork/src/fronts/tokyo-overhead.ts`: every motorway beside the course.
- Between Aoyama and Shibuya the real expressway dives into a cutting; here it stays above, or its decks would end in the air.
- Four of five buildings have no height in the map: along the avenues `dress` gives them 17 to 42 m.
- Words on signs are trades and common words, no names. The screens show the pictures of Hudson's Times Square with a line in Japanese.
- The lanes were checked by number (every raised road of the map against the course's width), not only by eye: walls and posts of the map's raised roads belong to `isOverhead` (a model with piers beside the
  course), `isFlat` or `LEFT_OUT`. Along bridges the map draws no road where the course runs, so `street/deck.ts` must.
- The tower's feet stand on 76 m instead of 84, so that none reaches the course.

## State

2026-12-27: whole. Driven from start to finish in the page with the computers, the ghost and the link; stills of every kilometre looked at. Trees: the map's along the course as
zelkovas (`trees.json`), nothing of them above the lanes. Graphics memory on the emulated phone 152 MB (New York 143).
Never measured: a real graphics card, a real phone, how it feels in the hands. Tested as New York is: `CITY=tokyo node scripts/play.mjs out/` in `apps/greenwave`.
