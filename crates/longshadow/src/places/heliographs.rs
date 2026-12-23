//! Four mirrors on hilltops, each in sight of the next, the last in sight of the lighthouse. Tam turns one by hand; when it
//! stands in the light and looks at the next, it stays so for good. A stone before each bears a keepers' sign.

use super::{
    Built, Deeds, HILLTOPS, Spot, Use, kind,
    kit::{Site, Stand, facing, part},
    ruin::look,
};
use crate::{
    flags,
    held::{Held, Kind},
    land::Land,
    light::Lights,
    map,
};
use core::f32::consts::TAU;
use netplay::glam::Vec3;

/// `Part::kind` of a stone with a brass plate; its style is which of the four.
pub const KEEPERS_SIGN: u8 = 64;

/// Above the ground: the middle of a mirror, and the lamp room.
const HEAD: f32 = 1.95;
const LAMP_ROOM: f32 = 18.0;
/// How far off it may look, in parts of a full turn: 3 degrees.
const OFF: i16 = 546;
/// Light from behind misses the glass: least cosine between where it comes from and where it should go.
const BEHIND: f32 = -0.6;
/// How far each is turned away at first.
const AWAY: [f32; 4] = [2.3, -1.9, 2.8, -2.5];

fn head(land: &Land, i: usize) -> Vec3 {
    let ((x, z), up) = match map::HELIOGRAPHS.get(i) {
        Some(at) => (*at, HEAD),
        None => (map::LIGHTHOUSE, LAMP_ROOM),
    };
    Vec3::new(x, land.height(x, z) + up, z)
}

pub fn build(land: &Land, out: &mut Built) {
    for (i, &(x, z)) in map::HELIOGRAPHS.iter().enumerate() {
        let mut site = Site {
            land,
            place: HILLTOPS,
            out,
        };
        // Everything looks to where the story lets her read: two metres west and two south.
        let foot = Stand::on(land, x, z, facing((x, z), (x - 2.0, z + 2.0)));
        site.plain(part::HELIOGRAPH, foot, [1.4, 1.3, 1.4], 0, kind::STONE);
        let slab = foot.to(0.0, 0.0, -1.5);
        let slab = Stand::on(land, slab.x, slab.z, foot.yaw);
        site.plain(KEEPERS_SIGN, slab, [0.8, 1.15, 0.22], i as u32, kind::STONE);
        let (at, next) = (head(land, i), head(land, i + 1));
        let way = next - at;
        let up = libm::atan2f(way.y, way.with_y(0.0).length());
        let mirror = Held::new(Kind::Mirror, at, Vec3::new(1.1, 1.1, 0.14), 1.0)
            .yaw(facing((at.x, at.z), (next.x, next.z)) + AWAY[i])
            .travel(Vec3::X * up)
            .look(look::MIRROR);
        let mirror = site.held(mirror);
        site.out.spots.push(Spot {
            at: foot.to(0.0, 0.0, 1.2),
            reach: 1.6,
            what: Use::Turn(mirror),
            needs: None,
        });
    }
}

pub fn step(valley: &crate::Valley, deeds: &mut Deeds<'_>) {
    for (i, &(x, z)) in map::HELIOGRAPHS.iter().enumerate() {
        let hero = deeds.hero.pos;
        if (hero.x - x).abs() > 60.0 || (hero.z - z).abs() > 60.0 {
            continue;
        }
        let own = |h: &Held| h.kind == Kind::Mirror && h.at.x == x && h.at.z == z;
        let Some(k) = valley.held.iter().position(own) else {
            continue;
        };
        let aim = (-AWAY[i] / TAU * 65536.0) as i32 as u16;
        let flag = flags::HELIOGRAPHS + i as u16;
        if deeds.flags.get(flag) {
            deeds.held.progress[k] = aim;
            continue;
        }
        let off = aim.wrapping_sub(deeds.held.progress[k]) as i16;
        let way = (head(&valley.land, i + 1) - valley.held[k].at)
            .with_y(0.0)
            .normalize();
        let sun = deeds.light.sun().with_y(0.0).normalize_or_zero();
        // The sun itself, not the lamp on her belt.
        let lit = || {
            deeds
                .light
                .lit(valley, valley.held[k].at, &Lights::default())
        };
        if off.unsigned_abs() < OFF as u16 && sun.dot(way) > BEHIND && lit() {
            deeds.flags.set(flag, true);
        }
    }
}
