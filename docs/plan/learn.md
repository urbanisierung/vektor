# Learn to play: a lesson in every game

Adam's wish, 2026-12-30: "Make sure all games get a tutorial so a user can learn the shortcuts and the gameplay."

## What every game has

1. **"Learn to play"** on the title, right below Play, and in the pause menu where a menu has room. Until `learned(game)` it may stand out.
2. **A lesson that is played**, not read: 5 to 10 steps in the real game, each one thing. The game sees that the player has done it and goes on. First the
   controls, then what the game is about, at least one step that is the game itself (catch somebody, decrypt a terminal, a whole corner). Every
   step can be skipped (Enter, View on a pad, the button), and there is a way back.
3. **All keys on one page**, `?` or F1 in every game, over the running game, which waits meanwhile. Named as the player has set them. On a phone the pause menu opens it.
4. The address `?learn` opens the lesson directly.

Words: short, in the voice of the game, true. A step names the key, then what happens. Say "hold" when a tap is not enough: try it in the rules.

## The shared part: `packages/shell/src/coach.ts`

- `createCoach(root, { game, steps, caps, end, play, leave })`. A step has `title`, `say` (with `{cap}`), `hint` (shown after 12 s), `begin()`, `done(dt)` from 0 to 1 or `true`,
  `not: ["touch"]`. Call `update(dt)` once a frame while the game runs, hide `element` while a menu is open, `destroy()` when the lesson is over.
- A `Cap` says how keys, pad and touch call a thing, and lights up while `down()`. `keyLabels(codes)` turns codes into what is printed on the keys.
- `during(seconds)` counts how long something was held. `learned`, `wantsLesson`, `deviceNow`.
- `createKeysCard(root, { groups, changed, learn })`: make it **before** the game listens for keys, or its Esc reaches the game, too.
- Colours by `--coach-ink`, `--coach-dim`, `--coach-plate`, `--coach-accent`, `--coach-font` on `#hud`. In a game seen from behind, put the card beside the car or runner (`apps/client/index.html`). By touch it is at the top left: nothing the lesson needs may be under it.
- Pattern to follow: Deck 9, `apps/client/src/game/learn.ts` and `learn.test.ts`, its wiring in `index.ts` and `menu.ts`.

## Proof

- A unit test plays the steps through the real rules with the keys that they name: done with them, not done without.
- In the page, after a build, from the app's directory: `FIRST=KeyW node ../../packages/shell/learn.mjs [out/]`, and `... out/ phone`. Without a folder half a minute, with pictures some minutes (software draws them). Look at them: does the card cover something?
- `lint`, `typecheck`, `format:check`, `test` of the package. No whole-repo runs.

## Who does what

One pull request in the end, by "Add tutorials to all games", which also does Deck 9, the page of keys in Floodlight and Hudson (their schools stay) and the site's links.
Everybody works on their own branch from `claude/project-thread-77s6h3`, changes only their own apps, and says there when it is pushed. The shell changes only through that thread.

| Group  | Games                                                       | What is there today, and what the lesson must bring                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------ | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| arcade | Parkour Tag, Drone Heist                                    | A page "How to play". Tag: run, wall-run, wall-kick, mantle, slide, then tag one bot. Heist: two lessons, drone (fly, view, cloak, decrypt one terminal, out by the vent) and security (switch cameras, zoom, laser, EMP, drive a rover, hit a drone)                                                                                                                                                                                                                                          |
| racing | Purple Sector, Green Wave                                   | Purple Sector has five texts to read (`learn.ts`): make them watch the driver (brake point, a clean corner, wings, battery, a counted lap, the pit call). Green Wave has a row of keys: drive, drift, boost, the green wave itself, a short piece of race                                                                                                                                                                                                                                      |
| worlds | Longshadow, Wayleave, CrashLoopBackOff                      | Longshadow and Wayleave teach inside their story ("First street"): find what they never teach, add it, and lead "Learn to play" there. Longshadow: moves, lamp, parasol, hour, map, journal, one fight. CrashLoopBackOff: walk, look, use, phone, handbook, map, a terminal with a first `kubectl`, leaving it. All three: the page of keys                                                                                                                                                    |
| small  | Kettle Run, Keeplight, Happy Path, Rug Railway, After Hours | Kettle Run: run, jump, puff, burst, slam, water, in a small level of its own. Keeplight: fly, rings, a question of each form, what brightness means. Happy Path: walk a flow, a gate, a thing carried, the map, redrawing one line, ink. After Hours: a tour of closer look, guide, hunt, hour, torch, lift. Rug Railway is for children who cannot read: no card, but a ghost hand that shows drawing a line and tapping the train until the child does it; words only in the grown-ups' page |

Plumb joined last, after its own pull request (`apps/plumb/src/play/learn.ts`), then Second Hand (`apps/secondhand/src/play/learn.ts`), then the five of
`docs/plan/legends/`: Tidewright, Knell, Fair Share, Tub Thumpers and Slowacre, and the five of `docs/plan/classics/`: Hue and Cry,
Thaw, Nightcap, Lost Property and Shortcut, each with `src/play/learn.ts`.
