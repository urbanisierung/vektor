# Happy Path: the token in the diagram

A puzzle game in BPMN diagrams (`apps/happypath`). Adam's wish, 2026-12-25: a game around BPMN; 2026-12-30: "The idea was that a bpmn is mapped to a 3d world.
Rework this completely", with somebody whom players can identify with. So the diagram is the ground plan of the world, and the token is a hare who works as a courier.

## From the diagram to the world

| BPMN                | In the world                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| A shape             | an island with paving in the shape's own form, at the shape's own place: 0.125 m a pixel, right is east, down is south               |
| Sequence flow       | a causeway with arches along the drawn line; the end can only be reached forwards                                                    |
| Loose sequence flow | a red rope bridge; on the map its end can be dragged to another island                                                               |
| Event               | a ring to run through, with the event's sign or a clock whose hand goes                                                              |
| Exclusive gateway   | open where the condition holds for what the token carries; the default only when nothing else is open. A gate with lamps on each way |
| Task                | a counter, desk, machine, kitchen: `happy:scene`. Takes and gives things; without what it needs it does nothing                      |
| Pool, message       | posts and ropes in the water; a glass tube with a capsule. The other pool's token walks by itself                                    |
| Subprocess          | a court with a low wall; a timer or an error on its border throws the token out through the air                                      |
| Signal              | heard only by who stands at a catching event in that beat                                                                            |
| Parallel gateway    | two hares: play one, go back in time, play the other beside the recording; the join waits for both                                   |
| End                 | the happy one asks for things; any other is a wrong end, with its own words                                                          |

Time still goes in beats: one flow a beat, counted when the hare gets to its end. Nothing hurries the player. Ink counts changes that are made at the same time, so
putting a line back gives it back. "Happy path" is the fewest beats a case can be closed in (`happy:par`); the solver in the tests proves that number.

## The cases

`src/cases/*.bpmn`, in this order: `letter` (gateway, first redrawing), `dog` (pools, messages), `pension` (the same ink twice), `tape` (timer, an error on
purpose), `house` (split, signal, join). `ministry` is the start: its own diagram, along which the hare runs from case to case. It has no end event.

They are plain BPMN 2.0 with a diagram and open in any modeller. The game's own things are attributes in the namespace `happy`:
on the process `ink`, `par`, `since`, `hint1..3`; on nodes `gives`, `takes`, `needs`, `sends` (things, separated by spaces), `beats` (timer), `good`, `bad` (ends), `loose`,
`scene` (what stands there, `MAKERS` in `src/world/props.ts`); on sequence flows `loose`. Conditions are FEEL, as far as `letter and not(stamp)`. `documentation` is what is told on
arrival, on the process the story.

A new case: draw it, list it in `src/cases/index.ts` and in `ministry.bpmn`, give new things a name and a picture in `src/look/icons.ts` and, if they are no sheet of paper, a shape in
`src/world/things.ts`, and the world an hour in `src/world/sky.ts`. The tests then say whether it can be won, in how many beats, that it cannot be won without redrawing, whether shapes
overlap, and whether every way can be walked.

## How it fits together

- `src/rules/`: `bpmn.ts` reads a file, `play.ts` is one beat and one redrawing as pure functions, `session.ts` undo and the twins' recordings. No picture and
  no clock in there. `step` returns events (walk, gain, snatch, split) for whoever shows them.
- `src/world/`: `plan.ts` is the diagram in metres (places, ways, heights), `walk.ts` where one can go; both pure and tested. `index.ts` builds everything from them and shows a state:
  `ground.ts` lagoon and woods, `build.ts` paving and bridges, `plates.ts` letters on floors and signs, `props.ts`, `things.ts`, `sky.ts`.
- `src/hero/`: everybody is modelled as clay by `sculpt.ts` (distance fields to a mesh), dressed and covered with shells of fur in `body.ts`, bent by `rig.ts`, animated by code in `actor.ts`.
- `src/look/`: `kit.ts` collects shapes by material and moves the few things that move, `materials.ts` with `paint.wgsl` paints the surfaces, `view.ts` is between world and screen.
- `src/play/`: `game.ts` leads through Ministry, case and end; `troupe.ts` turns events into walks, flights and gestures; `eye.ts` camera, `hands.ts` keys, gamepad, thumbs,
  `tell.ts` the voice, `sound.ts` (all generated), `save.ts`. Going to another case ends the engine and starts it anew (`session.move`), so two worlds never need memory at once.

## See it

- `pnpm --filter @vektor/happypath build`, then `... play [out/]`: closes all five cases in the real page by the keys W, A, S, D and by the signs over the places, with wrong ways in between,
  about 90 s each. `FINGERS=1` by thumbs on the emulated phone, `PORTRAIT=1` upright; `ONLY=dog` one case; `PAR=5` all at once. `out/` gets pictures.
- A still, 2 to 5 minutes in software, one at a time: `... shot out.png "case=dog&shot=play&go=f1,f2,f3&along=9&texels=128&settle=5&ticks=90"`. `go` plays flows, `along` puts the hare so many metres
  on its next way, `draw=f4:counter` redraws, `map` looks from above, `x`, `y` hold the stick, `turn`, `far`, `tilt` move the camera. Without `case` the Ministry, `at=tape` at a place of it.
- One place or somebody alone: `case=letter&shot=game&node=stamped&far=3.6&up=1.6&who=hare,fox&run=6`, all of its words in `src/still.ts`.

## The lesson

`src/play/learn.ts`: nine steps in the first case itself, the love letter, to its happy end. Each step says at which moment of the case it begins; after a skip or a
step back `Game.set` jumps there, otherwise the player goes on from where they are. The map stands further right meanwhile, clear of the card. Enter skips the step
then, so the hare does not run on by Enter. In the page: `FIRST=KeyW node ../../packages/shell/learn.mjs`, then with `phone`.

## Not in it yet

Compensation, collapsed subprocesses inside a case, loading one's own BPMN file, an end for the Ministry itself.
