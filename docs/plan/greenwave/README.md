# Green Wave: plan

**Goal:** a night race through the real New York: one sprint of about three minutes, one car, five computer rivals, ghosts by link, on
computers and phones. Approved by Adam on 2026-12-26 ("Yes, New York first"). Rooms, more cars, San Francisco and Vienna come later.

Standing wish: "absolutely stunning", "much more realistic". The city is seen from 1 m above the asphalt here, not from an aircraft.

## The game

- **The wave.** The lights along the course switch in waves. A light has a cycle of 24 s, 8 s of it green, and its green begins later the further
  along the course it stands, so that the green travels as fast as a good drive (the ideal line's time by 1.17). Crossing on green charges the boost by a quarter. Crossing on red gives nothing, and
  cross traffic drives over the junction then. Everything follows from the tick: nothing random, nothing sent.
- **A race:** six cars, a countdown of three seconds, places by distance along the course, a finish. Boost, slipstream, drifts that can be caught.
- **Ghost:** a finished race becomes a link that carries the path (place, side and heading four times a second, about 3 kB). Whoever opens it races against that drive. No server.
- **Tone:** pavements are empty and nobody can be run over. No real brands or car makers. No course between or close to the World Trade Center towers.
  "© OpenStreetMap contributors, Overture Maps Foundation" stays visible in the menu, with its link.

## The course

Columbus Circle, Times Square, 42nd Street, Fifth Avenue, Flatiron, Broadway, Canal Street, Manhattan Bridge, finish in Brooklyn: about 10 km.
One-way rules do not count, the streets are closed. `apps/greenwave/tool/course.ts` finds it in the map of `packages/newyork` and writes
`apps/greenwave/data/new-york.json`; heights are the land's, or the deck's on the bridge.

Four more cities since 2026-12-27, each with a course of its own: [cities.md](cities.md). Five more, for a second pull request: [cities-2.md](cities-2.md).

## Pieces

| Piece                                                               | Where                                         |
| ------------------------------------------------------------------- | --------------------------------------------- |
| Car, contacts, courses, places, computer drivers (Formula 1 thread) | `crates/racing`, `packages/racing`            |
| Signals, boost, cross traffic, race rules, replay                   | `crates/greenwave`, `packages/greenwave-wasm` |
| Course tool and its data                                            | `apps/greenwave/tool`, `apps/greenwave/data`  |
| City, landmarks, sky, traffic (Hudson's, by import, not copied)     | `apps/hudson` through its `exports`           |
| What only a driver sees: signals, street things, light              | `apps/greenwave/src/street`                   |
| Car, camera, display, menu, sound, ghost links                      | `apps/greenwave/src/{cars,play,sound}`        |

## See and check it

- Whole races of the computer, with times, greens and put-backs: `cargo run --release -p greenwave --example races [races] [level] [city 0..9]`.
- In the page: `node scripts/play.mjs out/` in `apps/greenwave` (after `pnpm --filter '@vektor/greenwave...' build`) drives a race at six times the speed, makes the
  link and races against the ghost, about 3 min. `node scripts/play.mjs out/ fingers` drives the first 1500 m by two thumbs on the emulated iPhone.
- Stills: `pnpm shot out.png "shot=own&s=1000&speed=40&ticks=40&settle=2&tier=medium&reach=1200"`. The computer drives from metre `s`; `hud` shows
  the display, `camera=cockpit` looks over the bonnet, `shot=at:<metres>` stands on the course. Two to ten minutes each without a graphics card.
- The landing page's pictures: hero `shot=own&ticks=900`, start `shot=own&ticks=290`, square `shot=own&s=1000&speed=40&ticks=40`, bridge
  `shot=own&s=7760&speed=60&ticks=40`, all with `settle=2&tier=medium&reach=1200&hud=0`.
- What the map has in the way of the course is left out by `passages` in the city's `way.ts` (buildings) and `strip` in `packages/newyork/src/bare.ts` (raised roads and rails).
  The physics knows none of it, so tests stay green while a post stands in the road: look at stills with `reach=1200`.
- A new course: `pnpm --filter @vektor/greenwave course [city ...]`, then build the wasm package.
- Tuning: rivals by level and rubber band in `crates/greenwave/src/lib.rs`, the lights' times in `wave.rs`, the car in `STREET`.

## State

Built and tested: course, rules, rivals, street, cars, sound, menu, ghost link, phone controls, page on the site. Level "Fair" takes the
rivals about 205 s. Never measured: a real graphics card, a real phone, how it feels in the hands.
Open: smoke and skid marks (from the shared base), shop signs are blank, rooms, more cars.

## Review focus

- A hidden tab or a slow frame during the countdown: the race waits, it does not start without the player.
- Driving the wrong way, leaving the course, standing on the roof: back on the course within 3 s.
- A ghost from an older version of the course: refused with a message, since its path would lead through a wall.
- Crossing a junction while its light changes: judged by the tick on which the car's nose crosses the line, and the display says the same.
- A phone turned during the race: paused, not lost.

## Learn to play

Eight steps in the city that is open (`apps/greenwave/src/play/learn.ts`), `?learn` opens them. The last one races five rivals at level -1, slower than the menu offers. After a change to the course, cars or rivals: `npx vp test run src/play` in `apps/greenwave`, which plays the lesson in all ten cities.
