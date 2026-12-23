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
