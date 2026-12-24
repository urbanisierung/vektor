//! 7, Yellow Air: Brasswick lies in a valley with five smelters and a lid of smog.
use super::parts::*;

/// Nothing leaves this valley by itself.
const SMOKE: f32 = 8.0;
fn town(city: &mut City) {
    let (homes, smoke) = (v2(100.0, 250.0), v2(-600.0, -200.0));
    build::quarter(city, homes, 0.3, (5, 4), (110.0, 88.0));
    build::link(city, 1, build::entry(city), homes);
    build::link(city, 1, homes, smoke);
    build::quarter(city, smoke, 0.3, (3, 3), (130.0, 92.0));
    build::zone(city, Zone::Houses, homes, 900.0);
    build::zone(city, Zone::Flats, homes, 380.0);
    build::zone(city, Zone::Shops, homes, 120.0);
    build::zone(city, Zone::Offices, homes + v2(200.0, 60.0), 140.0);
    build::zone(city, Zone::Industry, smoke, 460.0);
    build::grow(city, 11_000, 0.9, 0.46);
}
pub const SCENARIO: Scenario = Scenario {
    name: "yellow-air",
    map: 7,
    month: 9,
    money: 120_000.0,
    days: 5 * YEAR,
    setup: town,
    // The lid.
    rules: &[(Rule::Smoke, SMOKE)],
    places: &[spot(-600.0, -200.0, 330.0)],
    goals: &[
        at_least(Air, [45.0, 50.0, 65.0]),
        at_most(Idle, [20.0, 12.0, 6.0]),
        at_least(People, [8500.0, 9500.0, 12_000.0]),
    ],
    events: &[
        there(0, From(4), &[]),
        on(From(50), &[]),
        // Each January the air stands still.
        Event {
            again: YEAR,
            ..on(Month(0), &[Set(Rule::Wind, 0.2)])
        },
        Event {
            again: YEAR,
            ..quiet(Month(1), &[Set(Rule::Wind, 1.0)])
        },
        there(0, From(160), &[Ask(0)]),
        there(0, From(420), &[Ask(1)]),
        // There are mountains.
        on(Least(Air, 60.0), &[Shift(Rule::Houses, 0.15)]),
        on(Least(Air, 75.0), &[]),
        on(All(&[From(2 * YEAR), Most(Air, 40.0)]), &[]),
    ],
    questions: &[
        Question {
            days: 90,
            answers: &[
                answer(
                    38_000.0,
                    &[Set(Rule::Smoke, 0.45 * SMOKE), Shift(Rule::Upkeep, 0.08)],
                ),
                answer(
                    14_000.0,
                    &[Clear(0, Zone::Industry, 0.5), Shift(Rule::Industry, 0.3)],
                ),
                answer(
                    0.0,
                    &[Clear(0, Zone::Industry, 1.0), Shift(Rule::Industry, -0.4)],
                ),
            ],
        },
        Question {
            days: 60,
            answers: &[
                answer(
                    9000.0,
                    &[Shift(Rule::Offices, 0.3), Shift(Rule::Shops, 0.1)],
                ),
                answer(0.0, &[Shift(Rule::Houses, -0.1)]),
            ],
        },
    ],
    lost: &[
        (Most(Money, -40_000.0), 4),
        (All(&[From(200), Least(Idle, 50.0)]), 5),
    ],
    ..FREE
};
