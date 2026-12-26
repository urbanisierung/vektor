# Happy Path: the token in the diagram

A puzzle game in BPMN diagrams (`apps/happypath`). Adam's wish, 2026-12-25: a game around BPMN that can later be played with the 3D engine; approved was
the concept "you are the token, in the Ministry of Loose Ends". Step 1, this one, is flat and made for the phone, to prove that the puzzles are fun.
Step 2 is the Ministry in Vektor, from the same files.

## Rules

Time goes in beats: one flow a beat. The player taps where the token goes; nothing hurries them.

| Symbol                       | In the game                                                                                                                                   |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Exclusive gateway            | open where the condition holds for what the token carries; the default only when nothing else is open                                         |
| Task                         | takes and gives things; without what it needs it does nothing                                                                                 |
| Message                      | carries things into another pool, whose tokens walk by themselves; flows never cross                                                          |
| Signal                       | heard only by who stands at a catching event in that beat                                                                                     |
| Timer, error at the boundary | after so many beats, or at an error end, the token is thrown out of the subprocess and goes on from there                                     |
| Parallel gateway             | two tokens: play one, go back in time, play the other beside the recording; the join waits for both                                           |
| End                          | the happy one asks for things; any other is a wrong end, with its own words                                                                   |
| Redraw                       | the drawing's side: lines and gateways marked loose can be changed. Ink counts changes at the same time, so putting a line back gives it back |

"Happy path" is the fewest beats a case can be closed in (`happy:par`); the solver in the tests proves that number.

## The cases

`src/cases/*.bpmn`, in this order: `letter` (gateway, first redrawing), `dog` (pools, messages), `pension` (the same ink twice), `tape` (timer, an error on
purpose), `house` (split, signal, join). `ministry` is the menu: a process without an end event, which is where the story of step 2 begins.

They are plain BPMN 2.0 with a diagram and open in any modeller. The game's own things are attributes in the namespace `happy`:
on the process `ink`, `par`, `since`, `hint1..3`; on nodes `gives`, `takes`, `needs`, `sends` (things, separated by spaces), `beats` (timer), `good`, `bad` (ends), `loose`;
on sequence flows `loose`. Conditions are FEEL, as far as `letter and not(stamp)`. `documentation` is what is told on arrival, on the process the story.

A new case: draw it, at most 560 by 850 so that it fits a phone, list it in `src/cases/index.ts` and in `ministry.bpmn`, give new things a name and a
picture in `src/look/icons.ts`. The tests then say whether it can be won, in how many beats, that it cannot be won without redrawing, and whether shapes overlap.

## How it fits together

- `src/rules/`: `bpmn.ts` reads a file, `play.ts` is one beat and one redrawing as pure functions, `session.ts` undo and the twins' recordings. No picture and
  no clock in there: the 3D game takes this folder and `src/cases/` as they are. `step` returns events (walk, gain, snatch, split) for whoever shows them.
- `src/look/`: the canvas (2D, no WebGPU). `palette.ts` has both sides, `draw.ts` draws a case, `stage.ts` camera, motion, sparks.
- `src/play/`: page, fingers and keys, voice, sound (all generated), what is kept in the browser.

## See it

`pnpm --filter @vektor/happypath build`, then `... play [out/]`: closes all five cases by taps and drags on the emulated phone, with wrong ways in between, in
half a minute; `COMPUTER=1` in a large window, `ONLY=dog` one of them. `out/` gets pictures.

## Not in it yet

Compensation, collapsed subprocesses inside a case, loading one's own BPMN file, a gamepad.
