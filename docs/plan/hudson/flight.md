# flight: how it flies, what it touches

`crates/hudson`. The light aircraft flies already with the numbers of a real one. Written test first: numbers of flight are testable.

## F0: contract (first, within the first hour)

`draw.rs` and `packages/hudson-wasm/src/index.ts` for all three aircraft: kind, stick, rudders, propeller or rotor speed, wheels on the ground with load and compression, floats, engine and gyro numbers for the instruments, stall and wind shake,
traffic (up to 24 others: kind, place, attitude), tasks (kind, target, state, marks). Options of `solo`: start, aircraft, assist. Fill in later, merge at once: `aircraft`, `play` and `life` wait for it.

## F1: Kite

- Everything a pilot notices: propeller wash and torque, ground effect, stall with a dropping wing and a way out, spin that ends with hands off, flaps, crosswind, best climb and glide speeds right within 5 %.
- **Two ways to fly.** _Easy_ (default): the stick asks for bank and climb, the aircraft holds them, turns are coordinated, it does not stall, and near a building it eases away gently. A child flies it in ten seconds with a keyboard, a
  touch screen or a pad. _Real_: the controls are the rudders.
- Wind from `Weather` (through a command): steady, gusts, lee behind towers, a little thermal over the city. Felt, never annoying. As it is now: "The air" in `better.md`.

## F2: Heron and Wasp

_Heron_: floats: ploughing, on the step, porpoising, landing on the rivers with wind and waves; it may not land on land. _Wasp_: rotor with collective, tail rotor, ground cushion, translational lift, settling in its own wash; easy mode holds the hover hands off. It lands on roofs:
flat ones carry it.

## F3: touch

- The map of tops has 4 m cells: far too coarse for the bridges and for landing on roofs. Exact outlines from the tiles near the aircraft, boxes from `landmarks.bin` with room below decks, the ground as drawn.
- Runways as they are, grass, water; marks for a landing: speed down, place, straightness, gentle. A hard touch ends the flight as the plan's tone says; a scrape at walking pace does not.
- After it: back to a safe place some seconds before, flying level away from what one hit, not to the start.

## F4: company and tasks

- Others in the air by simple rules along real routes: helicopters up the Hudson and East River, light aircraft, airliners high on approach to the three airports, a blimp. They stay clear of the player; nobody collides.
- Tasks as data with a small set of steps (go through, land at, look at from, fly within, follow): sights, bridge run with time and medals, landings, errands, evening tour on autopilot. Texts are `play`'s. Never near the World Trade Center's towers.
- An autopilot that flies any route without touching anything: for the tour, for `?bench` and for the test that every task can be done.

Limits: a tick 0.3 ms, taking in a tile 1.5 ms, state under 1 KB. Example `cargo run --release -p hudson --example tour` flies every task and prints the result.

## How it is (F0 to F4 done)

- `wing.rs` Kite and Heron, `floats.rs`, `wasp.rs`: forces. `body.rs`: moves, stands on legs, touches. `assist.rs`: easy flight, and the way
  around buildings (walks the curve ahead for 8 s). `pilot.rs`: autopilot. `tasks.rs`: tasks as data and marks. `air.rs`, `traffic.rs`, `surface.rs`.
- Numbers against the handbook: `tests/flight.rs`. Every task with every aircraft, towers, JFK, roofs in the real city: `tests/cities.rs`.
  See them: `cargo test --release -p hudson --test cities every_task -- --nocapture`. It stands in for the example `tour`.
- Measured natively: a tick 15 to 25 µs, at worst 0.1 ms; the largest tile about 1.2 ms. Not timed in a browser.
- `landmarks.bin` (format: `boxes.rs`) is not made yet: until then bridges cannot be touched. The tests read it from `packages/newyork/data` once it is there.
- Runways are the list in `surface.rs`: a tile holds only the roads that begin in it.
- The land's heights have bumps of ships and cranes at the shore, one of 38 m at the end of LaGuardia's runway 22; the task uses 13.
