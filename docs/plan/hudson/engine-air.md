# engine-air: sun, haze, clouds, hours

`renderer/{sun*,sky*}`, `screen/fog*`, new `outdoor/clouds*`; in the game `sky.ts` and `weather.ts`. Longshadow uses the same files and its last session still works there: additions only, off by default.

## A0: `Weather` (first, within the first half hour)

`apps/hudson/src/weather.ts`: hour of the day, day of the year, cloud cover and base, fog over the water, rain, snow, wetness, lying snow, wind at the ground and aloft. Place of the sun and moon over New York from hour and
day. `?hour=17.5&day=280&sky=clear|scattered|overcast|fog|rain|snow` for stills. Merge at once: all others read it.

## A1: shade over kilometres

From 300 m up the whole view needs sun shadows: the long shade of the towers over the avenues is the picture. Maps that reach 350 m now, then 1.2 km and 5 km in coarse ones drawn in turns as long as the sun
stands, beyond them a swept height map of the city like `sunland.ts` for land. Sharp near the aircraft, no crawling edges in flight, no light leaking at the foot of towers. Street canyons get less sky light than roofs: a coarse map of how open
the sky is, from the tiles' heights.

## A2: air

Haze over 30 km that is blue at noon and gold at five, thicker over the city and the water, thinning with height over a kilometre and more; the far shore fades, the towers stand out of ground fog. Shafts of light between towers near the camera.

## A3: clouds to fly through

Real clouds in space at 600 to 2,000 m: marched at reduced resolution and rebuilt over frames, lit through, dark below, silver edges against the sun. They throw their shade on city and water; flying in one, everything goes white and the light changes. Around the
towers' tops on a low day. The sky behind keeps its painted high clouds.

## A4: evening and night

The half hour around sunset is the poster: exposure, colour of the sky opposite the sun, lamps coming on by kind over twenty minutes. Night: a dark sky with orange glow over the city, bloom that stays a glow. Exposure adapts between canyon and sky without pumping. Moon on the river.
Lightning stays out. Rain on the canopy's glass is `aircraft`'s; rain in the air and lying snow's light are yours.

Cost: shadows 1.3 ms, clouds 1.2 ms on `high`; `low` keeps the painted clouds. End with a cost table.
