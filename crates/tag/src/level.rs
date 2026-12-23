//! The courtyard. This list is the only description of the level: the runners collide with it and
//! the client draws it. A placeholder until the workstream builds the real one.

use crate::Solids;
use netplay::{glam::Vec3, solid::Solid};

/// ABI (`Kind`). What a solid is made of and how it is drawn.
pub mod kind {
    /// The ground: burns in Lava.
    pub const PLAZA: u8 = 0;
    pub const CONCRETE: u8 = 1;
    pub const STEEL: u8 = 2;
    pub const GLASS: u8 = 3;
}

pub const HALF: f32 = 24.0;

pub fn courtyard() -> Solids {
    let v = Vec3::new;
    Solids::new(&[
        Solid::new(v(0.0, -0.5, 0.0), v(HALF, 0.5, HALF), kind::PLAZA, 0),
        Solid::new(v(0.0, 5.0, -HALF), v(HALF, 5.0, 0.4), kind::CONCRETE, 0),
        Solid::new(v(0.0, 5.0, HALF), v(HALF, 5.0, 0.4), kind::CONCRETE, 0),
        Solid::new(v(-HALF, 5.0, 0.0), v(0.4, 5.0, HALF), kind::CONCRETE, 0),
        Solid::new(v(HALF, 5.0, 0.0), v(0.4, 5.0, HALF), kind::CONCRETE, 0),
        Solid::new(v(-14.0, 1.5, 0.0), v(4.0, 1.5, 10.0), kind::CONCRETE, 0),
        Solid::new(v(14.0, 1.5, 0.0), v(4.0, 1.5, 10.0), kind::CONCRETE, 0),
        Solid::new(v(0.0, 2.9, 0.0), v(10.0, 0.1, 1.2), kind::GLASS, 0),
        Solid::new(v(0.0, 5.0, -9.0), v(10.0, 0.15, 0.15), kind::STEEL, 0),
    ])
}

pub fn spawn(seat: usize) -> Vec3 {
    Vec3::new(seat as f32 * 2.0 - 7.0, 0.1, 18.0)
}
