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

## As built

- All of it hangs on `Environment.air` (`packages/engine/src/api.ts`): null, and every game draws what it drew (Parkour Tag and Longshadow stills equal pixel for pixel).
  `apps/hudson/src/sky.ts` fills it from `Weather` each frame. Stills of several hours: `shot=harbour@hour=8;sky=fog,midtown@hour=20`; views `clouds`, `canyon`, `low`.
- Sun: maps fitted to the first 26 m and around the camera (`FLIGHT` in `sun.ts`), beyond them `suncity.*`: the city photographed from above, swept along the sun, for the whole land and
  finer around the camera. Its third result is how open the sky is, for canyons. The photograph is drawn in 8 strips, one per frame.
- Clouds: `outdoor/clouds*`, a quarter of the resolution, gathered over frames at half. Where the picture jumps they need about 8 frames to get sharp (stills: `settle=16`). They move with the wind at
  their base; on `low` they are painted on the sky and stand still. Shade: 24.6 km a side, an eighth per frame.
- Trap: the shade may only be written once the clouds' noise is baked (`sky.noise` is undefined until then), else a straight edge lies over the city.
- For walls and roofs: `sun_shadow` holds over kilometres, `day.lying` is lying snow, `day.glow` the city's light at night, already in the sky's light and in `sky_irradiance`.
- Night is balanced by five numbers together: `NIGHT_KEY` (`meter.wgsl`), `CITY_GLOW` (air, clouds), `CITY_SPILL` (walls, roofs) and `STREET_LIGHT` (`daylight.wgsl`), `LAMP_LIGHT` (windows, `city_shade.wgsl`);
  the lamps on the water are `skyline` in `harbour_shade.wgsl`. In stills the exposure carries over between hours of one view: put the hour that matters first.
- Open: milliseconds; exposure in motion. Shafts of light between towers were not looked at by themselves.

| Per tier                                        | low         | medium         | high           | ultra          |
| ----------------------------------------------- | ----------- | -------------- | -------------- | -------------- |
| Sun maps: metres around the camera              | 260, 1200   | 130, 430, 1300 | 130, 430, 1300 | 130, 430, 1300 |
| each drawn anew after frames                    | 4, 40       | 2, 8, 40       | 2, 8, 40       | 2, 8, 40       |
| Sun maps drawn per frame, mean, with the first  | 1.28        | 1.65           | 1.65           | 1.65           |
| Texels a side; written per frame, mean          | 1024; 1.3M  | 1536; 3.9M     | 2048; 6.9M     | 3072; 15.6M    |
| Bytes of the sun maps, without glass            | 6 MB        | 19 MB          | 34 MB          | 75 MB          |
| City's shade: texels a side, bytes of 4 layers  | 1024; 34 MB | 1024; 34 MB    | 1536; 75 MB    | 2048; 134 MB   |
| City from above: 2 pictures, bytes with heights | 1024; 21 MB | 1536; 47 MB    | 2048; 84 MB    | 3072; 189 MB   |
| Shadow taps per pixel, search and filter        | 4           | 11             | 18             | 28             |
| Cloud steps per ray; to the sun; in fog         | painted     | 40; 4; 8       | 64; 5; 12      | 96; 6; 18      |
| Clouds' pictures at 2560 x 1440                 | 0           | 33 MB          | 33 MB          | 33 MB          |
| Rain or snow: drops, 2 triangles each           | 3000        | 8000           | 15,000         | 24,000         |

Draws besides the sun maps: 1 for the clouds, up to 2 for rain and snow. A step in a cloud reads up to 4 textures (shape twice, detail twice), a pixel laid over the picture 9. Ultra takes 430 MB for this alone: smaller
pictures from above are the first thing to give. The figures are counted from the code; milliseconds were never measured, no graphics card here.
