//! What places are built from: each piece adds its solids and one `Part` for the picture. Local axes as Tam's: the front looks
//! along -z, x grows to the right of somebody who looks out of the front door's back wall, that is `yaw` turns to the left.

use super::{Built, Part, kind};
use crate::{
    Solid,
    land::Land,
    maths::{mix, sin_cos, sqrt},
};
use netplay::glam::{Quat, Vec3};

/// `PartKind` in packages/longshadow-wasm.
pub mod part {
    pub const HOUSE: u8 = 0;
    pub const WALL: u8 = 1;
    pub const FENCE: u8 = 2;
    pub const BENCH: u8 = 3;
    pub const TABLE: u8 = 4;
    pub const BARREL: u8 = 5;
    pub const CART: u8 = 6;
    /// A stack of split logs.
    pub const WOOD: u8 = 7;
    /// Linen on a line between two posts.
    pub const SHEETS: u8 = 8;
    pub const SIGN: u8 = 9;
    pub const WELL: u8 = 10;
    /// Stairs that rise towards -z.
    pub const STEPS: u8 = 11;
    /// Planks on beams; `size.y` down to the ground.
    pub const DECK: u8 = 12;
    pub const BOAT: u8 = 13;
    /// Leans towards -z.
    pub const LADDER: u8 = 14;
    /// With a lamp, when style is 1.
    pub const POST: u8 = 15;
    pub const HELIOGRAPH: u8 = 16;
    pub const BELL: u8 = 17;
    /// A squared timber along its longest side.
    pub const BEAM: u8 = 18;
    /// Rubble masonry, whatever its size.
    pub const BLOCK: u8 = 19;
    pub const BASKET: u8 = 20;
    pub const POT: u8 = 21;
    pub const STOOL: u8 = 22;
    /// Linen stretched over four poles.
    pub const AWNING: u8 = 23;
    /// A lost minute: style is its number. Gone once its flag is set.
    pub const MINUTE: u8 = 24;
    /// The place draws it: style says what.
    pub const OWN: u8 = 63;
}

/// Of a house's `style`.
pub mod style {
    pub const THATCH: u32 = 0;
    pub const SLATE: u32 = 1;
    pub const BOARDS: u32 = 2;
    pub const RUBBLE: u32 = 0;
    pub const PLASTER: u32 = 1 << 2;
    /// Timber frame filled with plaster, on a foot of rubble.
    pub const FRAME: u32 = 2 << 2;
    pub const PLANKS: u32 = 3 << 2;
    /// The door stands open and there is a room behind it.
    pub const OPEN: u32 = 1 << 4;
    pub const CHIMNEY_LEFT: u32 = 1 << 5;
    pub const CHIMNEY_RIGHT: u32 = 1 << 6;
    /// Two rows of windows.
    pub const UPPER: u32 = 1 << 7;
    pub const BLIND: u32 = 1 << 9;
    /// With `OPEN`: no leaf in the doorway, because a held thing is the door.
    pub const GATE: u32 = 1 << 8;
    /// The door along the front, 0 left to 15 right as seen from outside.
    pub const fn door(at: u32) -> u32 {
        (at & 15) << 10
    }
    /// 0..16, of curtains and doors.
    pub const fn color(which: u32) -> u32 {
        (which & 15) << 14
    }
    /// 0..64: small differences.
    pub const fn seed(n: u32) -> u32 {
        (n & 63) << 18
    }
}

/// Height of a roof over half its span: 40 degrees, just walkable.
pub const PITCH: f32 = 0.84;
/// How far a roof reaches over the front and back, and over the gables.
pub const EAVES: f32 = 0.45;
pub const VERGE: f32 = 0.3;
/// Of the roof, and of the walls of a house that is open.
pub const ROOF: f32 = 0.28;
pub const WALL: f32 = 0.45;
pub const DOOR: (f32, f32) = (1.3, 2.15);
/// Walls go this far into the ground.
const FOOT: f32 = 1.6;

/// Where a piece stands: local points become points of the valley.
#[derive(Clone, Copy, Debug)]
pub struct Stand {
    pub at: Vec3,
    pub yaw: f32,
}

/// Yaw of something at `from` that looks towards `to`, both x, z.
pub fn facing(from: (f32, f32), to: (f32, f32)) -> f32 {
    libm::atan2f(from.0 - to.0, from.1 - to.1)
}

impl Stand {
    pub fn new(at: Vec3, yaw: f32) -> Self {
        Self { at, yaw }
    }
    /// On the ground.
    pub fn on(land: &Land, x: f32, z: f32, yaw: f32) -> Self {
        Self::new(Vec3::new(x, land.height(x, z), z), yaw)
    }
    pub fn turn(&self) -> Quat {
        Quat::from_rotation_y(self.yaw)
    }
    pub fn to(&self, x: f32, y: f32, z: f32) -> Vec3 {
        self.at + self.turn() * Vec3::new(x, y, z)
    }
    /// Another one, placed and turned as seen from here.
    pub fn then(&self, x: f32, y: f32, z: f32, yaw: f32) -> Self {
        Self::new(self.to(x, y, z), self.yaw + yaw)
    }
}

/// Collects the pieces of one place.
pub struct Site<'a> {
    pub land: &'a Land,
    pub place: u8,
    pub out: &'a mut Built,
}

impl Site<'_> {
    /// Only for the picture.
    pub fn part(&mut self, kind: u8, s: Stand, size: [f32; 3], style: u32) {
        self.out.parts.push(Part {
            kind,
            place: self.place,
            at: s.at,
            yaw: s.yaw,
            size: size.into(),
            style,
        });
    }
    /// Only for the simulation: a box with its middle at a local point.
    pub fn solid(&mut self, s: Stand, middle: [f32; 3], size: [f32; 3], kind: u8) {
        self.tilted(s, middle, size, kind, Quat::IDENTITY);
    }
    pub fn tilted(&mut self, s: Stand, middle: [f32; 3], size: [f32; 3], kind: u8, turn: Quat) {
        let [x, y, z] = middle;
        let half = Vec3::from(size) * 0.5;
        let solid = Solid::new(s.to(x, y, z), half, kind, self.place);
        self.out.solids.push(solid.turned(s.turn() * turn));
    }
    /// A part and one box that is as large, standing on its spot.
    pub fn plain(&mut self, part: u8, s: Stand, size: [f32; 3], style: u32, kind: u8) {
        self.part(part, s, size, style);
        self.solid(s, [0.0, size[1] / 2.0, 0.0], size, kind);
    }

    /// `size`: along the ridge, up to the eaves, across. `s` is the middle of its floor.
    pub fn house(&mut self, s: Stand, size: [f32; 3], style: u32) {
        let [w, h, d] = size;
        self.part(part::HOUSE, s, size, style);
        let walls = if style & style::PLANKS == style::PLANKS {
            kind::WOOD
        } else if style & style::PLANKS == 0 {
            kind::STONE
        } else {
            kind::PLASTER
        };
        let rise = d / 2.0 * PITCH;
        if style & style::OPEN == 0 {
            self.solid(s, [0.0, (h - FOOT) / 2.0, 0.0], [w, h + FOOT, d], walls);
            self.solid(
                s,
                [0.0, h + rise * 0.25, 0.0],
                [w, rise * 0.5, d * 0.5],
                walls,
            );
        } else {
            self.solid(s, [0.0, -FOOT / 2.0, 0.0], [w, FOOT, d], kind::STONE);
            self.solid(s, [0.0, h / 2.0, (d - WALL) / 2.0], [w, h, WALL], walls);
            for side in [-1.0, 1.0] {
                let x = side * (w - WALL) / 2.0;
                self.solid(s, [x, h / 2.0, 0.0], [WALL, h, d], walls);
                self.solid(
                    s,
                    [x, h + rise * 0.2, 0.0],
                    [WALL, rise * 0.4, d * 0.66],
                    walls,
                );
                self.solid(
                    s,
                    [x, h + rise * 0.6, 0.0],
                    [WALL, rise * 0.4, d * 0.28],
                    walls,
                );
            }
            let (wide, high) = DOOR;
            let door = door_x(w, style);
            for (from, to) in [(-w / 2.0, door - wide / 2.0), (door + wide / 2.0, w / 2.0)] {
                let front = -(d - WALL) / 2.0;
                self.solid(
                    s,
                    [(from + to) / 2.0, h / 2.0, front],
                    [to - from, h, WALL],
                    walls,
                );
            }
            let lintel = [door, (high + h) / 2.0, -(d - WALL) / 2.0];
            self.solid(s, lintel, [wide, h - high, WALL], walls);
        }
        let covered = if style & 3 == style::THATCH {
            kind::THATCH
        } else {
            kind::STONE
        };
        self.roof(s, size, covered);
        for (bit, side) in [(style::CHIMNEY_LEFT, -1.0), (style::CHIMNEY_RIGHT, 1.0)] {
            if style & bit != 0 {
                let x = side * (w / 2.0 - 0.45);
                let top = h + rise + 0.9;
                self.solid(
                    s,
                    [x, (h + top) / 2.0, 0.0],
                    [0.8, top - h, 0.9],
                    kind::STONE,
                );
            }
        }
    }

    /// Two slabs over a rectangle; `size.y` is the height of the eaves.
    pub fn roof(&mut self, s: Stand, size: [f32; 3], kind: u8) {
        let [w, h, d] = size;
        let half = d / 2.0 + EAVES;
        let slope = libm::atanf(PITCH);
        let (sin, cos) = sin_cos(slope);
        let long = half / cos;
        for side in [-1.0f32, 1.0] {
            // The lower face passes the top of the wall.
            let (y, z) = (h + (d / 2.0 - half / 2.0) * PITCH, side * half / 2.0);
            let middle = [0.0, y + cos * ROOF / 2.0, z + side * sin * ROOF / 2.0];
            let turn = Quat::from_rotation_x(side * slope);
            self.tilted(s, middle, [w + 2.0 * VERGE, ROOF, long], kind, turn);
        }
    }

    /// A dry stone wall through points on the ground.
    pub fn wall(&mut self, way: &[(f32, f32)], height: f32, thick: f32) {
        self.line(way, part::WALL, height, thick, kind::STONE);
    }
    pub fn fence(&mut self, way: &[(f32, f32)], height: f32) {
        self.line(way, part::FENCE, height, 0.14, kind::WOOD);
    }
    fn line(&mut self, way: &[(f32, f32)], part: u8, height: f32, thick: f32, kind: u8) {
        for (n, pair) in way.windows(2).enumerate() {
            let ((ax, az), (bx, bz)) = (pair[0], pair[1]);
            let (dx, dz) = (bx - ax, bz - az);
            let long = sqrt(dx * dx + dz * dz);
            // Pieces that follow the ground.
            let pieces = libm::ceilf(long / 7.0).max(1.0);
            for i in 0..pieces as usize {
                let at = |t: f32| {
                    let t = (i as f32 + t) / pieces;
                    let (x, z) = (mix(ax, bx, t), mix(az, bz, t));
                    Vec3::new(x, self.land.height(x, z), z)
                };
                let (a, b) = (at(0.0), at(1.0));
                let along = b - a;
                let yaw = libm::atan2f(-along.z, along.x);
                let flat = long / pieces;
                let tilt = libm::atan2f(along.y, flat);
                let middle = (a + b) / 2.0;
                let s = Stand::new(middle, yaw);
                let size = [along.length() + thick * 0.6, height, thick];
                // The slope goes with the style, in milliradians from -8000 up.
                let style = (((tilt * 1000.0) as i32 + 8000) as u32) | ((n + i) as u32 % 64) << 14;
                self.part(part, s, size, style);
                let turn = Quat::from_rotation_z(tilt);
                let deep = [size[0], height + 0.6, thick];
                self.tilted(s, [0.0, height / 2.0 - 0.3, 0.0], deep, kind, turn);
            }
        }
    }

    /// Up towards -z by `size.y` over `size.z`; `s` is the middle of the lowest edge.
    pub fn steps(&mut self, s: Stand, size: [f32; 3], kind: u8) {
        let [w, h, d] = size;
        self.part(part::STEPS, s, size, kind.into());
        let n = libm::ceilf(h / 0.32).max(1.0);
        for i in 0..n as usize {
            let (top, back) = (h * (i + 1) as f32 / n, d * (i as f32 / n));
            let deep = d - back;
            let y = (top - 0.8) / 2.0;
            self.solid(s, [0.0, y, -back - deep / 2.0], [w, top + 0.8, deep], kind);
        }
    }

    /// Planks with their top at `s.at.y`, on posts of `size.y`.
    pub fn deck(&mut self, s: Stand, size: [f32; 3]) {
        self.part(part::DECK, s, size, 0);
        self.solid(s, [0.0, -0.1, 0.0], [size[0], 0.2, size[2]], kind::WOOD);
    }

    /// A lost minute, `i` as in `flags::MINUTES`: found when her feet come within 1.3 m.
    pub fn minute(&mut self, i: u16, s: Stand) {
        self.part(part::MINUTE, s, [0.3; 3], i.into());
        self.out.zones.push(super::Zone {
            at: s.at,
            reach: 1.3,
            sets: crate::flags::MINUTES + i,
            needs: None,
            hour: None,
        });
    }
    /// Adds a held thing; what it returns goes into `Held::by` and `Use::Turn`.
    pub fn held(&mut self, thing: crate::held::Held) -> u16 {
        self.out.held.push(thing);
        self.out.held.len() as u16 - 1
    }

    /// Beside each other: what people sit on, eat at and trip over.
    pub fn bench(&mut self, s: Stand) {
        self.plain(part::BENCH, s, [1.8, 0.46, 0.4], 0, kind::WOOD);
    }
    pub fn table(&mut self, s: Stand, long: f32) {
        self.plain(part::TABLE, s, [long, 0.76, 0.85], 0, kind::WOOD);
    }
    pub fn barrel(&mut self, s: Stand) {
        self.plain(part::BARREL, s, [0.62, 0.86, 0.62], 0, kind::WOOD);
    }
    pub fn lamp_post(&mut self, s: Stand, needs: Option<u16>) {
        self.plain(part::POST, s, [0.14, 2.6, 0.14], 1, kind::WOOD);
        let at = s.to(0.0, 2.3, -0.45);
        self.out.lamps.push(super::PlaceLamp { at, needs });
    }
}

/// Middle of the door along the front.
pub fn door_x(width: f32, style: u32) -> f32 {
    let t = (style >> 10 & 15) as f32 / 15.0;
    let room = width / 2.0 - WALL - DOOR.0 / 2.0 - 0.2;
    // Right as seen from outside is -x.
    mix(room, -room, t)
}
