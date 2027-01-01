# Hue and Cry: the police look for a description

`apps/hueandcry`. A port in the shape of a hand, a gang of painters who give things back, and a police that does not know who one is: only what somebody has
seen. After the feeling of the first city games seen from above; what must not be taken from them stands in [README.md](README.md).

## Rules that must hold

- A description never says what the witness could not see. Everything the police learn goes through `seeCar` and `seeWalker` in `sight.ts`: walls, distance, light, rain, the
  angle of a plate. `sight.test.ts` checks whole jobs against a second way of working out walls.
- Officers go by the slip alone (`Slip.fits`). One thing that surely differs, and it is somebody else, whoever is at the wheel. An innocent car that fits is stopped.
- The player can always see why: the slip marks each line that fits, a line grows from an officer who compares, and "Found!" says what fitted.
- What others know, they know by telephone: a witness needs some seconds, and the ring over their head shows how long.
- Nobody is hurt. Walkers always leap aside, scold and remember the coat. No weapons but paint, no stars, no gangsters.
- Being caught costs at most 50 florins and brings one to the back door of the station. A job begins again at once. The finale goes on from there.
- Witnesses can be seen: every walker, sitter and stallkeeper on the screen is one that the rules know (`folk.ts`), and nobody is only scenery.
- Where a ring is drawn, standing anywhere in it is enough. Who waits for a car comes to it or climbs in from there (`fetch.test.ts`: every job with a passenger, from every side).
- Who telephones already, telephones once: the same small misdeed again within 20 s adds little, and under a siren nobody minds how one drives.
- Nobody gets stuck for good: a car wedged in with the pedal down for seconds is carried to the street (`heave`), a job that stands still goes on (`unstick`), and every time a
  job is lost the next try is a little kinder (`World.mercy`, 0 to 5).
- Same seed and same input, same town (`Chance`, no `Math.random` in `src/core`). The errand of the day rests on it.
- No streaks, nothing that runs out, nothing to buy with real money.

## Where things are

| Folder      | What                                                                                                                                |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/` | the town without a picture, 60 steps a second; the table below                                                                      |
| `src/look/` | ground, houses, places, cars, people, lamps, sky, surfaces (`paint.wgsl`); `scene.ts` shows a world                                 |
| `src/play/` | camera (`eye.ts`), hands, display (`hud.ts`), the police's handwriting (`pen.ts`), map, menu, lesson, sound and four radio stations |
| `src/`      | `game.ts` joins everything, `still.ts` pictures without a player, `views.ts` cameras                                                |

| In `src/core/`                     | What                                                                                                                                                                                                            |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tuning.ts`                        | all numbers: vehicles, colours, coats, deeds, how far one sees, how fast a slip fades, prices                                                                                                                   |
| `map.ts`, `city.ts`                | the drawn map (streets, places, hills), and what is built from it; a grid of a metre for walls and roofs; `life()` puts benches, café tables, kiosks, stops, bikes and planters, and `spots`, where people stay |
| `car.ts`, `way.ts`, `traffic.ts`   | driving, ways along lanes, drivers at lights; `tram.ts` three lines on rails                                                                                                                                    |
| `folk.ts`                          | walkers, sixteen with a name who remember, and who stays at a spot                                                                                                                                              |
| `sight.ts`, `slip.ts`, `police.ts` | what can be seen, what is written down, who acts on it: patrol, chase, road blocks, helicopter, inspector                                                                                                       |
| `job.ts`, `story.ts`               | kinds of steps, and the 25 jobs made of them; `side.ts` taxi, milk, ices, bus and the list of the docks                                                                                                         |
| `day.ts`, `keep.ts`, `shop.ts`     | errand of the day, saves (read as a stranger's text), six things to buy                                                                                                                                         |
| `bot.ts`                           | the computer player; it reads the slip and nothing else that a person cannot see                                                                                                                                |

A new job: an entry in the list of its giver in `story.ts`, made of `ride`, `bring`, `lose`, `tail`, `course`, `lead` and the others from `job.ts`; then play it:
`STORY=1`. A new place: a row in `PLACES` in `map.ts`, its look in `places.ts`. A new vehicle: a row in `KINDS`, a shape in `cars.ts`.

## See and play it

```bash
pnpm --filter @vektor/hueandcry test
STORY=1 SEED=4 npx vp test run --silent=false src/core/story.test.ts   # in apps/hueandcry: the whole story by the computer player
TABLE=12 ONLY=mayor,piano npx vp test run --silent=false src/core/story.test.ts   # how many tries each job takes, in 12 towns; all 25 take a quarter of an hour or more
pnpm --filter @vektor/hueandcry build
pnpm --filter @vektor/hueandcry play                  # by keys, then the whole story in the page; SHORT=1 without it, with a folder it takes pictures
FROM=7 TO=13 pnpm --filter @vektor/hueandcry play     # only these jobs, about two minutes a part: 1 7, 7 13, 13 19, 19 25
pnpm --filter @vektor/hueandcry touch out/            # by thumbs on the emulated phone, really drawn; `out/ phone` upright, `out/ desktop`
cd apps/hueandcry && node ../../packages/shell/shot.mjs out.png "shot=play&at=30,-46&car=sports&paint=yellow&hour=21&rain=1&texels=128&hud=0" 960x540
```

`touch` also looks at every card: no button of the shell lies on it, its main button can be reached, and on phones no telephone at the edge lies on a button.

The lesson in the page: `FIRST=KeyS+KeyD node ../../packages/shell/learn.mjs [out/] [phone]`. It has a town of its own; `learn.test.ts` does what it says by the real rules.

Stills: `at=x,z`, `yaw`, `hour`, `rain`, `car`, `paint`, `coat`, `heat=60` for police, `ticks` of the town by itself, `job=piano&play=900` played by the computer, `high`, `lean`,
`seen=2` for witnesses who point, `from=x,y,z&to=x,y,z` beside the player; other cameras by name in `views.ts` (`shot=square`).

## How hard the jobs are

The computer player, each job alone in 12 towns, with all earlier jobs done. Aim: at most about three tries in most towns, and the first one works in at least a third of them.
Ease a job by better information, a better way or more time, not by making the police blind.

| Job                                   | At once | Within three | Most tries | Time  |
| ------------------------------------- | ------- | ------------ | ---------- | ----- |
| A Small Errand (`errand`)             | 11 / 12 | 12 / 12      | 2          | 42 s  |
| The Flat Seven (`piano`)              | 10 / 12 | 11 / 12      | 4          | 84 s  |
| The Parade (`parade`)                 | 9 / 12  | 12 / 12      | 2          | 247 s |
| Opening Night (`opening`)             | 9 / 12  | 12 / 12      | 3          | 140 s |
| High Tide (`tide`)                    | 6 / 12  | 11 / 12      | 4          | 152 s |
| A Question of Time (`hand`)           | 12 / 12 | 12 / 12      | 1          | 152 s |
| Dress Rehearsal (`rehearsal`)         | 12 / 12 | 12 / 12      | 1          | 70 s  |
| Portrait of an Inspector (`portrait`) | 9 / 12  | 12 / 12      | 3          | 128 s |
| Wet Paint (`wet`)                     | 9 / 12  | 12 / 12      | 2          | 92 s  |
| Milk Before Seven (`milk`)            | 10 / 12 | 12 / 12      | 2          | 139 s |
| Round and Round (`round`)             | 5 / 12  | 12 / 12      | 3          | 135 s |
| The Mayor's New Colour (`mayor`)      | 11 / 12 | 12 / 12      | 2          | 205 s |
| Quick Brushes (`quick`)               | 11 / 12 | 12 / 12      | 2          | 129 s |
| Herring Red (`herring`)               | 8 / 12  | 12 / 12      | 3          | 179 s |
| Nobody's Bus (`bus`)                  | 8 / 12  | 12 / 12      | 3          | 180 s |
| Air Mail (`airmail`)                  | 10 / 12 | 12 / 12      | 2          | 93 s  |
| What Did He Look Like? (`look`)       | 10 / 12 | 12 / 12      | 2          | 43 s  |
| Not Followed (`followed`)             | 10 / 12 | 12 / 12      | 2          | 181 s |
| Three Telephones (`phones`)           | 12 / 12 | 12 / 12      | 1          | 77 s  |
| Taxi, Please (`taxi`)                 | 10 / 12 | 12 / 12      | 2          | 117 s |
| Rain Check (`rain`)                   | 9 / 12  | 12 / 12      | 3          | 115 s |
| Vane's Dog (`dog`)                    | 7 / 12  | 12 / 12      | 3          | 156 s |
| Grey Area (`grey`)                    | 11 / 12 | 12 / 12      | 2          | 104 s |
| Night Flight (`night`)                | 10 / 12 | 11 / 12      | 5          | 88 s  |
| Hue and Cry (`finale`)                | 12 / 12 | 12 / 12      | 1          | 517 s |

The finale alone in 24 towns: every time at once, about 500 s. Its time is that of one try; for the others it is the average of the try that worked.

The errand of the day, played from 1 to 24 January 2027: 21 at once, all within three tries. Buses and lorries are not among its cars: the computer player could not bring one through three stops
with the police behind. Everybody has the same errand in the same town; only from the second try on the passers-by are others.
