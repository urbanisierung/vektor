# light: floodlights, sky, weather, lens

New `renderer/floods*`, additions to sky and post; `apps/football/src/light*`. Light makes it a broadcast. Today: evening sun, no night.

- **L1, floodlights**: four masts or lines of lamps under the roof, each some 50 lamps, as few lights with the right shape: even 1,500 lux on the pitch, dimmer in the stands, fall-off on roof and sky. Four soft shadows per player that cross at the feet, sharp near the boots: small maps around what moves on the pitch, not over the stadium. Specular of many lamps on wet grass, ball, hair and sweat. Glare and small star shapes on the lens, haze that lights up in fog and rain. As an engine feature `setFloods`, off by default.
- **L2, hours**: noon with the roof's hard shadow across the pitch, golden hour, blue dusk with lamps warming up, night with the city's glow. The shadow edge must not flicker in motion. Exposure that behaves like a broadcast camera when the ball crosses from sun to shade. Bounce of green light from the pitch onto stands and faces.
- **L3, weather**: rain seen against the lamps and never under roofs, wet surfaces, snow falling, fog that keeps the ball visible, breath in the cold (cue for `motion`).
- **L4, lens**: depth of field for close cameras and replays, motion blur only in replays, gentle grade per hour, no blur on the player's live camera. `show` drives it: give it numbers in `Environment` or a `Lens` in the API, first thing.
- **L5, bench**: `?bench`: a fixed minute (gantry, corner, low replay, full stand; night rain) with a table to copy, as in `apps/hudson/src/bench.ts`. Put a built zip in `/mnt/project-files/football/bench/` and tell the planning thread; it must run on a phone too, from the site.

Limits: 1.9 ms on `high` for floods and shadows, `medium` two shadows, phones one soft shadow and four blobs by formula. End with a cost table.
