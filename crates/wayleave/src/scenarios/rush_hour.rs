//! 2, Rush Hour: Ferrydown sleeps west of the river and works east of it, over one bridge.
use super::parts::*;

const STREET: u8 = 0;
const AVENUE: u8 = 1;
/// Half of the bridge closes, and opens again as what it was: tally 0. Whoever builds something better meanwhile keeps it.
fn bridge(city: &mut City, open: bool) {
    let place = city.state.story.scenario().places[0];
    let now = city.state.roads.pick(place.at, place.radius);
    let now = now.map_or(AVENUE, |r| city.state.roads.get(r.0).kind);
    if !open {
        city.state.story.tally[0] = f32::from(now);
        city.resurface(place.at, place.radius, STREET);
    } else if now == STREET {
        let before = city.state.story.tally[0] as u8;
        city.resurface(place.at, place.radius, before);
    }
}
fn town(city: &mut City) {
    let (west, east) = (v2(-600.0, -380.0), v2(980.0, -60.0));
    build::quarter(city, west, 0.1, (5, 6), (110.0, 88.0));
    build::link(city, 1, build::entry(city), west);
    // The bridge, and what everybody drives through on both sides of it.
    build::link(city, 1, west, v2(170.0, -430.0));
    build::road(city, 1, v2(170.0, -430.0), v2(430.0, -410.0));
    build::link(city, 1, v2(430.0, -410.0), east);
    build::quarter(city, east, 0.0, (4, 4), (120.0, 92.0));
    build::zone(city, Zone::Houses, west, 900.0);
    build::zone(city, Zone::Flats, west, 380.0);
    build::zone(city, Zone::Shops, west, 90.0);
    build::zone(city, Zone::Industry, east, 700.0);
    build::zone(city, Zone::Offices, east, 260.0);
    build::zone(city, Zone::Shops, east, 80.0);
    build::grow(city, 25_000, 0.9, 0.42);
}
pub const SCENARIO: Scenario = Scenario {
    name: "rush-hour",
    map: 2,
    month: 8,
    money: 150_000.0,
    days: 3 * YEAR,
    setup: town,
    places: &[spot(300.0, -420.0, 130.0), spot(170.0, -430.0, 110.0)],
    goals: &[
        at_most(Load(0), [110.0, 95.0, 82.0]),
        at_most(Commute, [9.7, 9.2, 8.4]),
        at_least(People, [13_000.0, 13_600.0, 14_200.0]),
    ],
    events: &[
        there(0, From(4), &[]),
        // The wedding.
        there(0, All(&[From(60), Least(Load(0), 100.0)]), &[]),
        // Half the bridge closes, and opens again.
        there(0, From(150), &[Do(|city| bridge(city, false))]),
        there(0, From(240), &[Do(|city| bridge(city, true))]),
        there(1, From(280), &[Ask(0)]),
        on(Least(Things(thing::BUS_DEPOT), 1.0), &[Ask(1)]),
        on(
            All(&[Chose(1, 0), After(5, 45)]),
            &[Shift(Rule::Shops, 0.35)],
        ),
        on(All(&[From(30), Most(Load(0), 90.0)]), &[]),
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
        (All(&[From(YEAR), Least(Load(0), 400.0)]), 5),
    ],
    ..FREE
};
