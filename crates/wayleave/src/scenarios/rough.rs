//! Scenarios 2 to 10 as sketches: goals, dates, the main turn. Each moves into a file of its own when it is worked out.
use super::build::{grow, road, zone};
use crate::City;
use crate::lots::Zone;
use crate::maths::v2;
use crate::scenario::Effect::*;
use crate::scenario::Measure::*;
use crate::scenario::When::*;
use crate::scenario::*;

/// Streets across a main street from the end of the highway, all zones, people in them.
fn town(city: &mut City, people: u32) {
    let start = city.state.roads.nodes[1]
        .as_ref()
        .map_or(v2(-1500.0, -200.0), |n| n.at);
    let long = 900.0;
    road(city, 1, start, start + v2(long, 0.0));
    for i in 0..9 {
        let x = 60.0 + 100.0 * i as f32;
        road(city, 0, start + v2(x, -260.0), start + v2(x, 260.0));
    }
    for z in [-260.0, 260.0] {
        road(city, 0, start + v2(60.0, z), start + v2(860.0, z));
    }
    zone(city, Zone::Flats, start + v2(450.0, 0.0), 700.0);
    zone(city, Zone::Shops, start + v2(450.0, 0.0), 130.0);
    zone(city, Zone::Industry, start + v2(850.0, 0.0), 160.0);
    grow(city, people, 0.9);
}
const fn at_least(measure: Measure, want: [f32; 3]) -> Goal {
    Goal {
        measure,
        want,
        lasting: true,
        ..GOAL
    }
}
const fn at_most(measure: Measure, want: [f32; 3]) -> Goal {
    Goal {
        most: true,
        ..at_least(measure, want)
    }
}
const BROKE: &[(When, u8)] = &[(Most(Money, -50_000.0), 4)];

pub const RUSH_HOUR: Scenario = Scenario {
    name: "rush-hour",
    // 2, as soon as that map is made.
    map: 1,
    money: 150_000.0,
    days: 1080,
    setup: |city| town(city, 6000),
    goals: &[at_least(People, [5000.0, 7000.0, 9000.0])],
    lost: BROKE,
    ..FREE
};
pub const MILL: Scenario = Scenario {
    name: "the-mill-closes",
    // 3, as soon as that map is made.
    map: 1,
    money: 90_000.0,
    days: 1440,
    setup: |city| town(city, 4000),
    places: &[Place {
        at: v2(-650.0, -200.0),
        radius: 170.0,
    }],
    goals: &[
        at_most(Idle, [40.0, 25.0, 12.0]),
        at_least(People, [2500.0, 3500.0, 4500.0]),
    ],
    events: &[
        Event {
            when: From(10),
            ..EVENT
        },
        Event {
            when: From(360),
            place: 0,
            does: &[Clear(0, Zone::Industry, 1.0), Ask(0)],
            ..EVENT
        },
    ],
    questions: &[Question {
        days: 90,
        answers: &[
            Answer {
                cost: 20_000.0,
                does: &[Shift(Rule::Offices, 0.3)],
            },
            Answer {
                cost: 0.0,
                does: &[Pay(25_000.0), Shift(Rule::Houses, -0.2)],
            },
        ],
    }],
    lost: BROKE,
    ..FREE
};
pub const HIGH_WATER: Scenario = Scenario {
    name: "high-water",
    // 4, as soon as that map is made.
    map: 1,
    month: 5,
    money: 120_000.0,
    days: 1800,
    setup: |city| town(city, 4000),
    goals: &[at_least(People, [3000.0, 4000.0, 5000.0])],
    events: &[
        // Each spring the river comes, higher than the last; and goes.
        Event {
            when: Month(3),
            again: 360,
            does: &[Shift(Rule::Water, 1.2)],
            ..EVENT
        },
        Event {
            when: Month(4),
            again: 360,
            does: &[Set(Rule::Water, 0.0)],
            ..EVENT
        },
    ],
    lost: BROKE,
    ..FREE
};
pub const LAST_LUMP: Scenario = Scenario {
    name: "last-lump",
    // 5, as soon as that map is made.
    map: 1,
    money: 110_000.0,
    days: 1440,
    setup: |city| town(city, 3000),
    goals: &[
        at_least(Things(0), [4.0, 6.0, 8.0]),
        at_least(People, [2000.0, 3000.0, 4000.0]),
    ],
    events: &[Event {
        when: From(1080),
        ..EVENT
    }],
    lost: BROKE,
    ..FREE
};
pub const VISITORS: Scenario = Scenario {
    name: "the-visitors",
    // 6, as soon as that map is made.
    map: 1,
    money: 200_000.0,
    days: 2160,
    setup: |city| town(city, 6000),
    goals: &[
        at_least(People, [6000.0, 8000.0, 10_000.0]),
        at_least(Surplus, [-500.0, 500.0, 3000.0]),
    ],
    events: &[Event {
        when: From(1440),
        does: &[Pay(60_000.0)],
        ..EVENT
    }],
    lost: BROKE,
    ..FREE
};
pub const YELLOW_AIR: Scenario = Scenario {
    name: "yellow-air",
    // 7, as soon as that map is made.
    map: 1,
    money: 120_000.0,
    days: 1800,
    setup: |city| town(city, 5000),
    goals: &[
        at_most(Grown(Zone::Industry), [6.0, 3.0, 1.0]),
        at_most(Idle, [40.0, 25.0, 12.0]),
    ],
    lost: BROKE,
    ..FREE
};
pub const IN_THE_RED: Scenario = Scenario {
    name: "in-the-red",
    // 8, as soon as that map is made.
    map: 1,
    money: -20_000.0,
    days: 1800,
    setup: |city| town(city, 4000),
    locked: &[Lock::Loans],
    rules: &[(Rule::Purse, 2000.0), (Rule::Monthly, -1800.0)],
    goals: &[at_least(Money, [0.0, 30_000.0, 80_000.0])],
    events: &[Event {
        when: Least(Money, 0.0),
        does: &[Set(Rule::Purse, 10_000.0)],
        ..EVENT
    }],
    lost: &[(Most(Money, -80_000.0), 4)],
    ..FREE
};
pub const WHITE_WINTER: Scenario = Scenario {
    name: "white-winter",
    // 9, as soon as that map is made.
    map: 1,
    month: 5,
    money: 120_000.0,
    days: 1440,
    setup: |city| town(city, 4000),
    goals: &[at_least(People, [3500.0, 5000.0, 6500.0])],
    events: &[
        Event {
            when: Month(10),
            again: 360,
            does: &[Set(Rule::Snow, 1.0), Set(Rule::Upkeep, 1.6)],
            ..EVENT
        },
        Event {
            when: Month(3),
            again: 360,
            does: &[Set(Rule::Snow, 0.0), Set(Rule::Upkeep, 1.0)],
            ..EVENT
        },
    ],
    lost: BROKE,
    ..FREE
};
pub const THOUSAND_WINDOWS: Scenario = Scenario {
    name: "thousand-windows",
    // 10, as soon as that map is made.
    map: 1,
    money: 250_000.0,
    days: 3600,
    goals: &[at_least(People, [20_000.0, 40_000.0, 60_000.0])],
    lost: BROKE,
    ..FREE
};
