//! The referee and the assistants: what they judge, and where they run. Owner: `brains`.

use crate::OFFICIALS;
use crate::body::Player;
use crate::pitch::HALF_WIDTH;
use netplay::glam::Vec3;

/// Why the ball is dead. `Why` in packages/football-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Why {
    /// Out of play, a goal, the end of a half.
    #[default]
    Nothing = 0,
    Foul = 1,
    Offside = 2,
    /// The keeper took a mate's pass with the hands.
    BackPass = 3,
}

/// `variant` of `Act::Signal`, `Sign` in packages/football-wasm.
pub mod sign {
    pub const WHISTLE: u8 = 0;
    /// Arm towards the end that the team attacks.
    pub const DIRECT: u8 = 1;
    /// Arm straight up.
    pub const INDIRECT: u8 = 2;
    pub const PENALTY: u8 = 3;
    pub const ADVANTAGE: u8 = 4;
    pub const YELLOW: u8 = 5;
    pub const RED: u8 = 6;
    /// Assistants: flag straight up, then towards the place; along the line for a throw-in; to the corner.
    pub const OFFSIDE: u8 = 7;
    pub const THROW: u8 = 8;
    pub const CORNER: u8 = 9;
    /// Points to the centre: goal, or the end of a half.
    pub const CENTRE: u8 = 10;
}

/// What the referee remembers.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Referee {
    pub why: Why,
    /// Minutes added to this half on the display, once they are shown.
    pub added: u8,
    /// Shootout, per team: kicks taken, and bit k set when kick k went in.
    pub kicks: [u8; 2],
    pub scored: [u16; 2],
}

pub fn officials() -> [Player; OFFICIALS] {
    let at = [
        Vec3::new(-8.0, 0.0, 6.0),
        Vec3::new(15.0, 0.0, -HALF_WIDTH - 0.6),
        Vec3::new(-15.0, 0.0, HALF_WIDTH + 0.6),
    ];
    at.map(|pos| Player {
        pos,
        yaw: crate::maths::yaw_of(-pos),
        breath: 1.0,
        ..Player::default()
    })
}
