# play: everything one touches

`apps/football/src/play`, and the game's page in `apps/landing` (`src/pages/football/`, its card on the start page; the rest of the start page belongs to `final`). Today: keys, one gamepad, the score.

- **A1, controls**: keyboard, two gamepads, and touch: a floating stick on the left, four buttons on the right that change with the situation (pass, through, shoot, sprint / switch, tackle, slide, press), a swipe on the goal to shoot with direction and curl, auto sprint and auto switch by choice. Remappable, vibration where there is any. Build on `createPad` of `packages/shell/src/pad.ts` (what it lacks: ask the thread "Make all games playable on phones"), landscape, safe areas, no accidental zoom, full screen, 44 px at least. Agree with `match` (M4).
- **A2, display**: like a television score bug with crests and clock, small and calm: player's name, breath and power under the lead player (in the world, not over the ball), radar, restart hints, cards, scorers, replays marked with R. Nothing overlaps on 667 x 375.
- **A3, menus**: over the live stadium. Quick match in two clicks, choose clubs by crest and city on a map of Europe, kits, stadium, hour, weather, length, difficulty; line-up and tactics with drag and touch, also during the match with substitutions; pause; settings (quality, camera, assistance, sound, colour-blind kits, reduced motion). Works with keys, pad, mouse and touch alike, with visible focus.
- **A4, ways to play**: cup with bracket, league with table, statistics and top scorers, shootout, training with six short drills that teach by doing; saved in the browser. The logic of fixtures and simulated results is `clubs`'.
- **A5, first minute**: the very first match explains itself: three hints at the right moment, no wall of text. English.
- `pnpm --filter @vektor/football play out/`: starts, plays one short match with keys, one by touch at 874 x 402 with `phonePage` of `packages/shell/phone.mjs`, runs through every menu, fails on any console error (as `apps/hudson/scripts/play.mjs`).

Fonts: one display face with character, self-hosted, licence noted; no default look. Text contrast 4.5 to 1.

## The school

"Learn to play" in the menu, 17 lessons (13 by touch, which has fewer buttons): one scene for each thing that a button does. It is drill 7 of the sim.

- `crates/football/src/school.rs` sets the scene, waits until somebody plays, and judges: a try is right only if the button that the lesson teaches did it; `Verdict` says what was wrong. Command 18 goes to a lesson.
- `apps/football/src/play/school/`: `lessons.ts` has all words, keys and the page of controls; `index.ts` the ring on the grass and the card, whose keys light up while they are down; `screens.ts` the menus.
  Texts name the keys as they are set. Passed lessons are kept in `floodlight.school`.
- The camera is always the television one there, so that "up" means up; auto switch and replays are off, passing help is full.
- After a change to passes, shots, tackles or the pad: `cargo test --release -p football --test school` plays every lesson with the buttons that it names.
  In the page, by keys only: `PICTURES=0 ONLY=school pnpm --filter @vektor/football play out/`, about four minutes; `FROM=5 TO=8` plays four of them.
- A new lesson: `Lesson` and its scene in `school.rs`, the same number in `packages/football-wasm`, its words in `COURSES`.
