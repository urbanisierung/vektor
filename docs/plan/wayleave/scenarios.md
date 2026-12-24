# scenarios: ten cities in trouble

You are the creative director of the scenarios. The table in the README is the outline; places, people, turns and endings are yours. Look for the scene people will tell a friend about, one per scenario.

1. **S1, contract first:** `scenario.rs`: a scenario is data: map, a city built by commands before the start (thousands of people: grow it quickly with the same rules, or load a save made by an example), goals with bronze, silver, gold (conditions on numbers and places over time), events by date or condition, questions with two or three answers that change something, what is locked,
   rules that differ (snow, floods, council votes). Query 10, commands 15 and 16. Runs in the sim: deterministic, saved with the city. Free play is a scenario without goals.
2. **Outlines** of all ten in `scenarios-outline.md` beside this file, half a page each: place, cast (two or three voices with names), trouble, turns, three ways to win, the ending of each medal. Tell the planning thread; go on without waiting.
3. **First Street** teaches by doing: one wish at a time, said by a person, shown on the map, done in the player's own way; whoever knows it already is never held up. Twelve steps, ten minutes, then a real goal.
4. **The other nine,** as soon as `economy` E1 and `roads` R1 are merged; tune when their balance stands. Texts in `apps/wayleave/src/story/` as data with the numbers they refer to; the screens belong to `panels`.
5. **Played, not hoped:** a test for each plays it by commands: a careless mayor misses bronze, an average one gets silver, a clever one gold, and doing nothing loses in an interesting way. As examples too: `cargo run --release -p wayleave --example play <n> [gold]` prints the story as it goes.
6. **After the end** the city can be played on.

Tone: people with jobs and opinions, dry jokes, nobody is a fool for a laugh; trouble is real, blame is not. No real places, persons, parties, brands. English that reads well for people who learned it at school.

## State

- Done: all ten on the real economy, roads and traffic. Each is played by four mayors as a test (`crates/wayleave/tests/plays.rs`, about 80 s): idle and careless get no medal, average silver, clever gold, and the city goes on after the end.
- Numbers of record are in `crates/wayleave/src/scenarios/*.rs`; the outlines hold the first ideas and older numbers.
- One play: `cargo run --release -p wayleave --example play <n> [idle|careless|average|clever]` (mayors: `examples/mayor`). From above: `--example story <n> out.ppm`. `SCENARIO=1` prints how a starting town is filled.
- `grow(city, people, full, work)` in `scenarios/build.rs` founds jobs first, then homes. `Measure::Load(p)` (23) is the load of the fullest road in a place, in percent.
- In the real page, Rush Hour from opening over question to ending: `pnpm --filter @vektor/wayleave play out/ story`; `PICTURES=1` takes pictures (their light is wrong, as nothing is drawn between them).
- The sim's month 0 is January. Free play begins in April (`crates/wayleave-wasm`), scenarios in their own month; the page's dates and seasons follow that.
- Begin in Wasm, in Node: 0.4 to 0.95 s.
- Open: no human has played them; the other nine were not seen from start to end in the page; begin not measured on a phone; at 540 px height the question scrolls.
