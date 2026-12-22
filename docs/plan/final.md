# ws/final: one game, one PR

Starts when all other workstreams are merged. You may edit any file.

1. Merge state: `pnpm check && pnpm build`, all views as stills. Fix what the seams broke.
2. Wire `main.ts`: connect (`?server=`), offline fallback, quality auto-detect from the first two
   seconds of GPU time, then dynamic `renderScale`. `?stats` overlay with the budget table, live.
3. Art pass against "What it must look like", item by item. Compare stills; change light first, then
   materials, then post. At least three rounds.
4. End-to-end: server plus two headless clients in one match, input to snapshot to picture. Add the
   `shot` smoke test to CI only if it stays below a minute.
5. Review the whole diff with a fresh reviewer (`superpowers:requesting-code-review`), fix, then check
   the download size and the memory after 10 minutes.
6. README with stills and controls. Open the PR `integration/deck-9` → `main` with what was not
   measured listed plainly, above all GPU times.

**Accept:** CI green, budgets measured where possible, a person can `pnpm dev`, open two tabs and play.
