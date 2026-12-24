//! 7, Yellow Air: Brasswick lies in a valley with five smelters and a lid of smog.
use super::parts::*;

pub const SCENARIO: Scenario = Scenario {
    name: "yellow-air",
    map: 1,
    month: 9,
    money: 120_000.0,
    days: 5 * YEAR,
    setup: |city| build::town(city, 5000),
    places: &[spot(-650.0, -200.0, 200.0)],
    goals: &[
        at_least(Air, [50.0, 65.0, 80.0]),
        at_most(Idle, [20.0, 12.0, 6.0]),
        at_least(People, [12_000.0, 14_000.0, 16_000.0]),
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
                    &[Set(Rule::Smoke, 0.45), Shift(Rule::Upkeep, 0.08)],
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
