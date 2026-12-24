//! 8, In the Red: Nether Pell owes six loans, and the council counts light bulbs. Tally 0: loans paid.
use super::parts::*;

const RATE: f32 = 450.0;
pub const SCENARIO: Scenario = Scenario {
    name: "in-the-red",
    map: 1,
    month: 1,
    money: 9000.0,
    days: 5 * YEAR,
    setup: |city| build::town(city, 4000),
    locked: &[Lock::Loans],
    rules: &[(Rule::Purse, 2500.0), (Rule::Monthly, -6.0 * RATE)],
    places: &[spot(-1050.0, -200.0, 250.0)],
    goals: &[
        Goal {
            measure: Tally(0),
            want: [2.0, 4.0, 6.0],
            ..GOAL
        },
        at_least(Surplus, [0.0, 800.0, 2500.0]),
        at_least(People, [9000.0, 11_000.0, 13_000.0]),
    ],
    events: &[
        on(From(3), &[]),
        // Two hours about one light bulb.
        on(From(45), &[]),
        // Whenever there is enough in the shoebox.
        Event {
            again: 40,
            ..on(
                All(&[Least(Money, 14_000.0), Most(Tally(0), 5.0)]),
                &[Ask(0)],
            )
        },
        there(0, From(130), &[Ask(1)]),
        on(From(YEAR), &[Ask(2)]),
        on(Least(Tally(0), 1.0), &[]),
        on(Least(Tally(0), 3.0), &[]),
        on(Least(Tally(0), 6.0), &[Set(Rule::Purse, 0.0)]),
        on(All(&[From(2 * YEAR), Most(Tally(0), 0.0)]), &[]),
    ],
    questions: &[
        Question {
            days: 30,
            answers: &[
                answer(
                    10_000.0,
                    &[
                        Count(0, 1.0),
                        Shift(Rule::Monthly, RATE),
                        Shift(Rule::Purse, 2500.0),
                    ],
                ),
                answer(0.0, &[]),
            ],
        },
        Question {
            days: 60,
            answers: &[
                answer(
                    5000.0,
                    &[Clear(0, Zone::Flats, 0.35), Shift(Rule::Upkeep, -0.15)],
                ),
                answer(0.0, &[Shift(Rule::Flats, 0.1)]),
            ],
        },
        Question {
            days: 60,
            answers: &[
                answer(0.0, &[Pay(24_000.0), Shift(Rule::Monthly, -650.0)]),
                answer(0.0, &[Shift(Rule::Houses, 0.05)]),
            ],
        },
    ],
    lost: &[(Most(Money, -15_000.0), 4)],
    ..FREE
};
