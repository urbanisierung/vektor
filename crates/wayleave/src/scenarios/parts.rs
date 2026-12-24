//! What the data of all scenarios is written with: short forms, and names for things in the catalogue.
pub use super::build;
pub use crate::City;
pub use crate::lots::Zone;
pub use crate::maths::v2;
pub use crate::scenario::Effect::*;
pub use crate::scenario::Measure::*;
pub use crate::scenario::When::*;
pub use crate::scenario::*;

/// Places in `CATALOG`.
pub mod thing {
    pub const TURBINE: u8 = 0;
    pub const WATER_TOWER: u8 = 1;
    pub const SMALL_PARK: u8 = 2;
    pub const PRIMARY: u8 = 3;
    pub const GAS: u8 = 4;
    pub const COAL: u8 = 5;
    pub const SOLAR: u8 = 6;
    pub const BATTERY: u8 = 7;
    pub const LANDFILL: u8 = 11;
    pub const HIGH_SCHOOL: u8 = 19;
    pub const STADIUM: u8 = 27;
    pub const TOWN_HALL: u8 = 28;
    pub const COURT: u8 = 29;
    pub const BUS_DEPOT: u8 = 33;
    pub const HEATING: u8 = 37;
}
/// On the last day it counts.
pub const fn at_least(measure: Measure, want: [f32; 3]) -> Goal {
    Goal {
        measure,
        want,
        lasting: true,
        ..GOAL
    }
}
pub const fn at_most(measure: Measure, want: [f32; 3]) -> Goal {
    Goal {
        most: true,
        ..at_least(measure, want)
    }
}
/// Told, once, anywhere.
pub const fn on(when: When, does: &'static [Effect]) -> Event {
    Event {
        when,
        does,
        ..EVENT
    }
}
pub const fn quiet(when: When, does: &'static [Effect]) -> Event {
    Event {
        quiet: true,
        ..on(when, does)
    }
}
pub const fn there(place: u8, when: When, does: &'static [Effect]) -> Event {
    Event {
        place,
        ..on(when, does)
    }
}
pub const fn answer(cost: f32, does: &'static [Effect]) -> Answer {
    Answer { cost, does }
}
pub const fn spot(x: f32, z: f32, radius: f32) -> Place {
    Place {
        at: v2(x, z),
        radius,
    }
}
pub const YEAR: u32 = 360;
