# The cockpit and the flying school

Adam's wish (28 December 2026): "a mode to control the machine from inside seeing all the elements, and help to learn flying, from start to landing".

## In the game

- **From inside:** V as before, or for good: "Fly from" in the menu (Aircraft, Settings). Keys 1 ahead, 2 every control (the default), 3 the dials alone.
- **Hands:** point at anything and a card says what it is, what it shows and its key. Press the key, the parking brake (Kite) and the lights;
  drag yoke, throttle and flaps; hold a pedal. New keys: I engine, B parking brake, L lights, N numbers and names of everything.
  On phones: tap key, brake and lights; "More" has Look and Names.
- **Learn** (second tab of the menu): eight lessons in the Kite, two in the Heron, three in the Wasp. One thing at a time; what is needed has a ring;
  hints when something goes wrong; a mistake or a crash repeats only the last part. T: the instructor flies this step, any input takes over again. Enter goes on.
  Frames in the air mark circuit and approach. No wind, by day. Voice of the browser if wanted. What was flown stays in the browser.
- **On your own:** the same place, engine off, nobody helps.

## Files

| File                               | What it does                                                                                            |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `src/school/fields.ts`             | runway, water and lawn per city (`SCHOOLS`, by `?city=`); a new city adds one record                    |
| `src/school/lessons.ts`            | every step: words, marked elements, `done`, `hints`, `fail`, where it starts (`from`), how one flies it |
| `src/school/teacher.ts`            | the course of a lesson without a page                                                                   |
| `src/school/demo.ts`               | the instructor's hands, for "Show me" and for the tests                                                 |
| `src/school/ways.ts`, `gates.ts`   | circuit and approach as points; their frames in the air                                                 |
| `src/school/coach.ts`              | the card                                                                                                |
| `src/aircraft/cockpit/elements.ts` | every element: place, name, text, how it is used                                                        |
| `src/play/cockpit.ts`              | pointer and fingers on them, rings, numbers                                                             |
| `src/aircraft/camera/places.ts`    | the three glances per aircraft                                                                          |
| `crates/hudson/src/command.rs`     | commands 8 to 11: stand on the ground, engine, flaps, settle at a speed after `put`                     |

## Checks

- `npx vp test run src/school` in `apps/hudson` (needs `sim.wasm`): flies every lesson in the real New York as it is told, in seconds; it fails on a crash or a
  second try. `TRACE=1` prints when each step was done. After a change to flight, a field or a lesson.
- `camera.test.ts`: every element is in the picture of glance 2, wide, on a phone sideways and upright.
- In the real page: `node scripts/school.mjs out/ [hands|phone|takeoff|landing|circuit|heron|wasp]` after a build, a minute or two each; `PICTURES=0` is faster,
  `LIVE=1 ... looks` draws everything, for pictures.

## Open

- Never tried by a person: whether the hints come at the right moment, how the mouse feels on the yoke, the browser's voice.
- The lawn of the Wasp has buildings north-east of it: a new field for it needs 100 m free (a landing on a wall ends the flight at once).
