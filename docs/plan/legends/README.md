# Five games after five legends

Asked for by the owner: the most legendary games of the last twenty years, built "in a similar way, no copy". Each of ours keeps what made its
ancestor great, as a feeling, and has an idea at its centre that the ancestor does not have.

| Game         | Folder             | The feeling comes from                                   | The idea that is ours                                                        | Doc              |
| ------------ | ------------------ | -------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------- |
| Tidewright   | `apps/tidewright`  | digging, building, surviving the night (Minecraft)       | six-sided columns; the sea rises every night, and what stays dry is yours    | `tidewright.md`  |
| Knell        | `apps/knell`       | hard, fair duels and places that loop back (Dark Souls)  | bells: every foe strikes to a toll that one hears first                      | `knell.md`       |
| Fair Share   | `apps/fairshare`   | rooms that teach one trick after another (Portal)        | a glove takes size from one thing and gives it to another; the sum stays     | `fairshare.md`   |
| Tub Thumpers | `apps/tubthumpers` | easy to drive, endless to master, a ball (Rocket League) | toy boats in a giant bathtub, water on the walls, waves that everybody makes | `tubthumpers.md` |
| Slowacre     | `apps/slowacre`    | a small farm, neighbours, one more day (Stardew Valley)  | the farm is on a tortoise that walks: places instead of seasons              | `slowacre.md`    |

## No copy

Names, figures, places, texts, shapes, sounds, music, menus and rules are our own. Nobody may take one of ours for a scene of the ancestor. The
ancestor's names, logos, items and signature devices do not appear in the game, its code or its page. No cubes with pixel surfaces, no portals, no
"you died" in red, no cars at a football, no hoe-and-pixel farm. Only this table names the ancestors.

## Rules for all five

- Pattern to follow: Second Hand, `apps/secondhand` and `docs/plan/secondhand.md`: `src/core/` rules without a picture, `src/look/`, `src/play/`, `scene.ts`, `still.ts`, `game.ts`.
  Rules are deterministic (own random numbers with a seed, fixed steps), so that tests and a computer player can play them.
- Everything in `docs/plan/learn.md` (a played lesson, page of keys at `?`, `?learn`) and `docs/plan/starting.md` (progress, stop, never block over 50 ms).
- Keys and mouse, gamepad, touch. Phones get less.
- Progress is kept on the device, read back as if a stranger had written it. No streaks, nothing to buy, nothing that runs out.
- No allocation per frame. All shapes, surfaces and sounds by code: nothing is downloaded, no licence is needed.
- Proof that it can be finished: a test in which a computer player does it by the real rules, and a play-through by keys in the real page.
- Looks are judged from stills, again and again, until they are good. A game that only works is half done.

## Who owns what

Each game's builder: its folder and its doc here. Everything shared (site, hosting, `safari.mjs`, `learn.md`, index, licences, README, changelog, lockfile,
the engine and the shell) is done by one hand at the end. Who needs a change there says so in the report, and works around it until then.
