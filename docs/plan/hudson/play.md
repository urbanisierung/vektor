# play: everything around the flight

`apps/hudson/src/{play,sound}` and the page in `apps/landing`. `apps/longshadow/src/play` has menus, settings, key binding, touch and map to start from.

1. **Start** (first): loading picture (a quiet line drawing of the skyline) until the first frame, then one is in the air. Three small hints that go once done. Menu on Escape: aircraft, place, hour, weather, tasks, settings.
2. **Display**: next to nothing: speed, height, heading, distance to a goal, all fading when not needed; off with H. Units knots and feet or km/h and metres. Stall, wind and height warnings as quiet signs. No red flashing.
3. **Map**: the real one, drawn from the tiles: streets, water, parks, names of quarters; own place and course; sights found and not; click to set a goal or to be there. The credit with its link stands here and in the menu.
4. **Sights and tasks**: from `landmarks/list.ts` and `flight`'s tasks: name and two sentences when one comes near, a quiet mark when found; bridge run with times, landings with marks, errands, evening tour. Medals and finds are saved.
5. **Sound**, all made by code: engine by revolutions, load and view (inside muffled, outside full, passing by with Doppler), rotor slap, wind by speed, flaps, wheels, water under floats, stall horn, rain on the canopy; the city below by height: a far hum, sirens
   far away, gulls, ferry horns, a train. Soft evening music of our own for the tour, off by a switch.
6. **Touch and pad**: two thumbs in easy mode, tilt as a choice, pads with rumble. Settings: tier, controls, invert, sensitivity, motion, text size, volumes. Keyboard only works for everything in the menus.
7. **Page** `/hudson/`: `apps/landing/src/lib/game.ts` and a page like Longshadow's: pictures, how to fly, what it needs, the credit. `packages/hosting/_headers`: the city's files may be kept for a day, compressed as they are.

Tone of the README is binding. Tests for logic without a page; a script (`scripts/play.mjs`, see `apps/tag`) that starts, opens each menu, does a sight and a landing on autopilot, and fails on any console error.

- Jobs, logbook, flight of the day, the sign over a goal, the gamepad in menus, keys that can be changed: `better.md`. Played in the page:
  `PART=jobs pnpm --filter @vektor/hudson play out/`.
