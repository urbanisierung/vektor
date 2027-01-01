# Vektor

A small WebGPU engine and twenty-six games and a museum made for it:

- **Deck 9**: 4 to 8 cars drift and hunt each other through a rain-soaked parking garage at night.
- **Parkour Tag**: first-person tag for up to 8 runners in a sunlit concrete courtyard.
- **Drone Heist**: up to four drones against one or two guards in a museum after midnight.
- **Longshadow**: an open world of 2 x 2 km for one player. The sun has stood still for 23 years: what light touches goes on, what lies
  in shade is held, and you turn the light.
- **CrashLoopBackOff**: you are on call in a building that is a Kubernetes cluster, and repair it with the real kubectl.
- **Purple Sector**: race a single-seater against nineteen others on a circuit with the true shape of a real one, over a whole weekend: qualifying,
  tyres, pit stops, changing weather. For one player.
- **Hudson**: fly a light aircraft, a seaplane or a small helicopter over the real New York, built from open map data, at any hour and
  in any weather. For one player.
- **Floodlight**: football, eleven against eleven, with sixteen invented clubs from European cities: friendlies, a cup, a league, penalties, training.
  For one player, or two at one screen.
- **Wayleave**: a city builder. Draw roads, paint zones, watch who moves in; ten scenarios with a story and free play on fifteen lands.
- **Green Wave**: a street race through New York at night against five rivals. Traffic lights run in waves: green charges the boost, at red the cross traffic comes.
  A finished drive goes to a friend as a link, no server needed.
- **Rug Railway**: a toy railway for children from about four to seven. Draw a line on the rug and it becomes wooden track; one tap gets in. Nothing to read, nothing to lose.
- **Happy Path**: a puzzle game in worlds made of BPMN files. Every shape is an island, every flow a bridge; you are the token, a hare, and redraw the process
  while you stand in it.
- **Keeplight**: learning cards as a night flight. Every card is a lamp on an island and burns as brightly as you know it. Paste your own words, sums
  and dates, share a set as a link; no accounts, no server.
- **Kettle Run**: a jump-and-run. Tilly, a young otter in a yellow raincoat, carries the forgotten kettle home from a picnic. Water is her health and
  the kettle's steam; eight levels.
- **Plumb**: a puzzle on a hanging mobile, a first test with five islands. Pim the dormouse walks, lifts and throws, and every weight tips the world.
- **Second Hand**: a night on a giant clock that repeats every thirty seconds. Each time one more gate opens, and each time you fight beside everybody
  you have been before. Eight loops a night, a new night for everybody each day.
- **Tidewright**: islands of six-sided columns against the sea. Dig, gather, build dikes; every night the water comes higher, and what stays dry is yours.
- **Knell**: hard, fair duels in a drowned cathedral city. Every foe counts its blow in with a bell, and whoever listens stills it on the last stroke.
- **Fair Share**: a first-person puzzle. A glove takes size from one thing and gives it to another, and the sum never changes. 34 rooms and one more every day.
- **Tub Thumpers**: toy boats, a big ball and real waves in a giant bathtub. Leagues, cups and drills, alone or two at one screen.
- **Slowacre**: a small farm on the back of a very old tortoise who walks through the country. Places instead of seasons, ten neighbours, an end.
- **Hue and Cry**: a city caper seen from above. The police know only what somebody really saw: repaint the car, change your coat, and it was somebody else.
- **Thaw**: a jump-and-run with a figure that has weight, in a palace of ice that stands for one hour. Early and late open different ways.
- **Nightcap**: a whole town sleepwalks over the roofs. Give one of them a dream, and it passes on like a yawn. 45 nights, one a day, and a workshop.
- **Lost Property**: a point-and-click comedy about the office where everything lost arrives, tempers, voices and the thread included.
- **Shortcut**: a gnome mows a hedge maze by night while its topiary animals give chase. Long grass hides, short grass is quick.
- **After Hours**: a museum after closing time, eight rooms with real paintings, gold screens and scanned sculptures from Smithsonian
  Open Access (CC0). Walk, look closely, step into one of the frames.

- `crates/sim`: deterministic 60 Hz physics, rules, wire protocol and prediction (Rust, `no_std`)
- `crates/sim-wasm` + `packages/sim-wasm`: the same sim in the browser, read through shared memory
- `crates/server`: authoritative server
- `packages/engine`: the renderer, raw WebGPU, no dependencies; for other products it is the npm package `vektorama`, [how to use it](packages/engine/README.md), MIT license
- `apps/client`: Deck 9
- `crates/{tag,heist}`, `apps/{tag,heist}`: rules and screen of these two games
- `crates/longshadow`, `apps/longshadow`: rules and screen of Longshadow, which needs no server
- `crates/{formula,formula-wasm,racing}`, `packages/{formula-wasm,racing}`, `apps/formula`: rules, cars and screen of Purple Sector, no server
- `crates/{hudson,hudson-wasm}`, `packages/{hudson-wasm,newyork}`, `apps/hudson`: flight, the city as data and screen of Hudson, no server
- `crates/{football,football-wasm}`, `packages/{football-wasm,people}`, `apps/football`: rules, people and screen of Floodlight, no server
- `crates/{wayleave,wayleave-wasm}`, `packages/wayleave-wasm`, `apps/wayleave`: economy and screen of Wayleave, no server
- `crates/{greenwave,greenwave-wasm}`, `packages/greenwave-wasm`, `apps/greenwave`: rules and screen of Green Wave, no server; car, road and
  drivers come from `crates/racing` and `packages/racing`, the city from `packages/newyork` and `apps/hudson`
- `apps/rugrailway`: Rug Railway, rules and picture in TypeScript, no server
- `apps/happypath`: Happy Path; `src/rules` and `src/cases` are a playable BPMN of their own, `src/world` builds a world from any such file
- `apps/keeplight`: Keeplight; `packages/plants` has the trees, grass and ground that it shares with Longshadow
- `apps/kettlerun`: Kettle Run; levels and rules in TypeScript, no server
- `apps/plumb`: Plumb; the mobile hangs in `packages/physics`, no server
- `apps/secondhand`: Second Hand; rules in TypeScript, no server
- `apps/{tidewright,knell,fairshare,tubthumpers,slowacre}`: Tidewright, Knell, Fair Share, Tub Thumpers, Slowacre; rules in TypeScript, no server
- `apps/{hueandcry,thaw,nightcap,lostproperty,shortcut}`: Hue and Cry, Thaw, Nightcap, Lost Property, Shortcut; rules in TypeScript, no server
- `apps/gallery`: After Hours; `scripts/assets` there prepares the works
- `crates/{solid,netplay}`, `packages/shell`: what the games share: collision, netcode, page frame
- `apps/crashloop`: CrashLoopBackOff; `packages/cluster` simulates its Kubernetes, `packages/kubectl` is the original
  kubectl as WebAssembly (the build needs Go), `packages/incidents` has its ten incidents with all texts
- `packages/arena`: the same incidents as a benchmark for AI agents, over MCP; [how to play](packages/arena/README.md)
- `apps/landing`: the landing page ([cascivo](https://cascivo.com) on Astro) with the games under `/play/`, `/tag/play/`, `/heist/play/`, `/longshadow/play/`, `/crashloop/play/`,
  `/formula/play/`, `/hudson/play/`, `/gallery/play/`, `/football/play/`, `/wayleave/play/`, `/greenwave/play/`, `/rugrailway/play/`, `/happypath/play/`, `/keeplight/play/`, `/kettlerun/play/`, `/plumb/play/`, `/secondhand/play/`,
  `/tidewright/play/`, `/knell/play/`, `/fairshare/play/`, `/tubthumpers/play/`, `/slowacre/play/`,
  `/hueandcry/play/`, `/thaw/play/`, `/nightcap/play/`, `/lostproperty/play/`, `/shortcut/play/`
- `packages/hosting`: the page on Cloudflare, the server on Fly.io; [how to go live](packages/hosting/README.md)

![A red coupe on the wet floor of a parking garage at night](apps/landing/src/stills/hero.webp)

```bash
bash scripts/setup.sh                      # once
pnpm build                                 # builds sim.wasm, the client and the landing page
pnpm --filter @vektor/client dev           # Deck 9, alone; the others: @vektor/tag, @vektor/heist, @vektor/longshadow, @vektor/crashloop, @vektor/formula, @vektor/hudson, @vektor/gallery, @vektor/football, @vektor/wayleave, @vektor/greenwave, @vektor/rugrailway, @vektor/happypath, @vektor/keeplight, @vektor/kettlerun, @vektor/plumb, @vektor/secondhand, @vektor/tidewright, @vektor/knell, @vektor/fairshare, @vektor/tubthumpers, @vektor/slowacre, @vektor/hueandcry, @vektor/thaw, @vektor/nightcap, @vektor/lostproperty, @vektor/shortcut
cargo run --release -p server              # next to it: online play, port 8080
pnpm --filter @vektor/landing dev          # the landing page, with the last built game
pnpm check                                 # lint, format, types, tests
```

Only the engine has a license for others: MIT, `packages/engine/LICENSE`. The games and their contents have none.

The city's data (`packages/newyork/data`) holds data © OpenStreetMap contributors and Overture Maps Foundation under the ODbL, see
[its README](packages/newyork/README.md).

**Play online on one machine:** run the server and the client's `dev`, then open the game in two
windows side by side (a hidden tab stands still). The countdown starts with the second player.
The landing page's own `dev` has no server behind it. To get everything on one port, as in production:

```bash
docker build -f crates/server/Dockerfile -t deck9 . && docker run -p 8080:8080 deck9
```

Keys of Deck 9; the pages of the other games list theirs.

| Action        | Keyboard          | Gamepad           |
| ------------- | ----------------- | ----------------- |
| Drive         | WASD or arrows    | Triggers, stick   |
| Handbrake     | Space             | A                 |
| Boost         | Shift             | X                 |
| Horn          | H                 | Left stick press  |
| Reset the car | R, standing still | Y                 |
| Look back     | C                 | Right stick press |
| Pause         | Esc or P          | Start             |

Phones and tablets get on-screen controls: drag on the left to steer, pedals and buttons on the right.

Add to the game's address: `?stats` for live timings against the budgets, `?tier=low|medium|high|ultra`,
`?scale=0.7` for a fixed resolution, `?offline`, `?server=wss://host/ws`.

With `?offline` you play solo against up to seven computer drivers, set in the game menu under
Opponents and Skill. Stills take them from the address: `?shot=hall&opponents=3&skill=2`.

Stills and an end-to-end match in headless browsers: [docs/agents/project.md](docs/agents/project.md).

Needs Node 22.18 or later, pnpm, stable Rust, Go, and a browser with WebGPU.
The plan is in [docs/plan](docs/plan/README.md).
