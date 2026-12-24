//! 2, Rush Hour: Ferrydown sleeps west of the river and works east of it, over one bridge.
use super::parts::*;

/// The road at the bridge gets another kind.
fn bridge(city: &mut City, kind: u8) {
    let place = city.state.story.scenario().places[0];
    city.resurface(place.at, place.radius, kind);
}
pub const SCENARIO: Scenario = Scenario {
    name: "rush-hour",
    map: 1,
    month: 8,
    money: 150_000.0,
    days: 3 * YEAR,
    setup: |city| build::town(city, 6000),
    places: &[spot(-1050.0, -200.0, 60.0), spot(-900.0, -100.0, 90.0)],
    goals: &[
        at_most(Commute, [32.0, 25.0, 18.0]),
        at_least(People, [22_000.0, 25_000.0, 28_000.0]),
    ],
    events: &[
        there(0, From(4), &[]),
        // The wedding.
        there(0, All(&[From(60), Least(Commute, 28.0)]), &[]),
        // Half the bridge closes, and opens again.
        there(0, From(150), &[Do(|city| bridge(city, 0))]),
        there(0, From(240), &[Do(|city| bridge(city, 1))]),
        there(1, From(280), &[Ask(0)]),
        on(Least(Things(thing::BUS_DEPOT), 1.0), &[Ask(1)]),
        on(
            All(&[Chose(1, 0), After(5, 45)]),
            &[Shift(Rule::Shops, 0.35)],
        ),
        on(All(&[From(30), Most(Commute, 24.0)]), &[]),
        on(From(2 * YEAR), &[Shift(Rule::Houses, 0.15)]),
    ],
    questions: &[
        Question {
            days: 60,
            answers: &[
                answer(6000.0, &[Clear(1, Zone::None, 1.0)]),
                answer(
                    32_000.0,
                    &[Clear(1, Zone::None, 1.0), Shift(Rule::Houses, 0.15)],
                ),
                answer(0.0, &[Shift(Rule::Houses, 0.05)]),
            ],
        },
        Question {
            days: 40,
            answers: &[
                answer(
                    4000.0,
                    &[Set(Rule::Transit, 12.0), Shift(Rule::Shops, -0.2)],
                ),
                answer(0.0, &[]),
            ],
        },
    ],
    lost: &[
        (Most(Money, -40_000.0), 4),
        (All(&[From(YEAR), Least(Commute, 60.0)]), 5),
    ],
    ..FREE
};
