# traffic: where everybody goes

1. **T1, contract first:** query 6: for each road volume and speed each way, share of lorries, buses, on foot; travel time from every road to work and shops for `economy`. A plain version of it within the hour.
2. **Flow** (`traffic.rs`): trips from homes to work, shops, school, leisure, of goods from industry to shops and outside, by time of day in four slices; the way with least time under the load there is, some origins each tick, all within a month of the calendar. Crossings cost time by their kind and what crosses.
   People choose car, bus, tram, bicycle or feet by time and money. Answers "who drives here, from where to where" for a clicked road.
3. **Transit** (`transit.rs`): lines by clicking stops, vehicles a line, fares; trams on tracks, trains to outside; full buses leave people standing.
4. **Fleet** (`fleet.rs`): single vehicles with a job and a place: fire engines, ambulances, police, garbage trucks, snow ploughs. They need their real time through real traffic. Query 7.
5. **On screen** (`apps/wayleave/src/traffic`): cars, lorries, buses, cyclists, people on pavements by the engine's crowd: lanes by load and speed, dense and slow in a jam, brake lights, headlamps at night, parked cars; fleet, buses and trams drawn at their place, smooth between ticks, turning well at corners.
   Invented vehicles, today's shapes, good from 20 m. When a road's load changes, only its records change. People wait at stops, sit in squares, walk dogs in parks.

The look of a jam must equal the number in the panel. Tests: flow is conserved; a second bridge halves a jam at the first; a bus line takes cars off its street; the same bits every time. 1.5 ms worst tick with 100,000 people. `apps/hudson/src/life` is the start for shapes and records.

## State (2026-12-24 10:35 UTC, paused to free a machine)

Done: T1 to T3 (`traffic.rs`, `transit.rs`, `tests/traffic.rs`; speed: `cargo test --release -p wayleave --test traffic -- --ignored --nocapture`), meshes of all vehicles and people
(`apps/wayleave/src/traffic/shapes.ts`, tested, never seen in the engine).

Next, in this order:

1. `fleet.rs`, query 7, ABI 706: a `Mover` (path of arcs, place, speed, stops) shared by single vehicles and by the buses and trams of `transit.rs` (`Line::path`, `calls`, `DWELL`), in real seconds of the picture. A call for the
   services: kind, from building, to building, seconds of work there. `Traffic::between` finds ways and is fast for short ones.
2. Engine crowd, additions that are off by default: a clock of its own for a `Crowd` (traffic stands when the game does), a patch whose records can be written each frame, metres moved in the unused `to.z` of motion 1, brake lamps by day.
3. `src/traffic/{table,records,index}.ts`: lanes in steps of speed, density and share of lorries, chosen by load, so that a change of load only swaps records; `s` of a lane chosen so that cars bunch up at the crossing (`CROWD_BLOCK`).
   Trams as sections that follow the way. Then parked cars, people on pavements, at stops, in parks.
4. Bus and tram lines need a depot, trams need rails (`transit::serves`), trains to outside; one-way roads in `Traffic::sync`; crossings from query 11.
