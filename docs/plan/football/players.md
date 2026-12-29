# players: bodies, faces, kits, the ball

`apps/football/src/squad/body*`, `kit*`, `ball.ts`. They carry the realism in every close picture. Today: a jointed dummy. `apps/longshadow/src/people` shows how bodies, heads and cloth are moulded and what it costs; `packages/people` is its base.

- **P1, one player**: an athlete, not a mannequin: neck, shoulders, forearms with tendons, knees, calves; real proportions; hands. Shirt that hangs and folds, tucked or loose, shorts, socks with shin pads, boots with studs and laces. Skin with pores, sweat late in a match, subsurface warmth in the light. Kit cloth with weave, seams, collar. Bones for shirt and shorts to flutter (agree with `motion`).
- **P2, kits**: patterns, crest, number and name from `Kit` and `Footballer` as one picture per shirt or shared atlases within the budget; readable from the gantry. Keepers' own colours and gloves, captain's band, referee's black.
- **P3, 23 people who differ**: heads from seed: age, build, skin from the whole of Europe and beyond, twelve hair styles and beards with strands, not caps; eyes that look; expressions (effort, joy, anger, pain) by a few face bones or shapes. Nobody resembles a real player. A line-up of 22 in one still is the test.
- **P4, levels**: 25 to 30 thousand triangles in a close-up, 6,000 at 25 m, 1,500 from the gantry, fewer on a phone; moulded in a worker while the menu shows; shapes shared among players where nobody sees it. 25 on the pitch, and simple bodies for coaches, stewards, ball children (`fans` places them).
- **P5, the ball**: own design with panels, seams, scuffs, gloss, wet; orange for snow; spin readable; never lost from the gantry (`show` may ask for a slight lift).

Lab: a page view with one or all players under the evening sun and floodlights without the stadium (`?lab`), for stills in half a minute. Limits: 400,000 triangles, 40 draws, 90 MB on `high`; phone 80,000 / 25 / 30 MB. End with a cost table.

## As built

- **Bodies** come from MakeHuman's CC0 body data: `apps/football/bake/README.md` says how `anatomy.bin` (0.8 MB, fetched by the worker) is made and what the licence is. Bones and rest pose are ours and unchanged. `body/skin.ts` takes arms, hands and legs from it, `body/head.ts` faces; `person.ts` mixes 109 shapes per seed, no real person among them. Shirt, shorts, socks, boots and hair are moulded by code (`kit.ts`, `boots.ts`, `hair.ts`).
- **Paint**: all in `body/paint.wgsl` for `engine.addFigures`: one draw per pass for all, 15 rows of numbers per person (`look.ts`), UV says which piece (`regions.ts`). Kits, crests, names and numbers come from `clubs/`; the referee changes from black to yellow or pink beside a dark team.
- **Close up**: skin differs by region (red nose, ears, cheeks, elbows, knuckles; yellower forehead, greyer jaw), hair and beards thin out into it (`own_line`, `beard_area`), everybody has their own `gaze` and lids (`person.ts`, applied in `express.ts`), pale shirts let a little skin through. Goatee and moustache are paint only: as shells they looked cut out. The hairline sits 6 cm above the brows (`LINE`, `hair_line`): higher, and everybody looks like a mask. Light goes only half as far through skin as at first (`flesh`), or faces glow under floodlights.
- **Levels** by distance through a lens of 60 degrees: finest up to 14 m for ten people (beyond ten, up to 7 m), middle up to 34 m, then the coarse one. Phones have no finest level: the middle one, up to 16 m for ten people, keeps its normals and holds in a close-up. A substitute is moulded while the match goes on.
- **Ball**: `ball.ts`, orange in snow, up to 35 % larger from afar.
- **Stills**: `node lab.mjs /tmp/a.png "people=2,13&view=face,body&settle=2" 960x640` in `apps/football` (half a minute; all parameters in `squad/lab.ts`).
- **Not done**: simple bodies for coaches, stewards and ball children (`fans` has its own); time on a real graphics card was never measured.

|                          | coarse    | middle    | finest               |
| ------------------------ | --------- | --------- | -------------------- |
| Triangles, body and head | 1,360     | 5,600     | 29,300               |
| All 25 in memory         | everybody | everybody | 13 MB; not on phones |

|                                                                                       | high    | phone   |
| ------------------------------------------------------------------------------------- | ------- | ------- |
| Draws of the players and what they hold, all passes                                   | 6 to 10 | 6 to 10 |
| Triangles, at most (ten finest, fifteen middle; on phones ten middle, fifteen coarse) | 377,000 | 76,000  |
| Triangles from the gantry                                                             | 34,000  | 34,000  |
