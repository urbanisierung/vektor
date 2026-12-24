//! Sallow: a village in one second of its life. The street lies along the shadow of the Needle; the slope hangs over
//! the northern roofs. No sun counts here until the hour has struck, only a lamp. `docs/plan/longshadow/quests.md` says what happens here.

use super::{
    Built, Spot, Use, Zone, kind,
    kit::{Site, Stand, style},
    ruin::{Frame, part},
};
use crate::{
    Valley,
    flags::{self, Flags},
    foes::Foes,
    held::{Held, HeldState, Kind},
    land::Land,
    maths::{hash, mix, sin_cos},
};
use core::f32::consts::PI;
use netplay::glam::Vec3;

const PLACE: u8 = 5;

/// Roles for the picture: `SALLOW` in apps/longshadow/src/places/sallow.
pub mod role {
    pub const ROOF: u8 = 2;
    pub const FLOOR: u8 = 3;
    pub const FURNITURE: u8 = 4;
    pub const POST: u8 = 5;
    pub const OLD_WALL: u8 = 6;
    pub const BRIDGE: u8 = 7;
    pub const WELL: u8 = 8;
    pub const HAY: u8 = 9;
    pub const RAIL: u8 = 10;
    pub const ROPE: u8 = 11;
    pub const WASH: u8 = 12;
    pub const CRAG: u8 = 13;
    /// Role 0 is the houses' own.
    pub const BARN: u8 = 14;
    pub const LAMP: u8 = 15;
}

/// `Held::look` of what this place draws itself: `EastLook` in packages/longshadow-wasm.
pub mod look {
    pub const PLANKS: u8 = 72;
    pub const HEAP: u8 = 73;
    pub const HANGING: u8 = 74;
    pub const MILK: u8 = 75;
    pub const SLIDE: u8 = 76;
    pub const FILL: u8 = 77;
    pub const CAPSTONE: u8 = 78;
}

/// The direction of the shadow: x runs along the street away from the Needle, z across it to the south.
pub const YAW: f32 = 15.0 * core::f32::consts::PI / 180.0;
/// The well on the green.
pub const MIDDLE: (f32, f32) = (430.0, -115.0);

pub fn frame(land: &Land) -> Frame {
    let (x, z) = MIDDLE;
    Frame::new(Vec3::new(x, land.height(x, z), z), YAW, PLACE)
}

/// A house with its long side along the street: middle of the floor, length, height of the eaves, depth, whether its
/// door looks to +z, style.
type House = ((f32, f32), [f32; 3], bool, u32);
/// Greta, Agnes, the school, the Weirs, Tobias, a shed.
pub const HOUSES: [House; 6] = [
    (
        (-21.5, -9.6),
        [9.2, 4.9, 7.0],
        true,
        style::SLATE | style::CHIMNEY_LEFT | style::UPPER | style::door(10) | style::color(3),
    ),
    (
        (-8.5, -10.2),
        [8.4, 5.1, 7.2],
        true,
        style::SLATE | style::FRAME | style::CHIMNEY_RIGHT | style::UPPER | style::color(6),
    ),
    (
        (8.0, -11.4),
        [12.0, 3.7, 8.0],
        true,
        style::SLATE | style::PLASTER | style::CHIMNEY_LEFT | style::door(7) | style::color(1),
    ),
    (
        (-20.0, 10.6),
        [10.0, 4.8, 7.2],
        false,
        style::SLATE | style::PLASTER | style::CHIMNEY_RIGHT | style::UPPER | style::door(4),
    ),
    (
        (-6.0, 11.4),
        [8.8, 5.0, 7.0],
        false,
        style::SLATE | style::CHIMNEY_LEFT | style::UPPER | style::door(9) | style::color(9),
    ),
    (
        (9.0, 12.6),
        [6.4, 2.8, 5.6],
        false,
        style::BOARDS | style::PLANKS | style::door(7) | style::color(4),
    ),
];

fn houses(site: &mut Site<'_>, f: &Frame) {
    for (i, ((x, z), size, south, style)) in HOUSES.into_iter().enumerate() {
        let g = f.inner(Vec3::new(x, 0.1, z), if south { PI } else { 0.0 });
        let style = style | style::OPEN | style::seed(i as u32 * 7 + 3);
        site.house(Stand::new(g.at, g.yaw), size, style);
        if size[1] > 4.0 {
            // Boards over the room, open at one end.
            let boards = part(kind::WOOD, role::FLOOR);
            let (l, d) = (size[0] / 2.0 - 0.45, size[2] / 2.0 - 0.45);
            g.span(site.out, [1.5 - l, 2.5, -d], [l, 2.68, d], boards);
        }
    }
}

/// Things inside and outside that stop feet: house or none, corners, role.
fn things(f: &Frame, out: &mut Built) {
    let wood = part(kind::WOOD, role::FURNITURE);
    let boxes: &[([f32; 3], [f32; 3], u8)] = &[
        // Greta's bed; the stove.
        ([-24.6, 0.1, -12.2], [-22.6, 0.62, -11.0], wood),
        ([-18.4, 0.1, -12.4], [-17.6, 1.0, -11.6], wood),
        // Agnes: a table under the thickest curtains.
        ([-9.6, 0.1, -11.8], [-8.0, 0.86, -10.8], wood),
        // The school: the teacher's desk, two rows of benches.
        ([10.9, 0.1, -12.4], [11.9, 0.92, -10.8], wood),
        ([5.0, 0.1, -13.6], [5.5, 0.66, -10.2], wood),
        ([7.2, 0.1, -13.6], [7.7, 0.66, -10.2], wood),
        // The Weirs' table; Tobias' bench.
        ([-21.6, 0.1, 11.6], [-19.8, 0.86, 12.6], wood),
        ([-8.8, 0.1, 12.6], [-6.4, 0.9, 13.4], wood),
        // The well on the green.
        (
            [-1.1, -1.0, -1.1],
            [1.1, 0.85, 1.1],
            part(kind::STONE, role::WELL),
        ),
        // A cart that was being unloaded.
        ([-14.6, 0.5, 4.2], [-11.8, 1.15, 5.8], wood),
        // At the washing place: a long trough, the washing stone.
        (
            [-37.6, -0.4, 7.4],
            [-34.2, 0.55, 8.4],
            part(kind::STONE, role::WASH),
        ),
        (
            [-37.4, -0.4, 10.6],
            [-35.6, 0.3, 12.0],
            part(kind::STONE, role::WASH),
        ),
    ];
    for (min, max, kind) in boxes {
        f.span(out, *min, *max, *kind);
    }
}

/// The barn on the edge of the slope: a roof on posts, half full of hay.
fn barn(land: &Land, f: &Frame, out: &mut Built) {
    let at = f.out(Vec3::new(9.0, 0.0, -31.0));
    let b = Frame::new(at.with_y(land.height(at.x, at.z)), f.yaw, f.place);
    let (l, d, h) = (5.4, 4.0, 3.9);
    let post = part(kind::WOOD, role::POST);
    for x in [-l, 0.0, l] {
        for z in [-d, d] {
            b.span(
                out,
                [x - 0.15, -1.0, z - 0.15],
                [x + 0.15, h, z + 0.15],
                post,
            );
        }
    }
    let boards = part(kind::WOOD, role::BARN);
    b.span(out, [-l, -0.5, -d - 0.1], [l, h, -d + 0.05], boards);
    b.span(out, [-l - 0.1, -0.5, -d], [-l + 0.05, h, d], boards);
    for side in [-1.0, 1.0] {
        let ridge = [0.0, h + 3.4, side * -0.02];
        let eaves = [0.0, h - 0.6, side * (d + 0.7)];
        let roof = part(kind::THATCH, role::ROOF);
        b.bar(out, eaves, ridge, 2.0 * l + 1.4, 0.4, roof);
    }
    let hay = part(kind::THATCH, role::HAY);
    b.span(out, [-l + 0.2, -0.5, -d + 0.2], [-1.0, 1.5, 0.6], hay);
    b.span(out, [-l + 0.2, 1.5, -d + 0.2], [-2.6, 2.7, -0.8], hay);
    b.span(out, [2.0, -0.5, -d + 0.2], [l - 0.2, 0.9, -1.6], hay);
}

/// Where the old wall runs: it would turn the slide away to the east. The gap is between two and three.
pub const WALL: [(f32, f32); 6] = [
    (-34.0, -37.0),
    (-22.0, -42.0),
    (-9.0, -45.0),
    (0.0, -46.5),
    (13.0, -47.0),
    (27.0, -44.0),
];

fn old_wall(land: &Land, f: &Frame, out: &mut Built) {
    let stone = part(kind::STONE, role::OLD_WALL);
    for (i, pair) in WALL.windows(2).enumerate() {
        if i == 2 {
            continue;
        }
        let (a, b) = (pair[0], pair[1]);
        for half in 0..2 {
            let p = |t: f32| {
                let q = f.out(Vec3::new(mix(a.0, b.0, t), 0.0, mix(a.1, b.1, t)));
                q.with_y(land.height(q.x, q.z))
            };
            let (from, to) = (p(half as f32 * 0.5), p(half as f32 * 0.5 + 0.5));
            let high = 3.1 + 0.5 * hash(i as i32, half, 229);
            let w = Frame::new(Vec3::ZERO, 0.0, PLACE);
            let up = Vec3::Y * high;
            w.bar(
                out,
                (from + up).to_array(),
                (to + up).to_array(),
                1.7,
                high + 1.5,
                stone,
            );
        }
    }
}

/// The street crosses the Runnel here; along z it is 3.2 m wide, along x from -48 to -37.
pub const BRIDGE: (f32, f32) = (-48.0, -37.0);
/// Lamp posts along the street, from the way out to the green.
pub const POSTS: [(f32, f32); 6] = [
    (-62.0, 2.6),
    (-49.4, -2.6),
    (-25.0, 2.8),
    (-15.0, -3.6),
    (2.6, 3.4),
    (15.5, -4.6),
];

fn street(land: &Land, f: &Frame, out: &mut Built) {
    let stone = part(kind::STONE, role::BRIDGE);
    let (x0, x1) = BRIDGE;
    let level = |x: f32| {
        let p = f.out(Vec3::new(x, 0.0, 0.0));
        land.height(p.x, p.z) - f.at.y
    };
    let (ya, yb) = (level(x0 - 1.0), level(x1 + 1.0));
    // Two abutments with a parapet each, and one beam that still lies.
    f.span(out, [x0 - 1.6, -7.0, -1.9], [x0 + 1.0, ya, 1.9], stone);
    f.span(out, [x1 - 1.0, -7.0, -1.9], [x1 + 1.6, yb, 1.9], stone);
    let wood = part(kind::WOOD, role::BRIDGE);
    let beam = |z: f32| ([x0 + 0.9, ya - 0.22, z], [x1 - 0.9, yb - 0.22, z]);
    for z in [-1.35, 1.35] {
        let (a, b) = beam(z);
        f.bar(out, a, b, 0.3, 0.34, wood);
    }
    for z in [-1.7, 1.7] {
        for (x, y) in [(x0 - 0.3, ya), (x1 + 0.3, yb)] {
            f.span(
                out,
                [x - 1.3, y, z - 0.2],
                [x + 1.3, y + 0.9, z + 0.2],
                part(kind::STONE, role::RAIL),
            );
        }
    }
    // Eleven planks: they slide over from the pile on the near side.
    let deck = Held::new(
        Kind::Gate,
        Vec3::new(x0 - 4.0, (ya + yb) / 2.0 - 0.9, 0.0),
        Vec3::new(x1 - x0 - 1.6, 0.16, 3.0),
        3.0,
    );
    let to = Vec3::new((x0 + x1) / 2.0 - (x0 - 4.0), 0.84, 0.0);
    let deck = deck
        .travel(to)
        .needs(flags::BRIDGE)
        .always()
        .look(look::PLANKS);
    f.hold(out, deck);
    out.spots.push(Spot {
        at: f.out(Vec3::new(x0 - 1.2, ya + 0.5, 0.0)),
        reach: 2.4,
        what: Use::Flag(flags::BRIDGE),
        needs: Some(flags::PLANKS),
    });
    for (i, (x, z)) in POSTS.into_iter().enumerate() {
        let y = {
            let p = f.out(Vec3::new(x, 0.0, z));
            land.height(p.x, p.z) - f.at.y
        };
        f.span(
            out,
            [x - 0.09, y - 0.6, z - 0.09],
            [x + 0.09, y + 2.9, z + 0.09],
            part(kind::WOOD, role::LAMP),
        );
        let flag = flags::LAMP_POSTS + i as u16;
        out.spots.push(Spot {
            at: f.out(Vec3::new(x, y + 1.2, z)),
            reach: 1.8,
            what: Use::Flag(flag),
            needs: Some(flags::LAMP_AT_HAND),
        });
        out.lamps.push(super::PlaceLamp {
            at: f.out(Vec3::new(x, y + 2.7, z)),
            needs: Some(flag),
        });
    }
    heap(land, f, out);
}

/// What the miners tipped across the road, and the rock over it that would do the work.
pub const HEAP: (f32, f32) = (-112.0, 0.0);
fn heap(land: &Land, f: &Frame, out: &mut Built) {
    let (x, z) = HEAP;
    let ground = |x: f32, z: f32| {
        let p = f.out(Vec3::new(x, 0.0, z));
        land.height(p.x, p.z) - f.at.y
    };
    for i in 0..7 {
        let across = (i as f32 - 3.0) * 1.9;
        let high = 3.4 - 0.55 * across.abs() * 0.7;
        let px = x + 1.4 * (hash(i, 0, 233) - 0.5);
        let at = Vec3::new(px, ground(px, z + across) + high * 0.5 - 0.7, z + across);
        let lump = Held::new(Kind::Gate, at, Vec3::new(4.4, high, 2.6), 1.6);
        // Aside and into the ground.
        let away = Vec3::new(0.0, -high - 0.6, 5.0 * across.signum());
        let lump = lump
            .travel(away)
            .needs(flags::ROAD_CLEAR)
            .always()
            .look(look::HEAP);
        f.hold(out, lump.yaw(hash(i, 1, 233) - 0.5));
    }
    let y = ground(x, z);
    let rock = Held::new(
        Kind::Rock,
        Vec3::new(x, y + 7.6, z - 2.0),
        Vec3::new(5.4, 4.6, 5.0),
        1.4,
    );
    f.hold(
        out,
        rock.travel(Vec3::NEG_Y * 6.0)
            .sets(flags::ROAD_CLEAR)
            .look(look::HANGING),
    );
    // A crag beside the road, for whoever wants to hold a lamp up to it.
    let crag = part(kind::STONE, role::CRAG);
    let g = f.inner(Vec3::new(x + 1.0, y, z - 7.4), 0.4);
    g.span(out, [-3.6, -3.0, -3.4], [3.4, 3.2, 3.0], crag);
    g.span(out, [-2.6, 3.2, -3.0], [2.8, 4.4, 2.2], crag);
}

/// The front of the slope, which hangs in the air. Each goes to where it will lie when the hour has gone on.
pub const SLIDE: usize = 44;
fn slope(land: &Land, f: &Frame, out: &mut Built) {
    for i in 0..SLIDE as i32 {
        let t = (i as f32 + hash(i, 0, 239)) / SLIDE as f32;
        let x = mix(-46.0, 52.0, hash(i, 1, 239));
        // A wave: its crest leans out over the northern roofs, its back rests on the slope.
        let back = hash(i, 2, 239);
        let z = mix(-24.0, -96.0, back) - 0.004 * x * x;
        let size = 4.2 + 10.0 * t * t + 2.6 * hash(i, 3, 239);
        let p = f.out(Vec3::new(x, 0.0, z));
        let ground = land.height(p.x, p.z) - f.at.y;
        let crest = sin_cos(back * core::f32::consts::PI).0;
        let hangs = 13.0 + 11.0 * hash(i, 4, 239) + 9.0 * (1.0 - back) + 7.0 * crest;
        let at = Vec3::new(x, ground + hangs, z);
        let dims = Vec3::new(1.0, 0.72 + 0.2 * hash(i, 5, 239), 0.86) * size;
        // The wall sends most of it past the village.
        let (ex, ez) = (x * 0.9 + 10.0, mix(-47.0, -28.0, hash(i, 6, 239)));
        let q = f.out(Vec3::new(ex, 0.0, ez));
        let end = Vec3::new(ex, land.height(q.x, q.z) - f.at.y + dims.y * 0.3, ez);
        let rock = Held::new(Kind::Gate, at, dims, 5.0 + 3.0 * back)
            .yaw(6.3 * hash(i, 7, 239))
            .travel(end - at)
            .needs(flags::SLOPE_FALLS)
            .always()
            .look(look::SLIDE);
        f.hold(out, rock);
    }
}

fn minutes(f: &Frame, out: &mut Built) {
    // The skipping rope, taut from the school's gable to the Weirs' side of the green: a hand wide, and one gap.
    let rope = part(kind::WOOD, role::ROPE);
    f.bar(out, [14.6, 3.7, -9.6], [14.2, 3.5, -3.4], 0.24, 0.12, rope);
    f.bar(out, [14.0, 3.4, -1.0], [13.0, 3.3, 10.4], 0.24, 0.12, rope);
    // Milk that was thrown out of a bucket: steps from the cart to the Weirs' loft.
    for i in 0..6 {
        let t = i as f32 / 5.0;
        let at = Vec3::new(mix(-13.6, -14.4, t), 1.7 + 2.9 * t, mix(5.6, 9.4, t));
        let milk = Held::new(Kind::Fall, at, Vec3::new(1.3, 0.35, 0.9), 2.0).look(look::MILK);
        f.hold(out, milk);
    }
    for (at, reach, minute) in [
        // Where the rope ends, on the shed's roof; in the Weirs' loft; behind the window the apple points at.
        (Vec3::new(13.0, 4.0, 10.9), 1.5, 15),
        (Vec3::new(-16.8, 3.2, 10.8), 1.6, 16),
        (Vec3::new(-9.6, 3.2, -9.0), 1.4, 17),
    ] {
        out.zones.push(Zone {
            at: f.out(at),
            reach,
            hour: None,
            needs: None,
            sets: flags::MINUTES + minute,
        });
    }
}

pub fn build(land: &Land, out: &mut Built) {
    let f = frame(land);
    let site = &mut Site {
        land,
        place: PLACE,
        out,
    };
    houses(site, &f);
    let out = &mut *site.out;
    things(&f, out);
    barn(land, &f, out);
    old_wall(land, &f, out);
    street(land, &f, out);
    minutes(&f, out);
    slope(land, &f, out);
    wall_gap(land, &f, out);
}

/// The gap above the school: the stones that came by cable (or timber) fill it, then the capstone swings on its hoist
/// and has to be held where it belongs.
pub const GAP: (f32, f32) = (-4.5, -45.8);
fn wall_gap(land: &Land, f: &Frame, out: &mut Built) {
    let (x, z) = GAP;
    let p = f.out(Vec3::new(x, 0.0, z));
    let y = land.height(p.x, p.z) - f.at.y;
    let fill = Held::new(
        Kind::Gate,
        Vec3::new(x, y - 3.2, z),
        Vec3::new(9.4, 3.0, 1.7),
        4.0,
    );
    let fill = fill
        .travel(Vec3::Y * 4.4)
        .needs(flags::WALL_LAID)
        .always()
        .look(look::FILL);
    f.hold(out, fill);
    let cap = Held::new(
        Kind::Lift,
        Vec3::new(x, y + 6.0, z),
        Vec3::new(2.4, 0.9, 1.7),
        2.4,
    );
    f.hold(
        out,
        cap.travel(Vec3::NEG_Y * 2.85)
            .needs(flags::WALL_LAID)
            .look(look::CAPSTONE),
    );
    for (what, needs) in [
        (flags::WALL_LAID, flags::WALL_READY),
        (flags::WALL_GAP, flags::CAPSTONE_SITS),
    ] {
        out.spots.push(Spot {
            at: f.out(Vec3::new(x, y + 1.0, z + 1.6)),
            reach: 3.4,
            what: Use::Flag(what),
            needs: Some(needs),
        });
    }
}

pub fn step(valley: &Valley, held: &HeldState, foes: &Foes, flags: &mut Flags) {
    // Nobody comes back to a slope that still hangs.
    if flags.get(flags::EVENING) {
        flags.set(flags::SLOPE_FALLS, true);
    }
    let given = flags.count(flags::LAMPS, 10);
    let hung = flags.count(flags::LAMP_POSTS, 6);
    flags.set(flags::LAMP_AT_HAND, given > hung);

    let done = flags.get(flags::WALL_GAP);
    let brought = flags.get(flags::WALL_STONES) || flags.get(flags::WALL_TIMBER);
    flags.set(flags::WALL_READY, brought && !done);
    if done {
        flags.set(flags::WALL_LAID, false);
    }
    // The capstone hangs where it belongs, and still.
    let cap = valley.held.iter().position(|h| h.look == look::CAPSTONE);
    let sits = cap.is_some_and(|i| {
        flags.get(flags::WALL_LAID)
            && !held.awake[i]
            && (0.4..0.6).contains(&(f32::from(held.progress[i]) / 65535.0))
    });
    flags.set(flags::CAPSTONE_SITS, sits);

    // A roller that comes through takes the heap along.
    if !flags.get(flags::ROAD_CLEAR) {
        let heap = frame(&valley.land).out(Vec3::new(HEAP.0, 0.0, HEAP.1));
        if foes.rams(heap, 4.6) {
            flags.set(flags::ROAD_CLEAR, true);
        }
    }
}
