# Green Wave: plan

**Goal:** a night race through the real New York: one sprint of about three minutes, one car, five computer rivals, ghosts by link, on
computers and phones. Approved by Adam on 2026-12-26 ("Yes, New York first"). Rooms, more cars, San Francisco and Vienna come later.

Standing wish: "absolutely stunning", "much more realistic". The city is seen from 1 m above the asphalt here, not from an aircraft.

## The game

- **The wave.** The lights along the course switch in waves. A light has a cycle of 24 s, 10 s of it green, and its green begins later the further
  along the course it stands, so that the green travels at 45 m/s. Crossing on green charges the boost by a quarter. Crossing on red gives nothing, and
  cross traffic drives over the junction then. Everything follows from the tick: nothing random, nothing sent.
- **A race:** six cars, a countdown of three seconds, places by distance along the course, a finish. Boost, slipstream, drifts that can be caught.
- **Ghost:** a finished race becomes a link that carries the inputs. Whoever opens it races against that drive. No server.
- **Tone:** pavements are empty and nobody can be run over. No real brands or car makers. No course between or close to the World Trade Center towers.
  "© OpenStreetMap contributors, Overture Maps Foundation" stays visible in the menu, with its link.

## The course

Columbus Circle, Times Square, 42nd Street, Fifth Avenue, Flatiron, Broadway, Canal Street, Manhattan Bridge, finish in Brooklyn: about 10 km.
One-way rules do not count, the streets are closed. `apps/greenwave/tool/course.ts` finds it in the map of `packages/newyork` and writes
`apps/greenwave/data/new-york.json`; heights are the land's, or the deck's on the bridge.

## Pieces

| Piece                                                               | Where                                             |
| ------------------------------------------------------------------- | ------------------------------------------------- |
| Car, contacts, courses, places, computer drivers (Formula 1 thread) | `crates/racing`, `packages/racing`                |
| Signals, boost, cross traffic, race rules, replay                   | `crates/greenwave`, `packages/greenwave-wasm`     |
| Course tool and its data                                            | `apps/greenwave/tool`, `apps/greenwave/data`      |
| City, landmarks, sky, traffic (Hudson's, by import, not copied)     | `apps/hudson` through its `exports`               |
| What only a driver sees: signals, street things, light              | `apps/greenwave/src/street`                       |
| Car, camera, display, menu, sound, ghost links                      | `apps/greenwave/src/{car,play,sound}`             |

## Tasks

Each ends with its tests green, a commit, and where something is seen, a still that somebody looked at.

- [ ] **1 Course.** `courseFrom(tiles, land, waypoints): Course`, `Course = { points: {x,y,z,half}[], signals: {s, x, z, turn}[], length }`, points every 4 m.
      Tests: length 9 to 11 km; no step in height above 0.4 m between points; no bend tighter than 9 m radius; no building's outline within `half` of the
      line; signals at least 60 m apart, in order.
- [ ] **2 The street from the driver's seat.** App with a drive along the course (`shot=at:<metres>`). Look at six places, night and wet, then fix what is worst, in order of
      how much of the picture it spoils.
- [ ] **3 Rules** on the shared base: `signal(i, tick) -> Light`, `charge`, `traffic(i, tick) -> Option<Pose>`.
      Tests: the green travels at 45 m/s; a car at a steady 45 m/s from the first green meets only greens; traffic is on a junction only in its red; the same
      inputs give the same bits twice.
- [ ] **4 Playable:** car, camera, five rivals, display, countdown, finish. Test: six computer cars finish, none stands longer than 5 s.
- [ ] **5 Ghost link:** `encodeGhost(Drive): string`, `decodeGhost(string): Drive | null`. Tests: round trip is exact; a three minute drive fits in 8 kB of link;
      a cut, foreign or outdated link gives null and a message, never a crash.
- [ ] **6 Phones:** tier `phone`, touch, limits of `docs/plan/phones/README.md`.
- [ ] **7 Whole:** `pnpm --filter @vektor/greenwave play out/` plays a race in the browser; page on the site; `.github/workflows/greenwave.yml`; pull request.

## Review focus

- A hidden tab or a slow frame during the countdown: the race waits, it does not start without the player.
- Driving the wrong way, leaving the course, standing on the roof: back on the course within 3 s.
- A ghost from an older version of the course: refused with a message, since its inputs would drive into a wall.
- Crossing a junction while its light changes: judged by the tick on which the car's nose crosses the line, and the display says the same.
- A phone turned during the race: paused, not lost.
