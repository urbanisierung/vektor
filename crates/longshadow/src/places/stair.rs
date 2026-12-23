//! The Stair: a monastery of people who watch the weather, on a terrace under cliffs with held falls; and, a walk to
//! the east, the tarn with its sluice, the channel below it, and the weir where the water is given away.

use super::{
    Bell, Built, PlaceLamp, Spot, Use, Zone, kind,
    ruin::{Frame, part},
};
use crate::{
    flags,
    held::{Held, Kind},
    land::Land,
    light::Hour,
};
use netplay::glam::Vec3;

const PLACE: u8 = 4;

/// Roles for the picture: `STAIR` in apps/longshadow/src/places/stair.
pub mod role {
    pub const WALL: u8 = 0;
    pub const ROOF: u8 = 1;
    pub const POST: u8 = 2;
    pub const TOWER: u8 = 3;
    pub const LEDGE: u8 = 4;
    pub const WORKS: u8 = 5;
    pub const BELFRY: u8 = 6;
    pub const FURNITURE: u8 = 7;
    pub const PAVING: u8 = 8;
    pub const CAIRN: u8 = 9;
}
const WALL: u8 = part(kind::STONE, role::WALL);
const LEDGE: u8 = part(kind::STONE, role::LEDGE);

/// Flags of this place alone.
const SHUTTER: u16 = flags::STAIR_OWN;
const ECHO: u16 = flags::STAIR_OWN + 1;

/// The middle of the court; the cliff with the falls is to the north.
pub fn frame(land: &Land) -> Frame {
    Frame::new(
        Vec3::new(60.0, land.height(60.0, -700.0), -700.0),
        0.0,
        PLACE,
    )
}

pub fn build(land: &Land, out: &mut Built) {
    let f = frame(land);
    monastery(&f, out);
    falls(land, &f, out);
    minutes(land, &f, out);
    sluice(land, out);
    channel(land, out);
    weir(land, out);
}

/// Court 20 by 16 m, a covered walk on three sides, the hall in the west, the tower at the corner to the falls.
fn monastery(f: &Frame, out: &mut Built) {
    let paving = part(kind::STONE, role::PAVING);
    f.span(out, [-12.0, -1.0, -9.0], [12.0, 0.1, 9.0], paving);
    let post = part(kind::STONE, role::POST);
    let roof = part(kind::STONE, role::ROOF);
    for i in 0..5 {
        let x = -9.0 + i as f32 * 4.5;
        f.span(out, [x - 0.22, 0.0, 6.0], [x + 0.22, 2.9, 6.44], post);
    }
    for i in 0..3 {
        let z = -5.0 + i as f32 * 4.5;
        f.span(out, [9.0, 0.0, z - 0.22], [9.44, 2.9, z + 0.22], post);
    }
    // Lean-to roofs, and the outer walls that carry them; the gate is in the south.
    f.bar(out, [0.0, 3.0, 5.7], [0.0, 4.5, 9.7], 25.0, 0.25, roof);
    f.bar(out, [8.7, 3.0, -2.0], [12.6, 4.5, -2.0], 15.0, 0.25, roof);
    f.span(out, [-12.0, -1.5, 9.0], [-1.8, 4.1, 9.7], WALL);
    f.span(out, [1.8, -1.5, 9.0], [12.6, 4.1, 9.7], WALL);
    f.span(out, [-1.8, 2.9, 9.0], [1.8, 4.1, 9.7], WALL);
    f.span(out, [12.0, -1.5, -9.0], [12.6, 4.1, 9.0], WALL);
    // The hall, where the reports are written and kept.
    let (x0, x1, z0, z1) = (-21.0, -12.0, -8.0, 9.7);
    f.span(out, [x0, -2.5, z0], [x0 + 0.8, 5.2, z1], WALL);
    f.span(out, [x0 + 0.8, -2.5, z0], [x1, 5.2, z0 + 0.8], WALL);
    f.span(out, [x0 + 0.8, -2.5, z1 - 0.8], [x1, 5.2, z1], WALL);
    f.span(out, [x1 - 0.8, -2.5, z0 + 0.8], [x1, 5.2, 0.2], WALL);
    f.span(out, [x1 - 0.8, -2.5, 1.8], [x1, 5.2, z1 - 0.8], WALL);
    f.span(out, [x1 - 0.8, 2.5, 0.2], [x1, 5.2, 1.8], WALL);
    f.span(out, [x0, -1.0, z0], [x1, 0.1, z1], paving);
    let middle = (x0 + x1) / 2.0;
    let half = (x1 - x0) / 2.0;
    let mid = (z0 + z1) / 2.0;
    for side in [-1.0, 1.0] {
        let eaves = [middle + side * (half + 0.6), 4.7, mid];
        let ridge = [middle - side * 0.02, 10.6, mid];
        f.bar(out, eaves, ridge, z1 - z0 + 1.0, 0.28, roof);
    }
    for z in [z0, z1 - 0.8] {
        f.span(
            out,
            [middle - 2.8, 5.2, z],
            [middle + 2.8, 7.0, z + 0.8],
            WALL,
        );
        f.span(
            out,
            [middle - 1.3, 7.0, z],
            [middle + 1.3, 8.8, z + 0.8],
            WALL,
        );
    }
    let wood = part(kind::WOOD, role::FURNITURE);
    f.span(out, [-19.6, 0.1, -4.6], [-18.4, 0.9, 2.6], wood);
    f.span(out, [-15.4, 0.1, 5.6], [-13.4, 2.2, 6.2], wood);
    f.span(out, [-19.8, 0.1, 6.6], [-17.6, 0.55, 8.2], wood);
    // The tower: climbed inside by ladder ledges, on top the instruments.
    let tower = part(kind::STONE, role::TOWER);
    let t = f.inner(Vec3::new(-9.0, 0.0, -14.5), 0.0);
    let (r, high) = (2.9, 17.5);
    t.span(out, [-r, -3.0, -r], [r, high, -r + 0.8], tower);
    t.span(out, [-r, -3.0, -r + 0.8], [-r + 0.8, high, r], tower);
    t.span(out, [r - 0.8, -3.0, -r + 0.8], [r, high, r], tower);
    t.span(out, [-r + 0.8, 2.4, r - 0.8], [r - 0.8, high, r], tower);
    let step = part(kind::WOOD, role::TOWER);
    let way = [(-1.0, 1.0), (1.0, 1.0), (1.0, -1.0), (-1.0, -1.0)];
    let inner = r - 0.8;
    for i in 0..14 {
        let (a, b) = (way[i % 4], way[(i + 1) % 4]);
        let y = i as f32 * 1.22;
        let at = |p: (f32, f32), y: f32| [p.0 * (inner - 0.5), y, p.1 * (inner - 0.5)];
        t.bar(out, at(a, y + 0.1), at(b, y + 1.32), 1.0, 0.16, step);
    }
    t.span(
        out,
        [-r - 0.3, high, -r - 0.3],
        [r + 0.3, high + 0.4, 0.6],
        tower,
    );
    let rail = part(kind::STONE, role::BELFRY);
    t.span(
        out,
        [-r - 0.3, high + 0.4, -r - 0.3],
        [r + 0.3, high + 1.3, -r],
        rail,
    );
    out.lamps.push(PlaceLamp {
        at: f.out(Vec3::new(-16.0, 2.6, 0.5)),
        needs: None,
    });
    out.spots.push(Spot {
        at: f.out(Vec3::new(-15.4, 0.6, 2.0)),
        reach: 1.8,
        what: Use::Rest,
        needs: None,
    });
}

/// Three steps to the bell. 1: the lower fall lies in the tower's shade at the hour that was held, and is glass.
/// 2: the upper one runs in the sun, and pushes; a shutter on rails can stand before it. 3: the gallery, which has
/// no shade at all once the light comes from the south.
fn falls(land: &Land, f: &Frame, out: &mut Built) {
    let _ = land;
    // Masonry that carried the monks' water: a wall in three terraces against the cliff.
    let (x0, x1) = (-6.0, 17.0);
    f.span(out, [x0, -2.0, -40.0], [x1, 10.5, -27.0], LEDGE);
    f.span(out, [x0 + 2.0, 10.5, -44.0], [x1, 22.0, -33.0], LEDGE);
    // Its ends jut out, so that the falls stand in niches.
    f.span(out, [x0, -2.0, -27.0], [x0 + 1.4, 11.4, -24.6], LEDGE);
    f.span(out, [x1 - 8.4, -2.0, -27.0], [x1 - 7.0, 11.4, -24.6], LEDGE);
    let lower = Held::new(
        Kind::Fall,
        Vec3::new(1.0, 5.2, -26.4),
        Vec3::new(5.0, 11.4, 1.0),
        2.0,
    );
    f.hold(out, lower.travel(Vec3::new(0.0, -7.0, 2.0)));
    let upper = Held::new(
        Kind::Fall,
        Vec3::new(9.0, 16.4, -32.4),
        Vec3::new(5.0, 12.0, 1.0),
        2.0,
    );
    f.hold(out, upper.travel(Vec3::new(0.0, -7.0, 2.0)));
    // The shutter: boards on a rail, to the west of the fall, where the held sun is.
    let shutter = Held::new(
        Kind::Gate,
        Vec3::new(5.4, 17.2, -24.0),
        Vec3::new(0.3, 13.0, 6.0),
        3.5,
    );
    let shutter = shutter.travel(Vec3::NEG_Z * 7.0).needs(SHUTTER).always();
    f.hold(out, shutter);
    out.spots.push(Spot {
        at: f.out(Vec3::new(13.8, 11.4, -31.0)),
        reach: 2.0,
        what: Use::Flag(SHUTTER),
        needs: None,
    });
    let works = part(kind::WOOD, role::WORKS);
    for y in [10.52, 23.8] {
        f.span(out, [5.24, y, -34.0], [5.56, y + 0.16, -20.6], works);
    }
    // The gallery with the bell.
    let bell = part(kind::STONE, role::BELFRY);
    for x in [6.4, 11.6] {
        f.span(out, [x - 0.5, 22.0, -39.5], [x + 0.5, 27.5, -38.5], bell);
    }
    f.span(out, [5.4, 27.5, -39.8], [12.6, 28.5, -38.2], bell);
    out.bells.push(Bell {
        at: f.out(Vec3::new(9.0, 24.2, -39.0)),
        reach: 1.3,
        hour: Some(Hour::Noon),
        needs: Some(flags::BELL_WARDENS + Hour::Noon as u16),
        sets: None,
    });
}

fn minutes(land: &Land, f: &Frame, out: &mut Built) {
    // The icicle organ under the eastern eaves: pillars that sink and rise while the sun is on them.
    for i in 0..4 {
        let x = 14.6 + 0.2 * i as f32;
        let z = 4.0 - i as f32 * 2.3;
        let low = -1.2 + i as f32 * 0.5;
        let pillar = Held::new(
            Kind::Lift,
            Vec3::new(x, low, z),
            Vec3::new(1.5, 3.4, 1.5),
            3.0 + 0.7 * i as f32,
        );
        f.hold(out, pillar.travel(Vec3::Y * (1.6 + 0.9 * i as f32)));
    }
    f.span(out, [13.6, -2.0, -8.6], [17.0, 6.4, -5.6], LEDGE);
    out.zones.push(Zone {
        at: f.out(Vec3::new(15.3, 7.0, -7.1)),
        reach: 1.6,
        hour: None,
        needs: None,
        sets: flags::MINUTES + 12,
    });
    // The echo: three small bells on three ledges, each of which wakes the next.
    let cairn = part(kind::STONE, role::CAIRN);
    for (i, (x, z)) in [(-4.0, 13.5), (-31.0, -6.0), (31.0, -22.0)]
        .into_iter()
        .enumerate()
    {
        let p = f.out(Vec3::new(x, 0.0, z));
        let g = Frame::new(p.with_y(land.height(p.x, p.z)), 0.4 * i as f32, PLACE);
        g.span(out, [-0.9, -1.0, -0.35], [-0.5, 2.2, 0.35], cairn);
        g.span(out, [0.5, -1.0, -0.35], [0.9, 2.2, 0.35], cairn);
        g.span(out, [-1.0, 2.2, -0.4], [1.0, 2.6, 0.4], cairn);
        let last = i == 2;
        out.bells.push(Bell {
            at: g.out(Vec3::new(0.0, 1.5, 0.0)),
            reach: 0.7,
            hour: None,
            needs: (i > 0).then(|| ECHO + i as u16 - 1),
            sets: Some(if last {
                flags::MINUTES + 13
            } else {
                ECHO + i as u16
            }),
        });
    }
    // The room full of snow: a lamp melts the way; carried high it wakes the roof too.
    let r = f.inner(Vec3::new(-14.0, 0.0, -22.5), 0.0);
    let base = -1.0;
    r.span(out, [-6.0, base - 3.0, -5.0], [6.0, base, 1.0], LEDGE);
    r.span(out, [-6.0, base, -5.0], [6.0, base + 8.4, -4.2], LEDGE);
    r.span(out, [-6.0, base, -4.2], [-5.2, base + 8.4, 1.0], LEDGE);
    r.span(out, [5.2, base, -4.2], [6.0, base + 8.4, -1.4], LEDGE);
    r.span(out, [-6.0, base, 0.2], [5.2, base + 8.4, 1.0], LEDGE);
    r.span(out, [-6.0, base + 8.4, -5.0], [6.0, base + 9.0, 1.0], LEDGE);
    for i in 0..4 {
        let snow = Held::new(
            Kind::Fall,
            Vec3::new(3.9 - 2.5 * i as f32, base + 1.6, -2.0),
            Vec3::new(2.5, 3.2, 4.4),
            2.0,
        );
        r.hold(out, snow);
    }
    let roof = Held::new(
        Kind::Rock,
        Vec3::new(-0.4, base + 7.0, -2.0),
        Vec3::new(3.0, 2.2, 4.0),
        0.8,
    );
    r.hold(out, roof.travel(Vec3::NEG_Y * 5.8));
    out.zones.push(Zone {
        at: r.out(Vec3::new(-4.3, base + 0.8, -2.0)),
        reach: 1.2,
        hour: None,
        needs: None,
        sets: flags::MINUTES + 14,
    });
}

/// Where the river leaves the tarn.
pub const SLUICE: (f32, f32) = (347.0, -561.0);
/// A house over the outlet. Its wheel stands in its shade; it lifts the board.
fn sluice(land: &Land, out: &mut Built) {
    let (x, z) = SLUICE;
    let level = land.water(x, z).unwrap_or(land.height(x, z));
    let f = Frame::new(Vec3::new(x, level, z), 0.35, PLACE);
    for z in [-5.6, 4.2] {
        f.span(out, [-3.0, -4.0, z], [3.0, 1.6, z + 1.4], WALL);
    }
    // Shut to the west; open to the lake.
    f.span(out, [-3.0, 1.6, -5.6], [-2.4, 5.0, 5.6], WALL);
    f.span(out, [-2.4, 1.6, 5.0], [2.0, 5.0, 5.6], WALL);
    f.span(
        out,
        [-3.0, 1.2, -4.2],
        [-1.4, 1.6, 4.2],
        part(kind::WOOD, role::WORKS),
    );
    let roof = part(kind::STONE, role::ROOF);
    f.bar(out, [3.6, 5.0, 0.0], [-3.8, 7.0, 0.0], 12.6, 0.3, roof);
    let wheel = Held::new(
        Kind::Wheel,
        Vec3::new(-1.7, 3.3, 3.4),
        Vec3::new(2.6, 2.6, 0.3),
        6.0,
    );
    let wheel = f.hold(out, wheel);
    let board = Held::new(
        Kind::Gate,
        Vec3::new(-0.6, 0.0, 0.0),
        Vec3::new(0.35, 3.0, 8.2),
        7.0,
    );
    let board = board.travel(Vec3::Y * 2.4).by(wheel);
    f.hold(out, board.sets(flags::TARN_SLUICE));
}

/// A stone as wide as the stream, stuck in the air between two walls.
pub const CHANNEL: (f32, f32) = (275.0, -529.8);
fn channel(land: &Land, out: &mut Built) {
    let (x, z) = CHANNEL;
    let y = land.water(x, z).unwrap_or(land.height(x, z));
    let f = Frame::new(Vec3::new(x, y, z), 0.5, PLACE);
    f.span(out, [-4.0, -4.0, -8.4], [4.0, 6.5, -5.4], LEDGE);
    f.span(out, [-4.0, -4.0, 5.4], [4.0, 6.5, 8.4], LEDGE);
    // Bridge over it; whoever comes down into the channel finds the stone in its shade.
    f.span(out, [-5.4, 6.5, -8.4], [5.0, 7.3, 8.4], LEDGE);
    let rock = Held::new(
        Kind::Rock,
        Vec3::new(0.0, 1.9, 0.0),
        Vec3::new(5.0, 4.0, 9.0),
        1.0,
    );
    let rock = rock.travel(Vec3::NEG_Y * 3.4).needs(flags::TARN_SLUICE);
    f.hold(out, rock.sets(flags::TARN_CHANNEL));
    // Or by hand, from behind, with the whole weight of the water behind it.
    out.spots.push(Spot {
        at: f.out(Vec3::new(3.6, 1.0, 0.0)),
        reach: 2.6,
        what: Use::Flag(flags::TARN_CHANNEL),
        needs: Some(flags::TARN_SLUICE),
    });
}

/// One lever, two ways.
pub const WEIR: (f32, f32) = (176.0, -462.0);
fn weir(land: &Land, out: &mut Built) {
    let (x, z) = WEIR;
    let y = land.water(x, z).unwrap_or(land.height(x, z));
    let f = Frame::new(Vec3::new(x, y, z), 0.65, PLACE);
    f.span(out, [-1.2, -4.0, -7.0], [1.2, 0.9, -3.4], WALL);
    f.span(out, [-1.2, -4.0, 3.4], [1.2, 0.9, 7.0], WALL);
    f.span(
        out,
        [-1.0, 0.7, -3.6],
        [1.0, 0.9, 3.6],
        part(kind::WOOD, role::WORKS),
    );
    let gate = |at: f32| {
        Held::new(
            Kind::Gate,
            Vec3::new(0.0, -0.4, at),
            Vec3::new(0.3, 2.2, 3.2),
            2.0,
        )
        .travel(Vec3::Y * 1.7)
        .always()
    };
    f.hold(out, gate(-1.7).needs(flags::TARN_TO_LAKE));
    f.hold(out, gate(1.7).needs(flags::TARN_TO_BURN));
    out.spots.push(Spot {
        at: f.out(Vec3::new(0.0, 1.4, 5.0)),
        reach: 2.2,
        what: Use::Either(flags::TARN_TO_LAKE, flags::TARN_TO_BURN),
        needs: Some(flags::TARN_CHANNEL),
    });
}
