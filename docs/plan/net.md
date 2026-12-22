# ws/net: prediction, server, transport

Your own car reacts instantly; the others move smoothly; the server decides.

**N1, loop over WebSocket (merge)**

- Server: `GET /ws` on the existing axum app, binary messages, one packet each. Rooms of
  `MAX_CARS`; quick join fills the fullest open room; a full server answers `Reject::Full`.
- A room is one task ticking at 60 Hz with a drift-free clock. Inputs wait in a per-player buffer by
  tick; a missing one repeats the last. Snapshot every second tick with that player's `input_tick`.
- `predict::Client`: 128-tick input ring. On a snapshot: take the server state, replay the inputs
  after it, keep the difference as a visual offset that decays in about 100 ms (snap above 3 m).
  The client runs ahead by half a round trip plus two ticks and adjusts by stretching time slightly.
- Other cars: extrapolate with their last input in the replay; blend corrections like your own.
- Replayed ticks emit no events. Offline play keeps working with no server.
- Hello, ping and input packets come out of `transmit`; timing uses ticks, since the sim has no clock.
- Call `Match::step` once per tick on the server only.

**N2, WebTransport (merge)**

- Datagrams through `wtransport`, chosen first; WebSocket when it is missing, blocked or fails within
  2 s. Same bytes. Off unless a certificate is configured; for local use generate one and pass its
  hash through `serverCertificateHashes`.
- Reconnect with backoff. The client shows offline state through `Match.online`.

**Accept**

- In-process test, server room and client, with 80 ms delay, 20 ms jitter and 5 % loss: after 30 s
  of driving the client's own car is within 1 cm of the server's state for the same tick.
- No loss, no delay: zero correction.
- 8 bots for 10 minutes: tick work below 1 ms, memory flat.
- Hostile input never panics: random bytes, old and far-future ticks, floods (limit per connection),
  half-open sockets (drop after 10 s of silence).
- `WebSocket` origin is checked against an env list. Nothing a player sends reaches the log raw.
- Docker build works with the client included: add `sim.wasm` and the web build to the image.

`crates/server/AGENTS.md` describes the service conventions. Keep `/healthz` as it is.

## State: N1 and N2 merged. For `ws/final`

Wiring in `main.ts` (checked in Chromium over both transports with a page that does this):

```ts
sim.setName(loadSettings().name);
const net = connect("/ws", (p) => sim.receive(p), { onClose: () => sim.disconnect() });
// loop: owed += dt * sim.timeScale; and after the ticks of the frame:
if (net.state === "open") for (let p; (p = sim.transmit());) net.send(p);
```

- `sim.rejected === Rejected.version`: call `net.close()` and ask for a reload. `full`: it keeps trying.
- WebTransport locally: `WT_PORT=4433 cargo run --release -p server`. Env list: `crates/server/AGENTS.md`.
- Every snapshot replays the ticks since it. With 8 cars and a long round trip that is the largest
  CPU cost on the main thread: measure it in a real browser first.
- The server cleans each name and sends all of them in `Names`; see `Sim.names`.
- `soak_hash(3600)` is equal native and in Wasm. Physics tuning changes the constant in
  `crates/sim/src/world.rs` and `packages/sim-wasm/src/index.test.ts` together.
- One tick with 8 cars takes about 0.12 ms in Wasm (Node, cloud CPU).
