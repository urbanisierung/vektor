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
- On a phone one large painting is sharp at a time: the one looked at closely, or else the nearest. All pictures share few pages there (`PAGES` in `stream.ts`);
  if they are full, a picture is halved or left out, with a warning in the console. After adding works run `... touch`, which fails on such a warning.
- `play/`: `closer.ts` (E: up to the brush strokes), `guide.ts` (G: the browser's own voice), `hunt.ts` (H: eight details), `sound.ts` (all generated).
- The closer look in the resolution of the museum's files (`public/art/fine`, tiles by `fine.py`): `art/detail.ts` makes only the part in view, as large as the
  screen shows it. On computers it goes into the engine (`setPictureDetails`), lit like the painting. A phone's 3D picture has only some 260 lines, so there
  `play/plate.ts` lays the scan as a plain canvas over every flat work with a `front`; screens, coins and the Quarry keep the engine's.
- `walk/`: walking, stairs and collision in TypeScript behind the shell's `WalkSim`, 60 steps a second.
- In the engine for this: `Material.relief` (strokes catch the light), `Material.gilding` (leaves of gold), `Beams.veil` (northern lights),
  `EngineOptions.picturePages`, and pictures in a floor's `Mirror`.

## The tour

`src/play/learn.ts`: "Learn to play" (or `?learn`), ten steps from the entrance to the man with the cat, whose cat is one of the hunt's details, and on to the lift. After a
skip or a step back the visitor is put before that painting, otherwise they go on from where they are. The same button ends it in the menu, because a locked mouse
cannot press the card's own. `src/play/learn.test.ts` takes the tour with real feet and eyes. In the page: `FIRST=KeyW QUERY=tex=64 node ../../packages/shell/learn.mjs`.

## Elsewhere: five places by lift

Adam's wish, 2026-12-27: about five other new and innovative places for art. A lift in the foyer goes to them (keys 0 to 5, or its list). Only one world exists
at a time: the page gives the engine back and makes a new one during the ride (`Session.move` of the shell), so that a place may use the memory of a phone alone.

| Place                | Idea                                                                                                              |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- |
| The Reef             | sculptures on the sea floor among scanned corals; the light of the waves is the shadow of two wandering sheets    |
| The Ring             | a station in orbit whose floor is the inside of a wheel, 126 m around; spacecraft in true size, the Earth outside |
| Lantern Lake         | prints by Hiroshige and Hokusai as lanterns on water at night; small ones let go and rise                         |
| The Quarry           | paintings 26 m wide thrown on stone, in tiles that take off when the next one comes; a slab of light calls it     |
| The Collector's Desk | the visitor is 2 cm tall: stamps like walls, coins like tables, everything at true scale (`TIMES`), shallow focus |

- `src/places/`: `floors.ts` (the list, code of each place fetched when it is called), `lift.ts` (the same cabin everywhere), `travel.ts` (the ride),
  `world.ts` (the museum or a place behind one interface), `place.ts` (tools: scans, pictures, swarms), then a file for each place.
- A place paints only its own few `surfaces`. A new one: a file with a `Recipe`, a line in `floors.ts`, views in `views.ts`, a bed in `play/sound.ts`.
- The Ring is built and walked as a straight corridor that begins again after 126 m (`WalkSim.loop`). `kit.shape` bends every mesh and lamp on its way to the
  engine, `bend` the camera (`Camera.up`). What must stay stiff, like the X-1, is placed as a whole (`stiff`).
- The Quarry: every painting has a tile for every spot, all but one have the size 0. Stone and paintings are 30 cm apart, or they flicker in the mirror.
- `src/places/places.test.ts` builds each place without a graphics card and walks from the lift to every work.
- The Earth is painted by `scripts/assets/earth.py` from Natural Earth's coastlines (public domain); its clouds are invented.

## The works

All from Smithsonian Open Access, CC0: Smithsonian American Art Museum, National Museum of Asian Art, National Portrait Gallery and,
for the places, five more of its museums. List: `scripts/assets/works.txt`.
`pictures.py` fetches and cuts the paintings, `scans.mjs` the sculptures, `diorama.py` makes the valley's layers, `hunt.py` the details, `index.py` the sizes. `fine.py` cuts the finest tiles from the same originals.
Before adding a work check that its record says CC0.

## See it

`pnpm --filter @vektor/gallery build`, then `... shot out.png "shot=hall"`. Views: `src/views.ts`. `&hour=night`, `&only=gold,hall` builds some rooms only, `&tex=512&small`
is quicker (coarse materials, small pictures), `&wait=8` stands still first, for the northern lights. A room takes minutes without a graphics card.
Give `shot` only views of one room together with `only`: rooms like Endless wake up where the first view stands. Below 960x540 the canvas and its stretcher
swap places in the floor's mirror, an effect of the software renderer.

The places: `"place=ring&shot=ring,earth"`, one place at a time.

The whole visit by keys, all rooms, closer look, guide, hunt, hours and the ride to each place, without drawing: `... play`. Its way is `scripts/way.mjs`; the test
`src/walk/way.test.ts` walks the same in a second.

On phones (tier `phone`): two thumbs walk and look (`play/touch.ts`), buttons do the rest, two fingers go nearer to a work. `... touch [out/]` plays that on the emulated phone
without drawing, about a minute.
