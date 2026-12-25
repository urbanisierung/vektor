//! 6, The Visitors: Port Linden gets the summer games in four years, and has to live with them for longer.
use super::parts::*;

const GAMES: u32 = 4 * YEAR;
fn town(city: &mut City) {
    let (homes, harbour) = (v2(100.0, 700.0), v2(-460.0, -400.0));
    build::quarter(city, homes, 0.1, (6, 5), (110.0, 88.0));
    build::link(city, 1, build::entry(city), homes);
    build::link(city, 1, homes, harbour);
    build::quarter(city, harbour, 0.1, (2, 3), (110.0, 88.0));
    build::zone(city, Zone::Houses, homes, 1000.0);
    build::zone(city, Zone::Flats, homes, 420.0);
    build::zone(city, Zone::Shops, homes, 130.0);
    build::zone(city, Zone::Offices, homes + v2(250.0, 0.0), 220.0);
    build::zone(city, Zone::Industry, harbour, 420.0);
    build::grow(city, 15_000, 0.9, 0.46);
}
pub const SCENARIO: Scenario = Scenario {
    name: "the-visitors",
    map: 6,
    month: 6,
    money: 180_000.0,
    days: 6 * YEAR,
    setup: town,
    places: &[spot(1000.0, 1300.0, 300.0)],
    goals: &[
        Goal {
            measure: Things(thing::STADIUM),
            want: [1.0; 3],
            by: [GAMES, GAMES - 180, GAMES - 540],
            ..GOAL
        },
        at_least(People, [17_000.0, 20_000.0, 21_500.0]),
        at_least(Surplus, [0.0, 1500.0, 4000.0]),
        at_least(Happy, [45.0, 54.0, 60.0]),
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
