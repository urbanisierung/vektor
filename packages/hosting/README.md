# Deck 9 online

- **The page and the game** are files on Cloudflare Pages: free plan, no code, nothing to keep running.
- **The game server** is one small machine on Fly.io, set up in [`fly.toml`](../../fly.toml). It sleeps while
  nobody plays online, and the first player wakes it. A visit to the page does not.

## Go live

Needs Node, pnpm and Rust (`bash scripts/setup.sh`), and [flyctl](https://fly.io/docs/flyctl/install/).
No Docker: Fly.io builds the image.

```bash
fly auth login                                            # once
fly apps create deck9                                     # once
pnpm --filter @vektor/hosting exec wrangler login         # once
pnpm --filter @vektor/hosting run deploy                  # `run` matters: `pnpm deploy` is another command
pnpm --filter @vektor/hosting run bots                    # fills a match, says SMOOTH or NOT SMOOTH
```

`deploy` does the server first, then the page, from the same commit. Always use it for an update: page and
server refuse each other when their protocol versions differ. Running matches end, and players with
the old page open have to reload.

- **The name `deck9` is taken on Fly.io:** choose another one and change `app` in `fly.toml`. The page
  takes the address from there.
- **The address** is `https://vektor-deck9.pages.dev`, from the Pages project in `wrangler.jsonc`. `fly.toml`
  has it in `ALLOWED_ORIGINS`; the server refuses players from any other page.
- **Own domain:** add it in the Cloudflare dashboard (the project, Custom domains), add
  `https://deck9.example.com` to `ALLOWED_ORIGINS`, and deploy.
- **Region:** Frankfurt, `primary_region` in `fly.toml`. Players far away have more delay.
- **Never two machines.** Matches live in the memory of one. `fly scale count 1` if there are ever more.
- **Logs:** `fly logs`. **Take it down:** `fly apps destroy deck9` and
  `pnpm --filter @vektor/hosting exec wrangler pages project delete vektor-deck9`.

## From GitHub

The workflow `deploy-page` deploys on every merge into `main` or by hand (Actions, deploy-page, Run workflow). It
needs GitHub Actions switched on and these repository secrets (Settings, Secrets and variables, Actions):

- `CLOUDFLARE_API_TOKEN`: a Cloudflare API token for this one account with the permission
  Account, Cloudflare Pages, Edit.
- `CLOUDFLARE_ACCOUNT_ID`: the account's id, from the address of its dashboard.

- `FLY_API_TOKEN`: from `fly tokens create deploy -a deck9`, after `fly apps create deck9`. With it every merge
  updates the server, then the page. Without it the page has no server: "Play online" and the private rooms
  are off, also after a `deploy` by hand.

The page alone, by hand: `GAME_SERVER=none pnpm --filter @vektor/hosting run deploy:page`.

## Voice

Players in a private room of Parkour Tag can talk through Cloudflare Realtime, once the server knows the app that pays:

1. Cloudflare dashboard, Realtime, SFU, create an application. It shows an App ID and, once, an App Secret.
2. `fly secrets set VOICE_APP_ID=... VOICE_APP_SECRET=... -a deck9`. The server starts again by itself.

Without them there is no "Talk" button. To switch voice off: `fly secrets unset VOICE_APP_ID VOICE_APP_SECRET -a deck9`.

## Smooth or not

`bots` plays one full room of Deck 9 for a minute (`bots 60 wss://<app>.fly.dev/ws/tag` or `/ws/heist` for the others) and checks that the server's states arrive evenly and that
its clock keeps up. A bad connection of your own looks the same, so run it twice before you believe a
NOT SMOOTH. Run it while nobody plays: it takes all 8 places of your address.

Fly.io's smallest processor may work 6.25 % of the time, more only from a saved-up reserve. With that
limit copied on a cloud machine and no reserve, 3 full rooms (24 players) ran evenly and 6 did not.
The other two games cost no more: 3 full rooms of
Parkour Tag, 3 of Drone Heist, or one of each game ran evenly too, computer players included. Fly.io's own
processor can be slower, which only `bots` against the real server shows.

**Not smooth:** set `size = "shared-cpu-2x"` in `fly.toml` (twice the processor) with `memory = "512mb"`, or a
`performance-1x` with `memory = "2gb"`, which is never held back, and deploy. The dashboard's panel "CPU Quota
Balance and Throttling" shows whether the processor was the reason.

## Cost

Prices of October 2026: <https://fly.io/docs/about/pricing/>.

- Cloudflare: nothing.
- Fly.io machine: about 2.20 USD if it ran all month (Frankfurt may differ a little), by the second, so
  cents with sleeping.
- Fly.io traffic: 0.02 USD per GB in Europe and North America. A player takes about 0.1 GB an hour.

- Voice: 1,000 GB a month are free, then 0.05 USD per GB, for what listeners get. Somebody who hears one other player takes
  about 0.02 GB an hour; a full room of eight takes at most about 1.3 GB an hour.

## Try it here

```bash
ALLOWED_ORIGINS=http://localhost:8787 cargo run --release -p server
GAME_SERVER=ws://localhost:8080/ws pnpm --filter @vektor/hosting run preview     # http://localhost:8787
```
