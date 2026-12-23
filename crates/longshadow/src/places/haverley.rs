//! Haverley, home. A few plain houses until the place is built.

use super::{Built, kind};
use crate::{Solid, land::Land, map};
use netplay::glam::{Quat, Vec3};

const PLACE: u8 = 0;

pub fn build(land: &Land, out: &mut Built) {
    let p = map::PLACES[usize::from(PLACE)];
    for i in 0..9 {
        let turn = Quat::from_rotation_y(i as f32 * 0.7);
        let at = turn * Vec3::new(0.0, 0.0, 26.0 + (i % 3) as f32 * 9.0);
        let ground = land.height(p.x + at.x, p.z + at.z) - 0.3;
        let at = Vec3::new(p.x + at.x, ground, p.z + at.z);
        let half = Vec3::new(3.6, 1.7, 5.0);
        let walls = Solid::new(at + Vec3::Y * half.y, half, kind::PLASTER, PLACE);
        out.solids.push(walls.turned(turn));
        for side in [-1.0, 1.0] {
            let slant = turn * Quat::from_rotation_z(side * -0.72);
            let middle = at + Vec3::Y * 4.6 + turn * Vec3::X * side * 2.0;
            let roof = Solid::new(middle, Vec3::new(2.9, 0.14, 5.5), kind::THATCH, PLACE);
            out.solids.push(roof.turned(slant));
        }
    }
}
