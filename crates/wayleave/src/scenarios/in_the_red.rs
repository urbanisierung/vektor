//! 8, In the Red: Nether Pell owes six loans, and the council counts light bulbs. Tally 0: loans paid.
use super::parts::*;

const RATE: f32 = 450.0;
fn town(city: &mut City) {
    let (homes, towers) = (v2(-900.0, 1130.0), v2(300.0, 1150.0));
    build::quarter(city, homes, 0.0, (5, 4), (110.0, 88.0));
    build::link(city, 1, build::entry(city), homes);
    build::link(city, 1, homes, towers);
    build::quarter(city, towers, 0.0, (3, 3), (120.0, 92.0));
    build::zone(city, Zone::Houses, homes, 900.0);
    build::zone(city, Zone::Shops, homes, 120.0);
    build::zone(city, Zone::Flats, towers, 420.0);
    build::zone(city, Zone::Industry, homes + v2(-400.0, 200.0), 260.0);
    build::zone(city, Zone::Offices, homes + v2(300.0, 0.0), 170.0);
    // Built for many more than are left.
    build::grow(city, 11_000, 0.6, 0.4);
}
pub const SCENARIO: Scenario = Scenario {
    name: "in-the-red",
    map: 8,
    month: 1,
    money: 9000.0,
    days: 5 * YEAR,
    setup: town,
    locked: &[Lock::Loans],
    rules: &[
        (Rule::Purse, 2500.0),
        (Rule::Monthly, -6.0 * RATE),
        (Rule::Taxes, 0.85),
        (Rule::Upkeep, 1.2),
    ],
    places: &[spot(300.0, 1150.0, 430.0)],
    goals: &[
        Goal {
            measure: Tally(0),
            want: [2.0, 4.0, 6.0],
            by: [5 * YEAR, 4 * YEAR, 900],
            ..GOAL
        },
        at_least(Surplus, [0.0, 800.0, 2500.0]),
        at_least(People, [9000.0, 10_000.0, 10_800.0]),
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
