# traffic: where everybody goes

1. **T1, contract first:** query 6: for each road volume and speed each way, share of lorries, buses, on foot; travel time from every road to work and shops for `economy`. A plain version of it within the hour.
2. **Flow** (`traffic.rs`): trips from homes to work, shops, school, leisure, of goods from industry to shops and outside, by time of day in four slices; the way with least time under the load there is, some origins each tick, all within a month of the calendar. Crossings cost time by their kind and what crosses.
   People choose car, bus, tram, bicycle or feet by time and money. Answers "who drives here, from where to where" for a clicked road.
3. **Transit** (`transit.rs`): lines by clicking stops, vehicles a line, fares; trams on tracks, trains to outside; full buses leave people standing.
4. **Fleet** (`fleet.rs`): single vehicles with a job and a place: fire engines, ambulances, police, garbage trucks, snow ploughs. They need their real time through real traffic. Query 7.
5. **On screen** (`apps/wayleave/src/traffic`): cars, lorries, buses, cyclists, people on pavements by the engine's crowd: lanes by load and speed, dense and slow in a jam, brake lights, headlamps at night, parked cars; fleet, buses and trams drawn at their place, smooth between ticks, turning well at corners.
   Invented vehicles, today's shapes, good from 20 m. When a road's load changes, only its records change. People wait at stops, sit in squares, walk dogs in parks.

The look of a jam must equal the number in the panel. Tests: flow is conserved; a second bridge halves a jam at the first; a bus line takes cars off its street; the same bits every time. 1.5 ms worst tick with 100,000 people. `apps/hudson/src/life` is the start for shapes and records.

## State (2026-12-24)

Done, contracts ABI 709 and `SAVE` 7. Rules: `traffic.rs` (flow), `transit.rs` (lines), `fleet.rs` (single vehicles). Screen: `apps/wayleave/src/traffic/`.

- **Two kinds of cars.** Within 300 m of what is looked at (170 m on phones) `drive.ts` lets each car drive by itself: it follows, queues at lights, gives way,
  turns along curves, waits behind buses. Its numbers and speeds come from the sim's flow. Further off the engine's crowd stands in (`records.ts`, `table.ts`).
- **Quiet streets show more cars than the sim counts** (`LIVELY` in `records.ts`), or they look dead; a full lane is as full as it says.
- **Trams need rails:** boulevard or tram street, 1.6 m to both sides of the middle. Anywhere else the command answers `NoRoad`.
- Fires call an engine from the nearest fire house (`Fleet::alarm`); `snow` sends ploughs from bus depots. A fire lasts a few seconds of the picture, an engine
  needs half a minute through a town: it often comes too late to be seen at work. The rules of fires belong to `trouble.rs`.
- **Walkers** are the sim's, but at least as many as fit those who live and work in the chunk (`strollers` in `records.ts`): the sim counts only longer ways.
  Skin, hair and trousers differ by person: metal 1, 2, 3 in a vertex's look, tones in `crowd_draw.wgsl`.
- **Draws:** the engine's crowd draws a shape only if a patch or record in view can show it, and into a sun map only if it is near enough
  (`markShapes`, `shadowReach`). Busy main street at tier `phone`: about 120 draws, 145 when the second sun map is refreshed (each 4th frame), 164 with the third
  (each 40th). The `civic` town: 31 to 54, about 200 before.
- People walk in the shader: a limb's number in the top byte of a vertex's look, see `CrowdShape` in the engine's `api.ts`.
- Looking: `shot=crossing,cars,above&town=moving&tier=low&days=100&settle=1&ticks=1&hour=11`, `shot=bridge&town=bridges`; `jam=0.3` fills every road, for looking only.
- Measured natively, 95,000 people on 1,900 roads: 0.37 ms a tick, 1.26 ms at worst, flow and vehicles together. 640 cars one by one: 0.5 ms a frame in Node.
- Not done: trains on railways, buses that come from depots, people who sit in squares (`Thing.sitter` is there), posts of traffic lights, lit windows of trams.
  Never measured on a real graphics card or phone.
