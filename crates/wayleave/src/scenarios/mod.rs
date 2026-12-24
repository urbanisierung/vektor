//! The ten scenarios as data. What they are about: docs/plan/wayleave/scenarios-outline.md; how they run: `scenario.rs`; their texts:
//! apps/wayleave/src/story, by the order of steps, goals, events and answers here.
pub mod build;
mod first_street;
mod rough;

use crate::scenario::{FREE, Scenario};

/// The number in commands and saves is the place in this list.
pub static SCENARIOS: [Scenario; 11] = [
    FREE,
    first_street::SCENARIO,
    rough::RUSH_HOUR,
    rough::MILL,
    rough::HIGH_WATER,
    rough::LAST_LUMP,
    rough::VISITORS,
    rough::YELLOW_AIR,
    rough::IN_THE_RED,
    rough::WHITE_WINTER,
    rough::THOUSAND_WINDOWS,
];
