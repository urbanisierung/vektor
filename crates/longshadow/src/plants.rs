//! Trees and boulders by the thousand, spread by rule. Their trunks stop Tam and their crowns throw shade.

use crate::{
    Solid,
    land::{Cover, Land, MIN},
    map,
    maths::{fbm, hash},
};
use alloc::{vec, vec::Vec};
use netplay::glam::{Vec2, Vec3};

/// `PlantKind` in packages/longshadow-wasm.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Kind {
    Beech,
    Pine,
    /// Killed by the light.
    Bare,
    Orchard,
    Boulder,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Plant {
    pub kind: Kind,
    pub pos: Vec3,
    pub yaw: f32,
    /// 1 is a grown one: see `size`.
    pub scale: f32,
}

/// Metres for a scale of 1: radius of the trunk, radius of the crown, height of its middle.
pub const fn size(kind: Kind) -> (f32, f32, f32) {
    match kind {
        Kind::Beech => (0.45, 4.2, 9.5),
        Kind::Pine => (0.35, 2.4, 9.0),
        Kind::Bare => (0.3, 0.0, 0.0),
        Kind::Orchard => (0.2, 1.9, 2.9),
        Kind::Boulder => (1.1, 1.1, 0.4),
    }
}

/// Spacing of the sowing, and the side of a square for looking them up.
const SOW: f32 = 7.0;
const SQUARE: f32 = 16.0;
const SQUARES: usize = 128;

pub struct Plants {
    /// Sorted by square.
    pub list: Vec<Plant>,
    /// Where each square begins in `list`; one more at the end.
    start: Vec<u32>,
}

fn square(x: f32, z: f32) -> Option<usize> {
    let (i, j) = ((x - MIN) / SQUARE, (z - MIN) / SQUARE);
    let inside = 0.0..SQUARES as f32;
    (inside.contains(&i) && inside.contains(&j)).then(|| j as usize * SQUARES + i as usize)
}

fn sow(land: &Land, i: i32, j: i32) -> Option<Plant> {
    let x = MIN + (i as f32 + hash(i, j, 1)) * SOW;
    let z = MIN + (j as f32 + hash(i, j, 2)) * SOW;
    let y = land.height(x, z);
    let luck = hash(i, j, 3);
    let grove = 0.5 + fbm(x / 60.0, z / 60.0, 3, 131);
    let pine = y + 60.0 * fbm(x / 90.0, z / 90.0, 2, 137) > 105.0;
    let (kind, chance) = match land.cover(x, z) {
        Cover::Forest => (
            if pine { Kind::Pine } else { Kind::Beech },
            0.3 + 0.6 * grove,
        ),
        Cover::Meadow => (if pine { Kind::Pine } else { Kind::Beech }, 0.02 * grove),
        Cover::Burnt => (Kind::Bare, 0.05),
        Cover::Frost => (Kind::Bare, 0.04),
        Cover::Snow => (Kind::Boulder, 0.02),
        Cover::Rock | Cover::Sand => (Kind::Boulder, 0.03),
        Cover::RedRock | Cover::Scree => (Kind::Boulder, 0.05),
        Cover::Alp => (Kind::Pine, 0.03 * grove),
        Cover::Marsh => (Kind::Beech, 0.01),
        Cover::Path | Cover::Chalk | Cover::Shingle => return None,
    };
    let near = map::PLACES
        .iter()
        .any(|p| Vec2::new(p.x, p.z).distance(Vec2::new(x, z)) < p.flat);
    if luck > chance || near || land.water(x, z).is_some() {
        return None;
    }
    Some(Plant {
        kind,
        pos: Vec3::new(x, y - 0.1, z),
        yaw: hash(i, j, 4) * core::f32::consts::TAU,
        scale: 0.6 + 0.7 * hash(i, j, 5),
    })
}

impl Plants {
    /// None grow where something is built.
    pub fn new(land: &Land, solids: &[Solid]) -> Self {
        let side = (SQUARES as f32 * SQUARE / SOW) as i32;
        // By square the solids that may keep a plant from growing there.
        let mut built: Vec<Vec<usize>> = vec![Vec::new(); SQUARES * SQUARES];
        let index = |v: f32| ((v - MIN) / SQUARE).clamp(0.0, (SQUARES - 1) as f32) as usize;
        for (n, s) in solids.iter().enumerate() {
            let (c, reach) = (s.center, s.half.max_element() + 2.0);
            for j in index(c.z - reach)..=index(c.z + reach) {
                for i in index(c.x - reach)..=index(c.x + reach) {
                    built[j * SQUARES + i].push(n);
                }
            }
        }
        let mut found: Vec<(usize, Plant)> = Vec::new();
        for j in 0..side {
            for i in 0..side {
                let Some(plant) = sow(land, i, j) else {
                    continue;
                };
                let Some(square) = square(plant.pos.x, plant.pos.z) else {
                    continue;
                };
                let blocked = built[square].iter().any(|n| {
                    let s = &solids[*n];
                    let d = (s.center - plant.pos).abs();
                    d.x.max(d.z) < s.half.max_element() + 2.0
                });
                if !blocked {
                    found.push((square, plant));
                }
            }
        }
        found.sort_by_key(|(square, _)| *square);
        let mut start = vec![0; SQUARES * SQUARES + 1];
        for (square, _) in &found {
            start[square + 1] += 1;
        }
        for i in 1..start.len() {
            start[i] += start[i - 1];
        }
        Self {
            list: found.into_iter().map(|(_, p)| p).collect(),
            start,
        }
    }

    /// Those whose foot is within `reach` of p, seen from above, and maybe a few more.
    pub fn near(&self, p: Vec3, reach: f32) -> impl Iterator<Item = &Plant> {
        let steps = (2.0 * reach / SQUARE) as usize + 1;
        (0..=steps).flat_map(move |j| {
            (0..=steps).flat_map(move |i| {
                let x = p.x - reach + (i as f32 * SQUARE).min(2.0 * reach);
                let z = p.z - reach + (j as f32 * SQUARE).min(2.0 * reach);
                // The last step can fall into the square before it.
                let again = |k: usize, v: f32| {
                    k > 0
                        && ((v - MIN) / SQUARE) as i32
                            == ((v - MIN - (2.0 * reach - (k - 1) as f32 * SQUARE).min(SQUARE))
                                / SQUARE) as i32
                };
                let twice = (i == steps && again(i, x)) || (j == steps && again(j, z));
                let range = square(x, z)
                    .filter(|_| !twice)
                    .map_or(0..0, |s| self.start[s] as usize..self.start[s + 1] as usize);
                self.list[range].iter()
            })
        })
    }

    /// Whether a crown stands between p and the sun. Only the next 60 m count.
    pub fn shade(&self, p: Vec3, sun: Vec3) -> bool {
        self.near(p, 60.0).any(|plant| {
            let (_, crown, height) = size(plant.kind);
            let middle = plant.pos + Vec3::Y * height * plant.scale - p;
            let along = middle.dot(sun);
            let radius = crown * plant.scale;
            crown > 0.0
                && along > radius
                && (middle - sun * along).length_squared() < radius * radius
        })
    }
}
