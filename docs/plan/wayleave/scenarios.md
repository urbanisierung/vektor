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

- Done: S1 (contract), outlines, all texts (`apps/wayleave/src/story`), all ten as data (`crates/wayleave/src/scenarios`), their towns on the maps of `land`. From above: `cargo run --release -p wayleave --example story <n> out.ppm`.
- Four mayors play by commands (`examples/mayor`): `cargo run --release -p wayleave --example play [n] [idle|careless|average|clever]`, all 40 games in about 6 s. With the stand-in economy medals mean nothing yet.
- Next, with economy E1 and roads R1: replace the stand-ins in `Measure::of` (happiness, air, commute, clean, dark, cold, schooled, riders); bridges for the towns of 2, 6, 7, 8 (`bridges` in `tests/scenarios.rs` goes away); mayors use the whole catalogue; then tune goals and add the plays as tests.
- Seen while playing: scenarios 1 to 9 grow little after the start and few jobs are filled in; the way mayors extend streets on 10 stalls at 1,400 people.
