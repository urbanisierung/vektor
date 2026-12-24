//! The ten scenarios as data. What they are about: docs/plan/wayleave/scenarios-outline.md; how they run: `scenario.rs`; their texts:
//! apps/wayleave/src/story, by the order of steps, goals, events and answers here.
pub mod build;
mod first_street;
mod high_water;
mod in_the_red;
mod last_lump;
mod mill;
pub mod parts;
mod rush_hour;
mod thousand_windows;
mod visitors;
mod white_winter;
mod yellow_air;

use crate::scenario::{FREE, Scenario};

/// The number in commands and saves is the place in this list.
pub static SCENARIOS: [Scenario; 11] = [
    FREE,
    first_street::SCENARIO,
    rush_hour::SCENARIO,
    mill::SCENARIO,
    high_water::SCENARIO,
    last_lump::SCENARIO,
    visitors::SCENARIO,
    yellow_air::SCENARIO,
    in_the_red::SCENARIO,
    white_winter::SCENARIO,
    thousand_windows::SCENARIO,
];
