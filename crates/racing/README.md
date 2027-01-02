# racing: what every racing game shares

Cars, road, contacts, laps, ideal line and computer drivers in Rust, no game rules. Used by `crates/formula`.
The same bits in server and browser; no allocation per tick. Metres, seconds, kilograms; a car looks along its own -z.

| Module    | What a game takes from it                                                                                                                                                                                                              |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sheet`   | `Sheet`: everything that makes one car another one. `FORMULA`, `ROAD`. For drifting: more `counter`, more `tyre.slide`.                                                                                                                |
| `fine`    | `Sheet::fine` and `Car::more`, optional: a car in detail (tyre curves, hubs, floor, turbo, battery, fuel, wind, setup, damage). `None`: the plain model of `car`. "Notes: physics" in `docs/plan/formula/realism.md`.                  |
| `ribbon`  | `Ribbon::new(nodes, closed)` or `read(bytes)` ("TRK1", 4 + 4 + 4 bytes, then 19 f32 a node). Each side has width, camber, kerb, verge, apron, wall, surfaces. `at(s, d)` gives a point, `locate(pos, near)` the place, open or closed. |
| `car`     | `Car` (Copy), `Control`, `Help`, `Weather`. `Car::place`. Wheels have a `grip` that the rules set (wear, a puncture); `aero`, `power` for damage; `draft` for slipstream.                                                              |
| `contact` | `step(cars, controls, sheet_of, road, weather, blocks)`: one tick for all cars, 6 substeps. `Block`: an upright box that moves, its pose from the tick alone: trams, barriers, gates.                                                  |
| `laps`    | `Progress` of a car (lap line at any `s`, laps lost on the way back, wrong way), `drafts` for slipstreams.                                                                                                                             |
| `line`    | `Line::new(road, sheet, margin)`: where to drive and how fast; about 30 ms for 4 km, so at load.                                                                                                                                       |
| `driver`  | `drive(...)`: the controls of a computer driver with `Skill` and `Mind`; `Mind::yields` and `calm` are set by the rules. `follow(...)`: to a place, no faster than that (pit lanes).                                                   |

A tick: controls for every car, `laps::drafts`, `contact::step`, `Progress::step`. `tests/base.rs` shows it; the
same start and the same controls end the same.

Not in it yet: roads that fork and join again. A ribbon is one line of nodes; the way to add it is a second `Ribbon`
for the shortcut and a `Car::seg` that says on which of the two it is. Blocks are boxes on the ground, not ramps.

```bash
cargo run --release -p racing --example lap -- crates/formula/tracks/spielberg.bin [formula|road] [pace]
cargo run --release -p racing --example race -- crates/formula/tracks/spielberg.bin [cars] [laps]
cargo test --release -p racing --test facts -- --nocapture --test-threads 1 # the detailed car against published numbers
```
