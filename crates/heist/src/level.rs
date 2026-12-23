//! The museum. This list is the only description of the building: everything collides with it and
//! the client draws it. A placeholder until the workstream builds the real one.

use crate::Solids;
use netplay::{glam::Vec3, solid::Solid};

/// ABI (`Kind`). What a solid is made of and how it is drawn.
pub mod kind {
    pub const MARBLE: u8 = 0;
    pub const WALL: u8 = 1;
    pub const STEEL: u8 = 2;
    /// A display case or a window that never breaks.
    pub const GLASS: u8 = 3;
    /// Its number is its place among the panes.
    pub const PANE: u8 = 4;
    /// Its number is its place among the doors.
    pub const DOOR: u8 = 5;
    pub const RACK: u8 = 6;
    pub const DUCT: u8 = 7;
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Part {
    Fixed,
    Door(u32),
    Pane(u32),
}

/// Where the parts that change start in the list of solids: first the doors, then the panes.
const FIRST_DOOR: usize = 7;
const FIRST_PANE: usize = 8;
const COUNT: usize = 9;

pub fn part(solid: usize) -> Part {
    match solid {
        FIRST_DOOR..FIRST_PANE => Part::Door((solid - FIRST_DOOR) as u32),
        FIRST_PANE..COUNT => Part::Pane((solid - FIRST_PANE) as u32),
        _ => Part::Fixed,
    }
}

/// `room` of a solid: which of the client's rooms draws it.
pub fn museum() -> Solids {
    let v = Vec3::new;
    let list: [Solid; COUNT] = [
        Solid::new(v(0.0, -0.2, 0.0), v(16.0, 0.2, 12.0), kind::MARBLE, 0),
        Solid::new(v(0.0, 6.2, 0.0), v(16.0, 0.2, 12.0), kind::WALL, 0),
        Solid::new(v(0.0, 3.0, -12.0), v(16.0, 3.0, 0.2), kind::WALL, 0),
        Solid::new(v(0.0, 3.0, 12.0), v(16.0, 3.0, 0.2), kind::WALL, 0),
        Solid::new(v(-16.0, 3.0, 0.0), v(0.2, 3.0, 12.0), kind::WALL, 0),
        Solid::new(v(16.0, 3.0, 0.0), v(0.2, 3.0, 12.0), kind::WALL, 0),
        Solid::new(v(0.0, 1.0, 0.0), v(0.5, 1.0, 0.5), kind::RACK, 0),
        Solid::new(v(8.0, 1.5, 0.0), v(0.1, 1.5, 1.0), kind::DOOR, 0),
        Solid::new(v(-8.0, 1.5, 0.0), v(0.02, 1.5, 3.0), kind::PANE, 0),
    ];
    Solids::new(&list)
}

pub fn spawn(seat: usize) -> Vec3 {
    Vec3::new(seat as f32 * 1.5 - 4.0, 1.5, 9.0)
}

/// Centres of the terminals, on their stands.
pub const TERMINALS: [Vec3; crate::TERMINALS] = [
    Vec3::new(0.0, 2.2, 0.0),
    Vec3::new(12.0, 1.2, -9.0),
    Vec3::new(-12.0, 1.2, -9.0),
    Vec3::new(12.0, 1.2, 9.0),
    Vec3::new(-12.0, 1.2, 9.0),
];

/// Where the turrets hang.
pub const TURRETS: [Vec3; crate::TURRETS] = [
    Vec3::new(-14.0, 5.7, -10.0),
    Vec3::new(14.0, 5.7, -10.0),
    Vec3::new(-14.0, 5.7, 10.0),
    Vec3::new(14.0, 5.7, 10.0),
    Vec3::new(-5.0, 5.7, 0.0),
    Vec3::new(5.0, 5.7, 0.0),
    Vec3::new(0.0, 5.7, -10.0),
    Vec3::new(0.0, 5.7, 10.0),
];
