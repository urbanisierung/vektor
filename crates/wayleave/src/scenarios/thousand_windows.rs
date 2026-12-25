//! 10, Thousand Windows: Middlemark, a capital from nothing on the line between two countries. Tallies: 0 what Dame Corvina thinks of it,
//! 1 what Lucien Thorne does, 2 the lesser of the two.
use super::parts::*;

fn envoys(city: &mut City) {
    let tally = &mut city.state.story.tally;
    tally[2] = tally[0].min(tally[1]);
}
pub const SCENARIO: Scenario = Scenario {
    name: "thousand-windows",
    map: 10,
    month: 3,
    money: 300_000.0,
    days: 10 * YEAR,
    // Two countries send settlers.
    rules: &[(Rule::Houses, 1.0), (Rule::Taxes, 1.25)],
    places: &[spot(-300.0, 900.0, 300.0)],
    goals: &[
        at_least(People, [10_000.0, 18_000.0, 30_000.0]),
        Goal {
            measure: Tally(2),
            want: [1.0, 2.0, 4.0],
            ..GOAL
        },
        at_least(Happy, [45.0, 55.0, 65.0]),
    ],
    events: &[
        on(From(2), &[]),
        on(From(80), &[Ask(0)]),
        on(Least(People, 3000.0), &[Ask(1), Pay(20_000.0)]),
        on(
            Least(Things(thing::TOWN_HALL), 1.0),
            &[Count(0, 1.0), Count(1, 1.0)],
        ),
        on(
            Least(Things(thing::COURT), 1.0),
            &[Count(0, 1.0), Count(1, 1.0)],
        ),
        on(Least(People, 10_000.0), &[Ask(2), Pay(40_000.0)]),
        // The square goes dark, and a child counts windows.
        on(Least(People, 16_000.0), &[]),
        on(
            Least(People, 20_000.0),
            &[Shift(Rule::Houses, 0.2), Shift(Rule::Flats, 0.3)],
        ),
        on(Least(People, 28_000.0), &[Count(0, 1.0), Count(1, 1.0)]),
        Event {
            again: 1,
            ..quiet(From(0), &[Do(envoys)])
        },
        on(All(&[From(1000), Most(People, 5000.0)]), &[]),
    ],
    questions: &[
        Question {
            days: 60,
            answers: &[
                answer(0.0, &[Count(0, 1.0), Count(1, -1.0), Pay(15_000.0)]),
                answer(0.0, &[Count(0, -1.0), Count(1, 1.0), Pay(15_000.0)]),
                answer(12_000.0, &[Count(0, 1.0), Count(1, 1.0)]),
            ],
        },
        Question {
            days: 60,
            answers: &[
                answer(0.0, &[Count(0, 1.0), Shift(Rule::Offices, 0.1)]),
                answer(0.0, &[Count(1, 1.0), Shift(Rule::Shops, 0.1)]),
                answer(9000.0, &[Count(0, 1.0), Count(1, 1.0)]),
            ],
        },
        Question {
            days: 60,
            answers: &[
                answer(5000.0, &[Count(0, 1.0), Count(1, 1.0)]),
                answer(0.0, &[Count(0, -1.0), Count(1, -1.0)]),
            ],
        },
    ],
    lost: &[(Most(Money, -60_000.0), 4)],
    ..FREE
};
