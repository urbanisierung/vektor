# economy: a city that can be understood

Now: a stand-in. Goal: few rules that act on each other so that every city tells a story, and each number can say why.

1. **E1, contract first (within the hour):** the whole `CATALOG`, queries 3, 4, 5, 9 with plausible numbers, commands 10 to 12. Others wait for these shapes, not for the balance.
2. **People** by household in each building: age groups, schooling, income in three classes. They move in, grow old, find work they can reach (`traffic` gives travel times), move out and say why. Wishes by zone follow from people and work, each with its three largest reasons in words' numbers.
3. **Services:** power and water run along connected roads: made, used, and who sits in the dark when it is short; waste and sewage; fire, police, health, education by reach over roads and by places (beds, desks); leisure. Budgets from 50 to 150 percent act on reach and places.
4. **Fields** of 16 m (`fields.rs`): air (blown by wind), noise, land value, crime, each spread over ticks. Data views read them.
5. **Levels** 1 to 5 by land value, services, schooling; decline and empty houses; density by zone and by the road's kind. Heights and sizes that make a skyline: a centre, slopes, quiet edges.
6. **Money:** taxes by zone, upkeep, trade over highway, railway and harbour, loans, bankruptcy with a way out. Policies, some twenty, each with a price, a gain and somebody who hates it.
7. **News** (`news.rs`): numbers and places only (houses without water, a school full, first 1,000 people); `panels` has the sentences. Reasons of a building: up to six, signed, sorted by weight.
8. **Trouble:** fires that spread, storms, power cuts, floods with `Land`'s level, heat waves. A switch in free play.

Balance is measured, not felt: an example `econ` plays policies of a careless, an average and a careful player over 20 years on three maps and prints curves. Targets: the average player reaches 5,000 people after 25 minutes at speed 2, 60,000 after three hours; nobody goes bankrupt in the first
ten minutes; no single tax or zone mix wins everywhere. Speed as in the README's table, measured natively and in wasm. Say in this file which rules there are, one line each: `panels` and `scenarios` build on it.
