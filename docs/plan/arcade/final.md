# final: everything together

Starts when the other six are merged into `integration/arcade`.

1. Merge the head of Deck 9 (`claude/project-thread-zp86mw`, or `main` after its PR). Its modes are in
   already: `Kind::Deck9(Mode)` in `crates/server/src/game.rs`.
2. **Landing page:** a chooser for three games at `/`, a page each at `/tag/` and `/heist/` like Deck 9's
   (cascivo first), using `<Play game="tag" ...>`. Deck 9 keeps `/play/`. Name of the site: the engine,
   Vektor. New stills. The page's text for loading and touch per game.
3. End-to-end test like `apps/client/scripts/play.mjs` for both games: two browsers, lobby to results.
4. Tuning: look at every still of both games next to its picture in the briefs. Realism is the wish that was
   repeated. Then budgets, memory (Deck 9 uses 471 MB of textures on `high`), download size.
5. Docker image, the hosting on Cloudflare and Fly.io (one process for all games: check CPU with 16 mixed rooms), README,
   `docs/agents/project.md`, AGENTS files, changelog.
6. All checks. Then the pull request as Adam decided: by default into PR 1 (merge
   `claude/project-thread-zp86mw` in, push, tell the thread "Finish Deck 9 and open the PR", which merges
   it), otherwise one PR of its own into `main`.

If time is left: Deck 9's own prediction and room (`crates/sim/src/predict.rs`, `protocol.rs`,
`crates/server/src/room.rs`) could move onto `crates/netplay`, whose envelope and clock logic came from
them. Not needed for the games.
