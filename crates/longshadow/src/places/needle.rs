//! The Needle: 140 m of stone round the works. A door to the south, a stair along the inner walls, three landings where
//! Oda has lived, the crack in the west, a breach in the east with rubble hanging before it, and the hall of the
//! Escapement on top, whose west side is the dial. Its shadow is the Quarter, so nothing here may let the sun through.

use super::{
    Built, Spot, Use, Zone, kind,
    ruin::{Frame, look, part},
};
use crate::{
    flags::{self, Flags},
    foes::Arena,
    held::{Held, Kind},
    land::Land,
    light::{Hour, Light},
    map,
    maths::{hash, mix, sin_cos},
};
use netplay::glam::Vec3;

const PLACE: u8 = 1;

/// Roles for the picture: `NEEDLE` in apps/longshadow/src/places/needle.
pub mod role {
    pub const SHELL: u8 = 0;
    pub const STAIR: u8 = 1;
    pub const LANDING: u8 = 2;
    pub const HOME: u8 = 3;
    pub const HALL: u8 = 4;
    pub const PIER: u8 = 5;
    pub const DIAL: u8 = 6;
    pub const CROWN: u8 = 7;
    pub const RING: u8 = 8;
    pub const FURNITURE: u8 = 9;
    pub const WORKS: u8 = 10;
    pub const FOOT: u8 = 11;
}
const SHELL: u8 = part(kind::STONE, role::SHELL);

/// Half of the room inside, x and z.
pub const INNER: (f32, f32) = (6.6, 8.0);
/// Height of the hall's floor above the ground, and of its ceiling.
pub const HALL: f32 = 119.55;
pub const CEILING: f32 = 132.0;
const STAIR: f32 = 2.0;
const BANDS: usize = 12;

/// Half the width outside at this height: x, z.
pub fn outer(h: f32) -> (f32, f32) {
    // Wide at the foot, then nearly upright.
    let t = 1.0 - (h / HALL).clamp(0.0, 1.0);
    let foot = t * t * t;
    (
        mix(8.6, 10.4, t) + 4.6 * foot,
        mix(12.0, 14.0, t) + 6.0 * foot,
    )
}

/// Corners of the stair, up to the hall: where flight `i` begins. It winds to the left, seen from below.
pub fn corner(i: usize) -> Vec3 {
    let (x, z) = (INNER.0 - STAIR / 2.0, INNER.1 - STAIR / 2.0);
    let (long, short) = (6.55, 4.75);
    let y = (i / 2) as f32 * (long + short) + if i % 2 == 1 { long } else { 0.0 };
    match i % 4 {
        0 => Vec3::new(x, y, z),
        1 => Vec3::new(x, y, -z),
        2 => Vec3::new(-x, y, -z),
        _ => Vec3::new(-x, y, z),
    }
}
/// Flights of the whole stair.
pub const FLIGHTS: usize = 21;
/// Where flights have fallen out: here a weight carries her, there the way leads outside.
const GONE: [usize; 3] = [8, 9, 16];
/// Corners with a room on them.
pub const LANDINGS: [usize; 3] = [6, 11, 18];

pub fn build(land: &Land, out: &mut Built) {
    let ground = land.height(0.0, 0.0) - 0.15;
    let f = Frame::new(Vec3::new(0.0, ground, 0.0), 0.0, PLACE);
    shell(&f, out);
    foot(&f, out);
    fins(&f, out);
    stair(&f, out);
    hall(&f, out);
    ring(land, out);
    held(&f, out);
    zones(land, &f, out);
    // It stands before the works and turns on the spot.
    out.arenas[0] = Some(Arena {
        at: f.out(Vec3::new(0.0, HALL, 0.0)),
        yaw: 0.0,
        radius: 9.0,
        posts: [None; 4],
    });
}

/// Middle of the crack in the west wall at band `b`; it wanders.
fn crack(b: usize) -> Option<f32> {
    (3..11)
        .contains(&b)
        .then(|| 2.6 * sin_cos(b as f32 * 1.35).0 - 0.6)
}

fn shell(f: &Frame, out: &mut Built) {
    let (ix, iz) = INNER;
    let tall = HALL / BANDS as f32;
    for b in 0..BANDS {
        let (low, high) = (b as f32 * tall, (b + 1) as f32 * tall);
        let (ox, oz) = outer(low);
        let deep = if b == 0 { -5.0 } else { low };
        // East, whole but for the two breaches, which are 3 m high and may reach into the next band.
        let mut from = -oz;
        for c in [corner(17), corner(16)] {
            if c.y >= high || c.y + 3.0 <= low {
                continue;
            }
            let (z0, z1) = (c.z - 1.3, c.z + 1.3);
            f.span(out, [ix, deep, from], [ox, high, z0], SHELL);
            if c.y > low {
                f.span(out, [ix, deep, z0], [ox, c.y, z1], SHELL);
            }
            if high > c.y + 3.0 {
                f.span(out, [ix, c.y + 3.0, z0], [ox, high, z1], SHELL);
            }
            from = z1;
        }
        f.span(out, [ix, deep, from], [ox, high, oz], SHELL);
        // West, with the crack. Behind it stands the east wall, so the shadow stays whole.
        if let Some(c) = crack(b) {
            f.span(out, [-ox, deep, -oz], [-ix, high, c - 0.9], SHELL);
            f.span(out, [-ox, deep, c + 0.9], [-ix, high, oz], SHELL);
        } else {
            f.span(out, [-ox, deep, -oz], [-ix, high, oz], SHELL);
        }
        f.span(out, [-ix, deep, -oz], [ix, high, -iz], SHELL);
        if b == 0 {
            f.span(out, [-ix, deep, iz], [-1.6, high, oz], SHELL);
            f.span(out, [1.6, deep, iz], [ix, high, oz], SHELL);
            f.span(out, [-1.6, 4.4, iz], [1.6, high, oz], SHELL);
            // The threshold and the floor inside.
            let floor = part(kind::STONE, role::LANDING);
            f.span(out, [-ix, -2.0, -iz], [ix, 0.15, oz + 3.0], floor);
        } else {
            f.span(out, [-ix, deep, iz], [ix, high, oz], SHELL);
        }
    }
}

/// Rock that has slid off the foot and leans there. The door stays free.
fn foot(f: &Frame, out: &mut Built) {
    for i in 0..9 {
        let a = 30.0 + 300.0 * (i as f32 + 0.6 * hash(i, 0, 227)) / 9.0;
        let (sin, cos) = sin_cos((a + 180.0).to_radians());
        let (ox, oz) = outer(0.0);
        let at = Vec3::new(sin * (ox + 1.0), 0.0, -cos * (oz + 1.0));
        let high = 7.0 + 11.0 * hash(i, 1, 227);
        let wide = 5.0 + 4.0 * hash(i, 2, 227);
        let lean = f.inner(at, -(a + 180.0).to_radians());
        let foot = [0.0, -2.0, -3.4 - 0.12 * high];
        lean.bar(
            out,
            foot,
            [0.0, high, 1.0],
            wide,
            4.4,
            part(kind::STONE, role::FOOT),
        );
    }
}

/// Fins of rock that lean on the walls, so that nobody takes the outline for a tower. Which way they look (0 south, then
/// counter-clockwise seen from above), how far along the wall, foot and top above the ground, width, how far the foot stands out.
const FINS: [(u8, f32, f32, f32, f32, f32); 15] = [
    (0, -6.6, -3.0, 58.0, 5.4, 5.6),
    (0, 6.9, -3.0, 34.0, 6.2, 5.0),
    (0, 3.4, 38.0, 92.0, 4.4, 2.6),
    (0, -5.8, 66.0, 121.0, 4.6, 2.4),
    (1, 9.6, -3.0, 52.0, 6.0, 6.4),
    (1, -9.0, -3.0, 71.0, 5.0, 5.4),
    (1, 0.4, 20.0, 66.0, 5.0, 3.0),
    (2, 5.8, -3.0, 76.0, 6.4, 6.2),
    (2, -4.6, -3.0, 44.0, 5.6, 6.8),
    (2, -5.2, 52.0, 108.0, 5.2, 2.8),
    (2, 4.4, 80.0, 124.0, 4.6, 2.2),
    (3, -10.4, -3.0, 84.0, 5.4, 5.8),
    (3, 10.6, -3.0, 60.0, 5.6, 6.6),
    (3, 9.6, 70.0, 117.0, 4.4, 2.4),
    (3, -9.4, 92.0, 127.0, 4.2, 1.8),
];

fn fins(f: &Frame, out: &mut Built) {
    for (side, along, foot, top, wide, far) in FINS {
        // Local z points away from the wall.
        let g = f.inner(Vec3::ZERO, f32::from(side) * core::f32::consts::FRAC_PI_2);
        let wall = |h: f32| {
            let (x, z) = outer(h.min(HALL));
            if side % 2 == 0 { z } else { x }
        };
        let thick = 3.6;
        let a = [along, foot, wall(foot) + far - 1.0];
        let b = [along * 0.86, top, wall(top) + 0.5];
        g.bar(out, a, b, wide, thick, part(kind::STONE, role::FOOT));
    }
}

fn stair(f: &Frame, out: &mut Built) {
    let flight = part(kind::STONE, role::STAIR);
    let half = STAIR / 2.0;
    for i in 0..=FLIGHTS {
        let c = corner(i);
        if i > 0 && !(GONE.contains(&i) && GONE.contains(&(i - 1))) {
            let kind = part(kind::STONE, role::LANDING);
            let (min, max) = (
                [c.x - half, c.y - 0.4, c.z - half],
                [c.x + half, c.y, c.z + half],
            );
            f.span(out, min, max, kind);
        }
        // What is left of the lost flights: a place to wait for the weight.
        let left = part(kind::STONE, role::STAIR);
        if i == 8 {
            let (min, max) = ([4.6, c.y - 0.4, 2.7], [6.6, c.y, 6.0]);
            f.span(out, min, max, left);
        } else if i == 10 {
            let (min, max) = ([-4.6, c.y - 0.4, -8.0], [-1.3, c.y, -6.0]);
            f.span(out, min, max, left);
        }
        if i == FLIGHTS || GONE.contains(&i) {
            continue;
        }
        let (a, b) = (c, corner(i + 1));
        let way = Vec3::new(b.x - a.x, 0.0, b.z - a.z).normalize() * half;
        f.bar(
            out,
            (a + way).to_array(),
            (b - way).to_array(),
            STAIR,
            0.4,
            flight,
        );
    }
    // Over the shaft from the first landing: a shelf that no stair reaches.
    let shelf = corner(LANDINGS[0]).y;
    let works = part(kind::BRONZE, role::WORKS);
    f.span(out, [1.8, shelf - 0.3, 4.6], [4.6, shelf, 5.9], works);
    // Rooms without walls: boards over the shaft, and what she needs on them.
    let boards = part(kind::WOOD, role::HOME);
    let things = part(kind::WOOD, role::FURNITURE);
    for (n, i) in LANDINGS.into_iter().enumerate() {
        let c = corner(i);
        // The middle of the shaft is x -4.6..4.6 and z -6..6.
        let toward = -c.z.signum();
        let (z0, z1) = (
            c.z + toward * half,
            c.z + toward * (half + if n == 1 { 5.2 } else { 4.4 }),
        );
        let (lo, hi) = (z0.min(z1), z0.max(z1));
        // Along the wall, where no flight passes.
        let side = c.x.signum();
        let x = |a: f32, b: f32| if side > 0.0 { (a, b) } else { (-b, -a) };
        let (x0, x1) = x(-1.8, 4.6);
        f.span(out, [x0, c.y - 0.3, lo], [x1, c.y, hi], boards);
        // Joined to the corner.
        let (j0, j1) = x(2.6, 4.6);
        let (k0, k1) = (c.z - half, c.z + half);
        f.span(out, [j0, c.y - 0.3, k0], [j1, c.y, k1], boards);
        let m = Vec3::new((x0 + x1) / 2.0, c.y, (lo + hi) / 2.0);
        let size: &[[f32; 6]] = match n {
            // A bed, made; a chest.
            0 => &[
                [-1.6, 0.0, -0.4, 0.5, 0.55, 0.8],
                [1.2, 0.0, -0.3, 1.9, 0.5, 0.3],
            ],
            // A table for two, two chairs.
            1 => &[
                [-0.8, 0.0, -0.5, 0.8, 0.76, 0.5],
                [-1.7, 0.0, -0.25, -1.2, 0.45, 0.25],
                [1.2, 0.0, -0.25, 1.7, 0.45, 0.25],
            ],
            // A cradle; a chair beside it.
            _ => &[
                [-0.5, 0.0, -0.3, 0.5, 0.7, 0.3],
                [0.9, 0.0, -0.25, 1.4, 0.45, 0.25],
            ],
        };
        for s in size {
            let (min, max) = (
                m + Vec3::new(s[0], s[1], s[2]),
                m + Vec3::new(s[3], s[4], s[5]),
            );
            f.span(out, min.to_array(), max.to_array(), things);
        }
    }
}

/// Inside the hall. Its dial is milk glass: in here the low sun glows through it, but it throws no light into the valley.
pub fn in_hall(p: Vec3) -> bool {
    const FLOOR: f32 = 95.0 + HALL;
    let (ox, oz) = outer(HALL);
    p.x.abs() < ox && p.z.abs() < oz && p.y > FLOOR && p.y < FLOOR + 14.0
}
pub fn is_dial(s: &crate::Solid) -> bool {
    s.room == PLACE && s.kind == part(kind::BRONZE, role::DIAL)
}

/// 24 m by 17 m. The dial closes the west; the other sides stand open.
fn hall(f: &Frame, out: &mut Built) {
    let (ox, oz) = outer(HALL);
    let floor = part(kind::STONE, role::HALL);
    let pier = part(kind::STONE, role::PIER);
    let crown = part(kind::STONE, role::CROWN);
    // The stair comes up through a hole in the corner it ends in.
    let end = corner(FLIGHTS);
    let (hx0, hx1) = (end.x - 1.0, end.x + 1.0);
    let from = corner(FLIGHTS - 1);
    let (hz0, hz1) = (end.z.min(from.z) - 1.0, end.z.max(from.z) - 6.0);
    let (y0, y1) = (HALL - 0.6, HALL);
    f.span(out, [-ox, y0, -oz], [hx0, y1, oz], floor);
    f.span(out, [hx1, y0, -oz], [ox, y1, oz], floor);
    f.span(out, [hx0, y0, -oz], [hx1, y1, hz0], floor);
    f.span(out, [hx0, y0, hz1], [hx1, y1, oz], floor);
    let dial = part(kind::BRONZE, role::DIAL);
    f.span(
        out,
        [-ox, HALL, 1.2 - oz],
        [1.4 - ox, CEILING, oz - 1.2],
        dial,
    );
    for z in [-1.0, 1.0] {
        for x in [-ox + 1.0, 0.0, ox - 1.0] {
            let (a, b) = (z * (oz - 1.2), 1.2);
            f.span(out, [x - 1.0, HALL, a - b], [x + 1.0, CEILING, a + b], pier);
        }
    }
    for z in [-4.0, 4.0] {
        f.span(out, [ox - 1.9, HALL, z - 0.9], [ox, CEILING, z + 0.9], pier);
    }
    let slab = [-ox - 0.3, CEILING, -oz - 0.4];
    f.span(out, slab, [ox + 0.4, CEILING + 1.6, oz + 0.3], crown);
    // Broken teeth of rock, the highest over the dial: foot, tip, width, thickness.
    let tip = map::NEEDLE_HEIGHT;
    for (a, b, wide, thick) in [
        ([-4.6, 131.0, -5.4], [-3.6, tip, -4.6], 4.2, 3.6),
        ([-6.6, 131.0, -0.6], [-5.4, 138.2, -1.2], 5.0, 3.0),
        ([-5.8, 131.0, 5.6], [-4.2, 136.8, 4.4], 4.4, 3.2),
        ([-6.8, 131.0, 10.0], [-5.8, 134.9, 9.2], 3.6, 3.0),
        ([0.4, 131.0, -9.8], [-0.6, 137.4, -8.4], 4.6, 3.2),
        ([6.4, 131.0, -8.6], [5.2, 135.2, -7.8], 4.0, 3.4),
        ([7.4, 131.0, -1.2], [6.2, 136.2, -0.6], 4.8, 2.8),
        ([6.8, 131.0, 6.6], [5.4, 137.0, 5.8], 4.4, 3.2),
        ([0.8, 131.0, 10.4], [0.2, 135.8, 9.2], 5.0, 3.0),
        ([-0.4, 131.0, 0.6], [-1.4, 135.6, 0.0], 8.0, 7.0),
    ] {
        f.bar(out, a, b, wide, thick, crown);
    }
    // The frame of the balance that Oda holds, before the open east.
    let works = part(kind::BRONZE, role::WORKS);
    for z in [-2.2, 2.2] {
        f.span(out, [4.6, HALL, z - 0.2], [5.2, HALL + 5.0, z + 0.2], works);
    }
    f.span(out, [4.6, HALL + 5.0, -2.8], [5.2, HALL + 5.6, 2.8], works);
}

/// The old ring that told the hours. Two stones stand; between them the shadow falls at nine.
fn ring(land: &Land, out: &mut Built) {
    let stone = part(kind::STONE, role::RING);
    for i in 0..18 {
        let a = i as f32 * 20.0 + 6.0 * (hash(i, 0, 211) - 0.5);
        // The way in from the south stays free.
        if (165.0..205.0).contains(&a) {
            continue;
        }
        let (sin, cos) = sin_cos(a.to_radians());
        let r = 40.0 + 3.0 * hash(i, 1, 211);
        let (x, z) = (sin * r, -cos * r);
        // 315 degrees, where the shadow points at nine.
        let stands = i == 15 || i == 16 || hash(i, 2, 211) > 0.72;
        let long = 5.2 + 2.2 * hash(i, 3, 211);
        let y = land.height(x, z);
        let f = Frame::new(Vec3::new(x, y, z), -a.to_radians(), PLACE);
        let (w, t) = (1.1 + 0.5 * hash(i, 4, 211), 0.7 + 0.3 * hash(i, 5, 211));
        if stands {
            f.span(out, [-w, -1.0, -t], [w, long, t], stone);
        } else {
            let lies = f.inner(Vec3::ZERO, 2.4 * hash(i, 6, 211));
            let rise = 0.8 * hash(i, 7, 211);
            lies.bar(
                out,
                [0.0, 1.0, -long / 2.0],
                [0.0, 1.1 + rise, long / 2.0],
                2.0 * w,
                2.0 * t,
                stone,
            );
        }
    }
}

fn zones(land: &Land, f: &Frame, out: &mut Built) {
    let mut zone = |at, reach, hour, sets| {
        out.zones.push(Zone {
            at,
            reach,
            hour,
            needs: None,
            sets,
        });
    };
    for (n, i) in LANDINGS.into_iter().enumerate() {
        let at = f.out(corner(i));
        zone(at, 2.6, None, flags::LANDINGS + n as u16);
    }
    // One sits down on each: from the hall nobody wants to be sent home to Haverley.
    for i in LANDINGS {
        let c = corner(i);
        out.spots.push(Spot {
            at: f.out(Vec3::new(-3.4, c.y + 0.6, c.z - c.z.signum() * 2.0)),
            reach: 1.6,
            what: Use::Rest,
            needs: None,
        });
    }
    // Between two ticks: the niche on the far side of the shaft.
    let c = corner(LANDINGS[0]);
    let niche = Vec3::new(3.0, c.y, 5.0);
    zone(f.out(niche), 1.3, None, flags::MINUTES + 3);
    // Where the tip of the shadow falls at nine.
    let tip = tip(land);
    zone(tip, 5.0, Some(Hour::Nine), flags::MINUTES + 4);
    // For looking up: over the hanging rubble.
    let b = corner(17);
    let high = Vec3::new(outer(b.y).0 + 0.9, b.y + 6.6, b.z - 5.0);
    zone(f.out(high), 1.8, None, flags::MINUTES + 5);
}

/// The end of the Needle's shadow at nine.
pub fn tip(land: &Land) -> Vec3 {
    let light = Light {
        to: Hour::Nine,
        ..Light::default()
    };
    let top = Vec3::new(-3.6, land.height(0.0, 0.0) + map::NEEDLE_HEIGHT, -4.6);
    let way = -light.sun();
    top + way * land.ray(top, way, 700.0).unwrap_or(0.0)
}

fn held(f: &Frame, out: &mut Built) {
    // The door: up into the wall, as soon as any bell has rung.
    let door = Held::new(
        Kind::Gate,
        Vec3::new(0.0, 2.25, INNER.1 + 1.6),
        Vec3::new(3.2, 4.3, 0.5),
        4.0,
    );
    let door = door.travel(Vec3::Y * 4.2);
    f.hold(
        out,
        door.needs(flags::NEEDLE_OPEN).always().look(look::DOOR),
    );
    // The weight in the shaft: carries her over the lost flights.
    let (from, to) = (corner(8), corner(10));
    let lift = Held::new(
        Kind::Lift,
        Vec3::new(3.0, from.y - 0.2, 4.3),
        Vec3::new(3.2, 0.4, 3.2),
        9.0,
    );
    f.hold(out, lift.travel(Vec3::new(-5.9, to.y - from.y, -8.7)));
    // The pendulum of the works, over the shaft at the first landing.
    let c = corner(LANDINGS[0]);
    let bob = Held::new(
        Kind::Lift,
        Vec3::new(3.0, c.y + 0.1, -4.2),
        Vec3::new(1.8, 0.4, 1.8),
        2.6,
    );
    f.hold(out, bob.travel(Vec3::new(0.0, 0.0, 8.4)));
    // A stone higher up, to be reached over two more that nobody needs for the way in.
    for (i, (dy, dz)) in [(1.6, -1.4), (3.2, -2.9), (5.0, -5.0)]
        .into_iter()
        .enumerate()
    {
        let b = corner(17);
        let at = Vec3::new(outer(b.y).0 + 1.2, b.y + dy, b.z + dz);
        let rock = Held::new(Kind::Rock, at, Vec3::new(2.0, 1.2, 1.9), 3.4);
        let down = Vec3::NEG_Y * (at.y - 0.6);
        f.hold(out, rock.yaw(i as f32).travel(down));
    }
    // Before the breach: what fell off the east wall and hangs in the Needle's own shade, from the lower opening to the upper.
    let (a, b) = (corner(16), corner(17));
    for i in 0..9 {
        let t = i as f32 / 8.0;
        let wide = outer(a.y).0 + 1.3 + 1.6 * sin_cos(t * core::f32::consts::PI).0;
        let p = a.lerp(b, t);
        let at = Vec3::new(wide + 0.4 * hash(i, 0, 223), p.y - 0.75, p.z);
        let size = Vec3::new(2.1, 1.3, 1.9) * (0.9 + 0.3 * hash(i, 1, 223));
        let rock = Held::new(Kind::Rock, at, size, 3.4);
        f.hold(
            out,
            rock.yaw(i as f32 * 0.8).travel(Vec3::NEG_Y * (at.y - 0.6)),
        );
    }
    // And on the ground in its shadow: the first steps into the air that anybody sees.
    for i in 0..5 {
        let (x, z) = (32.0 + i as f32 * 3.4, -8.5 - i as f32 * 0.9);
        let hangs = 1.0 + i as f32 * 1.1;
        let rock = Held::new(Kind::Rock, Vec3::new(x, hangs, z), Vec3::splat(2.6), 0.8);
        f.hold(out, rock.yaw(i as f32).travel(Vec3::NEG_Y * hangs));
    }
}

pub fn step(flags: &mut Flags) {
    if flags.count(flags::BELLS, 6) > 0 {
        flags.set(flags::NEEDLE_OPEN, true);
    }
}
