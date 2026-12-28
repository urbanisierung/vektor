# Green Wave: Chicago, Hong Kong, Rome, Sydney, Vienna

**Goal:** five more cities, asked for by Adam on 2026-12-27 ("add 5 more cities"), in the second pull request after San Francisco, Paris, London and Tokyo. How a city
is made, the rules and what "finished" means: [cities.md](cities.md); all of it holds here. Look at how Tokyo ([tokyo.md](tokyo.md)) and San Francisco did it first.

## The cities

Metres along the course; [x, z] in metres from the city's origin (`packages/cities/places/<city>.json`), as the map has them. Places marked by a model have no mark yet: add them to `landmarks` there.

| City      | Course, number (`races 1 0.5 <number>`) | Must be there                                                                                                                                                          |
| --------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chicago   | 10.0 km, 5, on the right                | The elevated trains over Lake Street and Wabash Avenue (4880 to 7000), steel on posts, one races beneath; the bridge and towers at the river (3650); the lake          |
| Hong Kong | 10.2 km, 6, on the left                 | Neon and signs that reach over the street in invented names, narrow towers with hundreds of windows, tram rails and wires, the harbour with the lit shore opposite     |
| Rome      | 8.3 km, 7, on the right                 | Colosseum lit from inside (6760), St Peter's at the end of the Conciliazione (1950 to 2250), Castel Sant'Angelo, ochre plaster and shutters, umbrella pines, cobbles   |
| Sydney    | 9.6 km, 8, on the left                  | Harbour Bridge, one drives through its arch (8900 to 9640), the Opera House beside it, Anzac Bridge's fans of cables at the start, sandstone, fig trees                |
| Vienna    | 9.1 km, 9, on the right                 | The great wheel at the finish, Opera, Parliament, town hall and Burgtheater along the Ring, stucco fronts with tall windows, tram rails and wires, chestnuts and limes |

### Chicago

Lake Shore Drive with the skyline ahead, Michigan Avenue (2340), the bridge (3650), Wacker Drive along the river (3760), Lake Street (4880), Wabash Avenue (5760), Michigan Avenue
(7140), Balbo Drive (7280), Lake Shore Drive north to the river's mouth. Water tower [215, -800], tower with crossed braces [340, -977], white tower [182, 44] and Gothic one [290, -44] at the
bridge, twin round towers [-149, 222], stepped black tower [-738, 1233], fountain [671, 1577], wheel on the pier [1624, -189], wavy glass tower [796, 300].
The map has the rails of the elevated line as raised rail at the right place, its posts and stations not usable: stations are in `passages`, a model must draw both. Heights 0 are the lake's (`sea: 176`).
Michigan Avenue and Wacker Drive have two storeys: the map draws the lower one at the same height, look for flicker. Yellow lines in the middle of the street, so no `white`.

### Hong Kong

Des Voeux Road, Queensway (360), Hennessy Road (1000), Causeway Bay (2720), King's Road (3620), the flyover (5040), the Island Eastern Corridor on posts over the water (5320 to 6960),
Gloucester Road (7340), Harcourt Road (8960), finish at the waterfront below the wheel. Tower of crossed triangles [-876, 633] and the one with its frame outside [-1092, 544] at the start, tallest
tower of the island [-1112, 0], wheel [-855, -44], tower with the lit mast [381, 555], convention centre with its wings [319, 189], tallest tower of the other shore [-1009, -2043], clock tower [-41, -966].
Half of the houses have no height in the map: `dress` must give them one, along the course 40 to 120 m. The screens of the corridor are in `passages`. Red cabs, two-storey trams and buses without marks.

### Rome

Lungotevere, Ponte Cavour (380), Castel Sant'Angelo (1670), Via della Conciliazione into the square (2250), Borgo Santo Spirito, Ponte Vittorio (2700), Corso Vittorio, Largo Argentina,
Theatre of Marcellus (4880), Bocca della Verità (5220), Circus Maximus (5860), Arch of Constantine (6670), round the Colosseum (6760), Via dei Fori Imperiali, finish at the white monument [257, 155].
Castel [-1135, -788], St Peter's [-2163, -689], courts [-729, -888], round temple [58, 800], Trajan's column [356, 22].
Conciliazione and Fori Imperiali are streets for people on foot in the map: `streets` in `way.ts` leads over them, but the picture has no roadway there yet. The passetto (a wall on arches) is in `passages`: draw
it with an arch over the course. Half of the houses have no height: 15 to 22 m. Nobody on foot, no figures or signs of the church beyond the buildings themselves.

### Sydney

Anzac Bridge (its towers [-2108, 811]), Western Distributor, Druitt Street (1880), town hall (2120), Hyde Park (2260), cathedral [397, 1011], Macquarie Street (3140), Bridge Street (3860),
George Street in the Rocks (4480), Hickson Road under the great bridge (about 5400) and past the wharves, Erskine and York Street, Harbour Bridge (8900). Arch and pylons around [157, -1077], Opera House
[582, -577], tower with the golden top [-9, 933]. Both bridges have their deck in `landmarks` with a width; the map's roads on them are left out, `createDeck` lays the course's, the model the rest.
Pylons are in `passages`. The course crosses under itself at the bridge, 48 m apart. The square of the siege of 2014 (Martin Place) lies at Macquarie Street, about 3500: no cross traffic there.

### Vienna

Linke Wienzeile past the market's stalls, Secession [1016, 278] with its golden dome (3710), Opera [1261, 0] (4020), Burgring with the two museums [720, -89] (4460), Parliament [482, -566]
(4920), town hall [393, -866] and Burgtheater [697, -811] (5200), university (5500), Votive church [497, -1366], Schottenring, tower [1261, -1510], Augartenbrücke (6420), flak tower
[1595, -2510], Taborstraße (7620), Heinestraße (8000), finish before the wheel [3250, -1510]. The cathedral's spire [1565, -611] shows over the roofs. Heights 0 lie at 156 m above the sea (`sea`).
The course keeps away from Schwedenplatz (attack of 2020) on purpose. Red and white trams on the Ring stand still or run beside the course, never on it.

## Who changes what

One thread per city, with its own files only: `packages/cities/places/<city>.json`, `packages/cities/data/<city>/`, `apps/greenwave/data/<city>.json`, `apps/greenwave/src/cities/<city>/`,
`crates/greenwave/courses/<city>.bin`, `packages/newyork/src/fronts/<city>*.ts`, `docs/plan/greenwave/<city>.md`. Base: branch `claude/project-thread-a6zavq`.
Anything shared (`apps/greenwave/src/{street,course,cities/*.ts}`, `apps/hudson`, the engine, `packages/newyork/{tool,src}`) in a small commit of its own; tell the thread "Add five more Green Wave
cities" its hash. That thread merges, races every city whole in the page, looks at memory and opens the pull request.

A thread gives back: its branch and commit, five stills in `/mnt/project-files/greenwave/<city>/`, memory of the dry run, and what stays open.

## Tools

In `/mnt/project-files/greenwave/tools/` (paths inside point to `/home/claude/vektor` and `/tmp`; read before running):

- `makecity.sh <city> nolevel`: the map again, after `fetch.py` into `/tmp/map/<city>`. None of the five was made with `level.py`.
- `nm.py <city>`: street names and heights along the course. `pl.sh <city> x0 z0 x1 z1`: a plan of the map with the course. `x.py`: where two streets cross.
- `near.mts`, `bend.mts`, `prof.mts`, `decks.mts`: houses in tight spots, tight bends, a profile, stretches on a deck.
- `still.sh <name> "<query>"`: a still from `/tmp/gw/dist` (a copy of `apps/greenwave/dist`) at tier low, a minute and a half.

## Ready to use

- Trees along the course: `src/street/trees.ts` and `tool/plant.ts <city>`; fronts, models, own lamps and traffic as in `cities/paris/`; motorways overhead as in `cities/tokyo/overhead/`;
  a roadway for decks: `street/deck.ts`.
- Memory on phones, `DRY=1 DPR=2`: at most 160 MB. Tokyo has 152; every chimney and every word of a house costs.

## Traps found so far

- `ground` in `places` was made by hand and rule for Hong Kong, Rome and Sydney, where the height data has roofs in it; it covers the course and about 100 m beside it.
- Moving the first or last waypoint can change the carriageway, and the course then doubles back on itself: run `bend.mts` and the races at all three levels after every change.
- The slowest car of level 0 needs up to 284 s, the tests allow 290 with the countdown: courses must not get longer.

- With simple graphics and on phones the land ahead was drawn one step coarser from 56 m on, and beside a river's cut it rose over the road like a wall. The engine now keeps the finest step
  for 16 samples. Look at stills with `tier=low`, too: `tier=medium` did not show it.
- Rivers of the map reach under the streets beside them, and squares have no street. `Town.dry` lays pavement there along the whole course by itself (`dried` in `packages/newyork/src/ground.ts`).
- A camera exactly over a point of the course (`shot=at:4300`, any multiple of 4) can show a plain patch on a deck. It is not there while driving: use `at:4301`.

## State

2026-12-27: all five are built and merged. Each was raced whole in the page, with the link and a race against its ghost. Notes of each: [chicago.md](chicago.md), [hong-kong.md](hong-kong.md),
[rome.md](rome.md), [sydney.md](sydney.md), [vienna.md](vienna.md).

| City      | Time in the page | Phone memory at the end, at most |
| --------- | ---------------- | -------------------------------- |
| Chicago   | 230.9 s          | 154.3, 164.5                     |
| Hong Kong | 224.0 s          | 144.3, 148.4                     |
| Rome      | 255.3 s          | 150.9, 160.7                     |
| Sydney    | 244.0 s          | 154.0, 164.4                     |
| Vienna    | 232.7 s          | 153.4, 160.6                     |

Until the last fix all stayed under the 160 MB we had set ourselves. The street pages that phones need to keep the paint on the roads cost 5.4 MB more, and four cities now peak 1 to 5 MB above it. We
accepted that instead of taking shapes out of the cities; `play.mjs` fails at 262 MB.

The peak comes when the engine's geometry buffer grows and the old and the new one exist at once. A landmark's `ahead` says how early phones fetch its close shapes: 200 to 300 m are enough for a car.
Never measured: a real graphics card, a real phone, how the courses feel in the hands.
