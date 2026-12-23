# Deck 9 on Cloudflare

One Worker, `deck9`: the landing page and the games are static files, the game server runs in one
Container behind `/ws` (Deck 9), `/ws/tag` and `/ws/heist`. The page and the server come out of the same image build
(`crates/server/Dockerfile`), so they always speak the same protocol version.

## Go live

Needs the Workers Paid plan (5 USD a month; Containers are not in the free plan), a running Docker,
Node and pnpm. No Rust.

```bash
pnpm install
pnpm --filter @vektor/cloudflare exec wrangler login      # once
pnpm --filter @vektor/cloudflare run deploy               # `run` matters: `pnpm deploy` is another command
```

The address is `https://deck9.<account>.workers.dev`. The first deploy can take some minutes until the
container is ready; the page and solo play work at once. Then open the address in two windows and
join online in both.

- **Own domain:** add `"routes": [{ "pattern": "deck9.example.com", "custom_domain": true }]` to
  `wrangler.jsonc`, for a domain in the same account, and deploy again. Cloudflare makes the DNS record
  and the certificate.
- **Update:** the same `deploy`. It ends running matches: players are disconnected and reconnect.
- **Try it first:** `pnpm --filter @vektor/cloudflare run dev`, then <http://localhost:8787>.
- **Logs:** `pnpm --filter @vektor/cloudflare exec wrangler tail`, or the dashboard.
- **Take it down:** `pnpm --filter @vektor/cloudflare exec wrangler delete`, then look with
  `wrangler containers list` whether the container application is gone too.
- **Deploy on every merge, without Docker at home (not tried yet):** connect the repo to the Worker in the
  dashboard (Settings, Builds) with the root directory `packages/cloudflare` and the deploy command
  `pnpm run deploy`.

## Cost

Prices of December 2026, on top of the 5 USD; check them on
<https://developers.cloudflare.com/containers/platform/pricing/>. The page itself costs nothing.

- The container runs only while somebody plays online, and 2 minutes longer (`IDLE_MS`). The first
  player after a break waits for it to start.
- While it runs: about 1 cent an hour, up to about 2.5 with 128 players. The plan includes 25 hours a
  month of memory, which is the largest part.
- 128 players (16 rooms, `MAX_ROOMS`) took 19 % of one CPU and 5 MB in a cloud test; `basic` allows
  25 % and 1 GiB. For more, set a larger `instance` in `src/server.ts`.

## Limits

- One server in one place, near whoever connects to it first, so make the first online connection from
  where most players are. It stays there. To move it, change the name `main` in `src/index.ts`.
- Containers take no UDP: always WebSocket, never WebTransport.
- `CLIENT_IP_HEADER` is set (`src/server.ts`), so the limit of 8 sessions counts per player address.
