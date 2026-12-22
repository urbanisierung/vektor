# Vektor

A small WebGPU engine and its first game, **Deck 9**: 4 to 8 cars drift and hunt each other through
a rain-soaked parking garage at night.

- `crates/sim`: deterministic 60 Hz physics, rules, wire protocol and prediction (Rust, `no_std`)
- `crates/sim-wasm` + `packages/sim-wasm`: the same sim in the browser, read through shared memory
- `crates/server`: authoritative server
- `packages/engine`: the renderer, raw WebGPU, no dependencies
- `apps/client`: the game
- `apps/landing`: the landing page ([cascivo](https://cascivo.com) on Astro) with the game under `/play/`

```bash
bash scripts/setup.sh                      # once
pnpm build                                 # builds sim.wasm and the client
pnpm --filter @vektor/client dev           # play: WASD or arrows, space drifts, gamepad works
pnpm --filter @vektor/landing dev          # the landing page, with the last built game
pnpm check                                 # lint, format, types, tests
pnpm --filter @vektor/client shot out.png "shot=hall"   # headless still
```

Needs Node 22 or later, pnpm, stable Rust, and a browser with WebGPU.
The plan is in [docs/plan](docs/plan/README.md).
