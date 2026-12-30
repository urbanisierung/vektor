# Hosting

`README.md`: deploy, cost, limits. `.github/workflows/deploy-page.yml` deploys the server, then the
page; without the secret `FLY_API_TOKEN` the page alone, solo play only.

- Page: `scripts/page.mjs` builds `apps/landing` with `PUBLIC_GAME_SERVER` from the app name in `/fly.toml`,
  into `dist/`, and writes the address into the online games' pages (`<meta name="game-server">`). `_headers` holds the cache rules; a new game adds its `play/assets/`.
- `scripts/headers.mjs` adds the security headers to `dist/_headers` at the build, with a hash for every script that stands in the HTML. A page may load only from
  itself, the game server and what is listed there; `headers.test.mjs`. After a change to it, or for a new game: `GAME_SERVER=none pnpm --filter @vektor/hosting page`, then `... policy [game ...]` opens
  all pages and games in Chromium with those headers.
- Server: `/fly.toml`, the ordinary image. `STATIC_DIR` is empty there, so there is no second copy of the page
  that would wake the machine.
- `scripts/bots.mjs` speaks the wire format by hand: Hello, Inputs, Ping, and the start of Snapshot. The
  version comes from `crates/sim/src/protocol.rs`; a change of those packets changes it too.
- Here and not in `apps/`, because the preview workflow deploys every `apps/*/wrangler.jsonc`.
- WebTransport is off: on Fly.io UDP needs a paid address of its own.
- Copy Fly.io's processor limit: `docker run --cpu-period 80000 --cpu-quota 5000 -m 256m ...`.
