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
| 9   | Settings without a word of what they do; hour and weather in two tabs                      | A line under those that need one; one tab "Sky" for hour, weather and air                   |
| 10  | The view from behind had no weight                                                         | It lags when the aircraft is pushed up or drops, and trembles in gusts                      |
| 11  | Clouds on `medium` show their grid where the picture has just jumped                       | Open                                                                                        |
| 12  | The keys could not be changed                                                              | Settings, Keys: `bindings.ts`; the lessons still call them by their first names             |
| 13  | Graphics memory (980 MB on `high`), and milliseconds never measured on a real card         | Open                                                                                        |

Also seen, and open: the evening sky has a greenish yellow band at the horizon around 18:00, and the water under it is dark and without glitter. The bridges that were said to be too white are not, at noon from
Brooklyn. By night the water stays nearly black where no lamp is mirrored.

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
