# Better: what was weak, and what became of it

An audit of everything outside the school and the new ways, ordered by what a player notices most. By reading the code, and by stills in software at 640x360: the harbour at night, dawn, noon, evening and in
fog, Midtown and the bridges. Of the aircraft only the Heron from behind and the Kite's cockpit were looked at again. Not snow, nor any place but New York; nothing was heard, only counted.

| #   | Weak                                                                                       | Now                                                                                         |
| --- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| 1   | No reason to come back: every task is the same each time, and nothing adds up              | Jobs with five levels in every place, a logbook, ranks, awards, a flight of the day         |
| 2   | One is told where a goal is only by "0.7 NM, 047°"                                         | A small sign over it, at the edge of the picture when it is elsewhere                       |
| 3   | The page never heard the sim's own cues: a landing made no sound, whether soft or hard     | Chirp, thump, splash, scrape, a rattle in rough air; the pad shakes; a line says how hard   |
| 4   | The air was a wind and noise; a hill did nothing to it, and beginners got all of the storm | Lift and sink along slopes, columns of warm air, bumps in clouds; one level, light at first |
| 5   | The photo mode could be used only by those who knew its keys                               | A row for hour, sky, zoom and tilt; the flight keeps its own hour and sky                   |
| 6   | Night: all clouds the same brown, a black band at the horizon                              | The city's light in a dome over the horizon and under its own clouds                        |
| 7   | Morning and evening had the clear air of noon                                              | More haze under a low sun, a thin mist on the water at dawn                                 |
| 8   | A gamepad could fly but not change the view nor use the menu                               | X, View, and every button and slider of a dialog                                            |
| 9   | Settings without a word of what they do; hour and weather in two tabs                      | A line under those that need one; one page "Sky" for hour, weather and air                  |
| 10  | The view from behind had no weight                                                         | It lags when the aircraft is pushed up or drops, and trembles in gusts                      |
| 11  | Clouds on `medium` have steps at their edges                                               | Where they stand is a picture of its own, see below                                         |
| 12  | The keys could not be changed                                                              | Settings, Keys: `bindings.ts`; the lessons still call them by their first names             |
| 13  | Graphics memory (980 MB on `high`), and milliseconds never measured on a real card         | Open                                                                                        |

The bridges that were said to be too white are not, at noon from Brooklyn.

## The second round: what one sees

`Air.vista` in the engine (`packages/engine/src/api.ts`) is the one switch for water, horizon, clouds and night. Only Hudson sets it (`createSky(..., true)`): Green Wave drives under the same `sky.ts` without. Without it every shader computes what it did before.

- **Clouds.** They had steps at their edges, a pattern of dots, and ended in a line above the horizon. Three causes, found by marching the same clouds on the CPU, where a guess takes seconds: every cloud was cut off below at one
  height, along which one sees from far away, so that each outline became level lines and steps (they hang at different heights now); a march in strides of 400 m with a dither put an edge anywhere within a stride (wide
  strides through the open now, a sixth of them from where a cloud begins); and the fade at the march's end, 25 to 42 km, was six rows of pixels (from 7 km now). The noise is twice as fine, and the _weather_, the map that
  says where clouds stand, has a picture of its own. The grid after a jump was not the clouds' but the whole picture's: where it is enlarged, most pixels keep what they knew,
  so the picture before shone through for dozens of frames. `src/cuts.ts` tells the lens (`lens.cut`) when place, hour or sky change at once. In that frame the engine bakes the sky whole and the clouds begin their history anew. Small patches in far clouds remain for some dozen frames. Costs: 8.8 MB of 517, about 1.7 times the look-ups of the march, which runs at a quarter of the resolution. Nothing on `phone` and `low`, which have no clouds in space.
- **Horizon.** The sea ended in haze and the sky never had any, so that they met in a line. The sky's pixels now go through the haze that lies before them (`haze_before_sky`), and both take their colour from
  `haze_light`; the far end of the map is gone before one can see it end.
- **Water** (`outdoor/harbour_shade.wgsl`). More light from its depth, most under a low sun; shallows; cat's paws in the wind; the long waves pushed about, so that their picture does not repeat; single lamps that draw
  streaks; by night the city's sky.
- **Who flies by night** is lit by the bright horizon around them (`high_light`), from 90 m up: white paint was darker than the sea.
- **Night.** Windows far away are lit in groups: an office by floors, a home by rooms (`lamps_grouped`). Streets light the feet of their houses (`street_glow`) instead of whole walls, and the brown over all of it is gone.

## The menu

`play/menu.ts`, `menu.css`: a chart table. Its first page, "Fly", has four tickets: Place, Aircraft, Sky, Journeys; then Learn, Tasks, Jobs, Logbook, Settings. "Fly on" is always at the same place.

- A new place gets its card from `PLACES`: its `outline`, or where its `labels` lie. A new way gets a line, a colour and its stages from `ROUTES` (`ways.ts`, on the page "Journeys"). A new award must have a sign in `BADGES` of `drawings.ts`, or it does
  not compile.
- All pictures are SVG drawn by `play/drawings.ts`. Arrow keys go to what lies there (`focus.ts`), Tab and the pad go through everything in turn.
- In the photo mode the gamepad's A saves and B leads back; its cross, the instructor's in flight, does nothing there.
- "Graphics" and "Stop the game" of the page lie at the lower right: the menu's foot and the map's leave that corner free.
- In scripts: `ticket("Place")` in `scripts/play.mjs` opens what a ticket stands for.

The display has four places, each with a dark ground: what is to be done at the upper left with what was just said, signs at the top, instruments at the lower left, hints or a sight at the lower right.
`inOwnKeys(text, keys)` in `play/bindings.ts` puts the player's keys into a text: `{more}`, `{up}`, `{stick}`.

## Jobs, logbook, flight of the day

`apps/hudson/src/play/jobs/`, all of it in the page; the sim knows nothing of it.

- `job.ts`: a job is made from its code alone, `como.mail.1.2.17`: place, kind, aircraft, level 1..5, number. The same code is the same job for everybody (`?job=`). Kinds: mail, guests who dislike
  bumps, photographs, a search on the water, a tight time. Where one can land comes from the tasks (`siteOf`), which the autopilot has proven; sights and water from the place's own lists.
  A new place gets jobs by itself; its landings want a name in `sites.ts`.
- `run.ts`: the rules and marks, without the page. A scare costs 15 points and ends nothing; being late only costs.
- `logbook.ts`: `hudson.logbook` in the browser: hours, landings, points, ranks, awards. Each rank opens the next level. `progress.ts` stays as it was.
- `board.ts`: three offers, the flight of the day (`?daily=2026-12-31`, by the day of UTC), the text to pass on.
- `desk.ts` joins them to sim, sky and camera; `card.ts` shows how it went; `drift.ts` draws what a search looks for.
- In time: `jobs.test.ts` flies eight express jobs of the hardest level for each aircraft and place by simple hands (bank, climb, over every hill) until low over the goal; at least 45 s are left to
  land. The landing itself is proven by the autopilot's tasks at the same places, not within the job.
- No job leads closer than 1150 m to the place that New York keeps quiet: `past` in `job.ts`, tested over some hundred jobs a place.

## The air

`crates/hudson/src/air.rs`: wind that rises before a slope and sinks behind it, columns of warm air on a grid of 1100 m that lean with the wind and end under the clouds, bumps near rough ground and in
clouds. Close to the ground only the level wind is left, or the autopilot is pushed into it. `tests/air.rs` lands it in wind from four sides at Karlsruhe and in the Allgäu; left out there: `land-rhine` against
two of the winds, where the autopilot flies so low over the bank that it touches it. The page says how much of it there is: `Settings.air`, 0 in a lesson, a job's own value in a job. `Pilot.clouds` tells the sim where the clouds are.
