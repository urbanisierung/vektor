# heist-sim: museum, flight, security, rules, bots

Owns `crates/heist`, `packages/heist-wasm`.

## M1: the museum (first, others wait for it)

`level.rs`: one closed building of about 40 x 30 m and two storeys (4 m and 4 m), 8 to 12 rooms: a central
atrium through both storeys with a skylight, side galleries, a glass-walled server room, a corridor for
security, stairs or a ramp for rovers, and a net of air vents 1 m x 1 m that joins the rooms where drones
fit and rovers do not. The roof vent for the extraction is above the atrium.

- `Solid.room` is the room that draws a solid. Add `rooms()` (boxes) and `portals()` (openings: doors,
  vents, glass fronts, the atrium's galleries) as constants and export them in the wasm package, in the
  order of `Engine.setRooms`; a portal names the door that closes it.
- Doors, panes, laser grids, turrets, terminals and displays have fixed numbers (`Part`). Panes in display
  cases, gallery fronts and the server room; at most 64.
- 8 turrets that together see most of the open floor, never all of it, and never inside vents. 5 terminals in
  different rooms, each with at least two ways in, one of them a vent.
- Tests: every room can be reached by a drone through vents alone; rovers reach every ground-floor room; no
  spawn or terminal in a solid; no hole in the outer hull.

## M2: flight, rovers, turrets

- **Drones:** a sphere of 0.28 m with mass, drag and thrust. An auto-level PID tilts it into turns and
  brings it to a smooth hover when the keys are released: an accessible FPV drone, not a twitchy one.
  Top speed about 9 m/s, stops in about 1.2 m. Bumps bounce softly; hard ones break panes and hurt.
  Cloak: 3 s without lights and rotor noise, then 12 s recharge.
- **Rovers:** a box on four suspension rays, 7 m/s, cannot tip over for good.
- **Turrets:** gimbal limits (yaw ±160°, pitch -80° to 10° from their mount). Laser: hitscan with a short
  charge; EMP: a fast projectile that stuns drones within 1.5 m for 1.5 s. Shots are judged in `step`
  against `turn.seen_by(seat)`. Glass breaks on the first hit and stops the shot.
- **Security** changes its node at once (`NODE_SHIFT`). Own turret and rover are predicted; when two guards
  want one node, the lower seat gets it. An empty turret sweeps slowly and does not shoot.

`predict` moves bit for bit as `step`. Tests: one per rule, flight step response, random input soak.

## M3: world and rules

Lobby → countdown 5 s → 4 minutes → results 10 s → next round, where another player is security. One guard
up to four players, two with five or six. Offline `options` picks the side.

- Hover within 2 m of a terminal for 8 s in total to decrypt it (progress stays, two drones do not add up);
  each start and finish pings on everyone's map. Three decrypted: the vent opens, and drones that fly
  through have escaped.
- Drones win when at least half of them (rounded up) escape, security when that is no longer possible or the time is up.
- Lasers and seeing a drone from a crewed node raise the alarm (Alert): red strobes, doors lock for 10 s, laser
  grids on. It falls back to Normal after 20 s without contact.
- The world section of the snapshot stays below 24 bytes and is sent only when it changed. A full
  snapshot is 510 bytes now; keep it below 700.

Cues for every sound and particle (shot, hit, glass with pane and direction, hack start, ping, done, door,
alarm, stun, crash, escape). Add `CueKind` to the wasm package.

## M4: bots

Drones: plan through vents and rooms, share out terminals, flee when seen, use the cloak, escape. Guards:
switch to the node that can see or hear most, aim with human reaction times and error by skill, drive
rovers to blind spots. Example program that plays rounds and prints who wins; goal 40 to 60 % for the
drones at normal against normal.

## State (2026-12-23): M1 to M4 done

- Rooms and portals are boxes in `level.rs`; walls follow from them. After a change there run
  `cargo run --release -p heist --example museum > packages/heist-wasm/src/museum.ts` and `vp fmt`.
- `Heist::act` is what a seat does alone, the same in `step` and `predict`. `judge` and
  `guard_building` are for the server only. `Backstage` is never sent.
- Laser 3 hits, EMP every 3 s per guard whatever the node, shots at past drone positions but present glass.
- Balance: `cargo run --release -p heist --example bots [skill] [players] [rounds]`. Drones win with 4, 5, 6 players:
  normal 59, 45, 52 %; easy 63, 67, 75 %; hard 58, 32, 50 %. With two guards the computer guards are made
  slower and less exact on purpose, more so against three drones; two human guards will be stronger.
- `tests/online.rs`: six players, 100 ms each way, 2 % loss: 0.2 % of the snapshots move the own seat by over 1 cm.
- Wasm: a step with all bots takes 20 microseconds, `sim.wasm` is 97 KB gzipped, a full snapshot below 700 bytes.
- Rovers are solid to each other: the one that moves gives way, nobody is pushed. `predict` moves other guards'
  rovers on by their speed, which is nearer to the server than leaving them.
- Open: hard with five players favours the guards (32 %).
