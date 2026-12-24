//! The referee and the assistants: what they judge, and where they run. Owner: `brains`.

use crate::body::Player;
use crate::pitch::HALF_WIDTH;
use crate::{OFFICIALS, World};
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

/// `variant` of `Act::Signal`, `Sign` in packages/football-wasm. `yaw` says where to.
pub mod sign {
    pub const WHISTLE: u8 = 0;
    /// Points for a free kick, a corner, or to the centre.
    pub const POINT: u8 = 1;
    pub const YELLOW: u8 = 2;
    pub const RED: u8 = 3;
    pub const PENALTY: u8 = 4;
    /// Both arms ahead.
    pub const ADVANTAGE: u8 = 5;
    /// Arm straight up.
    pub const INDIRECT: u8 = 6;
    /// Assistants with the flag: up for offside, along the line, across for a substitution.
    pub const FLAG_UP: u8 = 7;
    pub const FLAG_ALONG: u8 = 8;
    pub const FLAG_ACROSS: u8 = 9;
}
/// `variant` of `Act::React`: only the arms move, the legs run on. `React` in packages/football-wasm.
pub mod react {
    pub const HEAD_IN_HANDS: u8 = 0;
    pub const HANDS_ON_HIPS: u8 = 1;
    pub const APPEAL: u8 = 2;
    pub const APPLAUSE: u8 = 3;
    /// Calls for the ball.
    pub const CALL: u8 = 4;
    pub const POINT: u8 = 5;
    pub const PROTEST: u8 = 6;
    pub const KNEEL: u8 = 7;
    pub const CONSOLE: u8 = 8;
    pub const THUMB: u8 = 9;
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
    /// Stoppages of this half, quarters of a display minute.
    pub lost: u16,
    /// The next kick cannot be offside: throw-in, corner, goal kick.
    pub clean: bool,
}

/// A card is being shown: the game waits.
pub fn showing(_: &World) -> bool {
    false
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
