# Purple Sector: plan

**Goal:** a single-seater race one wants to drive again, on circuits with the true shape of real ones, that looks like the best television picture of a Sunday
evening. In the browser, with keyboard, gamepad or thumbs. Decided by Adam on 2026-12-26: real layouts, our own names, **Spielberg first, complete**; the other four
(Silverstone, Monza, Suzuka, Spa) got Adam's go the same evening: "Four more circuits" below. The title is a working title: `play` checks it.

**How to use this plan.** Each workstream is one session. Read this file with your brief below and `docs/agents/project.md`, nothing else up front. Use the superpowers skills
(`subagent-driven-development`, `test-driven-development`, `verification-before-completion`) and the caveman skill for chat. The design is approved: no
questions about taste, decide and note it. Subagents: Sonnet 5.6 to implement, Haiku 5.5 to search, at most three at once on different files. Code, comments, commits and docs are
normal English. Write only what is needed. Say when a compact helps.

Standing wish of Adam: "absolutely stunning and outstanding", "much more realistic". A plain colour or a bare primitive is never done. What stands on the page now is a stand-in for proportions.

## The game

- **The first minute:** no menu. You stand on the grid in evening sun, five lights come on and go out, three laps against 19 others. Menus come after the flag.
- **The car** follows the rules of 2026: 768 kg, 400 kW from the engine and 350 kW from a battery that fills under braking, wings that open on straights, more electric power within a second of the car ahead.
- **A weekend:** one lap to qualify, a race of 5, 10 or 20 laps with tyre wear, pit stops, changing weather, flags, penalties for cutting. A championship. A time trial against the own ghost with purple, green and yellow sectors.
- **Help for beginners**, each on its own: braking, steering, gears, wings, battery, ideal line on the road. With all of it, full throttle gets you round.
- **Cameras:** chase, helmet, television; replays. No voice, no team radio, no safety car. No server yet; races by link with up to 8 people come after the five tracks.

**Law and tone.** Never "Formula 1", "F1", "Grand Prix", no real team, driver, sponsor, tyre maker, livery or helmet, nothing that resembles one. The circuit is "Styria": no logo, no official corner names, not its big
sculpture. Front wings break, drivers are never hurt, nothing burns. The game shows "© OpenStreetMap contributors" and the credits of `crates/formula/tracks/README.md`.

## What exists

A race of 20 cars can be driven from the lights to the flag, on the right road in the right land. Picture: `/mnt/project-files/formula/base/first-drive.png`.

| Piece                                                 | Where                                                                      |
| ----------------------------------------------------- | -------------------------------------------------------------------------- |
| Car, tyres, road, contacts, laps, ideal line, drivers | `crates/racing`, its `README.md`; shared with a street racing game to come |
| Rules, grid, lights, clocks, wear, help               | `crates/formula/src`                                                       |
| Spielberg: road and land from open data               | `crates/formula/{tool,tracks}`, `apps/formula/public/spielberg`            |
| Wasm module, offsets, road, commands                  | `crates/formula-wasm`, `packages/formula-wasm`                             |
| Cameras, hands, meshes along a road, minimap          | `packages/racing`, shared too: no names and no rules in it                 |
| The page, one folder per part                         | `apps/formula/src/{road,land,cars,play}`                                   |

```bash
bash scripts/setup.sh                                    # once, in the background
cargo test --release -p racing -p formula                # 10 s
cargo run --release -p racing --example lap -- crates/formula/tracks/spielberg.bin        # also race, see its README
pnpm --filter @vektor/formula-wasm build && pnpm --filter @vektor/formula build
cd apps/formula && pnpm shot /tmp/a.png "shot=own,at@1388&ticks=1500&texels=128&settle=2" 768x432   # 20 s a view, the first one 40
```

Stills: `own` is the game's camera (`camera=cockpit`), the computer drives until `ticks`, always the same for a `seed`. `at@s:d:height:ahead` stands at s metres along the road, or `eye=x,y,z&at=x,y,z`.
Also `laps place rivals level wet trial sun from help hud`. One at a time; judge the final look on `tier=high` without `texels`. In the browser: arrows or WASD, space battery, shift wings, Q and E gears, C camera, B back, R onto the road, T time trial, Enter new race.

## How it works

- **Places:** metres, x east, z south, y above the start line. Along the road `s` from the start line, `d` right of its centre. Bends of Spielberg by `s`: 455 right, 1100 kink, 1388 right (slowest), 2212 right, 2700 and 3000 left, 3830 and 4050 right.
- **The sim** decides everything that matters for the race: 60 ticks a second, no clock, no std maths, no allocation; chance only from `dice(seed, ..)`. A lap by the computer takes 72 s, the real race lap record about 66 s.
- **The road** on screen comes from `Road.at`, the same formulas as the wheels stand on. The land lies half a metre lower under it.

## Contracts

| Between           | Where                                                                             | Rule on change                                                                                                                            |
| ----------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| sim ↔ page        | `crates/formula/src/{draw,lib,command}.rs` = `packages/formula-wasm/src/index.ts` | both together, add at the end, never renumber; only `race` and the merging thread touch them, others ask; the merging thread raises `ABI` |
| parts of the page | `Stage`, `View`, `Part` in `apps/formula/src/part.ts`, `game.ts`                  | additions only                                                                                                                            |
| surface textures  | `src/surfaces.ts`: one array for all                                              | each part has a set of its own; at most 24 layers together                                                                                |
| shared base       | `crates/racing`, `packages/racing`                                                | additions only; the street racing game builds on it                                                                                       |
| engine ↔ game     | `packages/engine/src/api.ts`                                                      | additions only, in new files                                                                                                              |

Commit a contract change alone as `contract: ...`, push it and say so at once.

## Workstreams, first wave

Branch from the branch of the whole, `claude/project-thread-cpxqa1`; push your own branch; tell the thread "Design Formula 1 game with five tracks" at each milestone, it merges. No pull request of your own.

| Name    | Owns                                                                                     | Model      |
| ------- | ---------------------------------------------------------------------------------------- | ---------- |
| `race`  | `crates/formula`, `crates/racing`, `packages/formula-wasm`                               | Opus 5.6   |
| `cars`  | `apps/formula/src/cars`                                                                  | Opus 5.6   |
| `road`  | `apps/formula/src/road`, new engine files `outdoor/track*`                               | Opus 5.6   |
| `land`  | `apps/formula/src/land`, `src/sky.ts`, `crates/formula/tool/land.py`                     | Opus 5.6   |
| `venue` | `apps/formula/src/venue` (new)                                                           | Opus 5.6   |
| `feel`  | `packages/racing/src/{camera,hands}.ts`, `apps/formula/src/feel` (new), engine particles | Opus 5.6   |
| `play`  | `apps/formula/src/play`, `src/names` (new)                                               | Sonnet 5.6 |
| `sound` | `packages/racing/src/sound`, `apps/formula/src/sound` (new)                              | Sonnet 5.6 |

Second wave, after a merge of all: `show` (television cameras, start, finish and podium, replays) and `final` (whole weekends played, phones, speed, landing page, the pull request).

### show (second wave): the broadcast

Owns `apps/formula/src/show` (new), may add to `packages/racing` (new files). Opus 5.6. Works on `view.camera === "tv"` and `view.car`; the race's numbers come from the sim, never from the picture.

- **Television cameras** at the venue's camera towers and beside the road, long lenses that follow with a human's lag and hunt a little for focus, a helicopter shot, cameras on other cars; a director who cuts to the fight that matters. Never through a wall, a stand or a tree; no cut while something happens.
- **The start:** a short flight along the grid (skipped by any key, only before a first race and a weekend's), then the player's own camera before the first light.
- **Finish and podium:** the flag, the lap back with waving crowds, the three on the podium with helmets, flags of no nation, confetti; skipped by any key, then the result.
- **Replays:** the last 30 s and the whole race from a tape of positions (no picture, no second sim), with cameras to choose, slow, pause and free camera; a hit or an overtaking can be seen again from pause. Photo mode with focal length, focus and hour.
- **Watching:** `?watch` runs a race of the computer with the director, also behind the menu in place of a still car. Kind to phones: no second picture, tapes under 10 MB.
- Done when: a whole race watched by the director in strips of stills without a bad cut, every scene skippable by keys, pad and thumb, tests for the director's choice and the tape.

### final (second wave): one game, one pull request

- Whole weekends played by keys and by thumbs in the built page; every menu reached; memory on the emulated phone (250 MB at most), Safari workflow, `?bench` like Longshadow's, credits complete, landing page and `scripts/game.mjs`, every other game that shares engine files or `packages/people` seen once in a still, then the pull request.

### race: what one races against

- **R0 (first, a day's blocker for others): contracts.** Everything the page will need, with sensible values behind it: compound and age of tyres, pit phase, flags per sector, penalties, damage, delta to the best lap, extra electric power, session (qualifying, race, trial), forecast; commands for sessions, setup, pause between; ghost of the best lap as a tape the page can keep.
- **R1, drivers.** Today they touch too often (about 2900 touches in 4 laps of 20 cars) and run nose to tail. Overtakes should come from slipstream, late braking and the over-under, leave room, defend once. Skill in five levels; the strongest within 1 % of the best lap that the car can do. Mistakes under pressure. A start that sorts itself without a pile-up.
- **R2, the car against facts:** top speed about 320 km/h with open wings at the end of the climb, 0 to 100 in 2.6 s, 200 to 0 within 65 m, up to 5 g; corner speeds of published laps. Qualifying lap about 66 s by the best driver. A beginner with the usual help must not spin on every exit; without help it must be possible to lose it. Tests for each number.
- **R3, a race weekend:** three compounds with wear and temperature, stops of 2 to 4 s with a pit lane beside the start straight (it is missing in the track file: `tool/build.py`), limiter, wet road that dries on the line, intermediate and rain tyres, yellow and blue flags, cutting with a warning and then 5 s, front wing damage and its change, retirements by contact that end beside the road.
- **R4, balance** by whole races: strategy matters, grid place matters, every place can be won.

### cars: ten teams

- A body of 2026: narrow nose, front wing with two elements that move, floor with edges, sidepods with inlets, halo, engine cover with fin, rear wing with a moving element, suspension arms that move with the wheels, mirrors, lamps (rear light: harvesting, wet). Panel gaps, carbon weave, stickers, dirt that gathers.
- Ten liveries of invented teams with numbers and invented sponsors (drawn by code), told apart at 200 m, also by the colour-blind; two cars differ by a stripe and the helmet. Data in `cars/teams.ts`, read by `play`.
- Wheels: covers, tyre marks of the compounds in our own colours and shapes, blur by speed, brake discs that glow, wear, marbles; tyres that flex.
- Cockpit: wheel with working display (gear, delta, battery, lights for shifting), hands that turn it, mirrors that show the rear (a small second picture is too dear: find an honest way), halo in the view, helmet visor with drops.
- A driver with helmet who leans and looks into the bend. Broken front wings, sparks' places, debris. Levels of detail: 20 cars at the start within 300,000 triangles, phones a third.

### road: the surface

- Asphalt with a face: older and newer sheets with seams, rubber on the ideal line (`Road.ideal`) darker into braking zones, skid marks into bends, marbles off the line, patches, grain that holds at 320 km/h without shimmer (anisotropy, distance fade). Own shader in the engine as `outdoor/turf.ts` did it, with the road's own coordinates (uv = d, s).
- Wet: film, puddles where the camber holds them, a drying line; reflections. The state of the road comes from `race` along `s`.
- Kerbs with ribs, sausage kerbs, painted run-off in stripes of our own, white lines with wear, grid places with numbers, start line, brake marker boards, grass edge with torn verge, gravel with furrows and pebbles near the camera, grass blades beside the road.
- Barriers: three rails with posts, tyre walls with belts, concrete with fence and cables, gates, marshal openings. Ideal line as coloured help on the road (green, yellow, red by braking), switched by `View`.
- The change of surface follows the edge, not steps of 4 m. Nothing pokes through anywhere on the lap: a test looks at every 10 m.

### land: Styria in the evening

- What really stands there: woods, fields, meadows, farms, villages, roads, streams from Overture Maps (S3 is reachable, `packages/newyork/README.md` tells how it was read), on our heights. The mountains to the north and south with the true skyline: today's are far too jagged; use height data up to 40 km as a far ring.
- Woods of spruce and larch by the ten thousand (impostors as in Longshadow), single trees, hedges, mown fields with stripes and bales, tall grass.
- Light: golden hour as the first picture of the game, with noon, morning mist, overcast, dusk and rain behind the same data (`mood`: hour and weather, on the stage, read by all). Clouds, haze in the valley, god rays through woods where cheap.
- Memory: the land under 60 MB on phones.

### venue: the circuit as a place

- Start and finish: pit building with garages, pit wall with stands and screens, gantry with the five lights (the real start lights: they follow `Word.lights`), podium, control tower of our own design, paddock with trucks and hospitality.
- Grandstands on the hills where spectators sit, natural banks full of people with umbrellas and flags (`addFans` of the football game, if it can stand on slopes, else crowds), camping, big screens that show the race, bridges, camera towers, a helicopter, marshals with flags and light panels that follow the sim's flags, ambulances that never drive.
- Boards and bridges with invented sponsors (`src/names` is `play`'s; until then your own list).
- Placed by `s` and `d` in a data file per track, so the other four circuits need data, not code. Nothing inside the walls. Budget: 400,000 triangles in view, phones a third.

### feel: speed in the stomach

- Chase camera, helmet camera with head movement, nose and pod cameras, look back; field of view, shake by speed, kerbs and gravel, calm mode without it. Never through a wall or the ground.
- Hands: keyboard that allows a clean lap, gamepad curves and rumble (kerb, slip, lock-up, shift), steering wheels if the browser shows them, phone by thumbs and by tilting.
- Effects: tyre smoke of lock-ups and wheelspin, skid marks of 20 cars (`WHEELS` in the engine's particles is 32), sparks from the floor, dust from grass and gravel, spray that hides the car ahead in the wet, heat over engines, flying rubber, tip vortices in damp air, blur by speed at the edges of the picture.
- **F0 first:** drive it yourself by script with keys in the real page and measure what a beginner does: laps within the limits, spins, time. Tell `race` what the car should do otherwise.

### play: everything around the race

- Names: check "Purple Sector" and all others by web search. Ten teams with a story of a line each, twenty drivers from twenty countries (invented, none a known racing driver's), sponsors, a trophy. Data in `src/names`.
- Display like a broadcast of our own: timing tower with gaps and tyres, lap and sector colours, delta bar, speed, gear, revolutions, battery, wings, minimap with bends, flags, messages of race control, tyre wear, rain. Readable on a phone; can be reduced.
- Flow: straight onto the grid, then result, then the menu: quick race, weekend, championship (first with one track), time trial with ghost and medals, garage (team, helmet, number, help, controls, sound, picture), "Learn to play", nine steps on the road that watch the driver (`src/play/learn.ts`; played by a test through the real rules). Pause, restart, quit. Saves in the browser. Keyboard, gamepad and touch reach everything; reduced motion, colours for the colour-blind, text sizes.
- Credits with the data's licences. Loading in under 8 s at 50 Mbit/s with something to look at.

### sound: one hears the gear

- All by code, 0 bytes to load (as `apps/football/src/sound`, `apps/hudson/src/sound`): V6 with turbo and electric whine from `rpm`, load and `flow`, shifts with a crack, limiter, overrun; other cars with distance, direction and Doppler, in a pack too (at most 6 voices of full quality).
- Tyres on asphalt, kerb, grass, gravel, sliding, locking; wind by speed, helmet damping in the cockpit; hits, sparks, rain, spray; lights, crowd that rises as cars pass, helicopter, pit gun, horn at the flag, an own theme for menus and podium.
- Engine and tyre voices in `packages/racing/src/sound` with a data sheet per car, for the street racing game too. Starts after a gesture, also in Safari, comes back after a call (`resumeSound`). An offline render to WAV to look at spectra, as nobody can listen in the cloud.

## Done, per workstream

Tests green, `vp lint`, `tsc`, `vp fmt` in your packages, stills looked at (own camera, cockpit, three places on the lap, in the wet), emulated phone looked at (`node ../../packages/shell/phone.mjs out.png "shot=own"`), numbers of
draws, triangles and memory in the report, notes for those after you at the end of this file or in project memory. Never measured on a real graphics card: say so.

## Four more circuits (2026-12-26)

Adam's go: Midlands (Silverstone), Lombardy (Monza), Ise Bay (Suzuka), Ardennes (Spa), one pull request for all four. Roads, rules, races, land, menus and
season are done on `claude/project-thread-cpxqa1`; what is missing is each place's face. **One session per circuit**, Opus 5.6, on its own branch from there; the thread
"Design Formula 1 game with real tracks" merges, plays and opens the pull request. "How to use this plan" above holds for you too. Read: this chapter, your brief, "Notes: venue", "Notes: road", "Notes: land".

**How a circuit is made**

- `apps/formula/src/circuits/<name>.ts` (types and comments in `circuit.ts`, a finished one: `spielberg.ts`): pits, stands, banks of people, screens, towers, bridges, boards, posts, camping, rails, tyres, openings, braking boards, painted run-off,
  humps, `colours` of the road's sheet, `look`: light by hour, fields and grass, colours of villages, repainting of pits and stands. The four new ones are sketches: all posts on the left, no banks, things, boards or fields.
- Road: `crates/formula/tracks/<name>.json` by `tool/build.py` (its first lines say how to set it up). `s` counts from our start line; `soften` alone counts from the source's (ours + `start`). Then `tool/fetch.py`, `tool/country.py`, the `-wasm` build.
  Road and races are balanced: change the road only for a fault that one sees, then `cargo test --release -p formula` and `TRACK=<n> cargo run --release -p formula --example races`.
- Numbers `n`: 1 Midlands, 2 Lombardy, 3 Ise Bay, 4 Ardennes. Stills: `track=<n>&shot=own,at@<s>:<d>:<height>:<ahead>&ticks=300&texels=64&settle=2&tier=medium`, two at a time at most, `own` first. Whole valley: `shot=valley`.
- Tests that look at all circuits: `FORMULA=1 npx vp test run src/venue src/land src/road src/show`. They find stands on the road, walls away from where cars hit, land that pokes through, cameras that see nothing.
- Emulated phone: `DRY=1 DPR=2 TOP=10 node ../../packages/shell/phone.mjs out.png "track=<n>&shot=own&ticks=300&settle=2"`: **at most 240 MB**. Now 214, 224, 214, 231. Everything new costs phones: use models that are there.

**Whose file is what.** Yours: `circuits/<name>.ts`, `tracks/<name>.*`, `public/<name>/`. Shared files (`venue/`, `road/`, `land/`, `tool/`): only what your brief names or a fault forces, by adding, and small, with Styria's picture and
`spielberg.bin` unchanged. New models in a file of their own in `venue/models/`. Not yours: engine and `packages/shell` (the phones thread works there), rules, menus, landing page.

**A real place without its owner:** the shape of the land, the woods, the light, how the stands lie around the road, the colour of the earth: yes. Logos, signs, sponsors, official names of bends, landmark buildings one to one: no. Look up photos and maps by web search
for proportions; copy no picture.

**Done:** a lap in stills every 400 m looked at, plus own view, cockpit, pits, valley, noon and rain; nothing floats, pokes through or repeats like wallpaper; people where people would sit; one knows the country at first sight; tests, lint, types green; phone
measured; five stills in `/mnt/project-files/formula/<name>/`; ten lines of notes here at the end; the hash told to the thread above.

Bends below: metres `s`, L or R.

### midlands: an airfield under a big sky (`silverstone`, n = 1)

- Flat, wide, windy; an old airfield with old concrete, hardly a tree near the road, hedges and fields of green and stubble around, low brick villages, cool light with high clouds that race. Default evening clear but paler than Styria's, noon and overcast at their best here.
- Fast: run-off is asphalt, wide, with painted stripes of our own; gravel only where it is now. Long low open stands and grass banks all around, big roofed ones at the first bends (784 to 932), at the esses' end and at the last bends. A long flat wing of a pit building: repaint and, if cheap, a flat roof variant of the pits.
- Bends: R784-872, L loop 932, L1815, R2003-2223, R2915-3103 fast, esses 3487-4131, R4843-5063, L5379, R5447-5686.

### lombardy: full speed through a royal park (`monza`, n = 2)

- Old high trees with broad crowns right behind the rails, light in stripes across the road, warm haze, dry pale grass, gravel, brick and yellow plaster, maize. Late September: some gold in the leaves if `packages/plants` can do it by tint, else not.
- The old banked oval belongs to the place: a weathered concrete banking that passes over the road once as a bridge (our own model, plain, overgrown; find where the map data has it) and shows between the trees. It is the one big new model here; the sim knows nothing of it, so nothing of it within the walls.
- Long straight stands of the old kind at the start, a crowd in red, yellow and white (our own colours, no team's), people behind fences in the park. Kerbs high at the chicanes: humps.
- Bends: chicane R676-L772, chicane L1880-R1932, R2240-2392, R2600-2680, chicane L3676-R3748-L3872, R4848-5220.

### isebay: a road that crosses itself (`suzuka`, n = 3)

- **The bridge first:** road at 4688 passes about 6 m over the road at 2324; the upper one is still a sheet that floats. Build deck with underside and edges, parapets with fence, abutments and wing walls from the lower road's ground, joints, rust and rain traces; in a file of its own (`road/bridge.ts`), from the road's data, tested: nothing within the lower
  road's walls up to 5 m, no gap between sheet and deck, land meets the abutments. `bridge` in the json says where. Shadow under it. The cameras (chase, television) must not go through it.
- Hills with cedar and bamboo green, tea and rice fields, small houses with dark tiled roofs close together, the bay's haze to the east, soft low sun. A funfair stands beside the circuit: a big wheel of our own as the landmark, lit at dusk; perhaps a small coaster if triangles allow.
- Stands up the hill of the esses, full; a crowd with flags and umbrellas; narrow grass verges, old kerbs, gravel close to the road.
- Bends: R436-732, esses 852-1640, R2045, R2201-2273, hairpin L2653-2757, L3537-3869, fast L4689-4821, chicane R5125-L5185, R5241-5493.

### ardennes: seven kilometres through the woods (`spa`, n = 4)

- Dark spruce woods with mist between them, wet meadows, grey stone houses with slate roofs, cows if there is a cheap way; the valley of a stream; weather that changes: morning mist and rain are this circuit's best pictures. Styria is evening gold, this is cool green.
- The climb after the first valley (L964, R1036-1152, L1200) is the picture of the circuit: it must look as steep as it is; stands and people on both sides, painted run-off. Check it from the car, from below and from the hill.
- Stands at the hairpin (296 to 372), the climb, 2312 to 2536, the double left 3676 to 4072 and the last chicane; people on slopes and in woods between; pits old and new along the straight that falls to the hairpin.
- Phones: the circuit nearest to the limit (231 MB: `transforms` 14, `scattered instances` 10.5 are its trees). First bring it to 220 without losing the wood's face.
- Bends: hairpin R296-372, L964, R1036-1152, L1200, R2312, L2400, R2536, R2900-3092, L3168-3280, L3676-4072, R4348, L4512, R4804, R4996, L5708, L6028, chicane R6616-L6732.

## Five more circuits (2026-12-27)

Adam's wish: five more. Paulista (São Paulo), Saint Lawrence (Montreal), North Sea (Zandvoort), Gulf (Sakhir), Hill Country (Austin), one pull request for all five. Roads, heights, rules, pits (left at Paulista and Hill Country),
races, a first country, menus, ten rounds, medals and credits are done on `claude/project-thread-cpxqa1`; what is missing is each place's face. **One session per circuit**, Opus 5.6, on its own branch from there; the thread "Design Formula 1 game
with real tracks" merges, plays and opens the pull request. "How a circuit is made", "Whose file is what", "A real place without its owner" and "Done" of the chapter above hold word for word, with these changes:

- Numbers `n`: 5 Paulista, 6 Saint Lawrence, 7 North Sea, 8 Gulf, 9 Hill Country. The `circuits/<name>.ts` are sketches: a main stand, six stands, posts, walls, braking boards; no banks, things, boards, fields. Finished ones to learn from: `suzuka.ts`, `silverstone.ts`, `monza.ts`, `spa.ts`. Build the page (`npx vp build`) before a still, or it shows the old one.
- Emulated phone: **at most 205 MB**. Now 178, 180, 188, 168, 182.
- `Look.first` is the hour at which a circuit's races start (evening without it); `look.hours` changes what an hour looks like there.
- `country.highest` in the json cuts single wrong heights far away. The far land keeps the bed of the sea (the heights are below zero there), so a sheet of water at sea level covers it: `water` in `country.bin` ends at the edge of the 4 km square now, and past it the sea is green land in the pictures. North Sea and Gulf need it.
  Whoever is first adds it to `country.py` as an option (`"sea": <metres>`, how far the ocean's polygons are kept) and pushes it early; the others take it from there.
- **Not the engine:** another thread is making it a package (PR 24). Whatever seems to need a change there: another way, or ask the thread above.
- More than one session will add options to `circuit.ts`, `country.py`, `land/`, `venue/`: add at the end of lists, never reorder or reformat, so that branches merge.

Bends below: metres `s`, L or R; height above the lowest point in brackets.

### paulista: a bowl in the middle of a city (`saopaulo`, n = 5)

- The road falls 43 m from the start (38) through an S of two bends to a lake and a long lower straight (0), climbs, turns back on itself in a tight infield that one sees whole from the stands, and climbs again flat out along the left bank of stands to the line. That bowl is the picture: from the top one looks over all of it, at the towers of the city behind.
- Red earth, coarse deep green grass, palms and umbrella-shaped trees (tint and `lone` first; one palm of our own in a file of its own if it stays cheap, North Sea and others will not need it, Gulf will: agree with that session), two reservoirs, thousands of small houses close together on the hills with bare brick and pale plaster and tin or tile roofs, white and grey
  blocks of flats of 10 to 25 floors on the ridges: the map has them, `flats` in the houses may need to be taller. No green meadow between houses in a city: `country` needs a ground of streets, yards and dust for `residential`, near and in `far.bin` (its `town`).
- Weather that turns: towering clouds, warm heavy light, rain that comes fast. Crowds loud in yellow, green and blue of our own kind, on long uncovered concrete steps along the climb and the main straight (left side has the pits, stands on the right and at the last bends).
- Behind the pits the ground falls steeply (`back` is 56 for that): the paddock is narrow.
- Bends: L272-400 (38), R412-488, L496-756 (23), L1356-1468 (7), L1512, L1600, R1973-2221 (16), R2269-2385, L2389-2545 (19), R2597, R2697-2792 (27), L2853-3053 (12), L3193-3293 (11), L3337, L3573-3717, L3961: the climb.

### saintlawrence: an island in a river (`montreal`, n = 6)

- A narrow park island: water on both sides, close. A long rowing basin inside the circuit along the return straight, the river and its rapids outside, the skyline of a big city across the water as a silhouette (our own towers, no landmark one to one), a harbour, a great steel truss bridge far off (our own). The map puts all water there: it must look like water, from the car: level, reflecting sky, with stone banks.
  `Engine` water costs phones 8 MB; see `createWater` in `land/things.ts` for what is used now.
- Concrete walls right beside the road with fences on top, short braking zones, high yellow kerbs at chicanes (humps), little grass. The wall outside the last chicane (R3882, L3938) is the picture that everyone knows: bare, white, close; no words on it.
- Broad maples, poplars and willows (28,000 trees one by one in the map: `lone`), fresh June green, mown park grass, footpaths. A great round lattice dome stands on the neighbouring island in reality: build something else of our own as the landmark, a pavilion of a world's fair that never was. White and steel stands, some on scaffolding, at the hairpin (R2678-2798) on three sides.
- Light clear and cool with northern blue, high clouds; evening late and pink over the river.
- Bends: L268-328, R332-472, R728, L799, R999, L1251-1327, R1331-1455, R2015, L2067-2155, hairpin R2678-2798, chicane R3882-L3938.

### northsea: banked bends in the dunes (`zandvoort`, n = 7)

- Dunes: pale sand, marram grass in tufts, dark buckthorn and pine, paths; the road rises and falls with them (8 m, blind crests). The map has sand, scrub and wood: `sand` needs a ground of its own (`COVER` has none) with soft edges to grass; the banks beside the road are dunes, too, not lawns.
- The sea 600 m west behind the last dunes, with a beach, surf, a resort's flats and hotels along the edge, wind turbines on the horizon standing in the water. From the crests and from the stands one sees it.
- Two banked bends: L728-872 (slope 0.2) and the last one R3588-3876 (0.18), which one takes flat out. They must read as steep, from the car and from outside: retaining bank behind the wall, stands high above.
- The whole crowd is orange: shirts, flags, smoke perhaps; stands steep and close, the first bend (R236-380) a full arena around the end of the straight. Pits short and narrow (bays of 15 m, `back` 56), because the second hairpin lies behind them.
- Light: wind, fast clouds, low sun over the sea in the evening, glare; milky haze at noon; rain from the side.
- Bends: R236-380, R584-680, L728-872 banked, R1340-1452, R1556-1784 fast, R1964-2056, R2072-2320, L2384-2560, R3036, L3088-3208, R3416-3540, R3588-3876 banked.

### gulf: a race at night (`sakhir`, n = 8)

- **Night.** `look.first: "dusk"` and `hours` that make it night: deep blue sky with a last band of light in the west, stars if the sky has them, and the road as bright as day under floodlights. `venue/floodlights.ts` has the lamps under the stands' roofs and the engine a limit of lamps (find it), so the light along five kilometres has to be mostly a trick that costs little: masts of our own every 60 to 80 m
  with glowing heads, real lamps only around the camera (a moving set, no flicker as they change), a high soft key light from above for the road between. The land beyond the walls stays dark. Cars show several short shadows or one soft one, the wet road mirrors the heads. All other hours stay choosable; day is white and hot, dust in the air.
- Desert: pale stones and sand, low scrub, no grass except a painted green strip and irrigated lawns with palms at the entrance; rocky ground (`stones`, a sand like North Sea's: agree). Wide asphalt run-off with stripes of our own colours. Pipelines, flares and a refinery's lights on the horizon, a town's lights at the coast.
- One landmark tower of our own beside the first bends: a round tower with a sail-like roof and lit floors, not theirs. White pits with tents' roofs, stands with fabric roofs; crowd in white robes and bright shirts, mixed.
- `far.bin` and the map have no trees; `trees` few and near the lawns.
- Bends: R444-524, L548-612, R1232-1335 (16), R1579-1679, L1703-1795, R1947-2047 (1), L2307-2487, L3107-3367, R3431-3602, R3722-3902 (15), R4586-4654.

### hillcountry: a wall of a hill and a red tower (`austin`, n = 9)

- The start runs at a wall: 28 m up at 14 % into a wide blind left (L372-500), then down a chain of fast bends through open ground. From the grid the hill must stand over the cars, with people on all of it; from the top one sees the whole circuit and the city's towers small and blue 15 km away.
- Low rolling land of pale limestone, dry yellow-green grass, live oaks and junipers in clumps (dark, round, low), mesquite, cattle fences, big sky with tall white clouds; ranches, sheds, a few wide roads. Not Styria's green: `grass`, `ground`, `trees`, `country.open`, `sown` first.
- Run-off is wide asphalt with stripes and stars: use bars and chevrons of our own in red, white and blue. Terraces of grass for people, tall stands at the hairpin's end of the long straight (L3484-3564), a stadium of stands around the slow part (R3700 to L4060).
- One landmark: an observation tower of our own behind the fast bends, a tall lattice with a sweeping red skin of tubes is theirs, so not that: ours is a slender timber and steel lookout with a lit crown, and an open-air stage beside it.
- Pits on the left with a long roof. Crowd in caps and plain bright shirts.
- Bends: L372-500 (28), R604-756 (11), esses L908 to L1460-1600, R1604-1720, L1724-1788 (23), hairpin L2284-2392 (16), straight to L3484-3564 (6), R3700-3780, R3800, L3928-4060, long R4176-4568, L4716-4816, L5016-5092.

## Five more, third batch (2026-12-27)

Adam's wish: again five more. Riviera (Monaco), Mojave (Las Vegas), Anahuac (Mexico City), Port Phillip (Melbourne), Klang Valley (Sepang), one pull request for all five. Roads, heights, rules, pits, races, a first country, menus, fifteen rounds, medals and
credits are done; what is missing is each place's face. **One session per circuit**, Opus 5.6, on its own branch from the base; the thread "Design Formula 1 game with real tracks" merges, plays and opens the pull request. "How a circuit is made",
"Whose file is what", "A real place without its owner" and "Done" of "Four more circuits" hold word for word, as do the points about shared files of "Five more circuits", with these changes:

- Numbers `n`: 10 Riviera, 11 Mojave, 12 Anahuac, 13 Port Phillip, 14 Klang Valley. The `circuits/<name>.ts` are sketches. Finished ones to learn from: `montreal.ts` (walls, water, a city across it), `sakhir.ts` (night), `saopaulo.ts` (a city), `austin.ts`. Read the notes of that circuit at the end of this file before you build something that it has.
- Emulated phone (`DRY=1 DPR=2`): **at most 150 MB**. Now 122, 129, 132, 125, 121.
- No engine changes and none in `packages/shell`. New options go at the end of lists, small, with every other circuit's land and picture unchanged.
- New since then: `circuit` without `layout` in a json takes the line of the map itself, `width` wide; `widen` pushes a hairpin from its centre; `run` limits how far walls stand back outside of bends; `country.quay` keeps the ocean off what was built into the water.
- After a change to a json: `build.py`, `country.py`, `pnpm --filter @vektor/formula-wasm build`, a race of the computers (`TRACK=n ... --example races 3 6 0.6`: fewer than 7 hard touches a race, nobody off the road), and the page's tests.

Bends below: metres `s`, L or R; height above the lowest point in brackets.

### riviera: no room beside a harbour (`monaco`, n = 10)

- Streets eleven metres wide between walls, houses straight behind them, 45 m up and down again. The picture: from the hill one looks over the harbour full of white boats, the cars far below on the quay; behind it a wall of flats in cream, ochre and pink climbs a bare grey mountain. The far ridge exists; its woods are too green: garrigue, pale limestone cliffs, umbrella pines, cypresses, palms along the quay.
- **The tunnel** (s 1470 to about 1960, a long flat-out right) is missing and must come: a curved gallery of our own under a terrace, open to the sea between pillars on the left for its last third, lit from the ceiling, dark to bright at the exit, wet road only at its mouths. Rain and spray stop within. Cameras, sun shadows and the sky's light must behave (`road/bridge.ts` shows how something spans the road). Costs on a phone: decide early, a few boxes and emissive strips; no new shader. Its floor's heights are pinned in the json (`pins`, `hidden`).
- Harbour: the sea's sheet is there; the quays are soft slopes with surf along them now. Vertical quay walls with bollards and steps, no surf in the basin (`surf`, `beach`), rows of moored yachts of our own (three or four sizes, instanced, moving a little), rowing boats further in, two big ones outside.
- Walls: steel rails in two and three rows with fences on top right at the edge, tyres in the bends, no grass anywhere near the road: `turf` around the road must be paving, kerbstones, zebra crossings and lane marks of a real street (`painted`), lamps, awnings, balconies with people and flags. Verge now is lawn: wrong.
- Stands are high scaffolding along the quay and around the pool section (R2082 to R2562), a grand one on the straight. The rock with the old town above the last bends (its buildings are in the map). A palace-like casino at the top (s 850 to 930, height 45): `bare` its place and build something of our own; no name, not its towers.
- Hours: evening gold over the rock, noon hard and blue, rain in the tunnel's mouth. Boards for braking have no room: hang plates on the walls (`barriers.braking` is empty).
- Bends: R180-232 (8), climb, L652-832 (44), R836-932 (45), down R1084-1155, hairpin L1219-1299 (23), R1299-1363, R1387-1455 (12), tunnel, chicane L2047-2082 R2082-2118 (3), L2326-2378, pool L2478-2522 R2526-2562, R2642-2678 L2682-2726 (0), last R2846-2986 (4).

### mojave: a boulevard at night (`lasvegas`, n = 11)

- **Night** as at the Gulf (`look.first: "dusk"`, `hours`, `venue/masts.ts`): deep violet sky, the road bright as day, light everywhere that is not needed: façades that change colours, signs of our own, fountains lit from below, headlights on the freeway, planes landing. The straight L3184 to L5076 runs between hotels 100 to 180 m high, 20 to 60 m from the wall: this is the picture, and a flat 334 km/h.
- The city in `country.bin` gives the masses in plain plaster. Hotels need lit windows and edges at night: a night side of `land/city.ts` (emissive windows by a hash, kept off by day) serves here and for Anahuac's and Port Phillip's dusk; build it first and tell the others. Eight to ten hotels of our own as models or mould parts, each with one idea (a slab with a wave of light, a round tower, terraces with palms, a ring that turns), **none that exists**: `bare` the places of the known ones beside the road and of the big ball, and put ours there.
- No ball-shaped screen, no Eiffel tower, no pyramid with a beam, no sign that says welcome. Ours: a great arch of light over the boulevard and a tall slender observation wheel.
- Ground: asphalt lots, gravel gardens with agaves and palms, dust; the golf course may stay green, other lawn may not. Bare brown mountains around, visible against the last light.
- Pits on the right with a glass front over four floors, parties on the roofs. Crowd in dark clothes with phones alight. Fireworks at the finish if `flares.ts` can be used for it.
- Bends: L172-396 (2), R412-648, R1472-1548 (4), L1728-1792, slow part around the big place L1936-1996 R2000-2084 L2132-2216, R2592-2744, L3120-3184 (6), L5076-5132 R5136-5180 L5184-5260 (17), L5996-6072.

### anahuac: a stadium in thin air (`mexico`, n = 12)

- A flat sports park in the middle of an endless city on a dry lake bed at 2,230 m: air at 78 % gives long speed and weak grip (already in the rules). The picture: the road dives into an old baseball stadium (R3371 to R3666, hairpin L3555-3618) whose steep concrete stands close around it on three sides, 25,000 people, confetti, a podium in its middle. It does not exist yet: build a horseshoe of steep terraces of our own around it, `unbuilt` or `bare` where the map has the old one.
- City: low flat roofs in ochre, rose, turquoise and raw grey with tanks on them, streets in a grid with ash trees and jacarandas (violet, if only a tint), overhead lines; far towers. Haze of a warm brown at the horizon, over it two volcanoes, one with snow and a thin plume (the far land has them: see that they show). A canal, football fields, an arena with a copper-like roof of our own.
- Grass is short, dry and tired between bends; run-off asphalt with bars in pink, green and orange of our own, papel picado garlands over the paddock, marigolds in beds.
- Long pit straight (first bend at R952): slipstream; huge stands on both sides. Crowd in all colours, big hats few.
- Hours: evening behind the volcanoes' side, thunder clouds building up at noon, rain heavy and short.
- Bends: R952-1016, L1044-1092, R1096-1144, L1783-1843, R1851-1919, R1983-2071, esses L2335 to L2883, R3371-3435, stadium L3555-3618 R3622-3666, long R3722-3950.

### portphillip: around a lake (`melbourne`, n = 13)

- Public park around a long lake in a big city: the road circles it. Black swans, rowing shells and dinghies with white sails on the water, palms (tall thin ones and thick ones along the shore), eucalyptus with pale trunks, big dark figs, cricket ovals with white fences, clubhouses with verandas, a golf course; behind them the skyline 3 km north in silver and blue glass (20,000 buildings are there, 771 towers), beyond the houses the bay.
- Park roads: asphalt patched, painted kerbs, concrete blocks with fences on them, gravel traps in warm yellow, grass right to the edge, green in March but dry in places. Temporary white stands and tents, food trucks, families on the grass banks: banks are flat here, up to 3 m of earth walls.
- Water must look like water from the car: calm, stone edge, the towers mirrored if the page's water can.
- The skyline: ours, by mould or by the map's masses with glass (`flats` of a city are plaster now): agree with mojave on what `land/city.ts` can do.
- Hours: afternoon light from the north-west (southern half of the earth: the sun stands in the north), late golden evening over the bay; a hard cold front as rain.
- Bends: R316-364 (0), L368-516, R1032-1104, L1176-1244, R1404-1460 (3), R1820-1883 L1887-1979, fast sweep along the lake R2007 to R2235, R2415-2531 L2555-2619 flat out, L3239-3331 R3379-3455, R4059-4115, R4299-4407, L4575-4639, R4699-4807.

### klangvalley: heat before the downpour (`sepang`, n = 14)

- Wide road (15 m) through low hills of oil palms: rows of them to the horizon, each one the same dark star from above; the map's woods and open land are broadleaf trees now. A palm of our own exists (`palm`, see notes of Paulista and Gulf): an oil palm is shorter, fuller, with brown stubs. Rainforest rests with tall pale trunks between, red laterite where the earth is cut, ponds.
- One very long stand serves two straights, back to back: L5069-5205 turns around its end (start straight and the one before it run 160 m apart, the pits on the other side). Over it roofs like great leaves or shells on single masts are theirs: ours are folded sails of woven white bands on bamboo-like trusses, repeated over 400 m. That row of roofs is the picture, from the car on both straights.
- Weather is the event: towering clouds, violet light, a wall of rain that comes over the hills, steam from the road when the sun is back. Everything for rain exists (`sky.rs`, `hours.rain`); see that dry to flooded within a race looks right here first. Humid haze, soft shadows, night falls fast.
- Lush wet grass, run-off in asphalt then gravel, kerbs in our own yellow and blue, hibiscus hedges and travellers' palms at the paddock, a mosque-like dome or temple in the far villages only as the map's houses give it; the airport's planes low on the horizon.
- Bends: R592-740 (15), L748-840 (13), down R1004-1192 (0), up R1544-1624 (14), fast L1824-2100 R2104-2276, R2536-2596 R2644-2704 (17), L3113-3196 (13), R3236-3552 (21), L3801-3897, long R4025-4249 (14), L5069-5205 (15).

## Notes: sound

- Shared voices: `@vektor/racing/sound` (`engineLoops`, `engineVoice`, `tyreVoice`; a car's data is `EngineSheet`, `TyreSheet`). The game's mix: `apps/formula/src/sound`.
- For `play`: `music("menu" | "podium" | "off")`, `setVolumes({ master, cars, world, music })`. For whoever adds pit stops: `pitGun()`.
- After a change: `NODE_PATH=$(npm root -g) node src/sound/render.mjs` in `apps/formula` writes WAV files and spectrograms to `/mnt/project-files/formula/sound`.
- Open: the crowd stands at fixed places (`CROWDS` in `hear.ts`), take them from `venue`'s data; who drags and who pulls among the others is guessed from how their speed changes.
- Never heard by a person, never run on a phone or in Safari.

## Notes: feel

- A lap by arrow keys only, in seconds: `node scripts/drive.mjs beginner|casual|quick 4 "trial"` in `apps/formula` (after a change to the car, the help or the hands). The built page itself, about a minute: `PAGE=1 SECONDS=15` before it.
- Where to tune: keys `packages/racing/src/hands.ts`; shake `shake.ts`, cameras `camera.ts` beside it; how much smoke, dust, spray and sparks `LOOKS` in `apps/formula/src/feel/thrown.ts`, how they are lit `packages/engine/src/particles/plumes_draw.wgsl`; blur and heat `Lens.rush`, `Lens.heats`.
- For `play`: `prefs` and `savePrefs` from `src/feel` (steerBy, autoThrottle, sensitivity, rumble, shake, blur, wheel). Assigning a wheel: `feel.inputs.wheel.teach(role)`, result in `prefs.wheel`. The display must clear the pads under `#hud.touching`: speed and map cover them now. Phones have no pause button yet.
- Sparks come from `Car.floor`, smoke, marks and rumble weigh with `Car.load`, blows from the `hit` and `break` cues at their place. A blow in a still: `ticks` a few after it and `settle=8`, as sparks fly only in drawn frames.
- Rain streaks towards a fast camera in every game that uses the engine's plain rain (`rain_vs` in `particles/draw.wgsl`), Deck 9 too.
- Traps: smoke is stepped on the GPU, so a still must run `settle` frames before it shows; heat over the own car bends its wing, so its source lies in front of it.
- Never tried: a real graphics card, a real gamepad's rumble, a real steering wheel, tilt on an iPhone.

## Notes: race

- Whole races of the computers, about ten seconds each: `cargo run --release -p formula --example races [races] [laps] [level] [weather 0..3] [place]`
  (`OWN=1.08` drives car 0 at that pace, `TRACE=1` names hard touches). Look at the spread, touches, sets and wins after each change to the car, the tyres or the drivers.
- Where to tune: tyres `tyres.rs`, wear of a lap `World::begin`, levels `World::skill`, mistakes, failures, damage and limits `rules.rs`,
  stops and strategy `pit.rs`, weather `sky.rs`; how they fight `crates/racing/src/driver.rs` (`chance` decides on a move).
- The computer drives the player's car in the pits, from 70 m before the entry until it is back on the road; `desk.box` calls it in.
- Level 0.7, dry: 6 laps on soft or medium and 10 on medium or hard have no stop, 20 have one. 20 to 40 light touches a race, up to one hard one, every third race loses a car; at 0.9 over 20 laps about 110 and four.
  A driver 1.7 s a lap faster than the field gets from place 20 to 14 in 10 laps.
- Open: a race without stops is mostly won from the first two places. Never driven by a person against the others.

## Notes: cars

- See a car alone, without the game: `node lab.mjs out.png "cars=0,3&view=rear,left&settle=4&tier=low" 800x450` in `apps/formula` (about a minute); `sheet=N` shows a team's picture in 2 s. Views and parameters: top of `src/cars/lab.ts`.
- Teams, numbers, helmets, seats and compounds: `src/cars/teams.ts`; the names there are stand-ins for `play`'s. `teams.test.ts` measures that any two teams differ, also for the colour-blind: a new colour must pass it.
- The picture of the skin runs by metres along the skin from a line on the flank (`datum` in `skin.ts`), not from the top, or letters tear where the airbox begins.
- **Trap:** the engine's pictures do not show on batches with `near` or `far`. So each car writes its matrices only for its level of detail (`index.ts`). Pictures are at most 4096 triangles a batch (`split`) and have to fit pages of 2048.
- Numbers, software only: at the start the whole frame has 169,792 triangles from the own camera (tenth on the grid) and 319,872 from behind all 20 cars (`shot=own,at@4135:0:4:60&ticks=5`), land and road included; a car has about 36,000, 10,000 or 2,500. Emulated iPhone at pixel ratio 2: 163 MB for the whole game, 22 MB of it pictures.
- The player's car has places of its own in every list (`SLOTS` in `index.ts`) and a sharp picture of its own, painted anew when `view.team`, `number` or `helmet` change (`play` writes them; in stills `team=3&number=44&helmet=2`). All other cars lie by team, so the two teams that trade places need no new picture.
- The ghost (`ghost.ts`) is drawn from `view.ghost` in two thicknesses and hides near the camera and the own car. In the lab: `ghost=9` metres ahead, `wear=0.1&more=0.3` for the tyres.
- Tyres have four steps of wear (`WORN`), one material each. The switches between the levels of detail were looked at in pairs of stills just before and behind 13 and 55 m.
- Open: dirt on a car was only seen on its picture, not in a race; the ghost was only seen in the lab, not in a time trial with a tape. Never run on a real graphics card.
- Not solved: seen from behind the grid (`shot=own,at@4135:0:4:60&ticks=5`), the second car on the right, about 22 m away, stands apart from its shadow, and the shadow of its wheels is missing. The sim puts the car on the road (0.29 m, as all others) and in the lab the same car at 22 m has a whole shadow, so look at the sun's maps with road and land. A single `at@` as the first view of a still shows the own camera: put `own` before it.
- Open: tyres do not change with `Car.wear`; dirt on a car was only seen on its picture, not in a race; the levels of detail were never watched while they switch. Never run on a real graphics card.
- A single `at@` as the first view of a still shows the own camera: put `own` before it.

## Notes: land

- The country out of open map data, about a minute: `crates/formula/tool/fetch.py spielberg /tmp/map`, then `country.py spielberg /tmp/map` beside it
  (needs numpy pillow scipy shapely pyarrow). It writes `land.bin`, `country.bin` and `far.bin`; formats at its top. `land.py` is its library. For the
  other tracks: check the names of crops and the tree line, both are Styria's.
- Light: `HOURS` in `src/sky.ts`, on the stage as `mood` (name, lamps). The sim's weather draws clouds and haze over any hour.
- Stills: `mood=dusk` or by view `shot=own@dusk,valley@mist` (with `settle=5` when the hour changes, the sky takes three frames); `without=trees,houses,roads,water,bales`;
  views `valley`, `tauern`, `fields`, `village`. Use `tier=medium`: `high` does not finish here with the trees. Two at a time, four starve each other.
- Trees are in `packages/plants`, shared with Longshadow. Woods far from the road are pictures of six trees (`growGroup`).
- Engine: `Terrain.fields` (worked land), `Terrain.halved` (phones), `Beyond.map` (the true skyline), `Material.translucency` on a layer of the ground (plants: no sheen, light comes
  through), `sun.racing` (outer shadow maps every frame or every second; before, a car's shadow lay metres away from it).
- `trees=2` in a still draws every tree at that level of detail, `trees=9` as its picture: colours of both agree within 6 %. `trees=1` near a wood is too much for the
  engine's lists and loses crowns; the game itself draws that level only from 32 to 90 m.
- Drops on a pane nearer than 0.35 m to the eye (the visor) bend the view little, `panes.wgsl`; with the lens of a windscreen they were black.
- Skyline against the height data: 0.06 degrees off on average, 0.24 at most.
- Emulated iPhone: 209 MB for the whole game, about 65 of it land and trees. Longshadow and Parkour Tag draw the same picture as before, to the pixel, at `medium`.
- Open: never run on a real graphics card, so nobody knows what trees and shadows cost; how levels of trees change while driving was not watched; no cows, no god rays.

## Notes: venue

- `apps/formula/src/venue`. A circuit's data file is `src/circuits/<name>.ts` (types in `plan.ts`): stands, banks, posts, bridges, boards, camping by `s` and side. `arrange.ts` turns it into places, `models/` are moulded in a worker
  and know no track. `prepare` in `ground.ts` shapes the land's heights before it is drawn; it pushes stands back until they are clear of every wall.
- People: `people.ts` over the engine's fans; bodies and poses are shared with football, `packages/people/src/fans`. Marshal posts and their flags: `signals.ts`, stills with `?flag=1..4` (all panels) or `?yellow=<bit>` (one post).
- Stills: `at@95:3:7:-40:28:9` stands at s, d, height and looks at the place so many metres on, across and up. `off=venue` leaves all of this out. Screens show the race only from the third drawn frame on: `settle=3`, more `ticks` than that.
- Traps: a 2D canvas is spoilt whole if a WebGPU canvas is copied onto it before its first frame. White seats or pale steps between people who stand against the light sparkle: keep both dark and dull. In the pits the road's right wall is
  the line of the garage doors.
- Open: camera towers do not turn. Never measured on a real graphics card or phone.

## Notes: road

- The ground from wall to wall is one sheet along the road (`Engine.setTrack`, `packages/engine/src/outdoor/track*`). A pixel knows its `s` and `d` and works out the rest: sheets, seams, rubber, marks, kerbs, lines,
  furrows, water. Nothing follows the mesh. `apps/formula/src/road/lay.ts` makes its points, facts (widths, kerbs, ideal line) and `cover`, a softened map of asphalt, gravel, paint and concrete: an edge is where a share is a half.
- Another circuit needs data only: `src/circuits/<name>.ts`. `none` in a barrier's `base` leaves the wall to venue/.
- `Track.state`: 256 pieces of water beside and on the ideal line, rubber and crumbs. `Track.guide` is the ideal line as arrows, on with `View.line` (`?line`).
- The fragment stage has 16 of 16 textures. More data for the road goes into its uniform or the two maps that are there.
- `sinkUnder` lowers the land where its 4 m grid came through the road; `lay.test.ts` looks at every 2 m.
- Stills throw the sparks of all skipped ticks in the first drawn frame: two golden lines along a car's path. Not in play.
- Grass and pebbles stand from tier `medium` on. The yellow humps are only seen, the sim has none.
- Never run on a real graphics card; the shader's cost there is unknown. To save: `lean` in `track_ground.wgsl` leaves out patches, cracks and texture mixing.
- Open: never run on a real graphics card, so nobody knows what trees and shadows cost; levels of trees were compared in stills, never watched in motion; no cows, no god rays.

## Notes: show

- `apps/formula/src/show`. `index.ts` is the only piece that knows the game. `game.ts` calls `show.direct` before every part: it tapes the frame, or puts another moment of the tape into the sim's floats and words, and answers how much
  time passes in the picture. Its `update` runs after play/ and before feel/ and places the camera. `view.air` says whose picture it is.
- `tape.ts`: 10 words a car; the last 30 s at 30 pictures a second, the whole session at 10 and fewer the longer it lasts; under 9 MB. A part that draws a new number of the sim has to add it there, or replays show the live one.
- `spots.ts` finds camera places beside the road that see it past stands, trees, walls (`air.ts`, a 2 m raster), about a second of work in slices of 1.5 ms, or at once when a scene needs it. `director.ts` chooses car and camera, `operator.ts` is
  the hand on the camera. The director's test runs whole races and counts hidden cars, short shots, cuts while something happens. All tuning at the tops of these files.
- `scenes.ts` flight and podium, `podium.ts` and `drivers.ts` the three people, `deck.ts` replay bar and photo mode, `marks.ts` what the bar can jump to, `crew.ts` the pit crew (its clock is `cars/service.ts`, the seconds of `Car.stood`).
- See it: `shot=own@flight:4`, `own@podium:5`, `own@flag:2` (with `laps=1` and enough `ticks`), `watch&shot=own@tv:80` as the director filmed second 80. `node scripts/strip.mjs out/ 0 60 2` makes a sheet of a race. A pit stop: `99.6 106 0.6 "laps=5&sky=1"`
  (`another()` in `src/show/index.ts` decides which stop is filmed from the pit wall). `node scripts/show.mjs`
  plays all scenes in the page by keys, gamepad and thumb without drawing. Podium alone: `PAGE=podium.html node lab.mjs out.png "view=front&t=4"`, crew: `PAGE=crew.html node lab.mjs out.png "t=0.7"`.
- Traps: the page starts with the flight (`auto`, `bench`, `trial`, `watch` do not), and the start lights wait for it. The phase on the tape goes back: whoever acts on `Word.phase` has to ask `stage.show.busy` first.

## Notes: final

- The built game played by keys, every menu, a weekend with a shower and a stop, a season, the ghost: `PICTURES=0 pnpm --filter @vektor/formula play out/ [part ...]`, half a minute to a minute a part;
  the parts are `opening weekend season trial garage`, and up to three run side by side. `THUMBS=1` before it: the same by fingers on the emulated iPhone, which also fails on a button that is covered or too small.
  Without `PICTURES=0` the scene is drawn for the pictures: minutes a part.
- `scripts/pilot.mjs` is who drives there and in `drive`. It sees the other cars, unlike before. `beginner` meets his match at level 0, `casual` at 0.25, `quick` between 0.5 and 0.75: ask them after each change to the levels (`World::skill`).
- What the computers qualify with is `share` in `World::qualify`; a test holds it to what they drive in a race.
- Found by playing: two blows ended the player's race, now about seven; the rookies were 12 s a lap faster than a beginner; a shower came in the one qualifying lap; F did nothing, and the gamepad's Back both changed
  the camera and called a stop (now d-pad up); a second finger could not press Pause in Safari; thumbs had no way back onto the road.
- Speed test: `?bench`, `src/bench.ts`. That it runs, about 3 min: `pnpm --filter @vektor/formula bench out.png`.
- `play.mjs` with pictures shows menus and display right, but the scene behind them black (something drawn only once is skipped while it does not draw). For the scene take stills, `team=4&number=77&helmet=4` for another car.

## Notes: Lombardy

- The old oval is `venue/banking.ts` (`Venue.banking`): its line, `circuits/monza-oval.json`, runs through the gaps that the mapped woods have to this day. It lies on the land, climbs over 220 m to the bridge at
  3352 and shapes the land under itself (`bed`, called by `prepare`). `banking.test.ts` holds free height, walls, slopes and triangles (27,000, phones 9,000). `show/air.ts` knows it, so no camera looks or flies through it.
- Woods: keys in `monza.json`, explained at the top of `country.py`: `grown` (taller trees, further apart: 17,000 fewer than before), `clear`, `belts`, `lone` (trees that the map has one by one), `oval`, `crops`. Without the keys nothing changes.
- New in `look`: `leaves`, a tint per shape of beech (every second one turns gold; phones have one shape, so one tint), and `crowd`, the colours of shirts.
- A tyre wall must not end inside a tight bend: the rail behind it folds (`build.test.ts` says "faces turn outwards").
- See the oval: `at@3410:45:4:-50:75:3` from the wood, `at@3290:-14:9:62:0:6` the bridge, `valley` its arc between the trees.
- Small stills show dashes of light along backlit trunks and rails: the picture's edges at one sample, on every circuit.
- Never run on a real graphics card.

## Notes: midlands

- `circuits/silverstone.ts`: 21 stands, 10 earth walls with people, the pits' second roof, brick villages, stubble, paler light. Stills: `/mnt/project-files/formula/silverstone/`.
- Flat land gives nobody a view: `Bank.high` heaps an earth wall of so many metres (`heap` in `venue/ground.ts`). Leave it out where hills are.
- `Pits.roof: "wing"` lays a silver blade over the garages (`venue/models/wing.ts`), about 30 triangles a bay. Seats, timber and cladding are repainted by `look.venue`, with the same call as in the model (`seats([..])`).
- `country` in `tracks/<name>.json` steers `tool/country.py`, its head says how: fields where the map has none, shares of crops, hedges round fields, meadows as car parks, buildings and old runways inside the circuit. Without it all is as before.
- Old runways are a road of the kind `concrete` (`land/things.ts`); yards of concrete are `asphalt` in `look.ground`.
- Phones keep at most as many spectators as Styria has (`thinned` in `venue/people.ts`), as many are seen as before.
- Emulated iPhone 222.8 MB, at the most 235.2 while loading (before: 213.8 and 228.6). Own camera on the grid: 302 draws, 690,000 triangles at `medium`.
- Road, walls and the sim are untouched, so races are as balanced as before.
- Open: the crowd's orange and blue are the same everywhere (`COLOURS` in `people.ts`); at the slow left (932) the rail inside comes close to the kerb, as the road's data has it. Never run on a real graphics card or phone; `tier=high` not looked at.

## Notes: ardennes

- Everything of the place is in `apps/formula/src/circuits/spa.ts`; the old pits and the cows, both cheap, in `venue/models/ardennes.ts`. `look.trees` tints leaves and needles for any circuit.
- Woods: four knobs in `tracks/spa.json` for `country.py`: `alone` (metres from the road up to which trees stand one by one), `bushes`, `larches`, `leafy`. They took 13 MB off a phone: one tree costs it 128 bytes and up to
  five entries of 20, each kind with a picture 1.4 MB, and the list of entries doubles, so look for the step. `streams` gives brooks that the map has as lines a width of water.
- Heights: the lowest bend is about 0 m, the start 50, the top of the long climb 102. Mist lies by these heights: in the valleys, not on the hill.
- Light: `evening` is after a shower, `mist` and `rain` are the best pictures: `shot=valley@mist`, `wet=0.9&mood=rain`.
- **Trap:** pads of `things` level the ground up to 14 m around them: too near to a stand they bury it (`ground.test.ts` says so). Stands on the climb have `level: 1`, a step for each bay; `prepare` digs free what the next bay's bank covers.
- `ground.test.ts` now looks whether camp sites and car parks keep off the road: at first caravans stood on it.
- Emulated phone: 218 MB bare, 226 with everything. Open: never seen on a real graphics card or phone; behind some walls the edge of a gravel bed ends in steps when seen from above.

## Notes: isebay

- The bridge is `src/road/bridge.ts`, all of it worked out from the two pieces of road (`crossing` in the circuit's file): `planBridge` finds where the edges meet, `carve` takes the land away from its walls, `buildBridge`
  moulds it, `shadeOf` tells the television what it hides. Another crossing needs only `crossing: { over, under }`, and walls of `concrete` there. Its dimensions are the constants at the top.
- The tests hold 4.85 m between the lower road and the beams: over the outer lane at the western wall there is no more, because the upper road falls towards it. On the bridge the road's ground ends at the barriers (`tight` in `layPoints`).
- Rice and tea: the map knows hardly a field here. `sown` in `tracks/suzuka.json` lets `country.py` lay out parcels on open ground, tea where it is steep. The page has room for 239 fields, so only the nearest are sown. The tool then takes six minutes. What is left over, above all on slopes, becomes wood (`grown`), or the country looks like the Alps.
  `houses`: metres behind the walls without houses. In the page, rice is `wheat` and `barley`, tea `maize`, by `look.ground` and `look.rows`.
- New for every circuit: `look.leaves` (colour of the trees), `look.crowd` (shirts), `look.roofs` (pitch), `look.rows`; models `big-wheel`, `coaster`, `tents` in `venue/models/funfair.ts`, lit at dusk.
- Phones: spectators who would not be drawn are no longer kept in memory (`thin` in `venue/people.ts`), on all circuits. Ise Bay: 225 MB, 238 at its peak.

### Notes: gulf (2026-12-27)

- Night is the first hour (`look.first: "dusk"`): `Hour.night` in `sky.ts` brings the stars. The blue is the day's sky at `sky: 0.5` under a black sun at 4 degrees; lower than 3 the clouds and the sky turn red.
- `venue.masts` puts a mast with a real spot every 42 m by turns left and right (`venue/masts.ts`); the four nearest to the camera throw moving shadows, on phones one. Roof lamps, fill lights under roofs, before garages and under bridges are in `floodlights.ts`, all only where `masts` is set. The engine takes 256 lights: `masts.test.ts` keeps them under 240 and lets no 50 m of road lie dark.
- `look.verge: "gravel"` draws the grass between the walls as sand; the sim still brakes on it like grass.
- Ground: `look.sand` and `dunes` from North Sea, with `spare` for land use that stays flat. The coast lies past the square, so the sea is seen from high up only, and `country.py` leaves the land's heights alone then.
- `venue/models/gulf.ts`: masts, tents (`venue.tents`), lookout tower, refinery, town, pipeline. `venue/models/palm.ts` is a palm for `venue.places`; São Paulo has another one among the land's trees.
- Evening burns the masts at 0.12 only, or the road glows against the sun.
- Measured: 77 to 213 draws and 0.1 to 0.75 million triangles a view at `medium`; emulated iPhone 155 MB, peak 164. Never run on a real graphics card or phone.
- Open: the frame time of a hundred spots on a real phone; the far town and the refinery are small.

## Notes: northsea

- Land: `country` in `tracks/zandvoort.json` takes `ocean` (how far the open sea goes), `beach` (its width), `dunes` (`high`, `front`, `at`: length of
  a wave, `from`: metres from the road) and `tall` (from this height on a large building is a flat-roofed block). `country.py zandvoort /tmp/map` again after a change, then delete `__pycache__`.
- `land/sea.ts`: the engine's sea with swell from tier `medium` on, a flat sheet and ribbons of surf on phones; wind turbines and freighters by `look.offshore`.
- Sand has no texture of its own. The terrain has 16 layers at most, so `look.sand` replaces the painter of crops (`land/sand.wgsl`), and
  covers 10, 11, 12 become beach, open dune and marram through `look.ground`. A circuit can have crops or sand, not both.
- Optional for every circuit: `look.sand`, `look.ponds` (colour of still water), `look.wind`, `look.offshore`, `venue.flares`.
- `venue/flares.ts`: orange smoke in front of the lights, 25 s into the race and from the flag on, not in rain, thinner on phones.
- The banked bends got `apron` 8 and `far` asphalt, so `zandvoort.bin` differs in its surface columns from 831b4728; the line and the heights do not.
- `arrange.ts` is Paulista's, for the narrow paddock. No stand fits at 3110 (road below) and no bank on the right from 1090 to 1240 (crest); the tests say so.
- Phone, emulated: 176 MB, at the peak 182 (limit 205). Eight races of the computer: nobody off the road, best lap 75.5 s.
- Stills: a second view needs `at@s:side:height:ahead:aside:over`; `eye=&at=` never ended here. Smoke shows only after about 50 drawn frames.
- Open: never on a real graphics card or phone, not driven by hand; the smoke never seen at full length.

## Notes: paulista

- Everything of the place is in `circuits/saopaulo.ts`; its city is `land/city.ts` (`look.city`): every building of the map an instance of 40 shapes, stretched to its size, 24,000 of them, on phones the 13,000 that show most.
  Tools: `fetch.py saopaulo /tmp/map`, then once more with `tower lake`; `"city"` in the json (`crowd` in `country.py`). A city has no `houses`; `land/city.wgsl` takes the places of the village's three surfaces, so no layer more.
- `YARDS` and `RED_SOIL` in `country.py` are the layers `mown` and `hay` of the page, dressed by `look.ground` as yards and red earth: a city has no fields. `look.far` says what lies far away.
- `lakes` puts far water where far rock is in `far.bin`, and `look.ground.rock` looks like water. `spikes` takes wrong single summits out of the far heights.
- Palms: `land/palm.ts`, kind `palm`, no texture and no picture; groups by `palms` in the json. `look.crowns` makes umbrellas of beeches.
- Pits with `back` under 90: `arrange.ts` places only what fits on the paved ground, or the paddock floats over the falling hill. On five other circuits single things at the paddock's ends stand 1.7 to 8 m off the land (left as it was).
- South of the equator the noon sun stands in the north: `look.hours`.
- Emulated phone: 194 MB, peak 199. Never run on a real graphics card or phone.

## Notes: hillcountry

- `circuits/austin.ts`: 21 stands, 15 banks with people, pits under the silver blade, straw-coloured land, the evening sun behind the grid so that hill and cars are lit. Stills: `/mnt/project-files/formula/austin/`.
- Models in `venue/models/hillcountry.ts`: lookout, stage, water tower, windpump, cattle fence, and `skyline`, the city in its true size 18 km away. It is an ordinary thing with `behind: 17850`:
  any circuit can have a skyline so, at the `s` where the road's side looks at the city.
- New for every circuit: `marks`, rows of large arrows on the asphalt outside of bends in red, white and blue (`road/marks.ts`); `painted` has only two colours for the whole circuit. They want 12 m of asphalt, a test looks.
- `country` in the json: `low trees` (live oaks instead of tall trees), `savanna` (loose clumps on open land; from 600 m on six trees share a picture), `unbuilt` (circles without houses). The map had the real tower as a house 57 m high: look for such.
  `country.py` now keeps the pits free on the side where they are (Paulista should run it once more).
- The colours of turf and meadow in `look.ground` are times a texture with hardly any blue: dry grass needs two to three times the blue, or it is mustard.
- The hill's stand has `turn: 0.4`, so it looks down the straight at the grid. The region within the long right (4176 to 4568) is outside of the lap: `infield` does not count there.
- Emulated phone: 183 MB, 189 at its peak (182 before). Road, walls and sim untouched. Never seen on a real graphics card or phone.

## Notes: saintlawrence

- Water: `country` in `tracks/montreal.json` has `sea` (metres past the 4 km square up to which rivers, lakes and the ocean go on; the far land sinks under them), `calm` (one level a
  water, the shore above it), `shore` (metres of stones along it), `bare` (places without buildings, for landmarks that are not ours to show). `lone` may be metres from the road.
- `look.water: true` draws real water on phones, too: 6 MB. Without it their water is a flat dark sheet.
- `venue/models/river.ts`: a pavilion, the steel bridge, the skyline, silos, cranes, a freighter, sailing boats, buoys. What floats stands on the bed, `DEEP` under the surface, so put it
  where the water is deeper than 7 m from the shore. The skyline is one model 3 km long; its place is the middle of its front.
- The white wall: `white` in a side of `barriers` paints concrete. It stands 2.4 m from the road there, 4 m elsewhere (`room`); races are as before: walls 0.2 a race.
- After a change to `montreal.bin` build `formula-wasm` before you look at stills: the road is inside it, and new land beside an old road looks nearly right.
- Beside the river (560 to 790 and 1400 to 2000, left) and the basin (3200 to 3880, left) there is no room for stands: 1 to 12 m behind the wall. The paddock covers a part of the inner lake.
- Emulated phone: 186 MB, 189 at its peak. Open: never seen on a real graphics card or phone, not driven by hand, no whole race played in the page.

## Notes: mojave

- Everything of the place is in `circuits/lasvegas.ts`, its hotels in `venue/models/boulevard.ts`: ten, each with one idea, a name in neon (`venue/models/neon.ts`: letters as strokes) and a hall of glass in front.
  A new one is a `Build` that starts with `podium(..)`. Their places are `bare` in the json, as is that of the big ball and of the towers one knows; whoever moves a hotel moves its circle, too, and runs `country.py` again.
- A city at night, for every circuit with `look.city`: `look.towers` with `windows` (light behind all panes), `glass` (skins for all from nine storeys on), `edges` (lines of light on roofs), `streets` (lamps along
  all roads of the map, and the roads in their light). `bare` and `unbuilt` hold for a `city` now.
- Lines of light are a stuff with `lines` and `atNight`: a pixel wide at least, so signs and edges stand still kilometres away. Whatever is pale (`TRIM`, `STONE`, `PAVING`) glows a little at night, or everything between the windows is black.
- What moves is in `venue/boulevard.ts` and writes matrices only: the ring on ORBITA, the great wheel, 33 jets that dance (`dance`), a plane that lands in the south, balls of fire over the pits after the flag.
- `pits.roof: "club"` puts two floors of glass and a party on the garages, for a `bay` of 15.
- Lamps: `masts.every: 44`; with stands and bridges that is near the 240 which `masts.test.ts` allows. A stand more needs a mast less.
- Stills at night take three times as long as by day (a hundred real spots in software): 640x360 to look, 1120x630 to judge.
- Races of the computer: 3 of 6 laps, no hard touch, nobody off the road, best lap 94.3 s. Emulated phone: 118 MB.
- Open: never seen on a real graphics card or phone, not driven by hand; no headlights on the freeway (from the road one cannot see it).
  Stills: `/mnt/project-files/formula/lasvegas/`.

## Notes: portphillip

- Everything of the place is in `circuits/melbourne.ts`; what stands and floats there in `venue/models/portphillip.ts`: dinghies, rowing eights, black swans, a clubhouse with verandas, jetty, cricket ground (its origin is its middle), marquees,
  food trucks, a foot bridge (not placed yet). Stills: `/mnt/project-files/formula/melbourne/`.
- New in the json under `country`: `edge` (the ground crosses a calm water exactly on its outline, by the distance to the line and not to the 4 m samples), `flat` (metres from the road, metres: takes away hills that the radar measured over crowns of trees;
  there was one of 5 m in the park), `gums` (share of large trees that become the kind `larch`). Without the keys nothing changes. `lone` takes the map's 2,500 trees of the park.
- New in `look`: `edge`, a coping of stone all round still water, made in the page from the water's own triangles (`land/edge.ts`); `gums`, eucalypts in place of larches; `towers.tops`, steps, slopes and crowns on the towers of glass.
  The glass is Las Vegas' (`bec8a02c`, merged here).
- Where asphalt, gravel and grass meet and none has half, the engine draws nothing, which was a small black patch at the end of gravel beds. The map of grounds (`layCover` in `road/lay.ts`) closes it for all circuits.
- What floats must lie 7 m from the shore. A pad of `things` is level around the origin of its model, also under a stand on the other side of the road: a large pad with its origin at the edge buried one.
- The afternoon sun stands at 297 degrees, 21 high: from 274 the main stand put the whole grid into its shade.
- Banks need trees behind them (`belts` from 43 m on), or the park looks like a meadow. No boards along the lake: they hide it from the car.
- Emulated phone 135.5 MB, also at its peak (125 before). Road, walls and sim untouched; three races of the computer: 0.3 hard touches, nobody off the road, best lap 86.9 s.
- Open: never run on a real graphics card or phone, not driven by hand; the boats stand still; `tier=high` was not looked at.

## Notes: anahuac

- `circuits/mexico.ts`. The stadium is `venue.bowls`: a line in the world with rounded corners, and `venue/bowl.ts` sweeps two steep tiers, their seats, people, a painted colonnade behind and level ground along it. It rises to the right of who
  walks along its line. `shells` puts umbrellas of thin concrete over it. Any circuit can have such a stand where a straight tribune does not fit.
- Also new for every circuit: `venue.placed`, things by x, z and yaw in the world; `look.town`, colours of a city's plaster, `flat` for no tiled roofs; `look.arrows`, the three colours of `marks`; `look.snow`, the line of far snow.
- Models in `venue/models/anahuac.ts`: `shell`, `stadium-gate` (53 m between its feet, a "bridge"), `sun-stage`, `paper-garland` and `paper-street` (across the road, 52 m), `copper-hall`, `football-pitch`, `marigolds`, `market`.
- `country` in the json: `level` evens out the square, because the radar took roofs and trees for hills (the lake bed was 46 m high and low, now 13); `reach` 78 km instead of 40, so the far land holds both volcanoes (65 and 53 km away) with their
  true shape and bearing; `raised` draws what lies past 42 km 1.6 times higher, as a long lens shows it: that is the only thing here that is not true; `timber` puts wood and bare rock on their slopes, where the map of what grows ends.
- Haze: hardly any per metre (`haze` 0.000014, or 60 km swallow everything), the smog is `mist`, a layer that one looks over.
- The road's line is untouched. Walls in the stadium stand closer (15 to 20 m instead of 26, `run` 12), so that the steps do; races of the computer after it (6 of 3 laps, 20 cars): 0.7 hard touches a race, no walls, never off the road, best lap 81.5 s.
- Emulated phone 142 MB (132 before the work, limit 150). Never seen on a real graphics card or a real phone.
- One load of a still takes about four minutes in software here: many views in one call.

## Notes: riviera

- Tunnel: `Circuit.tunnel` in `circuits/monaco.ts`, built by `road/tunnel.ts` along the road: ceiling 5.7 m, lamps, open between pillars from `open` on. No rain on the lens in there (`coverOf`,
  `sky.ts`) and a dry road for the sim: the same metres stand in `ROOFS` in `crates/formula/src/track.rs`. Change both.
- `Circuit.terraces` (`land/terraces.ts`): walls that hold a hill, one or two steps, arches with shops. The land's grid of 4 m cannot be steep, so it is lowered behind the face and paved over;
  another road close behind ends the paving. Height comes from the land 12 to 17 m behind the face.
- Harbour: `harbour`, `tide` and `quay` in `country` of `tracks/monaco.json` make walls of the coast ("quays" in country.bin); `land/harbour.ts` draws them and berths the boats of
  `land/boats.ts` by itself wherever there is room (`look.boats`). They move a little; guests stand on the large ones.
- Town: `look.city: "riviera"` takes `land/riviera.ts` and `riviera.wgsl` in place of São Paulo's houses, no texture layer more; the crop's layer holds cut stone (`ashlar.wgsl`).
  `city.streets` keeps houses up to `houses` metres from the wall, `storeys` guesses heights by area, `crags` turns steep slopes into bare rock, near and far.
- `land/walks.ts`: whatever land/ builds can say where people stand on it and what blocks a camera; `venue/people.ts` and `show/air.ts` read it.
- Barriers: kind `fenced`, a rail with the fence of the concrete. Where two roads lie back to back (1282 to 1316, left) only one has the fence.
- `venue/models/riviera.ts`: palace, fountain, lamp, kiosk, scooters, all ours. No stand fits on the left between 1970 and 2700: the water begins behind the wall.
- Computers: 3 races of 6 laps, 1.3 hard touches a race, nobody off the road, best lap 72.6 s. Emulated phone 135 MB, limit 150.
- Stills load slowly here: two at once need three minutes before the first picture. Open: never seen on a real graphics card or phone, not driven by hand, no race played in the page.

## Notes: klangvalley

- `circuits/sepang.ts`; models in `venue/models/klang.ts`: `sail` (one pleat of the woven roof, two bays wide, `sailAt` is its surface), `basket-tower`, `hibiscus`, `travellers-palm`, `shade`, `airliner`.
- New for every circuit in `venue`: `sails` (those roofs over the `main` stands, which are then built without their own; an even number of bays to a level), `runway` (planes that take off, `venue/planes.ts`), `storms` (`venue/storm.ts`:
  a wall of rain that needs the two minutes of the forecast to arrive and leaves on the other side; steam over a wet road once the rain is over).
- Oil palms: `oil` in `country` of the json, head of `country.py`. Sixteen in rows are one picture (`grove`, `growGrove` in `land/palm.ts`), single ones (`oil`) near the road. The lattice stands in both files.
- **Trap:** every mesh of a tree or thing within its `far` takes places in the engine's list, behind the camera too. At 65,536 it is full and models vanish without a word (here a garage). "pieces hidden" in a still tells: 54,000 was
  too many, now 15,000. Single trees therefore become pictures from 260 m on.
- The stands of the two straights stand back to back with 1 to 9 m between their roofs up to s 4750; further on there is room only for an open one.
- Sun: `from` 281, or the pits throw their shadow over the grid. Rain is violet by `hours.rain`.
- Stills of rain front and steam need `settle=70` (`sky=1&ticks=300`, `sky=3&ticks=7500`): a cloud shows only a second after it was made. Several views in one load are far cheaper than several loads.
- Emulated phone: 133 MB. Road, walls and sim untouched. Never seen on a real graphics card or phone, not driven by hand.
- For every circuit: where asphalt, gravel and grass meet, no ground covered half and the page stayed black; `layCover` now gives the least share to the other two. Slivers a hand wide are left along
  gravel, because the shader's `fringe` pulls both edges back at once. The cure is in the engine, not done here: in `track_ground.wgsl`, before `w /=`, give the largest share weight if all three are near 0.
- `"plain worship": true` under `country`: no European steeples in a country without them.
