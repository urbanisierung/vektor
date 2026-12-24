//! 1, First Street: the game itself, learned by doing. Larkmeadow, forty families in buses, one coffee van.
use crate::lots::Zone;
use crate::maths::v2;
use crate::scenario::*;

const fn step(done: When, place: u8) -> Step {
    Step {
        done,
        place,
        does: &[],
    }
}
use Measure::*;
use When::*;

pub const SCENARIO: Scenario = Scenario {
    name: "first-street",
    map: 1,
    month: 3,
    money: 70_000.0,
    days: 720,
    locked: &[Lock::Loans, Lock::Policies],
    // Forty families do not wait for work.
    rules: &[(Rule::Houses, 0.4)],
    places: &[Place {
        at: v2(-1500.0, -200.0),
        radius: 60.0,
    }],
    steps: &[
        step(Least(Road, 180.0), 0),
        step(Least(Road, 500.0), 0),
        step(Least(Zoned(Zone::Houses), 60.0), NONE),
        step(Least(Things(0), 1.0), NONE),
        step(Least(Things(1), 1.0), NONE),
        step(Least(People, 40.0), NONE),
        step(Least(Zoned(Zone::Industry), 40.0), NONE),
        step(Least(Zoned(Zone::Shops), 20.0), NONE),
        step(Least(Jobs, 40.0), NONE),
        step(Least(Things(2), 1.0), NONE),
        step(Least(People, 250.0), NONE),
        step(Least(Things(3), 1.0), NONE),
    ],
    goals: &[
        Goal {
            want: [600.0, 1000.0, 1500.0],
            ..GOAL
        },
        Goal {
            measure: Surplus,
            want: [-200.0, 0.0, 400.0],
            hold: 30,
            ..GOAL
        },
    ],
    events: &[
        // The first lamp.
        Event {
            when: All(&[Least(Things(0), 1.0), Least(People, 1.0)]),
            ..EVENT
        },
        // The goat called Mayor.
        Event {
            when: Least(People, 120.0),
            ..EVENT
        },
        // May the van stay?
        Event {
            when: Least(People, 300.0),
            does: &[Effect::Ask(0)],
            ..EVENT
        },
        Event {
            when: Least(People, 1000.0),
            ..EVENT
        },
    ],
    questions: &[Question {
        days: 60,
        answers: &[
            Answer {
                cost: 500.0,
                does: &[Effect::Set(Rule::Shops, 0.15)],
            },
            Answer {
                cost: 0.0,
                does: &[Effect::Pay(800.0)],
            },
        ],
    }],
    lost: &[(Most(Money, -5000.0), 4)],
    ..FREE
};
