# The cockpit and the flying school

Adam's wishes: "a mode to control the machine from inside seeing all the elements, and help to learn flying, from start to landing" (28 December 2026), "improve how to learn to fly" (31 December 2026).

## In the game

- **From inside:** V as before, or for good: "Fly from" in the menu (Aircraft, Settings). Keys 1 ahead, 2 every control (the default), 3 the dials alone.
- **Hands:** point at anything and a card says what it is, what it shows and its key. Press the key, the parking brake (Kite) and the lights;
  drag yoke, throttle and flaps; hold a pedal. I engine, B parking brake, L lights, N numbers and names of everything. On phones: tap key, brake and lights; "More" has Look and Names.
- **The first flight:** three minutes, in the air at once, one control at a time, down with the instructor's hand on the rest. A small card offers it to a newcomer after some seconds;
  the flight goes on beside it, and it goes away by itself.
- **Learn** (second tab of the menu): the next lesson, the landing trainer, then the skills of each aircraft as a tree. 15 lessons in the Kite, 4 in the Heron, 6 in the Wasp; the last of each is a
  check flight without help, at whose end stands the licence. What went badly comes back as a refresher of that part alone.
- **Help that fades:** a step begins with controls that the instructor holds (`helps`); the card says which, J takes them. The second failure of a part lends one more, the third shows it, the fifth holds
  all that may be held; two clean steps give one back. Somebody stuck for 80 s gets one, too. T: the instructor flies this step, any input takes over.
- **Seen, not felt** (`aids`): the ring with wings lies where one really goes, brackets where to aim, four lamps beside the runway (from afar larger, beside the aiming point), a windsock, frames on the way, and in the card the wing
  in the air, the wind, or the spot under the helicopter from above. A new mark says for nine seconds what it is. O hides them all.
- **Landing trainer:** distance, wind, help. Enter puts one on final again. After every landing that is judged: the way from the side and from above against the ideal one, where, how firmly, how fast, how
  straight, and the one thing to do better. A landing that the instructor flew is shown, not counted.
- **Wind:** a lesson brings its own through `createAir`'s `lesson`, whatever "Air" in the settings says; help to land somewhere keeps the wind of the flight, and the job.
- **The instructor everywhere:** G (More, Ask on a phone) says the one thing to do now, and offers the nearest runway against the wind, free water or a free lawn. G again: frames and words down to it,
  from wherever one is; nothing is ever flown again there and one is never put anywhere. In a lesson G names what is wrong.
- **Where:** New York, Karlsruhe, Venice (Lido), Costa Brava (Empuriabrava), Barcelona (El Prat), Cinque Terre (Sarzana), Rome (Fiumicino, Circus Maximus), and Lake Como for the Heron alone. The guide works in every place.

## Files, in `apps/hudson/src/school`

| File                             | What it does                                                                                                                              |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `fields.ts`                      | runway, water, lawn and two sights per place (`SCHOOLS`, any of the three may be missing); the nearest runway                             |
| `lesson.ts`                      | what a lesson and a step are made of                                                                                                      |
| `kite.ts`, `heron.ts`, `wasp.ts` | the lessons; `parts.ts` steps and hints that come again; `lessons.ts` the list and the tree                                               |
| `teacher.ts`                     | the course of a lesson without a page: what is said, repeated, held, shown                                                                |
| `helps.ts`, `cabin.ts`           | the instructor's hands on single controls                                                                                                 |
| `demo.ts`                        | how the instructor flies, for "Show me", the helps and the tests                                                                          |
| `words.ts`                       | what the hands do, for keys, mouse, gamepad and fingers: a lesson writes `{pull} a little`; changed keys are named as the player set them |
| `ways.ts`, `gates.ts`            | circuit, approach, steep approach, hover taxi, the way in from anywhere; their frames in the air                                          |
| `aids.ts`, `lamps.ts`            | marks in the picture; lamps, windsock and spot on the ground                                                                              |
| `trainer.ts`, `debrief.ts`       | the landing trainer; the recorded way, its marks, its drawing, its advice                                                                 |
| `guide.ts`                       | "what do I do now?", free water, free lawns, the lesson from here to there                                                                |
| `logbook.ts`, `page.ts`          | what was flown, rough parts, licences (browser storage `hudson.school`); the Learn tab                                                    |
| `coach.ts`, `inset.ts`           | the one card for all of it; wing, wind and spot in it                                                                                     |
| `world.ts`                       | for tests: the sim in a real city, and pupils                                                                                             |

A new place: one record in `SCHOOLS`, its data folder and number in `PLACES` of `world.ts`, then the tests. A new lesson: into its aircraft's file and into `SKILLS`.

## Checks

- `npx vp test run src/school` in `apps/hudson` (needs `sim.wasm`), about two minutes: every lesson in every place as it is told, without a crash, a second try or a fault, and a landing of 65 points or more;
  then each but the checks by three clumsy pupils (late and too much on keys, always too slow, always too high), who listen to the hints and must get through; the first flight by somebody who does only what the card says; the trainer's every
  wind and distance; the guide from eleven places in the air. `ONLY=kite-stall PLACE=venice TRACE=file`: what was
  said when. With `CI` set they are skipped unless `HUDSON` is set, too.
- In the real page, after a build: `node scripts/school.mjs out/ [first|thumbs|hands|phone|lessons|trainer|guide|cards|looks]`, see its first lines. `PICTURES=0` is faster.

## Open

- Never tried by a person: whether the hints come at the right moment, whether the helps let go at the right speed, how the mouse feels on the yoke, the browser's voice.
- The pupils of the tests follow the instructor's flying with faults added; a real beginner makes others.
- A gamepad's words are there, but no lesson was flown with one.
