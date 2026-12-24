//! 3, The Mill Closes: Reedmoor lives by its paper mill, for one more year.
use super::parts::*;

fn town(city: &mut City) {
    let (homes, mill) = (v2(-450.0, 700.0), v2(-230.0, 40.0));
    build::quarter(city, homes, 0.15, (4, 4), (110.0, 88.0));
    build::link(city, 1, build::entry(city), homes);
    build::link(city, 1, homes, mill);
    build::quarter(city, mill, 0.15, (3, 3), (130.0, 92.0));
    build::zone(city, Zone::Houses, homes, 900.0);
    build::zone(city, Zone::Flats, homes, 260.0);
    build::zone(city, Zone::Shops, homes, 140.0);
    build::zone(city, Zone::Industry, mill, 460.0);
    build::grow(city, 6500, 0.9, 0.48);
}
pub const SCENARIO: Scenario = Scenario {
    name: "the-mill-closes",
    map: 3,
    month: 3,
    money: 90_000.0,
    days: 4 * YEAR,
    setup: town,
    places: &[spot(-230.0, 40.0, 340.0), spot(-450.0, 700.0, 160.0)],
    goals: &[
        at_most(Idle, [25.0, 15.0, 7.0]),
        at_least(People, [6500.0, 8000.0, 8800.0]),
        at_least(Schooled, [52.0, 57.0, 66.0]),
    ],
    events: &[
        there(0, From(10), &[]),
        on(From(190), &[]),
        // The last whistle; next morning everybody is late.
        there(
            0,
            From(YEAR),
            &[Clear(0, Zone::Industry, 1.0), Shift(Rule::Industry, -0.3)],
        ),
        there(1, From(YEAR + 1), &[]),
        there(0, After(2, 20), &[Ask(0)]),
        on(From(YEAR + 180), &[Ask(1)]),
        on(
            Least(Things(thing::HIGH_SCHOOL), 1.0),
            &[Shift(Rule::Offices, 0.2)],
        ),
        there(0, From(2 * YEAR), &[Ask(2)]),
        on(All(&[After(2, 360), Most(Idle, 12.0)]), &[]),
    ],
    questions: &[
        Question {
            days: 90,
            answers: &[
                answer(
                    15_000.0,
                    &[Shift(Rule::Industry, 0.45), Shift(Rule::Shops, 0.1)],
                ),
                answer(
                    22_000.0,
                    &[Shift(Rule::Shops, 0.25), Shift(Rule::Offices, 0.15)],
                ),
                answer(0.0, &[Pay(30_000.0), Shift(Rule::Houses, -0.15)]),
            ],
        },
        Question {
            days: 60,
            answers: &[
                answer(
                    0.0,
                    &[Shift(Rule::Industry, 0.5), Shift(Rule::Taxes, -0.15)],
                ),
                answer(0.0, &[Shift(Rule::Offices, 0.1)]),
            ],
        },
        Question {
            days: 60,
            answers: &[answer(200.0, &[Shift(Rule::Houses, 0.1)]), answer(0.0, &[])],
        },
    ],
    lost: &[
        (Most(Money, -40_000.0), 4),
        (All(&[From(YEAR), Most(People, 3000.0)]), 5),
    ],
    ..FREE
};
