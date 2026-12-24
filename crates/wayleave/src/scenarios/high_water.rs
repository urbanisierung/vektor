//! 4, High Water: the river Withy comes higher every spring. Tallies: 0 people it reached, all springs together, 1 metres taken off it for good.
use super::parts::*;

/// The river rises, whoever lives too low is counted, some of them leave for good.
fn flood(city: &mut City, level: f32) {
    let story = &mut city.state.story;
    let level = (level - story.tally[1]).max(0.0);
    story.rules[Rule::Water as usize] = level;
    let reached = Wet.of(city);
    city.state.story.tally[0] += reached;
    city.state.economy.money -= reached * 4.0;
    let water = city.land.flood(level);
    let wet: Vec<u32> = city
        .state
        .buildings
        .each()
        .filter(|(_, b)| water.depth(&city.land, b.at) > 0.0)
        .map(|(id, _)| id)
        .collect();
    for id in wet {
        if city.state.rng.share() < 0.25 {
            city.clear(id);
        }
    }
}
const fn spring(year: u32, does: &'static [Effect]) -> Event {
    there(0, From(year * YEAR + 300), does)
}
const fn ebb(year: u32) -> Event {
    quiet(From(year * YEAR + 320), &[Set(Rule::Water, 0.0)])
}
fn town(city: &mut City) {
    let (upper, low) = (v2(-650.0, -650.0), v2(-420.0, -120.0));
    build::quarter(city, upper, 0.2, (3, 3), (110.0, 88.0));
    build::link(city, 1, build::entry(city), upper);
    build::link(city, 1, upper, low);
    build::quarter(city, low, 0.2, (4, 3), (100.0, 88.0));
    // Room for a dike between the town and its river.
    build::back(city, 75.0);
    build::zone(city, Zone::Houses, low, 600.0);
    build::zone(city, Zone::Flats, upper, 420.0);
    build::zone(city, Zone::Shops, upper.lerp(low, 0.5), 130.0);
    build::zone(city, Zone::Offices, upper, 130.0);
    build::zone(city, Zone::Industry, upper + v2(-260.0, -160.0), 240.0);
    build::grow(city, 7000, 0.9, 0.46);
}
pub const SCENARIO: Scenario = Scenario {
    name: "high-water",
    map: 4,
    month: 5,
    money: 120_000.0,
    days: 5 * YEAR,
    setup: town,
    places: &[spot(-420.0, -120.0, 420.0), spot(300.0, -760.0, 380.0)],
    goals: &[
        at_most(Tally(0), [4000.0, 1000.0, 100.0]),
        at_least(People, [6000.0, 8000.0, 10_000.0]),
    ],
    events: &[
        spring(0, &[Do(|city| flood(city, 1.2))]),
        ebb(0),
        spring(1, &[Do(|city| flood(city, 1.6))]),
        ebb(1),
        spring(2, &[Do(|city| flood(city, 2.1))]),
        ebb(2),
        spring(3, &[Do(|city| flood(city, 2.6))]),
        ebb(3),
        spring(4, &[Do(|city| flood(city, 3.2))]),
        ebb(4),
        // Samira measures the snow each January.
        on(From(210), &[]),
        on(From(YEAR + 210), &[]),
        on(From(2 * YEAR + 210), &[]),
        on(From(3 * YEAR + 210), &[]),
        on(From(4 * YEAR + 210), &[]),
        there(0, From(340), &[Ask(0)]),
        there(0, From(2 * YEAR - 30), &[Ask(1)]),
        // The piano goes up the hill.
        there(1, All(&[Chose(1, 0), After(16, 10)]), &[]),
    ],
    questions: &[
        Question {
            days: 60,
            answers: &[
                answer(0.0, &[Pay(28_000.0)]),
                answer(12_000.0, &[Count(1, 0.5)]),
            ],
        },
        Question {
            days: 60,
            answers: &[
                answer(
                    3000.0,
                    &[
                        Clear(0, Zone::Houses, 0.4),
                        Clear(0, Zone::Flats, 0.4),
                        Shift(Rule::Houses, 0.35),
                        Shift(Rule::Flats, 0.35),
                    ],
                ),
                answer(0.0, &[]),
            ],
        },
    ],
    lost: &[
        (Most(Money, -40_000.0), 4),
        (All(&[From(300), Most(People, 2500.0)]), 5),
    ],
    ..FREE
};
