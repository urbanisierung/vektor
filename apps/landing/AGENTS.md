# Landing page: the Vektor site

Astro 7 static site with cascivo, from the hull piece `astro-site`. `/` shows the engine and one card for each of the
twenty-six games and the museum; `/deck9/`, `/tag/`, `/heist/`, `/longshadow/`, `/crashloop/`, `/formula/`, `/hudson/`, `/gallery/`, `/football/`, `/wayleave/`, `/greenwave/`, `/rugrailway/`, `/happypath/`, `/keeplight/`, `/kettlerun/`, `/plumb/`, `/secondhand/`, `/tidewright/`, `/knell/`, `/fairshare/`, `/tubthumpers/`, `/slowacre/`, `/hueandcry/`, `/thaw/`, `/nightcap/`, `/lostproperty/` and `/shortcut/` are their pages (`layouts/GamePage.astro`, colours per
`data-mood` in `styles/page.css`; `tag` and `rugrailway` are light). The pages are static HTML; the only
hydrated island is `Play` (`src/components/play.tsx`). `pnpm build` writes everything a static host
needs to `dist/`, the game included.

- **The list of games** is `src/lib/shelf.ts`: kind, two short sentences, still and colour of each, in the order shown. The front page's cards
  and the bar's "All games" (a `popover`, no script) both come from it. A new game: an entry there and in `GAMES`; the count follows.
- **The games** are the builds of `client`, `tag`, `heist`, `longshadow`, `crashloop`, `formula`, `hudson`, `gallery`, `football`, `wayleave`, `greenwave`, `rugrailway`, `happypath`, `keeplight`, `kettlerun`, `plumb`, `secondhand`, `tidewright`, `knell`, `fairshare`, `tubthumpers`, `slowacre`, `hueandcry`, `thaw`, `nightcap`, `lostproperty` and `shortcut`, copied to
  `public/{,tag/,heist/,longshadow/,crashloop/,formula/,hudson/,gallery/,football/,wayleave/,greenwave/,rugrailway/,happypath/,keeplight/,kettlerun/,plumb/,secondhand/,tidewright/,knell/,fairshare/,tubthumpers/,slowacre/,hueandcry/,thaw/,nightcap/,lostproperty/,shortcut/}play/`
  by `scripts/game.mjs`. A page
  loads one into an iframe when somebody presses a play button and removes it when they leave. Links
  with `data-play="solo"` or `"online"` open it anywhere on the page, `data-game` names which (`/` has
  one `Play hub`); without script they are links. Facts in the copy come from the games' code: check
  them when rules or controls change.
- **Phones and tablets** (`HANDHELD` in `lib/phone.ts`) open the game's own page instead of the iframe. `scripts/game.mjs`
  gives each `play/` folder a manifest, Apple's tags and icons from `src/icons/` (made once from the stills with sharp).
- **The engine's own page**, Vektorama, is `/engine/` (`pages/engine/`, `components/engine/`, `layouts/EnginePage.astro`, `styles/engine.css`; it shares no
  style with the games' pages). The page takes its colours from the hour on the slider (`data-light`).
  - The docs are `README.md`, `AGENTS.md` and `docs/*.md` of `packages/engine`, rendered at `/engine/docs/<name>/` and served as Markdown at
    `<name>.md`, in `llms.txt` and `llms-full.txt`; `src/api.ts` is `api.txt`. Change them there, never here.
  - `src/engine/scene.ts` is the live scene, and the page prints that file: keep it short, and only on the engine's public entry points. Its stills
    `engine-{noon,evening,night}[-tall].webp` show `setHour(11 | 17.3 | 21)`, `turn(0)`, `look(shape)` at 1600x900 and 780x1400 after ten frames:
    retake them when the scene changes.
  - Name, address and whether npm has the package: `src/lib/engine.ts`. The size of 180 kB is that scene with the engine, built and gzipped (`scene.*.js`); the other 180 kB are the engine's `parts`.
- **Solo** passes `?offline`, so a static host never sees a connection attempt. **Online** is offered
  once `/ws/info` answers on the same host, or at once when there is a `PUBLIC_GAME_SERVER`
  (`wss://host/ws`, read at build time). That server must list the page's origin in
  `ALLOWED_ORIGINS`. The probe only sees that the host answers, not with what.
- **Longshadow** is `soloOnly` in `GAMES` (no online button) and opens with `?free` (all hours), until bells
  can be rung; then drop `query` and update the page copy.
- **Hudson** is `soloOnly` too. It has no start menu: it counts as up once its loading picture has gone. The map
  credit stays on its page and on `/`.
- The page's own query reaches the game: `?tier=low`, `?server=...`.
- UI: cascivo first. `@cascivo/react` and `--cascivo-*` tokens before own markup or CSS; no Tailwind,
  CSS-in-JS or other component library. Own CSS stays in `@layer cascivo.vektor`; state is signals.
  Docs without the website: `npx -y @cascivo/docs <component>`.
- Compose cascivo in a `.tsx` file and use that. A `@cascivo/react` export with children breaks when
  used straight from `.astro`, and hydrating one ships the whole library.
- Stills: `src/stills/*.webp`, taken with the client's `shot` script at 16:9 and saved as WebP; the
  build makes the sizes. Hero: `shot=x&eye=-16.6,1.15,-1.6&at=-18.3,0.8,3.8&throttle=0&steer=0&ticks=30`.
  Hide `#hud` first.
  `tag-*`, `heist-*` and `longshadow-*` come from those games' `shot` scripts (`hudson-hero`: `shot=harbour&tier=medium&hud=0`; `-wasp`: `shot=own&start=1&aircraft=2&view=cockpit`, `-bridges`: `hour=16`, `-night`: `shot=midtown&hour=20`); replace under the same names and check
  the alt texts.
  `crashloop-*` come from `apps/crashloop/src/building/views.ts` (`tier=high&settle=8`, 1280x720, eight minutes each without a graphics card: hero `lobbyin`, desk `mydesk`, `kitchen`, nodes `nodesaisle`, `grandma`, `orbit`, `noc`,
  vault `vaultinside`; `terminal` is a picture of the game's `play` script); replace under the same names.
- `football-*` come from `apps/football` `shot` (hero, night: `shot=own@walkout:6,own@lineup:3&home=lanterns&away=belvedere&sky=rain&hour=21&tier=high`; pitch, corner:
  `shot=own,middle&hour=18&ticks=700&seed=3&tier=medium`), `wayleave-*` from `apps/wayleave` (hero: `shot=crossing&town=moving&days=400&day=140&hour=9.5&sky=clear&tier=high&settle=14`; avenue, skyline:
  `shot=avenue,skyline&town=parade&days=300&tier=medium&settle=8`), all with `hud=0`.
- `formula-*` come from `apps/formula` `shot`, 960x540, `hud=0` (hero `shot=own&ticks=1700`, start `shot=own@dusk&ticks=5`, cockpit with `camera=cockpit`, `shot=valley`).
- `keeplight-*` come from `apps/keeplight`: commands in `docs/plan/keeplight.md`.
- `kettlerun-*` (hero, pond, cellar, roofs) and its icons are still copies of Keeplight's: replace them under the same names and check the alt texts.
- `greenwave-*` come from `apps/greenwave` `shot`: commands in `docs/plan/greenwave/README.md`.
- `rugrailway-*` come from `apps/rugrailway` `shot`: commands in `docs/plan/rugrailway.md`.
- `happypath-*` come from `apps/happypath` `shot`: commands in `docs/plan/happypath.md`.
- `tidewright-*`, `knell-*`, `fairshare-*`, `tubthumpers-*` and `slowacre-*` come from those games' `shot`, 1600x900, `hud=0`: commands in `docs/plan/legends/`.
- `hueandcry-*`, `thaw-*`, `nightcap-*`, `lostproperty-*` and `shortcut-*` likewise: commands in `docs/plan/classics/`.
- `gallery-*` come from `apps/gallery` (`pnpm --filter @vektor/gallery shot`): hero `shot=hall`, `long`, `gold`, `valley`.
- A game with `soloOnly` in `GAMES` (all but Deck 9, Parkour Tag and Drone Heist) gets no online button and no server probe.
- No `wrangler.jsonc` on purpose: the preview workflow deploys every app that has one. Hosting is in
  `packages/hosting`.
- oxlint and oxfmt skip `.astro` files; review them by hand.
