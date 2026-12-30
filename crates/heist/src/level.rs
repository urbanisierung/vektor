//! The museum. Rooms are boxes, portals are the openings between them, and the walls follow from
//! both: every room has its own thin skin with holes where the portals are. So a wall is two
//! solids, one for each side, and each room can be drawn alone. Everything collides with the list
//! of solids and the client draws the same list.
//!
//! Two storeys around an atrium. Between the atrium and the side rooms runs a zone 1.4 m thick:
//! deep doorways below, air vents above.

use crate::Solids;
use netplay::{
    glam::{Quat, Vec2, Vec3},
    solid::Solid,
};

/// ABI (`Kind`). What a solid is made of and how it is drawn.
pub mod kind {
    pub const MARBLE: u8 = 0;
    pub const WALL: u8 = 1;
    pub const STEEL: u8 = 2;
    /// Glass that never breaks.
    pub const GLASS: u8 = 3;
    pub const PANE: u8 = 4;
    pub const DOOR: u8 = 5;
    pub const RACK: u8 = 6;
    pub const DUCT: u8 = 7;
    /// The block under an exhibit, a case or a terminal.
    pub const PLINTH: u8 = 8;
    /// A glass hood on a plinth. Breaks: counts among the panes.
    pub const CASE: u8 = 9;
    /// The box around a large free-standing piece.
    pub const EXHIBIT: u8 = 10;
    pub const BENCH: u8 = 11;
    pub const RAMP: u8 = 12;
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Part {
    Fixed,
    Door(u32),
    Pane(u32),
}

/// The list of solids starts with the doors, then everything that breaks.
pub fn part(solid: usize) -> Part {
    if solid < DOORS.len() {
        Part::Door(solid as u32)
    } else if solid < DOORS.len() + PANE_COUNT {
        Part::Pane((solid - DOORS.len()) as u32)
    } else {
        Part::Fixed
    }
}

pub fn is_glass(kind: u8) -> bool {
    matches!(kind, kind::GLASS | kind::PANE | kind::CASE)
}

/// `room` of a solid that is seen from more than one room.
pub const ANY: u8 = 255;

pub const ATRIUM: usize = 0;
pub const WEST: usize = 1;
pub const EAST: usize = 2;
pub const SERVER: usize = 3;
pub const VAULT: usize = 4;
pub const CORRIDOR: usize = 5;
pub const UPPER_WEST: usize = 6;
pub const UPPER_EAST: usize = 7;
pub const UPPER_NW: usize = 8;
pub const UPPER_NE: usize = 9;
pub const MEZZANINE: usize = 10;
/// The first of the air vents; the last room is the shaft above the roof.
pub const VENTS: usize = 11;
pub const CROSS_DUCT: usize = 17;
pub const CHIMNEY: usize = 18;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Bounds {
    pub min: Vec3,
    pub max: Vec3,
}

impl Bounds {
    pub fn contains(&self, p: Vec3) -> bool {
        p.cmpge(self.min).all() && p.cmple(self.max).all()
    }
    pub fn center(&self) -> Vec3 {
        (self.min + self.max) * 0.5
    }
}

/// West to east, floor to ceiling, north to south.
const fn span(x: [f32; 2], y: [f32; 2], z: [f32; 2]) -> Bounds {
    Bounds {
        min: Vec3::new(x[0], y[0], z[0]),
        max: Vec3::new(x[1], y[1], z[1]),
    }
}

/// The floor of the upper storey.
pub const UPPER: f32 = 4.1;
const LOW: [f32; 2] = [0.0, 3.8];
const HIGH: [f32; 2] = [UPPER, 8.0];
const LOW_VENT: [f32; 2] = [2.7, 3.7];
const HIGH_VENT: [f32; 2] = [6.9, 7.9];
const W: [f32; 2] = [-20.0, -7.7];
const E: [f32; 2] = [7.7, 20.0];
const W_VENT: [f32; 2] = [-7.5, -6.5];
const E_VENT: [f32; 2] = [6.5, 7.5];
const MID: [f32; 2] = [-6.3, 6.3];
/// The zone between the side rooms and the atrium.
const W_ZONE: [f32; 2] = [-7.7, -6.3];
const E_ZONE: [f32; 2] = [6.3, 7.7];
const VENT_RUN: [f32; 2] = [-14.8, 14.8];

/// ABI (`rooms` in packages/heist-wasm/src/museum.ts).
pub const ROOMS: [Bounds; 19] = [
    span(MID, [0.0, 8.0], [-11.4, 15.0]),
    span(W, LOW, [0.1, 15.0]),
    span(E, LOW, [0.1, 15.0]),
    span(W, LOW, [-11.4, -0.1]),
    span(E, LOW, [-11.4, -0.1]),
    span([-20.0, 20.0], [0.0, 2.5], [-15.0, -11.6]),
    span(W, HIGH, [0.1, 15.0]),
    span(E, HIGH, [0.1, 15.0]),
    span(W, HIGH, [-15.0, -0.1]),
    span(E, HIGH, [-15.0, -0.1]),
    span(MID, HIGH, [-15.0, -11.6]),
    span(W_VENT, LOW_VENT, VENT_RUN),
    span(W_VENT, [3.9, 6.7], [-0.5, 0.5]),
    span(W_VENT, HIGH_VENT, VENT_RUN),
    span(E_VENT, LOW_VENT, VENT_RUN),
    span(E_VENT, [3.9, 6.7], [-0.5, 0.5]),
    span(E_VENT, HIGH_VENT, VENT_RUN),
    span(MID, LOW_VENT, [-13.8, -12.8]),
    span([-0.8, 0.8], [8.2, 10.0], [-8.4, -6.8]),
];

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Portal {
    pub rooms: [usize; 2],
    /// The opening; it spans the gap between the two rooms.
    pub bounds: Bounds,
    /// The door that closes it. Glass closes the way but not the view.
    pub door: Option<usize>,
}

const fn portal(a: usize, b: usize, bounds: Bounds, door: usize) -> Portal {
    Portal {
        rooms: [a, b],
        bounds,
        door: if door == OPEN { None } else { Some(door) },
    }
}

const OPEN: usize = usize::MAX;
const DOOR_TOP: [f32; 2] = [0.0, 2.5];
const UPPER_DOOR: [f32; 2] = [UPPER, 6.6];
const NORTH_GAP: [f32; 2] = [-11.6, -11.4];
const MID_GAP: [f32; 2] = [-0.1, 0.1];

/// ABI (`portals` in packages/heist-wasm/src/museum.ts).
pub const PORTALS: [Portal; 42] = [
    // ground floor: doors
    portal(ATRIUM, WEST, span(W_ZONE, DOOR_TOP, [5.8, 8.2]), 1),
    portal(ATRIUM, EAST, span(E_ZONE, DOOR_TOP, [5.8, 8.2]), 2),
    portal(ATRIUM, VAULT, span(E_ZONE, DOOR_TOP, [-7.0, -4.6]), 3),
    portal(
        CORRIDOR,
        SERVER,
        span([-16.2, -13.8], [0.0, 2.4], NORTH_GAP),
        4,
    ),
    portal(
        CORRIDOR,
        VAULT,
        span([13.8, 16.2], [0.0, 2.4], NORTH_GAP),
        5,
    ),
    portal(
        CORRIDOR,
        ATRIUM,
        span([-1.4, 1.4], [0.0, 2.4], NORTH_GAP),
        6,
    ),
    portal(SERVER, WEST, span([-15.2, -12.8], DOOR_TOP, MID_GAP), 7),
    portal(VAULT, EAST, span([12.8, 15.2], DOOR_TOP, MID_GAP), 8),
    // the glass front of the server room, with a door in it
    portal(ATRIUM, SERVER, span(W_ZONE, DOOR_TOP, [-10.4, -0.9]), OPEN),
    // glass beside the doors of the lower galleries
    portal(ATRIUM, WEST, span(W_ZONE, DOOR_TOP, [9.2, 13.2]), OPEN),
    portal(ATRIUM, EAST, span(E_ZONE, DOOR_TOP, [9.2, 13.2]), OPEN),
    // upper floor
    portal(
        MEZZANINE,
        UPPER_NW,
        span(W_ZONE, UPPER_DOOR, [-14.5, -12.1]),
        9,
    ),
    portal(
        MEZZANINE,
        UPPER_NE,
        span(E_ZONE, UPPER_DOOR, [-14.5, -12.1]),
        10,
    ),
    portal(
        UPPER_NW,
        UPPER_WEST,
        span([-15.2, -12.8], UPPER_DOOR, MID_GAP),
        11,
    ),
    portal(
        UPPER_NE,
        UPPER_EAST,
        span([12.8, 15.2], UPPER_DOOR, MID_GAP),
        12,
    ),
    portal(ATRIUM, MEZZANINE, span(MID, HIGH, NORTH_GAP), OPEN),
    portal(
        ATRIUM,
        UPPER_WEST,
        span(W_ZONE, UPPER_DOOR, [0.9, 14.5]),
        OPEN,
    ),
    portal(
        ATRIUM,
        UPPER_EAST,
        span(E_ZONE, UPPER_DOOR, [0.9, 14.5]),
        OPEN,
    ),
    // air vents, lower west
    vent(11, SERVER, [-7.7, -7.5], LOW_VENT, [-3.0, -2.0]),
    vent(11, WEST, [-7.7, -7.5], LOW_VENT, [11.0, 12.0]),
    vent(11, ATRIUM, [-6.5, -6.3], LOW_VENT, [3.0, 4.0]),
    vent(11, CORRIDOR, W_VENT, [2.5, 2.7], [-14.8, -13.8]),
    vent(11, CROSS_DUCT, [-6.5, -6.3], LOW_VENT, [-13.8, -12.8]),
    vent(11, 12, W_VENT, [3.7, 3.9], [-0.5, 0.5]),
    // upper west
    vent(13, 12, W_VENT, [6.7, 6.9], [-0.5, 0.5]),
    vent(13, UPPER_NW, [-7.7, -7.5], HIGH_VENT, [-6.0, -5.0]),
    vent(13, UPPER_WEST, [-7.7, -7.5], HIGH_VENT, [8.0, 9.0]),
    vent(13, MEZZANINE, [-6.5, -6.3], HIGH_VENT, [-13.8, -12.8]),
    vent(13, ATRIUM, [-6.5, -6.3], HIGH_VENT, [3.0, 4.0]),
    // lower east
    vent(14, VAULT, [7.5, 7.7], LOW_VENT, [-3.0, -2.0]),
    vent(14, EAST, [7.5, 7.7], LOW_VENT, [11.0, 12.0]),
    vent(14, ATRIUM, [6.3, 6.5], LOW_VENT, [3.0, 4.0]),
    vent(14, CORRIDOR, E_VENT, [2.5, 2.7], [-14.8, -13.8]),
    vent(14, CROSS_DUCT, [6.3, 6.5], LOW_VENT, [-13.8, -12.8]),
    vent(14, 15, E_VENT, [3.7, 3.9], [-0.5, 0.5]),
    // upper east
    vent(16, 15, E_VENT, [6.7, 6.9], [-0.5, 0.5]),
    vent(16, UPPER_NE, [7.5, 7.7], HIGH_VENT, [-6.0, -5.0]),
    vent(16, UPPER_EAST, [7.5, 7.7], HIGH_VENT, [8.0, 9.0]),
    vent(16, MEZZANINE, [6.3, 6.5], HIGH_VENT, [-13.8, -12.8]),
    vent(16, ATRIUM, [6.3, 6.5], HIGH_VENT, [3.0, 4.0]),
    // the way out
    portal(
        ATRIUM,
        CHIMNEY,
        span([-0.8, 0.8], [8.0, 8.2], [-8.4, -6.8]),
        HATCH,
    ),
    // the door in the glass front
    portal(ATRIUM, SERVER, span(W_ZONE, DOOR_TOP, [-6.9, -4.5]), 0),
];

const fn vent(duct: usize, room: usize, x: [f32; 2], y: [f32; 2], z: [f32; 2]) -> Portal {
    portal(duct, room, span(x, y, z), OPEN)
}

/// Opens for good when enough terminals are decrypted.
pub const HATCH: usize = 13;

const fn door_x(x: f32, y: [f32; 2], z: [f32; 2]) -> Bounds {
    span([x - 0.05, x + 0.05], y, z)
}
const fn door_z(x: [f32; 2], y: [f32; 2], z: f32) -> Bounds {
    span(x, y, [z - 0.05, z + 0.05])
}

/// The leaves while closed. The first solids of the level.
pub const DOORS: [Bounds; 14] = [
    door_x(-7.0, DOOR_TOP, [-6.9, -4.5]),
    door_x(-7.0, DOOR_TOP, [5.8, 8.2]),
    door_x(7.0, DOOR_TOP, [5.8, 8.2]),
    door_x(7.0, DOOR_TOP, [-7.0, -4.6]),
    door_z([-16.2, -13.8], [0.0, 2.4], -11.5),
    door_z([13.8, 16.2], [0.0, 2.4], -11.5),
    door_z([-1.4, 1.4], [0.0, 2.4], -11.5),
    door_z([-15.2, -12.8], DOOR_TOP, 0.0),
    door_z([12.8, 15.2], DOOR_TOP, 0.0),
    door_x(-7.0, UPPER_DOOR, [-14.5, -12.1]),
    door_x(7.0, UPPER_DOOR, [-14.5, -12.1]),
    door_z([-15.2, -12.8], UPPER_DOOR, 0.0),
    door_z([12.8, 15.2], UPPER_DOOR, 0.0),
    span([-0.8, 0.8], [8.05, 8.15], [-8.4, -6.8]),
];

/// Rows of panes in a glass front: x, from y, to y, from z, to z, how many.
const FRONTS: [([f32; 5], usize); 6] = [
    ([-7.0, 0.0, 2.5, -10.4, -6.9], 2),
    ([-7.0, 0.0, 2.5, -4.5, -0.9], 2),
    ([-7.0, 0.0, 2.5, 9.2, 13.2], 2),
    ([7.0, 0.0, 2.5, 9.2, 13.2], 2),
    ([-7.0, UPPER, 6.6, 0.9, 14.5], 7),
    ([7.0, UPPER, 6.6, 0.9, 14.5], 7),
];

/// Display cases: centre of the plinth on the floor, size of its square.
const CASES: [(Vec3, f32); 22] = [
    // atrium
    (Vec3::new(-2.6, 0.0, 9.5), 1.1),
    (Vec3::new(2.6, 0.0, 9.5), 1.1),
    (Vec3::new(-3.6, 0.0, -2.0), 1.1),
    // lower west: vases
    (Vec3::new(-17.5, 0.0, 3.0), 0.9),
    (Vec3::new(-17.5, 0.0, 6.0), 0.9),
    (Vec3::new(-17.5, 0.0, 9.0), 0.9),
    (Vec3::new(-10.5, 0.0, 3.0), 0.9),
    (Vec3::new(-10.5, 0.0, 13.0), 0.9),
    // lower east: design
    (Vec3::new(17.8, 0.0, 3.0), 0.9),
    (Vec3::new(17.8, 0.0, 6.0), 0.9),
    (Vec3::new(10.5, 0.0, 3.0), 0.9),
    (Vec3::new(10.5, 0.0, 13.0), 0.9),
    // upper west: jewels
    (Vec3::new(-11.0, UPPER, 4.0), 0.8),
    (Vec3::new(-11.0, UPPER, 7.5), 0.8),
    (Vec3::new(-11.0, UPPER, 11.0), 0.8),
    (Vec3::new(-17.5, UPPER, 7.5), 0.8),
    // upper east
    (Vec3::new(10.5, UPPER, 12.5), 1.1),
    (Vec3::new(17.5, UPPER, 5.0), 0.9),
    (Vec3::new(17.5, UPPER, 10.0), 0.9),
    // upper north
    (Vec3::new(-17.5, UPPER, -4.0), 0.9),
    (Vec3::new(-10.5, UPPER, -11.0), 0.9),
    (Vec3::new(10.5, UPPER, -4.0), 0.9),
];
const PLINTH: f32 = 0.9;
const HOOD: f32 = 1.0;

/// Flat panes, in the FRONTS. After them come the CASES.
const FLAT: usize = 22;
pub const PANE_COUNT: usize = FLAT + CASES.len();

/// The n-th thing that breaks.
pub fn pane(n: usize) -> Bounds {
    let mut i = n;
    for ([x, y0, y1, z0, z1], count) in FRONTS {
        if i < count {
            let wide = (z1 - z0) / count as f32;
            let z = z0 + wide * i as f32;
            return span([x - 0.02, x + 0.02], [y0, y1], [z, z + wide]);
        }
        i -= count;
    }
    let (at, size) = CASES[i];
    let half = (size - 0.1) * 0.5;
    Bounds {
        min: at + Vec3::new(-half, PLINTH, -half),
        max: at + Vec3::new(half, PLINTH + HOOD, half),
    }
}
const _: () = assert!(DOORS.len() <= crate::DOORS && PANE_COUNT <= crate::PANES);

/// Light barriers across an aisle, as thin boxes; bit n of `World::lasers`. There is always a way
/// round or over them.
/// ABI (`lasers` in packages/heist-wasm/src/museum.ts).
pub const LASERS: [Bounds; 9] = [
    door_z([-19.9, -13.6], [0.1, 3.0], -5.6),
    door_z([13.6, 19.9], [0.1, 3.0], -5.6),
    door_x(-14.0, [0.1, 2.6], [0.2, 7.0]),
    door_x(14.0, [0.1, 2.6], [8.0, 14.9]),
    door_z([3.0, 6.2], [4.6, 7.4], -11.0),
    door_x(-14.0, [4.2, 6.9], [6.0, 14.9]),
    door_z([13.0, 19.9], [4.2, 6.9], -7.0),
    door_z([-13.0, -7.8], [4.2, 6.9], -8.0),
    door_x(14.0, [4.2, 6.9], [1.0, 9.0]),
];

/// Centres of the terminals, on their stands.
pub const TERMINALS: [Vec3; crate::TERMINALS] = [
    Vec3::new(-17.6, 1.4, -8.0),
    Vec3::new(17.6, 1.4, -8.0),
    Vec3::new(14.5, 1.4, 12.8),
    Vec3::new(-17.6, UPPER + 1.4, 12.5),
    Vec3::new(16.5, UPPER + 1.4, -10.5),
];

/// Where a turret hangs and where it looks at rest.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Mount {
    pub pos: Vec3,
    /// The middle of its range, as `Input::yaw`.
    pub yaw: u16,
}

const fn mount(x: f32, y: f32, z: f32, degrees: u32) -> Mount {
    Mount {
        pos: Vec3::new(x, y, z),
        yaw: (degrees * 65536 / 360) as u16,
    }
}

pub const TURRETS: [Mount; crate::TURRETS] = [
    mount(0.0, 7.6, 14.6, 0),
    mount(-5.6, 7.6, -11.2, 210),
    mount(-8.6, 3.4, -10.8, 135),
    mount(8.6, 3.4, -10.8, 225),
    mount(-19.4, 3.4, 14.4, 315),
    mount(19.4, 3.4, 0.7, 135),
    mount(-8.6, 7.6, 14.4, 45),
    mount(8.6, 7.6, -14.4, 225),
];

/// Where the rovers wait: both ends of the corridor.
pub const ROVERS: [Mount; crate::ROVERS] =
    [mount(-18.0, 0.45, -13.3, 270), mount(18.0, 0.45, -13.3, 90)];

/// Where the lesson starts: in the atrium, with nothing in the way for 24 m.
pub const LESSON: Mount = mount(1.5, 2.5, 13.0, 0);

/// Drones start in the dead ends of the vents, where nobody sees them.
pub fn spawn(seat: usize) -> Mount {
    match seat % 4 {
        0 => mount(-7.0, 3.2, 14.2, 0),
        1 => mount(7.0, 3.2, 14.2, 0),
        2 => mount(-7.0, 7.4, 14.2, 0),
        _ => mount(7.0, 7.4, 14.2, 0),
    }
}

/// Glass in the roof of the atrium.
pub const SKYLIGHT: Bounds = span([-4.5, 4.5], [8.0, 8.1], [-3.0, 12.0]);

pub fn room_at(p: Vec3) -> Option<usize> {
    ROOMS.iter().position(|r| r.contains(p))
}

/// Thickness of a room's skin: half a thin wall.
const SKIN: f32 = 0.1;

struct Builder {
    list: [Solid; crate::MAX_SOLIDS],
    len: usize,
}

impl Builder {
    fn add(&mut self, solid: Solid) {
        self.list[self.len] = solid;
        self.len += 1;
    }

    fn span(&mut self, b: Bounds, kind: u8, room: usize) {
        self.add(Solid::span(b.min, b.max, kind, room as u8));
    }

    /// `b` without the openings of `room` that reach through it along `axis`.
    fn cut(&mut self, b: Bounds, axis: usize, kind: u8, room: usize, from: usize) {
        let size = b.max - b.min;
        if size.min_element() < 1e-3 {
            return;
        }
        let holes = PORTALS.iter().filter(|p| p.rooms.contains(&room));
        let sky = (room == ATRIUM).then_some(&SKYLIGHT);
        for (i, hole) in holes.map(|p| &p.bounds).chain(sky).enumerate().skip(from) {
            let (lo, hi) = (hole.min.max(b.min), hole.max.min(b.max));
            if (hi - lo).min_element() < 1e-3 {
                continue;
            }
            let (u, v) = ((axis + 1) % 3, (axis + 2) % 3);
            // two strips over the whole width, then what is left and right of the hole
            let mut part = [b; 4];
            part[0].max[u] = lo[u];
            part[1].min[u] = hi[u];
            for p in &mut part[2..] {
                (p.min[u], p.max[u]) = (lo[u], hi[u]);
            }
            part[2].max[v] = lo[v];
            part[3].min[v] = hi[v];
            for p in part {
                self.cut(p, axis, kind, room, i + 1);
            }
            return;
        }
        self.span(b, kind, room);
    }

    fn shell(&mut self, room: usize) {
        let r = ROOMS[room];
        let duct = room >= VENTS;
        for axis in 0..3 {
            for top in [false, true] {
                let mut b = r;
                if axis == 1 {
                    // floors and ceilings also cover the edge of the walls
                    b.min -= Vec3::new(SKIN, 0.0, SKIN);
                    b.max += Vec3::new(SKIN, 0.0, SKIN);
                } else {
                    let side = 2 - axis;
                    b.min[side] -= SKIN;
                    b.max[side] += SKIN;
                }
                if top {
                    (b.min[axis], b.max[axis]) = (r.max[axis], r.max[axis] + SKIN);
                } else {
                    (b.min[axis], b.max[axis]) = (r.min[axis] - SKIN, r.min[axis]);
                }
                let kind = match (duct, axis, top) {
                    (true, ..) => kind::DUCT,
                    (_, 1, false) => kind::MARBLE,
                    _ => kind::WALL,
                };
                self.cut(b, axis, kind, room, 0);
            }
        }
    }

    /// The four sides of an opening through a thick wall.
    fn reveal(&mut self, p: &Bounds) {
        let b = Bounds {
            min: p.min + Vec3::X * SKIN,
            max: p.max - Vec3::X * SKIN,
        };
        if ![W_ZONE, E_ZONE].contains(&[p.min.x, p.max.x]) {
            return;
        }
        for (axis, from, to, k) in [
            (1, b.min.y - SKIN, b.min.y, kind::MARBLE),
            (1, b.max.y, b.max.y + SKIN, kind::WALL),
            (2, b.min.z - SKIN, b.min.z, kind::WALL),
            (2, b.max.z, b.max.z + SKIN, kind::WALL),
        ] {
            let mut plate = b;
            (plate.min[axis], plate.max[axis]) = (from, to);
            self.span(plate, k, ANY.into());
        }
    }

    /// Stands on the floor `at`.
    fn block(&mut self, at: Vec3, size: Vec3, kind: u8, room: usize) {
        let half = size * 0.5;
        self.add(Solid::new(at + Vec3::Y * half.y, half, kind, room as u8));
    }

    fn furniture(&mut self) {
        let v = Vec3::new;
        for (at, size) in CASES {
            let room = room_at(at + Vec3::Y * 0.1).unwrap_or(ATRIUM);
            self.block(at, v(size, PLINTH, size), kind::PLINTH, room);
        }
        for at in TERMINALS {
            let floor = if at.y > UPPER { UPPER } else { 0.0 };
            let room = room_at(at).unwrap_or(ATRIUM);
            self.block(v(at.x, floor, at.z), v(0.6, 1.1, 0.6), kind::PLINTH, room);
        }
        // atrium: columns up to the roof, sculptures, benches
        for x in [-4.8, 4.8] {
            for z in [6.5, 13.0] {
                self.block(v(x, 0.0, z), v(0.5, 8.0, 0.5), kind::STEEL, ATRIUM);
            }
        }
        self.block(v(-4.8, 0.0, -9.0), v(0.5, 8.0, 0.5), kind::STEEL, ATRIUM);
        self.block(v(-1.2, 0.0, 4.0), v(2.2, 3.4, 2.2), kind::EXHIBIT, ATRIUM);
        self.block(v(-1.2, 0.0, 0.8), v(2.4, 0.45, 0.6), kind::BENCH, ATRIUM);
        self.block(v(0.0, 0.0, 14.7), v(3.6, 2.6, 0.3), kind::STEEL, ATRIUM);
        // lower west: sculptures and a wall to hide behind
        self.block(v(-13.4, 0.0, 10.5), v(2.0, 2.4, 2.0), kind::EXHIBIT, WEST);
        self.block(v(-14.0, 0.0, 7.4), v(5.0, 2.6, 0.3), kind::WALL, WEST);
        self.block(v(-14.0, 0.0, 4.5), v(2.4, 0.45, 0.6), kind::BENCH, WEST);
        // lower east: an old engine
        self.block(v(14.0, 0.0, 5.8), v(3.6, 2.0, 2.0), kind::EXHIBIT, EAST);
        self.block(v(12.4, 0.0, 10.6), v(0.3, 2.6, 3.6), kind::WALL, EAST);
        self.block(v(10.2, 0.0, 8.8), v(0.6, 0.45, 2.4), kind::BENCH, EAST);
        // server room: rows of racks
        for (i, z) in [-9.4, -7.0, -4.2, -1.8].into_iter().enumerate() {
            let x = if i % 2 == 0 { -11.6 } else { -12.6 };
            self.block(v(x, 0.0, z), v(4.2, 2.2, 0.9), kind::RACK, SERVER);
        }
        self.block(v(-19.5, 0.0, -3.2), v(0.9, 2.2, 4.0), kind::RACK, SERVER);
        // vault: strong boxes
        for z in [-9.4, -7.0, -4.2, -1.8] {
            self.block(v(11.8, 0.0, z), v(3.6, 2.0, 0.8), kind::STEEL, VAULT);
        }
        self.block(v(19.4, 0.0, -3.4), v(1.0, 2.4, 4.4), kind::STEEL, VAULT);
        // corridor: lockers that leave room for a rover
        self.block(v(-8.5, 0.0, -14.7), v(3.0, 2.0, 0.6), kind::STEEL, CORRIDOR);
        self.block(v(8.5, 0.0, -14.7), v(3.0, 2.0, 0.6), kind::STEEL, CORRIDOR);
        // upper galleries: free-standing picture walls
        let up = |x, z| v(x, UPPER, z);
        self.block(up(-14.2, 10.0), v(0.3, 2.8, 5.0), kind::WALL, UPPER_WEST);
        self.block(up(-14.2, 3.4), v(2.4, 0.45, 0.6), kind::BENCH, UPPER_WEST);
        self.block(up(13.8, 9.5), v(4.4, 2.8, 0.3), kind::WALL, UPPER_EAST);
        self.block(up(13.0, 5.5), v(2.0, 2.2, 2.0), kind::EXHIBIT, UPPER_EAST);
        self.block(up(-14.0, -7.4), v(5.2, 2.8, 0.3), kind::WALL, UPPER_NW);
        self.block(up(-14.0, -3.4), v(2.4, 0.45, 0.6), kind::BENCH, UPPER_NW);
        self.block(up(-14.0, -11.5), v(2.0, 2.4, 2.0), kind::EXHIBIT, UPPER_NW);
        self.block(up(13.0, -7.0), v(4.4, 2.8, 0.3), kind::WALL, UPPER_NE);
        self.block(up(12.4, -11.4), v(1.6, 2.4, 1.6), kind::EXHIBIT, UPPER_NE);
        // the edge of the mezzanine
        self.span(
            span([-6.3, 2.95], [UPPER, UPPER + 1.0], [-11.53, -11.47]),
            kind::GLASS,
            ANY.into(),
        );
        self.span(SKYLIGHT, kind::GLASS, ATRIUM);
        // the ramp: its top runs from (0, 2) to (UPPER, -11.4) in y and z
        let (run, rise, thick) = (13.4, UPPER, 0.16);
        let turn = Quat::from_rotation_x(Vec2::new(run, rise).to_angle());
        let half = v(1.45, thick, Vec2::new(run, rise).length() * 0.5);
        let top = v(4.6, rise * 0.5, 2.0 - run * 0.5);
        self.add(
            Solid::new(
                top - turn * (Vec3::Y * thick),
                half,
                kind::RAMP,
                ATRIUM as u8,
            )
            .turned(turn),
        );
    }
}

pub fn museum() -> Solids {
    let mut b = Builder {
        list: [Solid::default(); crate::MAX_SOLIDS],
        len: 0,
    };
    for door in DOORS {
        b.span(door, kind::DOOR, ANY.into());
    }
    for i in 0..PANE_COUNT {
        let (kind, room) = match i.checked_sub(FLAT) {
            None => (kind::PANE, ANY.into()),
            Some(case) => (
                kind::CASE,
                room_at(CASES[case].0 + Vec3::Y * 0.1).unwrap_or(ATRIUM),
            ),
        };
        b.span(pane(i), kind, room);
    }
    debug_assert!(b.len == DOORS.len() + PANE_COUNT);
    (0..ROOMS.len()).for_each(|room| b.shell(room));
    PORTALS.iter().for_each(|p| b.reveal(&p.bounds));
    b.furniture();
    Solids::new(&b.list[..b.len])
}

#[cfg(test)]
mod tests {
    extern crate std;
    use super::*;
    use crate::drone::RADIUS;
    use netplay::solid::Capsule;
    use std::{collections::VecDeque, vec, vec::Vec};

    /// Rooms that a ball of `radius` reaches from `from`, on a grid of 25 cm.
    fn flood(from: Vec3, radius: f32, open: impl Fn(usize) -> bool + Copy, ground: bool) -> u32 {
        const CELL: f32 = 0.25;
        let level = museum();
        let min = Vec3::new(-21.0, 0.0, -16.0);
        let size = [168, if ground { 1 } else { 44 }, 128];
        let y = |j: usize| {
            if ground {
                from.y
            } else {
                0.2 + j as f32 * CELL
            }
        };
        let at = |c: [usize; 3]| {
            let mut p = min + Vec3::new(c[0] as f32, 0.0, c[2] as f32) * CELL;
            p.y = y(c[1]);
            p
        };
        let start = ((from - min) / CELL).round();
        let j = if ground {
            0
        } else {
            ((from.y - 0.2) / CELL).round() as usize
        };
        let start = [start.x as usize, j, start.z as usize];
        let index = |c: [usize; 3]| (c[0] * size[1] + c[1]) * size[2] + c[2];
        let mut seen = vec![false; size[0] * size[1] * size[2]];
        let mut todo = VecDeque::from([start]);
        let mut rooms = 0;
        while let Some(c) = todo.pop_front() {
            if let Some(room) = room_at(at(c)) {
                rooms |= 1 << room;
            }
            for axis in 0..3 {
                for up in [false, true] {
                    let mut n = c;
                    n[axis] = if up {
                        c[axis] + 1
                    } else {
                        c[axis].wrapping_sub(1)
                    };
                    if n[axis] >= size[axis] || seen[index(n)] {
                        continue;
                    }
                    let ball = Capsule {
                        pos: at(n),
                        half: 0.0,
                        radius,
                    };
                    if level.overlap(&ball, open).is_none() {
                        seen[index(n)] = true;
                        todo.push_back(n);
                    }
                }
            }
        }
        rooms
    }

    #[test]
    fn drones_reach_every_room_through_the_vents_alone() {
        let all = (1 << CHIMNEY) - 1;
        for seat in 0..4 {
            let rooms = flood(spawn(seat).pos, RADIUS + 0.02, |_| false, false);
            assert_eq!(rooms, all, "from the start of drone {seat}: {rooms:b}");
        }
    }

    #[test]
    fn only_the_hatch_leads_out() {
        let hatch = |i| part(i) == Part::Door(HATCH as u32);
        let rooms = flood(spawn(0).pos, RADIUS + 0.02, hatch, false);
        assert_eq!(rooms, (1 << ROOMS.len()) - 1);
    }

    #[test]
    fn rovers_reach_the_ground_floor_and_the_ramp_and_no_vent() {
        let doors = |i| matches!(part(i), Part::Door(d) if d != HATCH as u32);
        for rover in ROVERS {
            let from = Vec3::new(rover.pos.x, 0.55, rover.pos.z);
            assert_eq!(flood(from, 0.5, doors, true), 0b11_1111);
        }
        // up the ramp, held against it
        let level = museum();
        let mut ball = Capsule {
            pos: Vec3::new(4.6, 0.55, 3.0),
            half: 0.0,
            radius: 0.5,
        };
        for _ in 0..240 {
            let vel = Vec3::new(0.0, -3.0, -7.0);
            ball.pos = level.slide(&ball, vel, 1.0 / 60.0, doors).pos;
        }
        assert_eq!(room_at(ball.pos), Some(MEZZANINE), "{}", ball.pos);
    }

    #[test]
    fn the_hull_has_no_hole() {
        let level = museum();
        let open = |i| part(i) != Part::Fixed;
        let mut seed = 1_u32;
        let mut random = || {
            seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            (seed >> 8) as f32 / (1 << 23) as f32 - 1.0
        };
        for (i, room) in ROOMS.iter().enumerate() {
            for _ in 0..4000 {
                let half = (room.max - room.min) * 0.49;
                let from = room.center() + half * Vec3::new(random(), random(), random());
                let dir = Vec3::new(random(), random(), random()).normalize();
                assert!(
                    level.ray(from, dir, 80.0, open).is_some(),
                    "a way out of room {i} from {from} along {dir}"
                );
            }
        }
    }

    #[test]
    fn everything_stands_free_and_has_two_ways_in() {
        let level = museum();
        let clear = |pos, radius| {
            let ball = Capsule {
                pos,
                half: 0.0,
                radius,
            };
            level.overlap(&ball, |_| false).is_none()
        };
        (0..4).for_each(|s| assert!(clear(spawn(s).pos, RADIUS + 0.02), "spawn {s}"));
        for (i, t) in TURRETS.iter().enumerate() {
            assert!(clear(t.pos, 0.25), "turret {i}");
            assert!(room_at(t.pos).is_some_and(|r| r < VENTS), "turret {i}");
        }
        for r in ROVERS {
            assert!(clear(r.pos + Vec3::Y * 0.1, 0.45));
        }
        let mut rooms = Vec::new();
        for at in TERMINALS {
            assert!(clear(at, 0.2), "terminal at {at}");
            let room = room_at(at).unwrap();
            assert!(!rooms.contains(&room));
            rooms.push(room);
            let ways = || PORTALS.iter().filter(|p| p.rooms.contains(&room));
            assert!(ways().count() >= 2);
            assert!(ways().any(|p| p.rooms.iter().any(|r| *r >= VENTS)));
        }
    }

    #[test]
    fn turrets_see_most_of_the_floor_but_not_all() {
        let level = museum();
        // Closed doors: only what a turret sees in its own rooms and through glass.
        let glass = |i| matches!(part(i), Part::Pane(_));
        let (mut seen, mut all) = (0, 0);
        for room in &ROOMS[..VENTS] {
            let mut z = room.min.z + 0.25;
            while z < room.max.z {
                let mut x = room.min.x + 0.25;
                while x < room.max.x {
                    let p = Vec3::new(x, room.min.y + 1.4, z);
                    x += 0.5;
                    let ball = Capsule {
                        pos: p,
                        half: 0.0,
                        radius: RADIUS,
                    };
                    if level.overlap(&ball, |_| false).is_some() {
                        continue;
                    }
                    all += 1;
                    let visible = TURRETS.iter().any(|t| {
                        let way = p - t.pos;
                        let far = way.length();
                        level.ray(t.pos, way / far, far, glass).is_none()
                    });
                    seen += u32::from(visible);
                }
                z += 0.5;
            }
        }
        let share = f64::from(seen) / f64::from(all);
        assert!((0.55..0.9).contains(&share), "they see {share:.2}");
        let vents = &ROOMS[VENTS..];
        let hidden = |v: &Bounds| {
            TURRETS.iter().all(|t| {
                let way = v.center() - t.pos;
                level
                    .ray(t.pos, way.normalize(), way.length(), glass)
                    .is_some()
            })
        };
        assert!(vents.iter().all(hidden));
    }

    #[test]
    fn portals_join_their_rooms_and_doors_fill_theirs() {
        for p in &PORTALS {
            for r in p.rooms {
                let (room, b) = (ROOMS[r], p.bounds);
                let touch = b.min.max(room.min) - b.max.min(room.max);
                assert!(touch.max_element() < 1e-4, "{p:?} misses room {r}");
            }
            if let Some(door) = p.door {
                assert!(p.bounds.contains(DOORS[door].min) && p.bounds.contains(DOORS[door].max));
            }
        }
        let level = museum();
        std::println!("{} solids", level.solids().len());
    }
}
