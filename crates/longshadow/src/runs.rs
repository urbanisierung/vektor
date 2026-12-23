//! Streams that stand: while no light reaches a stretch of river, brook or fall it is like glass. It carries her, a
//! fall can be climbed, and nothing flows. The page shows the same bits (`stands` in packages/longshadow-wasm).
//! Lakes and the sea always move.

use crate::{
    Valley,
    land::{Land, line, shape},
    light::{Light, Lights},
};
use alloc::{vec, vec::Vec};
use netplay::{
    glam::{Mat3, Quat, Vec2, Vec3},
    solid::Solid,
};

/// At most so many stretches.
pub const MAX: usize = 256;
/// Points of a stretch, 2 m apart.
const LONG: usize = 10;
/// From one point to the next, a waterfall: `DROP` in apps/longshadow/src/land/water.ts.
const DROP: f32 = 1.0;
/// Of a fall's ice, metres.
const THICK: f32 = 0.8;
/// So near to Tam a stretch is looked at every `SOON` ticks, else every `LATE`. A power of two each.
const NEAR: f32 = 60.0;
const SOON: usize = 16;
const LATE: usize = 256;

/// Water that runs or stands as one.
#[derive(Clone, Copy, Debug)]
pub struct Stretch {
    /// Its points, as indices of `Land::banks`: the first and the one after the last. Of a fall, the lip and its foot.
    pub from: usize,
    pub to: usize,
    pub middle: Vec3,
    /// A fall as it hangs, in two pieces.
    pub ice: Option<[Solid; 2]>,
}

/// The stretches of all streams, in the order of their points.
pub struct Streams {
    pub list: Vec<Stretch>,
    /// Per point of `Land::banks` its stretch, or `line::NONE` in a lake or a dry bed. The fall below a lip is the next.
    pub of: Vec<u16>,
}

/// Two points of one stream with water between them.
fn drop(land: &Land, i: usize) -> Option<f32> {
    let (a, b) = (land.banks.get(i)?, land.banks.get(i + 1)?);
    (!b.first).then_some(a.level - b.level)
}

/// The curve of the drawn fall (`streamMeshes`): thrown out level at the lip, then free.
fn hang(land: &Land, lip: usize) -> [Solid; 2] {
    let (p, foot) = (&land.banks[lip], &land.banks[lip + 1]);
    let before = if p.first || lip == 0 {
        p
    } else {
        &land.banks[lip - 1]
    };
    let dir = (foot.at - before.at).normalize_or_zero();
    let ahead = Vec3::new(dir.x, 0.0, dir.y);
    let high = p.level - foot.level;
    let at = |t: f32| {
        let out = t * (2.0 + 0.12 * high).min(3.6);
        Vec3::new(p.at.x, p.level - high * t * t, p.at.y) + ahead * out
    };
    [(0.0, 0.5), (0.5, 1.0)].map(|(a, b)| {
        let (from, to) = (at(a), at(b));
        // Its foot stands in the pool.
        let to = to + (to - from).normalize() * if b == 1.0 { 1.0 } else { 0.0 };
        let along = (to - from).normalize();
        let across = ahead.cross(Vec3::Y);
        let out = across.cross(along);
        let half = Vec3::new(p.half + 0.3, THICK * 0.5, from.distance(to) * 0.5);
        let turn = Quat::from_mat3(&Mat3::from_cols(across, out, across.cross(out)));
        let middle = (from + to) * 0.5 - out * THICK * 0.5;
        Solid::new(
            middle,
            half,
            crate::places::kind::STONE,
            crate::places::WILD,
        )
        .turned(turn)
    })
}

impl Streams {
    pub fn new(land: &Land) -> Self {
        let banks = &land.banks;
        let point = |i: usize| Vec3::new(banks[i].at.x, banks[i].level, banks[i].at.y);
        let runs = |i: usize| banks[i].wet && !shape::in_lake(banks[i].at);
        let mut all = Self {
            list: Vec::new(),
            of: vec![line::NONE; banks.len()],
        };
        let mut from = 0;
        for i in 0..banks.len() {
            if !runs(i) {
                from = i + 1;
                continue;
            }
            all.of[i] = all.list.len() as u16;
            let falls = drop(land, i).filter(|d| *d >= DROP);
            let ends = i + 1 == banks.len() || banks[i + 1].first || !runs(i + 1);
            if falls.is_some() || ends || i + 1 - from == LONG {
                let ice = None;
                let middle = point(usize::midpoint(from, i));
                all.list.push(Stretch {
                    from,
                    to: i + 1,
                    middle,
                    ice,
                });
                from = i + 1;
            }
            if falls.is_some() {
                all.list.push(Stretch {
                    from: i,
                    to: i + 2,
                    middle: (point(i) + point(i + 1)) * 0.5,
                    ice: Some(hang(land, i)),
                });
            }
        }
        assert!(all.list.len() <= MAX, "too many stretches of water");
        all
    }

    /// The stretch over this point and the height of its surface, whether it is under water or not.
    pub fn at(&self, land: &Land, x: f32, z: f32) -> Option<(usize, f32)> {
        let i = land.bank(x, z)?;
        let here = &land.banks[i];
        let known = |i: usize| (self.of[i] != line::NONE).then(|| usize::from(self.of[i]));
        let part = |to: Vec2| {
            let way = to - here.at;
            (Vec2::new(x, z) - here.at).dot(way) / way.length_squared().max(1e-6)
        };
        let level = |to: f32, t: f32| here.level + (to - here.level) * t.min(1.0);
        if let Some(d) = drop(land, i) {
            let (next, t) = (&land.banks[i + 1], part(land.banks[i + 1].at));
            if t > 0.0 && d >= DROP {
                return Some((known(i + 1)?, next.level));
            }
            if t > 0.0 {
                return Some((known(i)?, level(next.level, t)));
            }
        }
        if i > 0 && drop(land, i - 1).is_some_and(|d| d < DROP) {
            let before = &land.banks[i - 1];
            return Some((known(i)?, level(before.level, part(before.at).max(0.0))));
        }
        Some((known(i)?, here.level))
    }
}

/// Which stretches stand.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Runs {
    pub stands: [u32; MAX / 32],
    /// Whether all have been looked at.
    known: bool,
}

impl Runs {
    pub fn stands(&self, stretch: usize) -> bool {
        self.stands[stretch / 32] >> (stretch % 32) & 1 != 0
    }

    pub fn step(&mut self, valley: &Valley, light: &Light, lights: &Lights, eye: Vec3, tick: u32) {
        for (i, stretch) in valley.streams.list.iter().enumerate() {
            let near = stretch.middle.distance_squared(eye) < NEAR * NEAR;
            let every = if near { SOON } else { LATE };
            if !self.known || i % every == tick as usize % every {
                let bit = 1 << (i % 32);
                if lit(valley, light, lights, stretch, near) {
                    self.stands[i / 32] &= !bit;
                } else {
                    self.stands[i / 32] |= bit;
                }
            }
        }
        self.known = true;
    }
}

/// The sun over the land reaches its middle, or a lamp or beam any part of it. Trees and walls are too small to hold it.
fn lit(valley: &Valley, light: &Light, lights: &Lights, stretch: &Stretch, near: bool) -> bool {
    let banks = &valley.land.banks[stretch.from..stretch.to];
    let glows = || {
        banks.iter().any(|b| {
            let p = Vec3::new(b.at.x, b.level, b.at.y);
            lights.glows().iter().any(|g| g.meets(p, b.half))
        }) || lights.glows().iter().any(|g| g.meets(stretch.middle, 0.0))
    };
    near && glows() || light.over_land(valley, stretch.middle + Vec3::Y, lights)
}
