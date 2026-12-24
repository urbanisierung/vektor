//! 9, White Winter: Kaldersund has five months of snow and one heating plant. Tallies: 0 the most people cold at once this winter,
//! 1 the snow that the ploughs take away.
use super::parts::*;

fn snow(city: &mut City) {
    let story = &mut city.state.story;
    story.tally[0] = 0.0;
    story.rules[Rule::Snow as usize] = 1.0 - story.tally[1];
}
fn count_cold(city: &mut City) {
    let cold = Cold.of(city);
    let most = &mut city.state.story.tally[0];
    *most = most.max(cold);
}
fn town(city: &mut City) {
    let (homes, harbour) = (v2(700.0, -850.0), v2(475.0, -165.0));
    build::quarter(city, homes, 0.1, (5, 4), (110.0, 88.0));
    build::link(city, 1, build::entry(city), homes);
    build::link(city, 1, homes, harbour);
    build::zone(city, Zone::Houses, homes, 900.0);
    build::zone(city, Zone::Flats, homes, 250.0);
    build::zone(city, Zone::Shops, homes, 110.0);
    build::zone(city, Zone::Offices, homes + v2(200.0, 0.0), 110.0);
    build::zone(city, Zone::Industry, homes + v2(-350.0, 260.0), 280.0);
    build::place(city, thing::HEATING, homes + v2(300.0, 100.0));
    build::grow(city, 6000, 0.9, 0.46);
}
pub const SCENARIO: Scenario = Scenario {
    name: "white-winter",
    map: 9,
    month: 4,
    money: 120_000.0,
    days: 4 * YEAR,
    setup: town,
    places: &[spot(1000.0, -750.0, 130.0), spot(430.0, -90.0, 200.0)],
    goals: &[
        at_most(Tally(0), [3300.0, 3000.0, 300.0]),
        at_least(People, [8000.0, 8800.0, 9400.0]),
    ],
    events: &[
        on(From(4), &[]),
        Event {
            again: YEAR,
            ..on(Month(10), &[Do(snow)])
        },
        Event {
            again: YEAR,
            ..on(Month(3), &[Set(Rule::Snow, 0.0)])
        },
        Event {
            again: 1,
            ..quiet(Least(Cold, 1.0), &[Do(count_cold)])
        },
        there(1, From(255), &[Ask(0)]),
        on(From(385), &[Ask(1)]),
        // The longest night: the plant stands still for some days.
        there(0, From(590), &[Set(Rule::Heat, 0.1)]),
        there(0, From(596), &[Set(Rule::Heat, 1.0)]),
        on(From(950), &[]),
        // Once more, unannounced.
        there(0, From(1310), &[Set(Rule::Heat, 0.4)]),
        quiet(From(1316), &[Set(Rule::Heat, 1.0)]),
    ],
    questions: &[
        Question {
            days: 30,
            answers: &[answer(5000.0, &[Shift(Rule::Shops, 0.2)]), answer(0.0, &[])],
        },
        Question {
            days: 60,
            answers: &[
                answer(12_000.0, &[Count(1, 0.45), Shift(Rule::Upkeep, 0.05)]),
                answer(0.0, &[Count(1, 0.2), Shift(Rule::Houses, -0.1)]),
            ],
        },
    ],
    lost: &[
        (Most(Money, -40_000.0), 4),
        (All(&[From(180), Most(People, 3000.0)]), 5),
    ],
    ..FREE
};
