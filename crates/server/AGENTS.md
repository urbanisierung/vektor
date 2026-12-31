# Rust service

axum HTTP service in the root Cargo workspace; the binary is named like the crate directory.

- Config is env vars read once at boot (`src/config.rs`): `PORT` (8080), `LOG_LEVEL` (info),
  `STATIC_DIR` (served files, set by the image),
  `MAX_ROOMS` (16), `MAX_PER_ADDRESS` (8 game sessions per client address over both transports, IPv6 per /64,
  loopback exempt; 0: off), `CLIENT_IP_HEADER` (header with the client address for `/ws`; set it behind a proxy
  that always sends it, or all players count as the proxy; never without one; WebTransport uses the UDP peer), `ALLOWED_ORIGINS` (comma list of exact `Origin` values for `/ws`; unset: same host only), `WT_PORT` (UDP port for WebTransport; unset: off; not together with the
  origin lock, which UDP would bypass), `WT_CERT` + `WT_KEY` (PEM paths, both or neither; neither: a self-signed
  certificate for localhost, local use only; read once at boot, so restart after a renewal), `ORIGIN_LOCK_HEADER` + `ORIGIN_LOCK_VALUE` (both or neither: requests without that header get 403, `/healthz` stays open), `DATABASE_URL` (with the `postgres` piece). No
  config files, no flags. Tests pass a lookup closure; never set process env (the workspace forbids unsafe).
- `src/app.rs` builds the `Router`; tests call it in-process with `tower::ServiceExt::oneshot`.
- Static files: a missing file is a 404. `/_astro/` and `/play/assets/` (hashed names) are cached for ever, the
  rest is `no-cache`. `<file>.gz` beside a file is sent to clients that take gzip; the Dockerfile makes them.
- `safety_headers` in `app.rs` puts `nosniff`, a referrer policy and the like on every answer.
- `GET /healthz` returns 200 `ok`; orchestrators and load balancers probe it. Keep it dependency-free.
- `GET /ws`: one protocol packet per binary message. `room.rs` (pure game state), `hub.rs` (quick join, clocks),
  `session.rs` (limits, any transport), `ws.rs` (route). Lock order: hub before room.
- `party.rs`: private rooms, `/ws?room=CODE&key=SECRET`. They wait, the host starts, the place is the seat; the key
  finds it again after a lost connection. Packets 0x40 (command) and 0x90 (state, JSON) are the same for all games and in
  no game's protocol; the browser's side is `packages/shell/src/party.ts`. Lock order: `parties`, party, `rooms`, room. The key is a secret: never log it
  or send it to others.
- `voice.rs` + `sfu.rs`: voice in private rooms (`Kind::has_voice`) through Cloudflare Realtime: `VOICE_APP_ID` +
  `VOICE_APP_SECRET` (both or neither; neither: no voice), `VOICE_API` for tests. Never log SDP: it holds the players' addresses.
- `wt.rs`: the same packets as WebTransport datagrams, path `/ws`; `GET /ws/info` tells clients the port and, for
  a self-signed certificate, its SHA-256.
- Subcommands: `<bin>` / `<bin> serve`, `<bin> migrate` (pre-deploy hook, `main.rs`).
- Shutdown on SIGTERM/SIGINT is graceful and waits at most 5 s (`src/serve.rs`: also the header timeout, the
  TCP connection cap and the 30 s limit for a client that stops reading); keep handlers short.
- Logs are JSON lines on stdout (`tracing`); never log query strings, headers, bodies,
  client addresses (`log_filter` in `main.rs` quiets the QUIC crates) or secrets.
- Network code uses rustls; `deny.toml` bans openssl and native-tls. Pin dependencies `=x.y.z`.
- `Dockerfile`: static musl binary on `scratch`, user 65532, plain OCI, no platform code; with a
  `preact-app` it also serves that app's `dist/`. Build from the repo root:
  `docker build -f crates/<crate>/Dockerfile .`.
- Run one crate with `-p <crate>`, always `--locked`.
