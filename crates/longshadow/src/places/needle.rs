//! The Needle: the stone whose shadow is the Quarter, and rocks that fell from it when the hour stopped.

use super::{Built, kind};
use crate::{
    Solid,
    held::{Held, Kind},
    land::Land,
    map,
};
use netplay::glam::{Quat, Vec3};

const PLACE: u8 = 1;

pub fn build(land: &Land, out: &mut Built) {
    let ground = land.height(0.0, 0.0);
    // Tapering, each drum turned against the last.
    let mut y = ground - 4.0;
    for i in 0..7 {
        let half = Vec3::new(
            9.5 - i as f32 * 0.95,
            map::NEEDLE_HEIGHT / 14.0 + 0.4,
            8.0 - i as f32 * 0.8,
        );
        let turn = Quat::from_rotation_y(i as f32 * 0.13);
        let drum = Solid::new(Vec3::new(0.0, y + half.y, 0.0), half, kind::STONE, PLACE);
        out.solids.push(drum.turned(turn));
        y += 2.0 * half.y - 0.4;
    }
    // Hanging in its shadow: steps into the air.
    for i in 0..5 {
        let (x, z) = (32.0 + i as f32 * 3.4, -8.5 - i as f32 * 0.9);
        let below = land.height(x, z);
        let hangs = 1.0 + i as f32 * 1.1;
        out.held.push(Held {
            kind: Kind::Rock,
            at: Vec3::new(x, below + hangs, z),
            yaw: i as f32,
            size: Vec3::new(1.3, hangs, 1.3),
            time: 0.8,
        });
    }
}
