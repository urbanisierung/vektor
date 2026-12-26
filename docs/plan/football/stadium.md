# stadium: four grounds, sixteen homes

`apps/football/src/stadium`: architecture, boards, goals. Today: steps of concrete.

- **S1, the kit**: stands from a plan (outline, tiers, rake, gangways, mouths, rails, roof) moulded in a worker, with real seats up close and simple ones far away; seat rows hand their `Seats` to `fans` (contract there, first milestone). Lamps under the roof or on masts hand their places to `light`.
- **S2, four grounds**, each to be known by its outline alone:
  - _bowl_: round, two tiers, open to the sky, thin steel ring roof with cables;
  - _tight_: four steep separate stands, brick, corner gaps with floodlight masts, terraced houses or a power station behind;
  - _canopy_: white membrane roof on slender masts that glows at night;
  - _harbour_: one side open to water with cranes, ferries or a lighthouse.
- **S3, sixteen homes**: colours, materials, name in the seats, screens, banners, tunnel, one landmark or skyline of the city behind each (own silhouettes of well-known places, no real stadium).
- **S4, beside the pitch**: LED boards that move, with invented brands from `clubs` (never too bright, never shimmering), benches, tunnel, corner flags in the wind, camera gantries, photographers' places, substitutes' area, big screens that show score and replay stills.
- **S5, goals**: round posts, net as cloth: simulated on the page or GPU, bulges where the ball hits (cue `net`), hangs right, tied behind; mesh drawn as lines without shimmer (`Material.lines` or a cutout with mips).

Weathered, detailed, believable at 2 m where cameras go: concrete with stains, painted steel, seats with wear. Limits: 300,000 triangles in view on `high`, phone 70,000; 25 draws; ready within 2 s in the worker. End with a cost table.

## As built

`ground.ts` plans a ground from the club alone (stands, tiers, mouths, lamps, screens); `mould.ts` turns it into pieces inside `worker.ts`: `stands.ts`, `seats.ts`, `roofs.ts`, `facade/`, `beside.ts`,
`city/<club>.ts`. `kit.ts` names every stuff, `surfaces.wgsl` paints the nine textured ones, `homes.ts` holds colours, materials and the word in the seats. On the page: `goals.ts` with `cloth.ts`,
`flags.ts`, `boards.ts`, `screens.ts`. The engine's part is `addNet` (`outdoor/nets.ts`). `crowd.ts` gives all places to `fans`.

Stills: `shot=round|air|under|gate|rows|boards|bench|net`; `only=stands|city` builds one half; `texels=128` paints coarse surfaces and loads faster. Several views in one run share the loading.

Whole ground and city, smallest to largest of the sixteen, everything built (not only what is in view):

| Tier       | Pieces     | Stands and what stands beside the pitch | City             | Vertices and seats | Moulding, both, on 4 busy cores |
| ---------- | ---------- | --------------------------------------- | ---------------- | ------------------ | ------------------------------- |
| high       | 118 to 134 | 172,000 to 379,000 triangles            | 60,000 to 89,000 | 19 to 34 MB        | 0.5 to 1.7 s                    |
| phone, low | 88 to 106  | 35,000 to 81,000                        | 9,000 to 14,000  | 3.3 to 6.5 MB      | 0.2 to 1.1 s                    |

In view with everything (players, crowd, pitch), at 960x540 on `high` and 874x402 on a phone; more pixels show somewhat more:

| View           | high                                         | phone, Verbena (the largest) |
| -------------- | -------------------------------------------- | ---------------------------- |
| the game's own | 91,000 (Belvedere)                           | 38,000                       |
| `round`        | 77,000 (Bogaz)                               | 54,000                       |
| `air`          | 289,000 (Glafka, 800x450); Verbena goes over | not measured at this size    |

`air` at Verbena showed 325,000 without crowd, city and the outside of today: over the limit of 300,000, in a view that only flights around the ground have.

Draws: 54 at `high` and 45 on phones for the whole game; pieces share lists, so more of them cost no draws. Nets take 6 draws and 20 KB. Low beside the grass the 650,000 triangles in view are mostly blades.
Emulated iPhone 18 Pro, whole game at Verbena: 136 MB, geometry 10 MB of it. **Never measured: a real graphics card, a real phone.**

Open: boxes have no furniture behind their glass; gates are dark inside by day.
