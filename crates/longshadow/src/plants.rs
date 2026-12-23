//! Trees and boulders by the thousand, spread by rule. Their trunks stop Tam and their crowns throw shade.

use crate::{
    Solid,
    land::{Cover, Land, MIN},
    map,
    maths::{fbm, hash, mix, ramp, sin_cos},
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

/// How dense a wood stands here, 0..1: groves and glades.
fn grove(x: f32, z: f32) -> f32 {
    let glade = ramp(-0.32, -0.2, fbm(x / 37.0, z / 37.0, 2, 173));
    (0.72 + 0.9 * fbm(x / 60.0, z / 60.0, 3, 131)).clamp(0.0, 1.0) * glade
}

fn sow(land: &Land, i: i32, j: i32) -> Option<Plant> {
    // Never so close to each other that Tam gets stuck between two trunks.
    let x = MIN + (i as f32 + 0.7 * hash(i, j, 1)) * SOW;
    let z = MIN + (j as f32 + 0.7 * hash(i, j, 2)) * SOW;
    let cover = land.cover(x, z);
    // Nothing roots in these.
    if matches!(cover, Cover::Path | Cover::Shingle) {
        return None;
    }
    let y = land.height(x, z);
    let luck = hash(i, j, 3);
    let size = hash(i, j, 5);
    let damp = land.damp(x, z);
    // Trees near the sea are few, low and bent.
    let calm = ramp(860.0, 620.0, z);
    let high = y + 60.0 * fbm(x / 90.0, z / 90.0, 2, 137);
    let tree = if high > 105.0 {
        Kind::Pine
    } else {
        Kind::Beech
    };
    // Up to the tree line they get smaller and fewer.
    let line = ramp(275.0, 150.0, high);
    let grown = (0.6 + 0.7 * size) * mix(0.45, 1.0, line) * mix(0.55, 1.0, calm);
    let stone = 0.35 + 1.7 * size * size * size;
    let (kind, chance, scale) = match cover {
        Cover::Forest => {
            // Young ones and light at the edge of a wood.
            let edge = [(9.0, 0.0), (-9.0, 0.0), (0.0, 9.0), (0.0, -9.0)]
                .iter()
                .any(|(a, b)| land.cover(x + a, z + b) != Cover::Forest);
            let scale = if edge { 0.62 * grown } else { grown };
            (tree, 0.95 * grove(x, z) * calm.max(0.2), scale)
        }
        Cover::Meadow | Cover::Marsh => {
            // Lone trees in the open, rows of them where water runs.
            let open = 0.012 + 0.3 * ramp(0.62, 0.8, damp);
            (tree, open * calm.max(0.25), grown)
        }
        Cover::Alp => (Kind::Pine, 0.07 * line * grove(x, z), 0.8 * grown),
        Cover::Rock if luck < 0.018 * line => (Kind::Pine, 1.0, 0.6 * grown),
        Cover::Burnt => (Kind::Bare, 0.04, grown),
        Cover::Frost => (Kind::Bare, 0.035, grown),
        Cover::Scree => (Kind::Boulder, 0.1, stone),
        Cover::RedRock | Cover::Rock => (Kind::Boulder, 0.03, stone),
        Cover::Snow | Cover::Sand => (Kind::Boulder, 0.02, stone),
        Cover::Chalk | Cover::Path | Cover::Shingle => return None,
    };
    (luck < chance).then(|| Plant {
        kind,
        pos: Vec3::new(x, y - 0.1, z),
        yaw: hash(i, j, 4) * core::f32::consts::TAU,
        scale,
    })
}

/// Fruit trees in rows; those of the Burn are long dead.
fn orchards(land: &Land, mut add: impl FnMut(Plant)) {
    for (n, o) in map::ORCHARDS.iter().enumerate() {
        let (sin, cos) = sin_cos(o.turn);
        let (rows, trees) = ((o.half.x / ROW) as i32, (o.half.y / TREE) as i32);
        for i in -rows..=rows {
            for j in -trees..=trees {
                let luck = hash(i, j, 181 + n as u32);
                // Gaps where one has died.
                if luck < 0.12 {
                    continue;
                }
                let near = Vec2::new(
                    i as f32 * ROW + 0.5 * hash(i, j, 191),
                    j as f32 * TREE + 0.7 * hash(i, j, 193),
                );
                let x = o.at.x + cos * near.x + sin * near.y;
                let z = o.at.y - sin * near.x + cos * near.y;
                let fits = if o.dead {
                    matches!(land.cover(x, z), Cover::Burnt | Cover::Meadow)
                } else {
                    matches!(land.cover(x, z), Cover::Meadow | Cover::Forest)
                };
                if fits && land.normal(x, z).y > 0.85 {
                    add(Plant {
                        kind: if o.dead { Kind::Bare } else { Kind::Orchard },
                        pos: Vec3::new(x, land.height(x, z) - 0.1, z),
                        yaw: luck * 60.0,
                        scale: if o.dead { 0.5 } else { 0.8 } + 0.35 * luck,
                    });
                }
            }
        }
    }
}
/// Metres between the rows, and between the trees of a row.
const ROW: f32 = 7.5;
const TREE: f32 = 5.6;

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
        let mut add = |plant: Plant, wild: bool| {
            let p = Vec2::new(plant.pos.x, plant.pos.z);
            let Some(square) = square(p.x, p.y) else {
                return;
            };
            let kept = map::PLACES
                .iter()
                .any(|place| Vec2::new(place.x, place.z).distance(p) < place.flat)
                // Felled, so that the light can come and go.
                || map::HELIOGRAPHS
                    .iter()
                    .any(|(x, z)| Vec2::new(*x, *z).distance(p) < 30.0)
                || wild
                    && map::ORCHARDS.iter().any(|o| {
                        let away = Vec2::from_angle(o.turn).rotate(p - o.at).abs();
                        away.cmplt(o.half + 5.0).all()
                    });
            let blocked = built[square].iter().any(|n| {
                let s = &solids[*n];
                let d = (s.center - plant.pos).abs();
                d.x.max(d.z) < s.half.max_element() + 2.0
            });
            if !kept && !blocked && land.water(p.x, p.y).is_none() {
                found.push((square, plant));
            }
        };
        for j in 0..side {
            for i in 0..side {
                if let Some(plant) = sow(land, i, j) {
                    add(plant, true);
                }
            }
        }
        orchards(land, |plant| add(plant, false));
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

    /// Whether a crown stands between p and the sun, at most `far` metres away: on a ridge in low light
    /// that is a long way, as in the picture.
    pub fn shade(&self, land: &Land, p: Vec3, sun: Vec3, far: f32) -> bool {
        const STEP: f32 = 12.0;
        /// No crown reaches higher over the ground.
        const TALLEST: f32 = 26.0;
        let flat = Vec2::new(sun.x, sun.z).length().max(0.01);
        let mut t = 0.0;
        while t < far {
            let at = p + sun * t;
            let over = at.y - land.height(at.x, at.z) - TALLEST;
            let hidden = over < 0.0
                && self.near(at, 8.0).any(|plant| {
                    let (_, crown, height) = size(plant.kind);
                    let middle = plant.pos + Vec3::Y * height * plant.scale - p;
                    let along = middle.dot(sun);
                    let radius = crown * plant.scale;
                    crown > 0.0
                        && along > radius
                        && (middle - sun * along).length_squared() < radius * radius
                });
            if hidden {
                return true;
            }
            t += (STEP / flat).max(over * 0.5);
        }
        false
    }
}
