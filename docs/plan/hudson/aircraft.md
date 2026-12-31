# aircraft: Kite, Heron, Wasp

`apps/hudson/src/aircraft`: the three machines, their cockpits, the cameras. They fill the middle of nearly every picture, so they carry the realism. Today: boxes. Own designs and names, nothing that is a copy of a maker's model.

## P1: Kite (first)

- Outside: high wing with struts, riveted skin with panel lines and slight waviness, clear coat with chips at the leading edges, oil streaks behind the engine, exhaust, door gaps, lamps, aerials, tyres with grooves, spats. Three liveries. Registration letters invented.
- Moves: ailerons, elevator, rudder and flaps with hinge gaps, wheels that turn and spring, propeller from blades through blur to disc with the right shimmer, lamps by hour, wings that flex a little.
- Pilot inside, seen through real glass.

## P2: cockpit

The best seat. Leather, worn paint, switches with labels; six round instruments, compass and engine gauges that show the true numbers of the sim, lit at night, a small moving map. Yoke and pedals move. Glass: reflections of the panel, fine scratches against the sun, raindrops that crawl
with the airstream, haze. The city's light wanders over the panel in turns. Labels readable at 1080p.

## P3: Heron and Wasp

Heron: floats with water rudders, spray and wet hulls, wake (through `engine-ground`'s map). Wasp: a glass bubble one sees New York through, skids, rotor with blur and flapping, tail boom, downwash that ruffles water and dust. Cockpits to the same standard.

## P4: cameras

Behind (default: calm, weighty, the horizon tells the bank), cockpit with free look and a head that leans into turns, wing, fly-by from a place ahead, tower, free photo camera with time stopped, field of view, focus and hour (for the errands, saves a PNG with
the credit in it). Changing view never makes one lose the horizon. Cameras never enter buildings (`City.top`). `reducedMotion` stills shake and lean.

Limits: 80,000 triangles outside, 60,000 for a cockpit, 6 draws, textures by code. Drawn at 0.3 m from the eye without flicker over a city 20 km deep.

## As built

| Machine | Outside | Cockpit |
| ------- | ------: | ------: |
| Kite    |  74,422 |  59,947 |
| Heron   |  79,557 |  58,291 |
| Wasp    |  50,500 |  57,274 |

Triangles. How the folder works: `apps/hudson/src/aircraft/README.md`.

- Each machine is built when it is first flown: about a second (Kite 0.95 s outside a browser), not the 600 ms wanted. Next to speed up: `Mesher.build` in `packages/shell`.
- Glass and blur discs are the engine's panes (`packages/engine/src/outdoor/panes.ts`), at most 16 in the game.
- No map for wakes: `effects/` lays foam strips on the water, throws spray, mist, dust, leaves and tyre smoke.
- V changes the view, X is the photo mode. In stills `view=cockpit|wing|flyby|tower`, `aircraft=0..2`, `put=x,y,z,heading`.
- More draws than the 6 wanted: one batch per joint and material. The engine culls and draws them in one indirect list; never timed on a real card.
- Open: under-wing reflections are blotchy, tachometer of the Wasp has one needle, mist cannot be tinted (engine). The photo mode's row for hour, sky, zoom and tilt: `apps/hudson/src/play/photo-panel.ts`.
