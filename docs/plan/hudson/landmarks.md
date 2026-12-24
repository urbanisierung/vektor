# landmarks: what everybody knows

Models by code in `apps/hudson/src/landmarks/<name>.ts`, with levels of detail, real sizes and places; and the map data itself. The map has detailed parts for many towers already: look before you build, and
only replace what looks wrong from an aircraft.

## M1: the map

You alone make `packages/newyork/data` anew. Others ask you for sections. First: check the tallest 200 buildings against the real skyline of today by web search: planned ones out (`NOT_BUILT`), missing ones in, wrong heights right; bridges'
decks and roads on them at their height; mean heights where New Jersey has none. A mark per building that has its own model, so that the block leaves it out in the picture (`engine-city`) while the sim keeps it, or gets better boxes (`flight`). Smaller
files if it costs nothing.

## M2: first ten

Statue of Liberty with its star fort (the first thing one sees), Empire State Building (setbacks, mast, floodlit crown by night), Chrysler Building (arches, triangles of light, eagles), One World Trade Center (eight triangles, mast) with the memorial's two pools,
Brooklyn Bridge (stone towers, web of cables, wooden walk), Manhattan Bridge, Williamsburg Bridge, Flatiron Building, Rockefeller Center, the Edge and Vessel at Hudson Yards.

## M3: the next

George Washington, Verrazzano, Queensboro, Hell Gate, Triborough and Bayonne Bridges; Times Square (screens with moving invented adverts, no brands, that light the canyon at night); Grand Central, the Met, Guggenheim, American Museum of Natural History, St. Patrick's; Madison Square Garden, both ball
parks and the tennis stadium in Flushing with the Unisphere; the billionaires' towers on 57th Street; UN headquarters; Roosevelt Island tram; Ellis and Governors Island; the Intrepid as a museum ship; Coney Island's wheel and wooden coaster; gas tanks, cranes of Port Newark,
the Domino refinery; hangars, tower and terminals of the airports; Central Park's castle, bridges and lake.

Each: under 60,000 triangles near, 2,000 far, shared materials, lights by night. Bridges give the sim boxes and gaps to fly under (agree on the format with `flight`: `landmarks.bin`, boxes with rotation), true to the picture within a metre.

`landmarks/list.ts` names each sight with place, height, best view and two true sentences for `play` (checked by web search, with sources in a comment). A lab page like the other games' shows one model at a time.

## As built

How to make or change a model, see it alone and make `landmarks.bin`: `apps/hudson/src/landmarks/README.md`. The tests keep every model under 60,000 triangles near and 2,000 far.

Known gaps: the memorial's falls are about 1 m deep, not 9, because the ground cannot have holes; the fronts around Times Square are not lit by its screens; the wings of the
arch at the Manhattan Bridge are short, or they would stand on streets; the Kosciuszko Bridge's towers and the Newark Bay Bridge's arch are from memory; LaGuardia and Newark
have only a cab on the map's plain tower; 420 Marin Boulevard in Jersey City is missing. Several models use more than ten materials.
From far off the ground is coarse and may rise some metres over flat models near hills: lay their floors higher (Yankee Stadium does).
