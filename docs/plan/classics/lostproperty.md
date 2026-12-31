# Lost Property: what goes missing has to arrive somewhere

`apps/lostproperty`. The story, the town of Lastly, its people and all lines are our own. A point-and-click comedy: the last station of the line has an
office where everything arrives that anybody has lost, tempers, voices and the thread included. One is the new clerk. No wasm, no server.

## Rules that must hold

- An idiom taken at its word is the logic. What is lost can be carried and given to whoever or whatever has none. Every step is hinted at in the scene before one needs it.
- Nobody dies, nobody gets stuck. A thing that is used up was needed nowhere else. `story.test.ts` looks for dead ends with a search and lets a player that knows nothing try everything.
- A hint is true: it is only given while its step can be done at once with what one has (`Game.hints`). Three takes each: a nudge, a direction, the thing itself. Every step has one.
- The rules go ahead and are saved at once; the picture follows line by line (`play/director.ts`). So a closed page never loses anything, and a skipped line changes nothing.
- Lines are short, dry and warm. Jokes are about words and habits, never about a group. No names, lines or looks from other games, no panel of verbs.
- The lost item of the day is the same for everybody on that date. It is built from its answer, has exactly one, and needs every sentence that is said (`daily.ts`, proved for six years of days in `keep.test.ts`).
- No streaks, nothing that runs out, nothing to buy. Marbles and older cases wait.
- A save is read as a stranger's text (`unpack` in `keep.ts`): only facts, things and places that the story knows come through.

## Where things are

| Folder            | What                                                                                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/core/story/` | everything that is said and can be done, a text file for each scene, with things, hints, notes of the journal and the lines for when nobody thought of anything                             |
| `src/core/`       | `parse.ts` reads it (its head explains the format), `rules.ts` plays it, `search.ts` and `bot.ts` prove it, `places.ts` where things stand, `walk.ts`, `daily.ts`, `people.ts`, `keep.ts` |
| `src/look/`       | `kit.ts` materials, boards and movers, `shapes.ts`, `figures.ts` and `looks.ts` people, `sets/` the seventeen scenes, `stage.ts` light, air, steam                                          |
| `src/play/`       | `play.ts` what a click means, `director.ts`, `hud.ts`, `hands.ts`, `icons.ts`, `counter.ts` the case of the day, `menu.ts`, `sound.ts`, `learn.ts`                                          |
| `src/`            | `scene.ts` people and camera in a scene, `game.ts` joins everything, `still.ts` pictures                                                                                                   |

## More of it

- A line: into the block it belongs to; `---` parts the first time from the second. The first block whose condition holds is played.
- A thing: `thing name: what it is called #tag` in its scene, its place in `places.ts` (x, y, z, radius, where one stands), its look in the scene's set.
- An item: `item` in `things.txt`, its remarks `on person`, `on thing` and for tags, its icon in `icons.ts`. A step that changes something needs a `hint`; the test says which is missing.
- A person: `person` with `at scene "spot"`, a look in `looks.ts`, a habit in `scene.ts`, a voice in `sound.ts`.
- `kit.clear` hides painted boards instead of removing them (the engine keeps a batch with a picture for good), so a set is built the same way each time.
- A customer or a thing for the cases of the days: a row in `people.ts`. That changes which case a date gets.

## See and play it

```bash
pnpm --filter @vektor/lostproperty test
LONG=1 npx vp test run src/core/story.test.ts          # in apps/lostproperty: the search without its limits, minutes
pnpm --filter @vektor/lostproperty build
pnpm --filter @vektor/lostproperty play [out/]         # by keys and clicks: the first day, saves, the end, a case of the day; pictures with a folder
WHOLE=1 pnpm --filter @vektor/lostproperty play        # clicks through the whole story by its hints, minutes; TRACE=1 says each step
pnpm --filter @vektor/lostproperty touch [out/]        # by fingers on the emulated phone, really drawn; `phone` upright, `desktop` by mouse
FIRST=KeyD node ../../packages/shell/learn.mjs         # in apps/lostproperty: the lesson
node ../../packages/shell/shot.mjs out.png "shot=play@1,play@2&texels=64&settle=4&ticks=4&hud=0&v1=scene:bank;me:0,-0.4,2.6&v2=scene:cab;facts:branch" 960x540
```

Stills: a mark for each picture, `v1=` what it shows: `scene`, `facts` (with commas), `me` (x, z, turned), `say` who speaks, `with` whom, `close` 0 to 1, `row` people side by side, `eye` and `at`.
