# The city's own buildings

One `Model` per item of the catalogue, pure geometry by code. `models/schools.ts` (`primarySchool`) is the measure for detail and wit; read it, `kit/model.ts`, and the comments in `kit/parts.ts`, `kit/stuffs.ts`, `kit/signs.ts` and `packages/shell/src/shape.ts` before the first model.

## Rules

- Axes: metres, y up, ground is y = 0, origin the middle of the plot, the street is at -z, +x to the right seen from above with the street at the top. Plot: `sizes.ts` times 8 m. Everything that stands stays inside it. Entrance and sign to -z.
- Fill the plot like an architect: house, forecourt, side yard, back yard, trees, fence or hedge. No empty third, no bare box, no plain wall longer than 12 m without pilasters, windows, pipes, doors or a band.
- Levels: `kit.fine` to 140 m (railings, clutter, jokes, figures), `near` to 450 m, `far` beyond, `both` always. The far shape alone must have the same outline and colours: whole volumes, the chimney, the dome. Anything in `both` counts for the far limit, so use it only for things of few triangles. Never leave a level without roof or wall.
- Triangles near (`fine` + `near` + `both`): 6,000 to 20,000, parks and small plots from 2,000. Far: up to 350. Round things: 24 sides near, 8 far.
- Stuffs by name from `kit/stuffs.ts` only, `line*` only for `Shape.line`, `lineLamp*` only for `Shape.lamp`. Fronts with windows are `*Front`, everything else has none. New stuffs, signs or parts: do not add them; build it in your file from what there is and say what was missing.
- Level ground is painted, not modelled: `yard` rings in order, `ground` before all. Kinds: `Area` in `packages/newyork/src/tile.ts`; useful: grass, paved, sand, pitch, tennis, basketball, parking, water, pool, pier, rail, wood, rock, asphalt-like `runway`. Flat things of your own on the ground lie at y >= 0.05, and each layer above another 0.03 higher, or they flicker.
- Real trees: `trees` (places only). `lamps`: at most 4 real lights, where people walk at night. Windows, signs, `glassWarm`, `flood*`, `lamp*` light up by themselves at night.
- `moving`: parts drawn where they stand at rest, moved by a matrix (`turned`, `moved`). No allocation in `move`. Loops from `now.time` + `now.seed`, never jump: things that leave must turn round, or vanish behind something. Each building has at least one.
- Sharp edges and round ones: `lathe`, `grid`, `pipe`, `plate` (arches!) and `arch` are there; use them. Depth makes it real: cornices, reveals, eaves, steps, gutters.
- No brands, no real places. Jokes dry and warm, small, seen only from near.
- Code: short, comments say why, constants for places used twice, helpers of the file below the models. No other files than yours.

## The family

A city that was rich, poor and rich again. **Rich (1890–1910):** red or pale brick and pale stone, arches, steep roofs of tiles, slate and copper. **Poor (1965–1975):** `slabFront`, concrete, sheet metal, a bit of rust, honest. **Rich again (now):** `glassFront`, timber, planted roofs, solar panels. Most buildings are one age with an addition from another. On every one runs a band of `teal` glazed tiles or something else in teal: that says who built it.

## Look at it

`node tool/look.mjs /tmp/x.png <item> [turn] [up] [level] [x,y,z,distance] [time=.. lamps=1 open=1 hour=..]`: two seconds, prints triangles at 0 m, 300 m, 1 km. For every model: turn 30 up 25; turn 210 up 25; from the street (turn 10 up 4); level `far`; a close look at the entrance and at the joke. Look at the picture with Read and mend what a critical architect would see: floating or sunken parts, holes, faces seen from behind (missing walls), z-fighting, wrong scale (a door is 2.1 to 2.8 m, a storey 3.5 to 4, a railing 1.05).
`npx vp test run src/civic -t "<item>"` holds it to plot and budget.

## Briefs

Outline first (must be known from 600 m), then what moves, then the joke.

- **gas-plant** (`power.ts`): two sheet turbine halls (`sheetBlue`, white) with big louvred intakes, two slim steel stacks with red rings and platforms, pipe bridge, transformers behind a fence, pylon portal with lines, brick office of the old gasworks. Moves: fans on the coolers. Smoke: thin steam. Joke: a barbecue beside the gas pipe, with a man guarding it.
- **coal-plant**: brick cathedral of power: tall boiler house with pilasters and arched windows, one hyperbolic cooling tower of concrete (34 m or higher, hollow, steam), one tall brick chimney (`chimney`), coal heap, conveyor bridge on legs, rail wagon. Moves: conveyor buckets or a bulldozer to and fro on the heap. Smoke from the chimney, steam from the tower. Joke: washing on a line, grey on the side to the chimney.
- **solar-field**: rows of tilted panels on trackers (picture `solars`), all turning to `now.sun`, inverter huts, meadow with sheep between the rows, gate and fence. Moves: the trackers. Joke: one sheep on a deckchair in the shade, or with sunglasses.
- **battery-hall**: long low hall with a sawtooth roof, teal door, outside rows of white battery cabinets with fans, transformer. Moves: a bar of lamps that shows the charge, fans. Joke: one enormous AA cell standing at the door like a sculpture.
- **heating-plant**: glass front that shows the boilers and pipes in red and blue inside, three round chimneys with different tops, a heat store: a tall insulated cylinder with spiral stair. Moves: a flywheel or pump behind the glass. Steam. Joke: a cat asleep on the warmest pipe.
- **water-tower** (`water.ts`): brick shaft with arches that widens to a copper-roofed tank of the rich years, gallery, lantern. Moves: weather vane into the wind. Joke: a rubber duck looks out of the top window.
- **pump-station**: small pavilion like a temple to water: arched windows, copper dome, inside a flywheel pump; intake pipes, a basin. Moves: the wheel. Joke: a tap outside with a bucket under it, and an angler at the basin.
- **sewage-works**: four round settling basins with turning bridges, two egg-shaped digesters 22 m high with a bridge between them, oblong basins with bubbles, control house. Moves: bridges. Joke: a deckchair and parasol at a basin, unused.
- **recycling-yard**: open hall with timber roof, bays of coloured heaps (glass, paper, metal), bales, a grab crane, containers, ramp for cars, weighbridge. Moves: crane. Joke: a throne of old armchairs for the warden, a garden gnome colony saved from the skip.
- **landfill**: stepped hill of earth and rubbish with grass on the finished half, haul road up it, bulldozer, compactor, gas flare pipe, fence, gulls. Moves: gulls circling, bulldozer. Joke: a sofa set out on the summit with a floor lamp, for the view.
- **incinerator**: building as a ski slope: the roof falls from 40 m to the ground, green-white piste with skiers, tow lift, glass and aluminium-like façade of stacked boxes, one tall slim stack. Moves: skiers and lift. Steam. Joke: a snowman at the foot, in all weathers.
- **clinic** (`care.ts`): two-storey corner house, `plasterFrontWhite`, rounded glass stair tower, green cross, ramp, ambulance bay. Moves: revolving door or turning cross sign. Joke: skeleton with a coat waits on the bench.
- **hospital**: two slab bed towers from the poor years joined by a new glass hall, helipad on a roof (picture `helipad`) with helicopter, emergency entrance with canopy and ambulances, garden for patients. Moves: helicopter rotor; it lifts now and then. Joke: patient with a drip stand at the no smoking sign.
- **fire-house**: old brick house with two arched red doors, hose tower with a small bell roof. Gates: `gate` + `gates`. Moves: gates, flag. Joke: a ladder to a tree with a cat in it (use a `bush` with trunk), helmet in line.
- **fire-station**: five gates in a long modern hall, red engines seen inside when open, drill tower of concrete with ladders and black window holes, yard. Joke: the barbecue in the yard smokes; an extinguisher stands ready.
- **police-post**: small pavilion with blue lamp, mast with camera, one car. Gate for one car. Moves: camera head sweeps, blue light. Joke: the police bicycle is locked with three locks.
- **police-station**: sturdy stone and brick with corner tower, blue lamps, barred windows at the back, car park with a gate bar, radio mast. Moves: gate, flag, radar. Joke: a knotted bedsheet from a barred window.
- **high-school** (`schools.ts`): slab block of 1970 on columns, three storeys, new timber stair tower, gymnasium with vaulted roof, basketball court, bicycle roof. Moves: a ball that goes into the hoop, hands of a clock five minutes late. Joke: shoes on the lamp's cable, an escape rope of ties.
- **university**: three wings around a green, arcade of arches, clock tower of 38 m with copper spire, library dome, lecture hall in new glass. Moves: clock hands with `now.hour`, frisbee. Joke: the founder's statue wears a traffic cone.
- **library**: a drum of stone with a glass lantern, stacked floors of books visible through tall glazing, reading garden, steps. Moves: a page of a big bronze book turns, or a mobile. Joke: sign `quiet`; a stone lion wears reading glasses.
- **weather-station** (`science.ts`): white radar ball on a lattice tower, louvred box, rain gauge, wind cups, vane, hut. Moves: cups by `now.wind`, vane, balloon on its line. Joke: a frog on a ladder in a glass, umbrella by the door.
- **observatory**: old stone drum with copper dome 16 m wide with a slit and telescope, smaller white dome, terrace, pine trees. Moves: dome turns slowly, slit opens when `now.lamps` > 0. Joke: a small telescope on the terrace points at the neighbour's windows.
- **small-park** (`parks.ts`): pond with ducks, curved paths (paved rings), band of flowers, pavilion, benches. Moves: ducks. Joke: signs `ducks`, `cat` with the cat behind it.
- **playground**: ship of timber with mast, slides, net, swings, sand, roundabout. Moves: swing, roundabout, seesaw. Joke: a grown man in a suit on the slide.
- **square**: paving pattern, round fountain with tiers, market stalls with striped awnings, café tables, monument column, trees in tubs. Moves: water (`splash`), pigeons. Joke: a pigeon sits on the hero's head; the hero looks up.
- **big-park**: lake with an island and an arched bridge, bandstand, glasshouse of iron and glass (`clear`), rose garden, meadow, rowing boats, many trees. Moves: boats, swans. Joke: a hedge cut as a dinosaur that eats another hedge.
- **sports-ground**: running track with pitch inside, small grandstand with timber roof, floodlight masts, tennis court, club house. Moves: runner. Joke: at the finish a tortoise, and a hare asleep.
- **pool**: outdoor 25 m pool with lanes and starting blocks, diving tower, round pool with a mushroom of water, hall with a wave roof, sunbathing lawn with towels. Moves: swimmer. Joke: `no-diving` under the diving tower; one towel reserved with a chain.
- **stadium**: oval bowl with raked stands full of coloured seats and people, roof ring hung from masts, four floodlights, turf with lines, score (`score`), ticket gates. The jewel: up to 22,000 triangles. Moves: a wave through the crowd or flags on the roof, ball. Joke: one fan of the other club in the middle.
- **town-hall** (`town.ts`): rich years at their proudest: symmetrical palace of stone, arcade, balcony, slate mansard, clock tower 42 m with four dials (`dial`) showing `now.hour`, copper cap, flags, steps. Moves: hands. Joke: a mayor's penny-farthing in a bay marked for the mayor.
- **court**: temple front with eight columns, pediment, dome low behind, wide steps, wings. Moves: scales of Justice tilt. Joke: Justice peeps from under the blindfold; a queue with a goat.
- **museum**: old wing of stone with a sawn-off new white cantilever with one huge window, sculpture court. Moves: mobile or turning sculpture. Joke: a dinosaur skeleton looks out of the big window at the visitors; its missing leg bone is with a dog outside.
- **theatre**: curved front with columns, canopy with lamps and `tonight`, fly tower, dome with a gold mask. Moves: chasing lamps, searchlight beam or turning mask. Joke: Yorick's skull at the stage door with a coffee cup.
- **market-hall**: iron and glass hall with a high nave and arched ends, stalls visible inside, delivery carts. Moves: weather cock, scale. Joke: a fish with a monocle on the sign; a cat below looking up.
- **bus-depot** (`ways.ts`): sawtooth sheet hall with four gates, buses in the yard, washing portal with brushes, fuel pumps, office. Gates. Moves: gates, brushes. Joke: three buses come at once at a stop with one waiting person.
- **tram-depot**: brick hall of 1905 with four arched gates and round gables, tracks fan over the yard (`rail` or own rails), overhead lines, a tram, turntable. Gates. Moves: gates, turntable. Joke: a tram with flowerpots in its windows, somebody lives there.
- **railway-station**: head house of stone with a clock and big arched window, behind it a train shed: steel arches with glass 24 m wide along x, two platforms, trains of three cars, signals. Moves: a train that pulls out and comes back, clock. Joke: board `delayed`, a skeleton on the bench waits.
- **harbour**: quay with a basin (`water`) at the back (+z), container ship at the quay, two portal cranes 38 m high in red, stacks of `container`s, warehouse in brick, office, lighthouse at the corner, bollards. Moves: crane trolley and container between ship and stack, lighthouse lamp. Joke: a rubber duck as big as a tug in the basin.

## Traps

- `Shape.walls` closes its top unless `top: false`: it lids bowls and courts.
- A band at the height of the eaves pokes through `pitched` roofs: put it 0.1 m lower.
- There are no openings in walls with windows: set a dark or `glassWarm` box and an arched frame (`plate`) in front of it.
- `models/power-parts.ts`, `care-parts.ts`, `leisure.ts` have more helpers (fans, horizontal drums, ambulance, fire engine, curved paths, ovals, birds, parasols): import from there, do not edit them.
