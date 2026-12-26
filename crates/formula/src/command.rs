//! What the page tells the race between its ticks: menus, help, weather.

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
    pub const USUAL: u8 = TRACTION | BRAKES | BALANCE | GEARS | WINGS | BATTERY;
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Command {
    /// Bits of `help`.
    Help(u8),
    /// 0 dry .. 1 standing water.
    Wet(f32),
    /// A race of so many laps from this place on the grid (0 is the front), against so many others of a level 0..1.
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
            _ => return None,
        })
    }
}
