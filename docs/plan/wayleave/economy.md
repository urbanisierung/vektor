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

## The rules, as built

One line each. Numbers live at the top of the named file in `crates/wayleave/src`; the page reads prices, reaches and policies with `city.facts()`.

**People** (`growth.rs`, `needs.rs`)

- Every building has a mood, 0 to 100: 52 plus its reasons (`Reason`), and drifts there by 2 a look. `about(id)` gives the reasons, signed and sorted.
- Above 36 people move in where homes are wished for, below 33 they leave, the unhappiest first. Each says why (`Society`, news).
- A place becomes known slowly: about 115 newcomers a month for a village, 34 for a town, a little more with size. A happy city draws up to four times as many as an unhappy one.
- Taxes on homes above 9 percent draw fewer newcomers, below 9 more: 12 percent of them for each point.
- Four ages. Children are born to the young, the old die, later with a doctor near. School, high school and university make schooled and studied people over years.
- Until 1,500 people or so settlers come by themselves; later they come for work.
- A few may work outside the map (130 jobs). Beyond that, 7 percent without work are borne, more makes everybody unhappy.
- Way to work: 11 minutes are fine, each more costs mood. Shops must be near and must suffice.

**Work and wishes** (`economy.rs`)

- Wishes by zone, -1 to 1, each with its three largest reasons. Homes: settlers, open jobs, empty homes, mood. Shops: customers. Offices: schooled people, size of the city. Industry: hands, ways for its goods.
- Each zone and level asks for a mix of plain, schooled and studied workers. Where they lack, places stay empty, mood falls, less is paid.
- Goods leave by the highway (2,500 workers' worth); a railway station adds 6,000, a harbour 9,000.

**Services** (`services.rs`)

- Power, water, sewage, waste and heat run along connected roads. When short, the farthest from the source go without first.
- Wind and sun give what the day gives; batteries carry over. Heat is needed only in snow. Heat waves raise power and water by a quarter to a third.
- Fire, police, health, schools, leisure and culture work by reach over roads and by places. Jams and snow shorten the reach.
- A town does not miss what it is too small for. From so many people on, fully at twice as many: leisure 250, school 300, fire 400, waste 450, doctor 700, sewage 900, police 1,200, high school 1,600, bus and tram 3,000, culture 4,500, university 9,000. Power and water at once.
- Budgets from 50 to 150 percent change places fully and reach by a third of that; the budget of roads clears snow.

**Fields** (`fields.rs`, squares of 16 m)

- Smoke goes with the wind, more in winter from stoves without district heat. Noise comes from roads, industry and shops.
- Crime comes from many people, more without work, from ruins and empty homes; police near lowers it.
- Land value: water, woods and a view, a centre of shops and offices, parks and fine houses nearby; less smoke, noise, crime and fire.

**Levels** (`needs.rs`, `growth.rs`)

- Levels 1 to 5 ask for mood 54, 60, 66, 72 and for land value 47, 66, 92, 124 (offices 50, 74, 100, 130). Industry asks for schooled people instead, offices for both.
- A home must be seven tenths full first. A building falls a level only when far below for long.
- Towers grow where value, people and the road's kind allow it; `tall-houses` allows more.

**Money** (`economy.rs`)

- Taxes by zone, trade, visitors. Upkeep of buildings times budget, roads by length, loans, policies, and desks: the larger the city, the more a head.
- Unhappy cities of more than about 800 people pay up to 45 percent less.
- Loans: 20,000 at 5 percent, 60,000 at 6, 180,000 at 7.5; six at most.
- Six red months in a row call the ministry: 15,000 coins in hand as a loan at 4 percent, and two years of worse mood. Nobody loses the city.
- Twenty policies, each with a price a head, an effect and a zone that dislikes it. Two earn: water meters, visitors' tax.

**Trouble** (`trouble.rs`)

- Fires start in old and crowded towns above 60 buildings, three times as often in industry. The fire station's reach puts them out; after five days a house is a ruin, which goes by itself in weeks.
- Storms cut power around a place for four days, two with a weather station near; heat waves come in summer, floods in March. Only in free play and only while the switch is on; scenarios bring their own.

**For scenarios**

- `Rule::Houses` or `Rule::Flats` above 0 makes newcomers come up to seven times as fast. A starting town gets the power, water and schools that its setup lacks (`City::furnish`), but not jobs.

## Measured

`cargo run --release -p wayleave --example econ [years] [map] [careless|average|clever] [tax]` plays free play with three mayors. `--example ticks [people] [file]` measures a tick;
`node packages/wayleave-wasm/speed.mjs <file>` does so in Wasm.

As of 2026-12-24, on a shared cloud machine:

- Average mayor on maps 1, 10 and 12: 3,500 to 5,300 people after 25 minutes at speed 2, 64,600 and 57,100 after three hours on maps 1 and 10. On map 12 this mayor finds no more room at 24,000 in year 40 and only
  gets rich.
- Least money of all mayors in the first ten minutes: about 200 to 1,700 coins; the clever one was once at -350.
- Taxes: 7 percent gives 3,200 to 3,600 people after 25 minutes, 9 about 4,600, 11 about 5,200, 13 about 4,900. At 16 a village starves, at 1 it lives on loans. A mayor who zones only houses, only industry, or flats and offices stays below 700.
- 100,000 people: 0.32 ms a tick, of which traffic 0.25; slowest ticks 1.0 to 2.4 ms. Wasm in Node: 0.48 and 0.60 ms in two runs, slowest 1.9 and 4.4. Never measured on a phone.
- A scenario begins within a second in Wasm.
