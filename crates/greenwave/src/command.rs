//! What the page tells the race between its ticks.

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Command {
    /// A new race against so many others of a level 0..1; down to -1 they crawl, for a lesson.
    Race { rivals: u8, level: f32 },
    /// The computer drives the player's car: for the menu, tests and pictures.
    Autopilot(bool),
    /// The player's car to a place on the course, m, at a speed, m/s: for pictures and tests.
    Put { s: f32, speed: f32 },
}

impl Command {
    /// Numbers of `CommandKind` in packages/greenwave-wasm.
    pub fn from_raw(kind: u32, v: [f32; 2]) -> Option<Self> {
        if v.iter().any(|v| !v.is_finite()) {
            return None;
        }
        Some(match kind {
            0 => Self::Race {
                rivals: v[0] as u8,
                level: v[1].clamp(-1.0, 1.0),
            },
            1 => Self::Autopilot(v[0] > 0.5),
            2 => Self::Put {
                s: v[0].max(0.0),
                speed: v[1].clamp(0.0, 90.0),
            },
            _ => return None,
        })
    }
}
