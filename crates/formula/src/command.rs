//! What the page tells the race between its ticks: menus, help, weather.

use crate::sky::Plan;
use crate::tyres::Compound;

/// Bits of `World::help`: what the car does for the player.
pub mod help {
    pub const TRACTION: u8 = 1;
    pub const BRAKES: u8 = 2;
    pub const BALANCE: u8 = 4;
    pub const GEARS: u8 = 8;
    /// Opens and closes the wings.
    pub const WINGS: u8 = 16;
    /// Spends the battery where it is worth most.
    pub const BATTERY: u8 = 32;
    /// Brakes for bends.
    pub const SLOWING: u8 = 64;
    /// Steers along the ideal line; the player's hands add to it.
    pub const STEERING: u8 = 128;
    pub const USUAL: u8 = TRACTION | BRAKES | BALANCE | GEARS | WINGS | BATTERY | STEERING;
}

/// Kinds of `Command::Prop`.
pub mod prop {
    /// Of all tyres, 0..1.
    pub const WEAR: u8 = 0;
    /// What is left of the player's front wing, 0..1.
    pub const WING: u8 = 1;
    /// Turns the yellow flag of a post on or off.
    pub const YELLOW: u8 = 2;
    /// Seconds.
    pub const PENALTY: u8 = 3;
    /// The blue flag for the player, 1 or 0.
    pub const BLUE: u8 = 4;
    /// Ends the race of this car.
    pub const OUT: u8 = 5;
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Command {
    /// Bits of `help`.
    Help(u8),
    /// The road stays so wet: 0 dry .. 1 standing water. `Sky` ends it.
    Wet(f32),
    /// A race of so many laps from this place on the grid (0 is the front, `QUALIFIED`: as the
    /// last qualifying ended), against so many others of a level 0..1.
    Race {
        laps: u8,
        place: u8,
        rivals: u8,
        level: f32,
    },
    /// Alone against the clock.
    Trial,
    /// The computer drives the player's car, for demonstrations and pictures.
    Autopilot(bool),
    /// Back onto the road.
    Recover,
    /// One lap against the clock for the places on the grid.
    Qualify { rivals: u8, level: f32 },
    /// The weather of the sessions that begin after it.
    Sky(Plan),
    /// The player's tyres for the start, and the front wing -1..1.
    Setup { compound: Compound, wing: f32 },
    /// The player comes in at the end of this lap for these tyres, or not after all.
    Box(Option<Compound>),
    /// How strong a driver is among the others: pace and nerve, both -1..1.
    Driver { car: u8, pace: f32, nerve: f32 },
    /// The lights wait until it is over.
    Hold(bool),
    /// After the player's finish: the results of all others at once.
    Settle,
    /// For pictures: see `prop`.
    Prop { kind: u8, value: f32 },
}

impl Command {
    pub fn from_raw(kind: u32, v: [f32; 4]) -> Option<Self> {
        if v.iter().any(|v| !v.is_finite()) {
            return None;
        }
        Some(match kind {
            0 => Self::Help(v[0] as u8),
            1 => Self::Wet(v[0].clamp(0.0, 1.0)),
            2 => Self::Race {
                laps: (v[0] as u8).clamp(1, 80),
                place: v[1] as u8,
                rivals: v[2] as u8,
                level: v[3].clamp(0.0, 1.0),
            },
            3 => Self::Trial,
            4 => Self::Autopilot(v[0] > 0.5),
            5 => Self::Recover,
            6 => Self::Qualify {
                rivals: v[0] as u8,
                level: v[1].clamp(0.0, 1.0),
            },
            7 => Self::Sky(match v[0] as u8 {
                1 => Plan::Shower,
                2 => Plan::Rain,
                3 => Plan::Drying,
                _ => Plan::Dry,
            }),
            8 => Self::Setup {
                compound: Compound::from_raw(v[0] as u8)?,
                wing: v[1].clamp(-1.0, 1.0),
            },
            9 if v[0] < 0.0 => Self::Box(None),
            9 => Self::Box(Some(Compound::from_raw(v[0] as u8)?)),
            10 => Self::Driver {
                car: v[0] as u8,
                pace: v[1].clamp(-1.0, 1.0),
                nerve: v[2].clamp(-1.0, 1.0),
            },
            11 => Self::Hold(v[0] > 0.5),
            12 => Self::Settle,
            13 => Self::Prop {
                kind: v[0] as u8,
                value: v[1],
            },
            _ => return None,
        })
    }
}
