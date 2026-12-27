# Green Wave: Tokyo

10.8 km by night on wet streets, on the left: Dogenzaka, the crossing at Shibuya, Miyamasuzaka, Roppongi-dori under the expressway, Nishi-Azabu, Roppongi,
Iikura with the tower in the axis of the street for 800 m, Tokyo Tower, Shiba, Tamachi, Shibaura, the loop up to the lower storey of the Rainbow Bridge, Odaiba.

| What                                                   | Where                                                                                                                                   |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Heights of the land                                    | `ground` in `packages/cities/places/tokyo.json`: the height data has Shibuya's roofs in it, so about 100 known points correct it        |
| Both storeys of the bridge                             | two `landmarks` there with `not` and `kinds` (kinds of road)                                                                            |
| Houses: which kind, tiles, heights along the avenues   | `packages/newyork/src/fronts/tokyo.ts`                                                                                                  |
| Fronts 84 (a tenant to a floor) and 85 (flats)         | `apps/greenwave/src/cities/tokyo/fronts.wgsl`                                                                                           |
| Tower, bridge, expressways                             | `models/` there. The expressways: `overhead/make.ts` takes them from the map, puts piers beside the course, writes `overhead.json`      |
| Screens and stripes of the crossing                    | `street/screens.ts`, by hand on the map's fronts                                                                                        |
| Upright signs, their writing in strokes of our own     | `street/signs.ts`, `script.ts`; where: `make-signs.ts`                                                                                  |
| Red lamps on high roofs, signals, lamps, cab, van, bus | `street/`                                                                                                                               |

After a new map or course: `overhead/make.ts`, `street/make-signs.ts`, `street/make-beacons.ts` (a second each, `node ...` in `apps/greenwave`), then the tests in
`tokyo.test.ts`: no pier in the course, no sign over it. The corners in `street/screens.ts` are the map's of 2026-12-16.

## Choices

- Which roads the model takes over from the map is `isOverhead` in `packages/newyork/src/fronts/tokyo-overhead.ts`: every motorway beside the course.
- Between Aoyama and Shibuya the real expressway dives into a cutting; here it stays above, or its decks would end in the air.
- Four of five buildings have no height in the map: along the avenues `dress` gives them 17 to 42 m.
- Words on signs are trades and common words, no names. The screens show the pictures of Hudson's Times Square with a line in Japanese.
- The tower's feet stand on 76 m instead of 84, so that none reaches the course.
