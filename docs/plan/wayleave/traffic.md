# traffic: where everybody goes

1. **T1, contract first:** query 6: for each road volume and speed each way, share of lorries, buses, on foot; travel time from every road to work and shops for `economy`. A plain version of it within the hour.
2. **Flow** (`traffic.rs`): trips from homes to work, shops, school, leisure, of goods from industry to shops and outside, by time of day in four slices; the way with least time under the load there is, some origins each tick, all within a month of the calendar. Crossings cost time by their kind and what crosses.
   People choose car, bus, tram, bicycle or feet by time and money. Answers "who drives here, from where to where" for a clicked road.
3. **Transit** (`transit.rs`): lines by clicking stops, vehicles a line, fares; trams on tracks, trains to outside; full buses leave people standing.
4. **Fleet** (`fleet.rs`): single vehicles with a job and a place: fire engines, ambulances, police, garbage trucks, snow ploughs. They need their real time through real traffic. Query 7.
5. **On screen** (`apps/wayleave/src/traffic`): cars, lorries, buses, cyclists, people on pavements by the engine's crowd: lanes by load and speed, dense and slow in a jam, brake lights, headlamps at night, parked cars; fleet, buses and trams drawn at their place, smooth between ticks, turning well at corners.
   Invented vehicles, today's shapes, good from 20 m. When a road's load changes, only its records change. People wait at stops, sit in squares, walk dogs in parks.

The look of a jam must equal the number in the panel. Tests: flow is conserved; a second bridge halves a jam at the first; a bus line takes cars off its street; the same bits every time. 1.5 ms worst tick with 100,000 people. `apps/hudson/src/life` is the start for shapes and records.
