//! 6, The Visitors: Port Linden gets the summer games in four years, and has to live with them for longer.
use super::parts::*;

const GAMES: u32 = 4 * YEAR;
pub const SCENARIO: Scenario = Scenario {
    name: "the-visitors",
    map: 1,
    month: 6,
    money: 180_000.0,
    days: 6 * YEAR,
    setup: |city| build::town(city, 6000),
    places: &[spot(-1050.0, -200.0, 300.0)],
    goals: &[
        Goal {
            measure: Things(thing::STADIUM),
            want: [1.0; 3],
            by: [GAMES; 3],
            ..GOAL
        },
        at_least(People, [17_000.0, 20_000.0, 23_000.0]),
        at_least(Surplus, [0.0, 1500.0, 4000.0]),
        at_least(Happy, [45.0, 55.0, 65.0]),
    ],
    events: &[
        on(From(3), &[]),
        on(From(100), &[Ask(0)]),
        on(From(420), &[Ask(1)]),
        on(
            All(&[From(3 * YEAR), Most(Things(thing::STADIUM), 0.0)]),
            &[],
        ),
        on(Least(Things(thing::STADIUM), 1.0), &[]),
        // The games, and the night after them.
        on(
            From(GAMES),
            &[
                Pay(80_000.0),
                Shift(Rule::Shops, 0.4),
                Shift(Rule::Transit, 5.0),
            ],
        ),
        on(From(GAMES + 20), &[Shift(Rule::Shops, -0.4)]),
        on(From(GAMES + 45), &[Ask(2)]),
        on(From(5 * YEAR), &[]),
    ],
    questions: &[
        Question {
            days: 60,
            answers: &[
                answer(3000.0, &[Shift(Rule::Houses, 0.1), Count(0, 1.0)]),
                answer(0.0, &[]),
            ],
        },
        Question {
            days: 60,
            answers: &[
                answer(0.0, &[Pay(45_000.0), Shift(Rule::Monthly, -1300.0)]),
                answer(0.0, &[Count(0, 1.0)]),
            ],
        },
        Question {
            days: 60,
            answers: &[
                answer(20_000.0, &[Shift(Rule::Flats, 0.3)]),
                answer(
                    4000.0,
                    &[Shift(Rule::Houses, 0.15), Shift(Rule::Monthly, -250.0)],
                ),
                answer(0.0, &[Pay(35_000.0), Shift(Rule::Houses, -0.1)]),
            ],
        },
    ],
    lost: &[
        (Most(Money, -60_000.0), 4),
        (All(&[From(GAMES), Most(Things(thing::STADIUM), 0.0)]), 5),
    ],
    ..FREE
};
