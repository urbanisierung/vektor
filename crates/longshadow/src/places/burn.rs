//! The Burn: a red hollow under 23 years of afternoon. Miners dig for shade here. A cistern goes down into the dark
//! with the bell of Midnight in it; sunlight has to be carried down by mirrors.

use super::{
    Bell, Built, PlaceLamp, Spot, Use, Zone, kind,
    ruin::{Frame, look, part},
};
use crate::{
    Solid, Valley,
    flags::{self, Flags},
    held::{Held, Kind},
    land::Land,
    light::{Hour, Light, Lights},
    map,
    maths::{hash, sin_cos},
};
use core::f32::consts::TAU;
use netplay::glam::{Quat, Vec3};

const PLACE: u8 = 6;

/// Roles for the picture: `BURN` in apps/longshadow/src/places/burn.
pub mod role {
    pub const RIM: u8 = 0;
    pub const LINING: u8 = 1;
    pub const STEP: u8 = 2;
    pub const POST: u8 = 3;
    pub const CLOTH: u8 = 4;
    pub const MINE: u8 = 5;
    pub const TERRACE: u8 = 6;
    pub const TREE: u8 = 7;
    pub const CROWN: u8 = 8;
    pub const FURNITURE: u8 = 9;
    pub const STONE: u8 = 10;
    pub const BELFRY: u8 = 11;
    pub const CRAG: u8 = 12;
}

pub fn build(land: &Land, out: &mut Built) {
    let (x, z) = (620.0, 380.0);
    let f = Frame::new(Vec3::new(x, map::PLACES[6].y, z), 0.0, PLACE);
    cistern(out);
    camp(land, &f, out);
    awnings(land, &f, out);
    orchard(land, &f, out);
}

/// Sides of the shaft.
const SIDES: usize = 12;
/// Depth of the ledge with the second mirror, and of the bell's floor.
const HALF_WAY: f32 = -8.6;

/// A stepped well: twelve sides, a stair that has lost pieces, and a grate over the lowest chamber which only
/// sunlight lifts.
fn cistern(out: &mut Built) {
    let pit = &map::PITS[0];
    let f = Frame::new(Vec3::new(pit.x, pit.top, pit.z), 0.0, PLACE);
    let deep = pit.y - pit.top;
    let r = pit.reach - 2.6;
    let lining = part(kind::STONE, role::LINING);
    let rim = part(kind::STONE, role::RIM);
    let step = part(kind::STONE, role::STEP);
    // Half of a side.
    let wide = r * 0.268;
    let side = |i: usize| f.inner(Vec3::ZERO, i as f32 * TAU / SIDES as f32);
    for i in 0..SIDES {
        let g = side(i);
        g.span(
            out,
            [-wide - 1.3, deep - 2.0, -r - 4.9],
            [wide + 1.3, 0.35, -r],
            lining,
        );
        // The way in is in the north-west.
        if i != 1 {
            g.span(
                out,
                [-wide - 0.2, 0.35, -r - 0.9],
                [wide + 0.2, 1.0, -r],
                rim,
            );
        }
        // One turn and a half of stairs; three pieces are gone.
        for turn in 0..2 {
            let n = i + turn * SIDES;
            let top = 0.35 - n as f32 * 1.05;
            if n == 0 || top < deep + 0.6 || [6, 11, 12].contains(&n) {
                continue;
            }
            g.bar(
                out,
                [wide * 0.92, top + 1.05, -r + 1.0],
                [-wide * 0.92, top, -r + 1.0],
                2.0,
                0.45,
                step,
            );
        }
    }
    f.span(
        out,
        [-r - 0.2, deep - 1.0, -r - 0.2],
        [r + 0.2, deep + 0.1, r + 0.2],
        lining,
    );
    // First mirror on the rim, where the sun is at the held hour; it looks down across the shaft.
    let up = -0.86;
    let first = Held::new(
        Kind::Mirror,
        Vec3::new(0.0, 1.9, r + 0.7),
        Vec3::new(1.5, 1.7, 0.2),
        1.0,
    );
    let i = f.hold(out, first.yaw(2.2).travel(Vec3::X * up));
    let turn = |i, at| Spot {
        at,
        reach: 1.9,
        what: Use::Turn(i),
        needs: None,
    };
    out.spots.push(turn(i, f.out(Vec3::new(0.0, 1.3, r + 1.2))));
    let stand = part(kind::BRONZE, role::POST);
    f.span(out, [-0.12, 0.0, r + 0.55], [0.12, 1.1, r + 0.85], stand);
    // The second waits on a ledge on the far side, half way down, and looks to the grate.
    let flat = (1.9 - HALF_WAY - 1.3) / libm::tanf(-up);
    let z = r + 0.7 - flat;
    let ledge = [z - 0.9, z + 0.9];
    f.span(
        out,
        [-1.6, HALF_WAY - 0.6, ledge[0].max(-r)],
        [1.6, HALF_WAY, ledge[1]],
        step,
    );
    let second = Held::new(
        Kind::Mirror,
        Vec3::new(0.0, HALF_WAY + 1.3, z),
        Vec3::new(1.5, 1.7, 0.2),
        1.0,
    );
    let i = f.hold(out, second.yaw(-1.3).travel(Vec3::X * -0.18));
    out.spots
        .push(turn(i, f.out(Vec3::new(0.0, HALF_WAY + 0.6, z))));
    // The grate before the bell's niche, in the south-east wall; too high for a lamp on the floor.
    let g = side(8);
    let niche = part(kind::STONE, role::BELFRY);
    let y = deep + 0.1;
    g.span(out, [-3.2, y, -r + 0.05], [-2.4, y + 5.6, -r + 4.2], niche);
    g.span(out, [2.4, y, -r + 0.05], [3.2, y + 5.6, -r + 4.2], niche);
    g.span(
        out,
        [-3.2, y + 5.6, -r + 0.05],
        [3.2, y + 6.2, -r + 4.2],
        niche,
    );
    let grate = Held::new(
        Kind::Gate,
        Vec3::new(0.0, y + 2.8, -r + 4.0),
        Vec3::new(4.8, 5.5, 0.25),
        5.0,
    );
    // Its counterweight hangs high up on the wall: that is what has to be lit.
    let weight = Held::new(
        Kind::Wheel,
        Vec3::new(0.0, y + 8.3, -r + 0.6),
        Vec3::new(2.0, 2.0, 0.4),
        4.0,
    );
    let weight = g.hold(out, weight);
    let grate = grate.look(look::GRATE);
    g.hold(out, grate.travel(Vec3::NEG_Y * 5.3).by(weight));
    out.bells.push(Bell {
        at: g.out(Vec3::new(0.0, y + 2.0, -r + 1.6)),
        reach: 1.1,
        hour: Some(Hour::Midnight),
        needs: Some(flags::BELL_WARDENS + Hour::Midnight as u16),
        sets: None,
    });
    // The minute the well answered: a stone stuck in the shaft, for whoever holds a lamp up to it from below.
    let rock = Held::new(
        Kind::Rock,
        Vec3::new(1.2, deep + 6.6, 1.0),
        Vec3::new(2.2, 1.7, 2.0),
        1.0,
    );
    let rock = rock.travel(Vec3::NEG_Y * 5.7);
    f.hold(out, rock.sets(flags::MINUTES + 19));
}

/// Huts dug into the rock, the mouth of the mine, terraces, Pim's school under a cloth.
fn camp(land: &Land, f: &Frame, out: &mut Built) {
    let mine = part(kind::WOOD, role::MINE);
    let ground = |x: f32, z: f32| land.height(f.at.x + x, f.at.z + z) - f.at.y;
    // The mouth in the east wall, with props and a lintel, and rails that lead to the heap.
    let (x, z) = (33.0, -4.0);
    let y = ground(x - 2.0, z);
    let stone = part(kind::STONE, role::MINE);
    f.span(
        out,
        [x, y - 1.0, z - 6.0],
        [x + 9.0, y + 9.0, z - 2.0],
        stone,
    );
    f.span(
        out,
        [x, y - 1.0, z + 2.0],
        [x + 9.0, y + 9.0, z + 6.0],
        stone,
    );
    f.span(
        out,
        [x, y + 3.6, z - 2.0],
        [x + 9.0, y + 9.0, z + 2.0],
        stone,
    );
    f.span(
        out,
        [x + 8.0, y - 1.0, z - 2.0],
        [x + 9.0, y + 3.6, z + 2.0],
        stone,
    );
    f.span(
        out,
        [x - 0.5, y - 1.0, z - 2.0],
        [x + 9.0, y + 0.1, z + 2.0],
        stone,
    );
    // The hill it was dug into: masses that lean against each other, so that nothing of it is a box.
    let crag = part(kind::STONE, role::CRAG);
    for (dx, dz, half, top, yaw, lean) in [
        (3.6, -8.6, [5.0, 6.0, 3.6], 7.4, 0.35, 0.12),
        (9.4, -8.4, [5.4, 9.0, 5.0], 11.8, -0.2, -0.08),
        (4.4, 8.8, [5.2, 5.6, 3.8], 6.2, -0.3, -0.14),
        (10.0, 8.0, [5.0, 8.0, 4.8], 9.6, 0.25, 0.1),
        (12.4, 0.0, [5.0, 9.6, 7.4], 13.2, 0.1, 0.05),
        (-0.6, -10.4, [2.4, 2.6, 2.2], 2.4, 0.8, 0.2),
        (-0.2, 11.6, [2.6, 2.4, 2.0], 1.9, -0.6, -0.2),
    ] {
        let half = Vec3::from(half);
        let middle = Vec3::new(x + dx, y + top - half.y, z + dz);
        let turn = Quat::from_rotation_y(yaw) * Quat::from_rotation_z(lean);
        out.solids
            .push(Solid::new(f.out(middle), half, crag, PLACE).turned(turn));
    }
    for i in 0..3 {
        let a = x - 0.4 + i as f32 * 2.6;
        for s in [-1.75, 1.75] {
            f.span(
                out,
                [a - 0.16, y, z + s - 0.16],
                [a + 0.16, y + 3.2, z + s + 0.16],
                mine,
            );
        }
        f.span(
            out,
            [a - 0.18, y + 3.2, z - 2.1],
            [a + 0.18, y + 3.55, z + 2.1],
            mine,
        );
    }
    out.lamps.push(PlaceLamp {
        at: f.out(Vec3::new(x + 5.0, y + 2.6, z)),
        needs: None,
    });
    out.spots.push(Spot {
        at: f.out(Vec3::new(x + 4.0, y + 0.6, z)),
        reach: 1.8,
        what: Use::Rest,
        needs: None,
    });
    // Two terraces against the west wall.
    let terrace = part(kind::STONE, role::TERRACE);
    for i in 0..5 {
        let z = -14.0 + i as f32 * 7.2;
        for (step, x) in [(0.0, -27.0), (1.0, -31.0)] {
            let y = ground(x, z).min(ground(x + 3.0, z));
            let high = 1.3 + step * 1.2 + 0.2 * hash(i, step as i32, 241);
            f.span(
                out,
                [x - 2.6, y - 1.5, z - 3.6],
                [x + 1.4 - 0.4 * hash(i, 3, 241), y + high, z + 3.6],
                terrace,
            );
        }
    }
    // The school of sleeping: a cloth, hammocks, a bell nobody may ring.
    let cloth = part(kind::PLASTER, role::CLOTH);
    let post = part(kind::WOOD, role::POST);
    let s = f.inner(Vec3::new(-10.0, 0.0, 7.0), 0.25);
    for x in [-4.0, 0.0, 4.0] {
        for (z, h) in [(-3.0, 3.4), (3.0, 2.6)] {
            s.span(out, [x - 0.1, -0.8, z - 0.1], [x + 0.1, h, z + 0.1], post);
        }
    }
    s.bar(out, [0.0, 2.6, 3.4], [0.0, 3.5, -3.4], 9.6, 0.08, cloth);
    let things = part(kind::WOOD, role::FURNITURE);
    for (min, max) in [
        ([-3.4, 0.0, -1.0], [-1.6, 0.55, 0.0]),
        ([1.4, 0.0, -1.4], [3.4, 0.55, -0.4]),
        ([-0.6, 0.0, -2.8], [0.6, 0.8, -2.2]),
    ] {
        s.span(out, min, max, things);
    }
    // Pithead: tubs and a winch.
    for (x, z, w, h, d) in [
        (24.0, 3.0, 0.9, 1.1, 0.6),
        (21.6, 4.4, 0.9, 1.1, 0.6),
        (26.0, -8.0, 1.6, 0.9, 0.8),
    ] {
        let y = ground(x, z);
        f.span(out, [x - w, y - 0.3, z - d], [x + w, y + h, z + d], things);
    }
}

/// The stone that one of the miners wants in the shade, all day.
pub const SHADED: (f32, f32) = (-4.0, -14.0);
/// Three cloths on rails, each with a crank. One serves nine, one noon, one nobody.
fn awnings(land: &Land, f: &Frame, out: &mut Built) {
    let (x, z) = SHADED;
    let y = land.height(f.at.x + x, f.at.z + z) - f.at.y;
    let stone = part(kind::STONE, role::STONE);
    f.span(
        out,
        [x - 0.8, y - 1.0, z - 0.6],
        [x + 0.8, y + 0.7, z + 0.6],
        stone,
    );
    let post = part(kind::WOOD, role::POST);
    // Middle of the shade at the height of the cloth, for the sun of nine, of noon, and of nobody.
    let high = 4.2;
    for (i, (dx, dz, from)) in [(4.1, 4.1, 6.4), (0.0, 2.5, -7.0), (-6.0, 1.0, -6.0)]
        .into_iter()
        .enumerate()
    {
        let flag = flags::BURN_OWN + i as u16;
        let lift = 0.35 * i as f32;
        let cloth = Held::new(
            Kind::Gate,
            Vec3::new(x + dx + from, y + 0.7 + high + lift, z + dz),
            Vec3::new(3.4, 0.12, 3.4),
            2.0,
        );
        let cloth = cloth
            .travel(Vec3::X * -from)
            .needs(flag)
            .always()
            .look(look::CLOTH);
        f.hold(out, cloth);
        for s in [-1.85, 1.85] {
            let a = x + dx + from;
            let side = z + dz + s;
            f.span(
                out,
                [a - 0.1, y - 0.8, side - 0.1],
                [a + 0.1, y + 0.6 + high + lift, side + 0.1],
                post,
            );
        }
        out.spots.push(Spot {
            at: f.out(Vec3::new(x + dx + from, y + 1.0, z + dz + 2.0)),
            reach: 1.7,
            what: Use::Flag(flag),
            needs: None,
        });
    }
}

/// Where the last living tree stands among the dead ones.
pub const LAST: (f32, f32) = (-19.0, 21.0);
fn orchard(land: &Land, f: &Frame, out: &mut Built) {
    let tree = part(kind::WOOD, role::TREE);
    for i in 0..4 {
        for j in 0..3 {
            let (x, z) = (-23.0 + i as f32 * 4.4, 17.0 + j as f32 * 4.0);
            let (x, z) = (x + 0.8 * hash(i, j, 251), z + 0.8 * hash(i, j, 252));
            let p = f.out(Vec3::new(x, 0.0, z));
            let y = land.height(p.x, p.z);
            let g = Frame::new(p.with_y(y), 6.3 * hash(i, j, 253), PLACE);
            g.span(out, [-0.14, -0.6, -0.14], [0.14, 2.3, 0.14], tree);
        }
    }
    let p = f.out(Vec3::new(LAST.0, 0.0, LAST.1));
    let g = Frame::new(p.with_y(land.height(p.x, p.z)), 0.4, PLACE);
    g.span(out, [-0.2, -0.6, -0.2], [0.2, 1.9, 0.2], tree);
    let crown = part(kind::THATCH, role::CROWN);
    g.span(out, [-1.5, 1.9, -1.4], [1.5, 3.9, 1.4], crown);
    // At dusk its shadow is the only round one. Where that ends lies the minute.
    let (sin, cos) = sin_cos(97.0_f32.to_radians());
    let way = Vec3::new(sin, 0.0, -cos) * 9.0;
    let at = p + way;
    out.zones.push(Zone {
        at: at.with_y(land.height(at.x, at.z) + 0.5),
        reach: 2.0,
        hour: Some(Hour::Dusk),
        needs: None,
        sets: flags::MINUTES + 20,
    });
}

/// The stone in the shade at nine and at noon.
pub fn step(valley: &Valley, light: &Light, tam: Vec3, lights: &Lights, flags: &mut Flags) {
    if light.turning() {
        return;
    }
    let (nine, noon) = (flags::BURN_OWN + 3, flags::BURN_OWN + 4);
    let flag = match light.to {
        Hour::Nine => nine,
        Hour::Noon => noon,
        _ => return,
    };
    let (x, z) = (620.0 + SHADED.0, 380.0 + SHADED.1);
    let stone = Vec3::new(x, valley.land.height(x, z) + 0.75, z);
    if stone.distance_squared(tam) < 30.0 * 30.0 {
        flags.set(flag, !light.lit(valley, stone, lights));
        if flags.get(nine) && flags.get(noon) {
            flags.set(flags::MINUTES + 18, true);
        }
    }
}
