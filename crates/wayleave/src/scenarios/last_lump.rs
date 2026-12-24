//! 5, Last Lump: the island of Skerrow burns coal, and the ship that brings it comes three times more.
use super::parts::*;

fn put_out(city: &mut City) {
    let coal = |b: &crate::buildings::Building| b.item == thing::COAL + 1;
    let all = city.state.buildings.each().filter(|(_, b)| coal(b));
    for id in all.map(|(id, _)| id).collect::<Vec<_>>() {
        city.clear(id);
    }
}
fn town(city: &mut City) {
    let (homes, harbour) = (v2(420.0, 420.0), v2(900.0, 60.0));
    build::quarter(city, homes, 0.0, (4, 4), (110.0, 88.0));
    build::link(city, 1, build::entry(city), homes);
    build::link(city, 1, homes, harbour);
    build::zone(city, Zone::Houses, homes, 800.0);
    build::zone(city, Zone::Flats, homes, 200.0);
    build::zone(city, Zone::Shops, homes, 90.0);
    build::zone(city, Zone::Industry, homes + v2(380.0, -260.0), 200.0);
    build::place(city, thing::COAL, homes + v2(440.0, 0.0));
    build::grow(city, 6000, 0.9);
}
pub const SCENARIO: Scenario = Scenario {
    name: "last-lump",
    map: 5,
    month: 4,
    money: 110_000.0,
    days: 4 * YEAR,
    setup: town,
    locked: &[Lock::Item(thing::COAL), Lock::Item(thing::GAS)],
    places: &[spot(860.0, 420.0, 130.0), spot(1000.0, 60.0, 200.0)],
    goals: &[
        at_least(Clean, [70.0, 90.0, 100.0]),
        at_most(Dark, [500.0, 100.0, 0.0]),
        at_least(People, [5000.0, 6000.0, 7500.0]),
    ],
    events: &[
        there(1, From(5), &[]),
        there(1, From(YEAR), &[]),
        // A week without wind, and a second one as the examination.
        on(From(540), &[Set(Rule::Wind, 0.15)]),
        quiet(From(550), &[Set(Rule::Wind, 1.0)]),
        there(1, From(2 * YEAR), &[]),
        on(From(2 * YEAR + 60), &[Ask(0)]),
        there(0, From(2 * YEAR + 200), &[Ask(1)]),
        // The last lump goes under glass.
        there(0, From(3 * YEAR), &[Do(put_out)]),
        on(All(&[After(7, 3), Most(Dark, 100.0)]), &[]),
        on(All(&[After(7, 3), Least(Dark, 101.0)]), &[]),
        on(From(3 * YEAR + 200), &[Set(Rule::Wind, 0.15)]),
        quiet(From(3 * YEAR + 210), &[Set(Rule::Wind, 1.0)]),
    ],
    questions: &[
        Question {
            days: 60,
            answers: &[
                answer(8000.0, &[Allow(&[Lock::Item(thing::GAS)])]),
                answer(0.0, &[Shift(Rule::Houses, 0.1)]),
            ],
        },
        Question {
            days: 60,
            answers: &[
                answer(4000.0, &[Set(Rule::Power, 1.12)]),
                answer(0.0, &[Shift(Rule::Monthly, -60.0)]),
            ],
        },
    ],
    lost: &[
        (Most(Money, -40_000.0), 4),
        (All(&[After(7, 60), Least(Dark, 3500.0)]), 5),
    ],
    ..FREE
};
