# Project notes

Vektor: a raw-WebGPU engine (`packages/engine`) and the game Deck 9 (`apps/client`) over a
deterministic Rust sim (`crates/sim`). Plan, contracts and file ownership: `docs/plan/README.md`.
Two more games, Parkour Tag (`tag`) and Drone Heist (`heist`), share `crates/{solid,netplay}` and
`packages/shell`: `docs/plan/arcade/README.md`. After a change to a game's crate build its `-wasm` package.

- Setup in a new session: `bash scripts/setup.sh` (nextest compiles for minutes; run it in the
  background, `cargo test -p sim` works meanwhile).
- See your work: `pnpm --filter @vektor/client build`, then `... shot out.png "shot=hall"`. Views are
  in `apps/client/src/shot.ts`. Software rendering takes seconds per frame: keep the size at
  960x540 or below, and never judge speed by it. The Chromium flags in `shot.mjs` matter.
- Play a whole online match in headless browsers: `cargo build --release -p server`, then
  `pnpm --filter @vektor/client play out/`. A page that really draws runs at about 1 fps in software, so
  the script skips drawing except for its pictures.
- Speed test: `apps/longshadow` with `?bench` (real GPU, 40 s, report to copy); `... bench out.png` checks headless that it runs, `src/bench.ts`.
- The engine is the npm package `vektorama` (`packages/engine`, not published yet: `RELEASING.md` there), in here under the alias `@vektor/engine`: a new package
  takes `"@vektor/engine": "workspace:vektorama@*"`. It has users outside: what `src/api.ts` and the five entry points export is a contract, its guides are
  `README.md`, `AGENTS.md` and `docs/`, also shown on the site. After a change there `pnpm --filter vektorama try` (`PICTURES=0`: 10 s; whole: some minutes) packs it and runs every example.
- Pipelines: `gpu/pipelines.ts` has them all compiled side by side, `engine.ready()` waits for them before the first frame. One made with
  `layout: "auto"` halts the page instead (`gpu/steps.ts` for compute). What a feature makes only when it first draws goes into its `warm`, too.
  A game's `update` is called while that lasts, `dt` 0; a loading picture goes when `GameFrame.drawn` is true.
- No game may block the computer, and all show progress and a stop from the first moment (Adam's rule): `docs/plan/starting.md`. While a game builds its scene, `await inTurn(() => createX())` or
  `await breathe()` (`@vektor/shell`) stands between any two parts that take over 50 ms; a canvas that becomes a picture while loading needs `willReadFrequently`.
- Physics beside the engine, for things that fall, stack, hang and are pushed: `packages/physics` (Rapier, `crates/physics`), guide and limits in its `README.md`. The games' own
  tuned movement stays as it is. In CI its tests run in `rules.yml`. The game that uses it ships `LICENSES.txt`.
- The engine never imports the game or the sim. WGSL files are loaded with `?raw` and get
  `common.wgsl` prepended.
- No allocation per frame in TypeScript; none per tick in Rust.
- TS packages export source, so Vite hot-reloads across packages. Only `sim-wasm` has a build.
- `glam` runs with `libm` and `scalar-math` so server and browser compute the same bits.
- `sim-wasm` is a plain `cargo build` with C exports: no wasm-bindgen, no wasm-pack.
- The template's sample package `packages/shared` was removed on purpose; `splice check` reports it.
- Format with `vp fmt` inside a package, not at the root: at the root it rewrites template files.
- Computer drivers: `crates/sim/src/bot.rs` (what to do) and `nav.rs` (ways through the garage). After a
  tuning change play whole matches: `cargo run --release -p sim --example bots [skill] [cars] [matches]`.
- Modes: rules and tuning in `crates/sim/src/mode.rs`, texts in `apps/client/src/game/modes.ts`. A server room
  plays one mode, `/ws?mode=king`. Balance: `cargo run --release -p sim --example bots 1 6 12 2` (skill, cars,
  matches, mode). Still: `shot=chase&mode=2&opponents=5&ticks=3060`. Whole match: `play out/ 2 escape`.
- Parkour Tag (`crates/tag`): `level.rs`, `movement.rs` (all tuning at the top), `rules.rs`, `bot.rs`, `nav.rs`. After a
  change to the level or the movement run `cargo run --release -p tag --example nav`: it runs every way between the
  places in `nav.rs` and writes `nav_links.rs`. Balance: `... --example bots [mode] [runners] [matches] [skill, 9 mixed]`.
- Parkour Tag on screen (`apps/tag`): `look/sheets.ts` lays panels of concrete over the level's boxes, `look/paint.wgsl` paints them,
  `look/courtyard.ts` adds glass, beams, windows, ivy, lamps; `runners/` animates by code; `feel/`, `game/`. Views in `views.ts`;
  `shot=runner&wall&y=1&yaw=90&ticks=5&settle=5` or `shot=own&wall&...` put the player on a wall. Match: `pnpm --filter @vektor/tag play out/`.
- Drone Heist on screen (`apps/heist`): `art/` builds museum and machines, `play/` cameras, controls, display, menu, sound. How to take
  stills and play online rounds: end of `docs/plan/arcade/heist-game.md`.
- Longshadow (`crates/longshadow`, `apps/longshadow`), an open world for one player: plan `docs/plan/longshadow/README.md`, story and rules
  `story.md` beside it. The valley from above in a second: `cargo run --release -p longshadow --example map /tmp/v.ppm [hour]`.
  Stills: `shot=valley@1,valley@4&texels=64` (view at an hour; coarse surfaces load four times faster). Light against rule: `check=shade`, end of `engine-light.md`.
- Longshadow played whole, by keys only: routes in `apps/longshadow/src/whole/` (`routes.ts`: four games into the evening; `west.ts`, `east.ts`).
  After a change to places, foes, hero or talks: `LONG=1 npx vp test run src/whole` in `apps/longshadow` (2 min; `TRACE=120` prints fights). In the
  real page with a reload after every part: `PLAY_UNPAINTED=1 pnpm --filter @vektor/longshadow play out/ short`; with pictures: `PLAY_TEXELS=64` instead.
  In CI the tests of `apps/longshadow` and `crates/longshadow` run in `.github/workflows/longshadow.yml`, all four games included, not in `ci.yml`: with `CI` set they are skipped unless `LONGSHADOW` is set, too.
- `ci.yml` is template-owned, but its limit is raised here from 10 to 20 minutes: keep that after `splice update`. Slow tests get workflows of their own. The Rust tests of `sim`, `tag` and `heist` and the
  soak tests of all `*-wasm` packages run in `.github/workflows/rules.yml`: with `CI` set they are skipped unless `RULES` is set, too. A new game does the same.
- CrashLoopBackOff (`apps/crashloop`): plan and briefs `docs/plan/crashloop/README.md`. The original kubectl as Wasm (`packages/kubectl`, needs Go) against
  a simulated cluster (`packages/cluster`), content in `packages/incidents`. One incident: `ONLY=<id> pnpm --filter @vektor/incidents test`. In the
  real page: `pnpm --filter @vektor/crashloop play out/`, with `PICTURES=0` in about two minutes instead of over ten.
  In CI the tests of `cluster`, the played incidents and the arena's 85 drills run in `.github/workflows/crashloop.yml`, not in `ci.yml`: with `CI` set they are skipped unless `INCIDENTS` is set, too.
  Incidents 1 and 2 by fingers only on the emulated phone: `PICTURES=0 pnpm --filter @vektor/crashloop phone out/ first-day portrait` or `friday-deploy`
  (over ten minutes each; `FROM=5` begins at problem 5).
  Outside the game a command goes by the cluster's clock (`packages/incidents/src/simulated.ts`): computing takes no time, so every run ends the same,
  and each incident is played twice to prove it. Whatever a program waits for that only the computer needs (loading, unpacking) goes through `computing`
  in `packages/cluster/src/shell/pause.ts`, or a slow computer lets seconds pass.
- The on-call arena (`packages/arena`): the 85 problems as a benchmark for agents, four tools over MCP, a judge. Rules and commands: `packages/arena/README.md`. A new or
  changed problem must be solvable there on its own: `ONLY=<incident id> INCIDENTS=1 npx vp test run src/all.test.ts` in `packages/arena`. The judge looks at a moment that
  the player chooses, so a goal that holds only for a while needs a lasting one in `src/goals.ts`. Next: a paid pilot with a few models, not started, needs the owner's go.
- Games on phones (tier `phone`, touch kit, emulated phone): `docs/plan/phones/README.md`. A still as a phone: `node ../../packages/shell/phone.mjs out.png "shot=..."` from the app.
  `DRY=1 DPR=2 TOP=20` before it measures GPU memory by label without drawing, in seconds. Rules for games on phones: end of `docs/plan/phones/engine.md`.
  Chromium proves nothing about iPhones: `.github/workflows/safari.yml` runs all games in WebKit on a Mac (`packages/shell/safari.mjs`) and fails on a refused shader or a black picture.
- Hudson, the New York flight simulator (`hudson`): plan and commands in `docs/plan/hudson/README.md`, the city's data and its licence in `packages/newyork/README.md`.
  Second city `?city=karlsruhe`: `docs/plan/hudson/karlsruhe.md`; the way over the Alps to Venice, three more places: `docs/plan/hudson/venice.md`; to Barcelona and Rome, six more: `docs/plan/hudson/barcelona-rome.md`; to the Riviera, three more: `docs/plan/hudson/riviera.md`; down the Rhine to Amsterdam, three more: `docs/plan/hudson/rhine.md`; west to Mont-Saint-Michel, three more: `docs/plan/hudson/mont-saint-michel.md`; what a place is to the page: `apps/hudson/src/places/`.
  Long flights in the page, faster than time: `pnpm --filter @vektor/hudson fly tasks|late|hour`. After a change to flight, tasks or
  the map also `cargo test --release -p hudson`: it flies every task, and the bridge run in 32 winds.
  A flight by fingers only on the emulated phone, about 2 min: `pnpm --filter @vektor/hudson touch [out/]` (`scripts/touch.mjs`).
  Its cockpit mode and flying school: `docs/plan/hudson/school.md`; after a change to flight or lessons `npx vp test run src/school` in `apps/hudson`.
  In CI these tests run in `.github/workflows/hudson.yml`, not in `ci.yml`: with `CI` set they are skipped unless `HUDSON` is set, too.
- Floodlight, the football game (`football`): plan and commands in `docs/plan/football/README.md`. Whole matches of the computer against itself:
  `cargo run --release -p football --example matches 20 6 1`. In CI its tests run in `.github/workflows/football.yml`, not in `ci.yml`: with `CI` set they are skipped unless `FOOTBALL` is set, too.
  The players' skin is baked from MakeHuman's CC0 data (`apps/football/bake/README.md`); people alone, in half a minute: `node lab.mjs out.png "people=2,13&view=face"`.
  Its school, 17 lessons for the controls: end of `docs/plan/football/play.md`; after a change to kicks, tackles or the pad `cargo test --release -p football --test school`.
  How they move, in strips of 12 frames within a second: `node strip.mjs out.png "shoot&from=90"` in `apps/football`; the rest at the end of `docs/plan/football/motion.md`.
- Wayleave, the city builder (`crates/wayleave`, `packages/wayleave-wasm`, `apps/wayleave`): plan, commands and contracts in `docs/plan/wayleave/README.md`. Every command has a preview through the same code
  (`City::plan`). In CI its tests run in `.github/workflows/wayleave.yml`, not in `ci.yml`: with `CI` set they are skipped unless `WAYLEAVE` is set, too.
- After Hours, the museum (`apps/gallery`): how it is built and how to see it `docs/plan/gallery.md`. No wasm, no server. A new work: add it to
  `scripts/assets/works.txt`, only with a CC0 record. The five places that its lift goes to: `src/places/`, stills with `place=reef&shot=reef`.
- Rug Railway, the toy railway for young children (`apps/rugrailway`): rules, folders, stills and how to play it in a browser: `docs/plan/rugrailway.md`. No server; its blocks fall by `packages/physics`.
- Happy Path, the BPMN puzzle game (`apps/happypath`): rules, file format, how to add a case and how to play it in a browser: `docs/plan/happypath.md`. It builds a 3D world from the diagram. No wasm, no server.
- Private rooms by link in Deck 9, Parkour Tag and Drone Heist: `crates/server/src/party.rs`, `packages/shell/src/party.ts` and
  `party-panel.ts`. Played by two browsers, about 70 s a game: `node packages/shell/rooms.mjs out/ [deck9|tag|heist]` (its first lines say what
  to build). One game at a time: more starve each other in software and lose the connection.
- Purple Sector, the formula game (`formula`), fifteen circuits (`?track=0..14`, one a page; `apps/formula/src/circuits/`): plan, commands, workstreams and contracts in `docs/plan/formula/README.md`, the realistic car (2027) `realism.md` beside it. The car, road and drivers are `crates/racing` and `packages/racing`, shared with a street racing game: no rules
  and no names in them. In CI its tests run in `.github/workflows/formula.yml`, not in `ci.yml`: with `CI` set they are skipped unless `FORMULA` is set, too.
  Played whole by keys or thumbs, about a minute a part: `[THUMBS=1] PICTURES=0 pnpm --filter @vektor/formula play out/ [opening|weekend|season|trial|garage]`.
- Green Wave, the street race through New York (`greenwave`): plan and commands in `docs/plan/greenwave/README.md`. Whole races of the computer:
  `cargo run --release -p greenwave --example races`. In the real page, with link and ghost, about 3 min: `node scripts/play.mjs out/` in
  `apps/greenwave`, `... out/ fingers` by thumbs on the emulated phone. `?city=` or `CITY=`: `new-york`, `san-francisco`, `paris`, `london`, `tokyo`, `chicago`, `hong-kong`, `rome`, `sydney`, `vienna`;
  how to add one: `docs/plan/greenwave/cities.md`, maps in `packages/cities`. In CI its tests run in `.github/workflows/greenwave.yml`: with `CI` set they are skipped unless `GREENWAVE` is set, too.
- Voice in Parkour Tag's private rooms: `crates/server/src/voice.rs`, `packages/shell/src/voice.ts`, `voice-chip.ts`. Two browsers hear each
  other, with a page in Cloudflare's place, about 1 min: `node packages/shell/voice.mjs out/`. Another game: `Kind::has_voice`, the route in
  `app.rs`, `voice` for the room's panel, `createVoiceChip`.
- Keeplight, the learning card game (`apps/keeplight`, no wasm, no server): rules, folders and how to play it in a browser: `docs/plan/keeplight.md`. Trees, grass and ground in
  `packages/plants` are shared with Longshadow: after a change there look at both.
- Kettle Run, the jump-and-run (`apps/kettlerun`, no wasm, no server): rules, folders, how to prove that a level can be finished and how to play it
  in a browser: `docs/plan/kettlerun.md`.
- Plumb, the balance puzzle on a hanging mobile (`apps/plumb`, `packages/physics`, no server): rules, proof that it can be finished, stills and how to play it in a browser: `docs/plan/plumb.md`.
- Second Hand, the time-loop defence (`apps/secondhand`, no wasm, no server): rules, folders, balance by a computer player, stills and how to play it in a browser: `docs/plan/secondhand.md`.
- Five games after five legends, asked for as "similar, no copy": what that means and who their ancestors are `docs/plan/legends/README.md`, there one doc each with rules, folders, proof by a
  computer player, stills and how to play it in a browser. No wasm, no server: Tidewright (`apps/tidewright`, islands against the tide), Knell (`apps/knell`, duels to bells), Fair Share
  (`apps/fairshare`, sharing size), Tub Thumpers (`apps/tubthumpers`, toy boats and a ball), Slowacre (`apps/slowacre`, a farm on a tortoise; it uses `packages/plants`).
- Five games after five classics, under the same rule: `docs/plan/classics/README.md`, one doc each. No wasm, no server: Hue and Cry (`apps/hueandcry`, a police that knows only
  descriptions), Thaw (`apps/thaw`, a palace of ice for one hour), Nightcap (`apps/nightcap`, a sleepwalking crowd), Lost Property (`apps/lostproperty`, point and click), Shortcut
  (`apps/shortcut`, mowing a maze). Each says at its end how the computer proves that it can be finished.
- What a page may load: `packages/hosting/scripts/headers.mjs` writes the policy at the build. A game that needs another host, or a new part of the engine (`parts` in `main.ts`,
  checked by `scripts/engine-parts.mjs`), says so there.
- The graphics check at a game's first start (`packages/shell/src/ability.ts`, `speed.ts`): `docs/plan/ability.md`. `?check` runs it again; a new game sets its `cost` in `main.ts`.
- Every game teaches itself: "Learn to play", a played lesson, all keys at `?`, `?learn` in the address: `docs/plan/learn.md`, shared part `packages/shell/src/coach.ts`. A new game brings its own.
