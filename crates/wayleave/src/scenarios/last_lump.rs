//! 5, Last Lump: the island of Skerrow burns coal, and the ship that brings it comes three times more.
use super::parts::*;

fn put_out(city: &mut City) {
    let coal = |b: &crate::buildings::Building| b.item == thing::COAL + 1;
    let all = city.state.buildings.each().filter(|(_, b)| coal(b));
    for id in all.map(|(id, _)| id).collect::<Vec<_>>() {
        city.clear(id);
    }
}
/// The most people without light at once since the coal is gone.
fn count_dark(city: &mut City) {
    let dark = Dark.of(city);
    let most = &mut city.state.story.tally[0];
    *most = most.max(dark);
}
fn town(city: &mut City) {
    let (homes, harbour) = (v2(420.0, 420.0), v2(900.0, 60.0));
    build::quarter(city, homes, 0.0, (4, 4), (110.0, 88.0));
    build::link(city, 1, build::entry(city), homes);
    build::link(city, 1, homes, harbour);
    build::zone(city, Zone::Houses, homes, 800.0);
    build::zone(city, Zone::Flats, homes, 200.0);
    build::zone(city, Zone::Shops, homes, 90.0);
    build::zone(city, Zone::Offices, homes + v2(-200.0, 0.0), 100.0);
    build::zone(city, Zone::Industry, homes + v2(380.0, -260.0), 260.0);
    build::road(city, 0, homes + v2(440.0, 0.0), homes + v2(610.0, 0.0));
    build::place(city, thing::COAL, homes + v2(525.0, 24.0));
    build::grow(city, 4500, 0.9, 0.46);
}
pub const SCENARIO: Scenario = Scenario {
    name: "last-lump",
    map: 5,
    month: 4,
    money: 110_000.0,
    days: 4 * YEAR,
    setup: town,
    locked: &[Lock::Item(thing::COAL), Lock::Item(thing::GAS)],
    places: &[spot(945.0, 440.0, 130.0), spot(1000.0, 60.0, 200.0)],
    goals: &[
        at_least(Clean, [70.0, 90.0, 100.0]),
        at_most(Tally(0), [3800.0, 3000.0, 800.0]),
        at_least(People, [4700.0, 5000.0, 5300.0]),
    ],
    events: &[
        there(1, From(5), &[]),
        there(1, From(YEAR), &[]),
        // A week without wind, and a second one as the examination.
        on(From(540), &[Set(Rule::Wind, 0.45)]),
        quiet(From(547), &[Set(Rule::Wind, 1.0)]),
        there(1, From(2 * YEAR), &[]),
        on(From(2 * YEAR + 60), &[Ask(0)]),
        there(0, From(2 * YEAR + 200), &[Ask(1)]),
        // The last lump goes under glass.
        there(0, From(3 * YEAR), &[Do(put_out)]),
        on(All(&[After(7, 3), Most(Dark, 100.0)]), &[]),
        on(All(&[After(7, 3), Least(Dark, 101.0)]), &[]),
        on(From(3 * YEAR + 200), &[Set(Rule::Wind, 0.45)]),
        quiet(From(3 * YEAR + 207), &[Set(Rule::Wind, 1.0)]),
        Event {
            again: 1,
            ..quiet(All(&[After(7, 3), Least(Dark, 1.0)]), &[Do(count_dark)])
        },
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
        (
            All(&[
                After(7, 60),
                Not(&From(3 * YEAR + 199)),
                Least(Dark, 3500.0),
            ]),
            5,
        ),
    ],
    ..FREE
};
