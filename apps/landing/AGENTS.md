# Landing page

Astro 7 static site with cascivo, from the hull piece `astro-site`. The page is static HTML; the only
hydrated island is `Play` (`src/components/play.tsx`). `pnpm build` writes everything a static host
needs to `dist/`, the game included.

- **The game** is `@vektor/client`'s build, copied to `public/play/` by `scripts/game.mjs`. The page
  loads it into an iframe when somebody presses a play button and removes it when they leave. Links
  with `data-play="solo"` or `"online"` open it anywhere on the page; without script they are links.
- **Solo** passes `?offline`, so a static host never sees a connection attempt. **Online** is offered
  once a server answers: `/ws/info` on the same host, or `/healthz` of `PUBLIC_GAME_SERVER`
  (`wss://host/ws`, read at build time). That server must list the page's origin in
  `ALLOWED_ORIGINS`. The probe only sees that the host answers, not with what.
- The page's own query reaches the game: `?tier=low`, `?server=...`.
- UI: cascivo first. `@cascivo/react` and `--cascivo-*` tokens before own markup or CSS; no Tailwind,
  CSS-in-JS or other component library. Own CSS stays in `@layer cascivo.deck9`; state is signals.
  Docs without the website: `npx -y @cascivo/docs <component>`.
- Compose cascivo in a `.tsx` file and use that. A `@cascivo/react` export with children breaks when
  used straight from `.astro`, and hydrating one ships the whole library.
- Stills: `src/stills/*.webp`, taken with the client's `shot` script at 16:9 and saved as WebP; the
  build makes the sizes. Hero: `shot=x&eye=-16.6,1.15,-1.6&at=-18.3,0.8,3.8&throttle=0&steer=0&ticks=30`.
  Hide `#hud` first.
- No `wrangler.jsonc` on purpose: the preview workflow deploys every app that has one. Hosting is in
  `packages/cloudflare`.
- oxlint and oxfmt skip `.astro` files; review them by hand.
