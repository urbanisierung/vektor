# After Hours: the museum

A museum after closing time that a visitor has alone (`apps/gallery`). Adam's wish, 2026-12-24: a virtual gallery with the engine, "super realistic and
entertaining to walk around". No server, no rules, no hurry; what entertains is the art and a building that answers.

## The building

`src/plan.ts` holds the eight rooms and their openings, north is -z. Everything else (walls, linings, solids, doors for the room culling) follows from it.

| Room             | What it is for                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| Foyer            | limestone, a desk, a wave of copper leaves that breathes, and dances when all details are found |
| Sculpture Hall   | marble under a glass vault, the sun's stripes wander; Washington at the end                     |
| The Long Room    | damask, oak, a laylight; the large landscapes with Moran's canyon                               |
| Cabinet of Light | small works, windows to the garden                                                              |
| The Gold Room    | almost dark: folding screens whose leaf gold answers every step, a mirroring floor, a Buddha    |
| Arctic Night     | Church's northern lights come out of the frame while one stands still in front of it            |
| The Way In       | Bierstadt's valley: a frame one steps through, the painting as a landscape in layers            |
| Endless          | a lattice of lights between mirrors, built as copies                                            |

Day, evening and night (`build/hours.ts`, key N) change the sun, the lamps and what one needs the torch for.

## How it fits together

- `look/kit.ts`: `Kit` collects the boxes of a room per material; every lamp has a duty (`day`, `always`, `glass`, `self`) for the hours. At most 256 lamps.
- `art/`: `catalogue.ts` (texts for card and guide), `frames.ts` (profiles, carved corners), `stream.ts` (small pictures at once, sharp tiles near the
  visitor, given back when others need the room), `scans.ts` (the Smithsonian's 3D scans).
- `play/`: `closer.ts` (E: up to the brush strokes), `guide.ts` (G: the browser's own voice), `hunt.ts` (H: eight details), `sound.ts` (all generated).
- `walk/`: walking, stairs and collision in TypeScript behind the shell's `WalkSim`, 60 steps a second.
- In the engine for this: `Material.relief` (strokes catch the light), `Material.gilding` (leaves of gold), `Beams.veil` (northern lights),
  `EngineOptions.picturePages`, and pictures in a floor's `Mirror`.

## The works

All from Smithsonian Open Access, CC0: Smithsonian American Art Museum, National Museum of Asian Art, National Portrait Gallery. List: `scripts/assets/works.txt`.
`pictures.py` fetches and cuts the paintings, `scans.mjs` the sculptures, `diorama.py` makes the valley's layers, `hunt.py` the details, `index.py` the sizes.
Before adding a work check that its record says CC0.

## See it

`pnpm --filter @vektor/gallery build`, then `... shot out.png "shot=hall"`. Views: `src/views.ts`. `&hour=night`, `&only=gold,hall` builds some rooms only, `&tex=512&small`
is quicker (coarse materials, small pictures), `&wait=8` stands still first, for the northern lights. A room takes minutes without a graphics card.
Give `shot` only views of one room together with `only`: rooms like Endless wake up where the first view stands. Below 960x540 the canvas and its stretcher
swap places in the floor's mirror, an effect of the software renderer.

The whole visit by keys, all rooms, closer look, guide, hunt and hours, in four minutes without drawing: `... play`. Its way is `scripts/way.mjs`; the test
`src/walk/way.test.ts` walks the same in a second.

On phones (tier `phone`): two thumbs walk and look (`play/touch.ts`), buttons do the rest, two fingers go nearer to a work. `... touch [out/]` plays that on the emulated phone
without drawing, about a minute.
