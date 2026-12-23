# final: everything together

Starts when the other ten are merged into `integration/crashloop`.

1. Merge `main`. No `waitsFor` left; all packs play; all checks: `npx turbo run lint format:check typecheck test build`.
2. **Site:** `GAMES` in `apps/landing/src/lib/game.ts` (`crashloop`, path `crashloop/`), a page at `/crashloop/` like the others (cascivo first), a card on `/`, stills. `packages/hosting/_headers`:
   `/crashloop/play/assets/*`. The shared lists also change in the open world game's pull request: keep both lines.
3. **Builds:** Go is needed now. Check `ci.yml`, `deploy-page.yml` (template-owned files: small additions, `actions/setup-go` with a pinned hash and the version of `packages/kubectl/go/go.mod`, if the
   runner's own Go does not fetch it) and `crates/server/Dockerfile` (a Go stage, `kubectl.wasm.gz` copied like the other modules). Time limits are 10 and 15 minutes: the build of kubectl takes 1 to 2. Test the page build with
   `GAME_SERVER=none pnpm --filter @vektor/hosting run page`; every file below 25 MiB.
   Playing all packs takes about two minutes in one test file: split it by author if CI gets close to its limit.
4. Licences: kubectl and its Go modules are Apache-2.0, MIT and BSD: list them for the site, as `scripts/licenses.mjs` knows only npm and Cargo.
5. **Play it:** each incident in the real page, headless, by following only what a player sees: alert, rooms, notes, pages, talks. A subagent that has not seen the solutions tries incidents 1, 2 and 3
   and reports where it got stuck and what made it laugh. Fix those places.
6. Look at stills of all places next to Deck 9. Realism is Adam's standing wish. Then budgets, download size, a texture sum, memory of the worker after 30 minutes.
7. `docs/agents/project.md`, AGENTS files, `pnpm agents:index`, README, changelog. One pull request into `main`. Its merge puts the game online, so say that in it, and leave the merge to Adam.
