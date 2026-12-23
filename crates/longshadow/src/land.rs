//! The ground: a grid of heights and what covers it. The picture uses the same numbers.

use crate::{
    map,
    maths::{fbm, floor, mix, ramp, ridges},
};
use alloc::{vec, vec::Vec};
use netplay::glam::{Vec2, Vec3};

/// Samples per side; x grows with the index, then z.
pub const SIDE: usize = 1025;
/// Metres between samples.
pub const SPACING: f32 = 2.0;
/// The first sample's x and z.
pub const MIN: f32 = -1024.0;
/// Steeper ground cannot be walked on, only climbed: cosine of 46 degrees.
pub const WALKABLE: f32 = 0.695;

/// What the ground is made of (`Cover` in packages/longshadow-wasm).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Cover {
    Meadow,
    Forest,
    Rock,
    Sand,
    Burnt,
    Frost,
    Path,
    Snow,
}

pub struct Land {
    pub heights: Vec<f32>,
    pub cover: Vec<Cover>,
}

/// The height before anything has worn or been built.
fn shape(x: f32, z: f32) -> f32 {
    let p = Vec2::new(x, z);
    // Warped, so that no border is a straight line.
    let wx = x + 60.0 * fbm(x / 240.0, z / 240.0, 3, 11);
    let wz = z + 60.0 * fbm(x / 240.0, z / 240.0, 3, 23);
    let mut h = mix(34.0, 88.0, ramp(520.0, -420.0, wz)) + 26.0 * fbm(x / 230.0, z / 230.0, 5, 1);
    // The hill of the Needle.
    h += 34.0 * ramp(330.0, 40.0, p.length());
    // The Stair: mountains with ledges.
    let stair = ramp(-360.0, -780.0, wz);
    let peaks = 60.0 + 330.0 * ridges(x / 380.0, z / 380.0, 6, 31);
    h += stair * mix(peaks, terrace(peaks, 34.0), 0.6);
    // The slope that hangs over Sallow.
    h += 74.0 * ramp(210.0, 60.0, p.distance(Vec2::new(500.0, -330.0)));
    // The Burn: red terraces with canyons between.
    let burn = ramp(
        360.0,
        240.0,
        Vec2::new(wx, wz).distance(Vec2::new(640.0, 390.0)),
    );
    let mesa = 26.0 + 120.0 * ramp(0.25, 0.75, 0.5 + fbm(x / 120.0, z / 120.0, 4, 47));
    h = mix(h, terrace(mesa, 15.0), burn);
    // Mountains close the valley in the east and west.
    let rim = ramp(800.0, 1010.0, x.abs()) * ramp(880.0, 700.0, z);
    // Low in the west, or the held sun would never reach the lake and Haverley.
    let tall = mix(
        40.0,
        240.0,
        ramp(-200.0, 200.0, x).max(ramp(-100.0, -500.0, z)),
    );
    h += rim * tall * (0.3 + 0.7 * ridges(x / 300.0, z / 300.0, 5, 61));
    // Chalk cliffs down to the sea, with a beach in the west.
    let coast = map::COAST + 46.0 * fbm(x / 150.0, 0.0, 4, 71);
    let steep = mix(150.0, 22.0, ramp(-260.0, 0.0, x));
    let sea = ramp(coast - steep * 0.5, coast + steep * 0.5, z);
    mix(h, -9.0 - 0.05 * (z - coast).max(0.0), sea)
}

/// Pulls heights towards steps of `size`.
fn terrace(h: f32, size: f32) -> f32 {
    let step = floor(h / size);
    size * (step + ramp(0.55, 0.95, h / size - step))
}

impl Land {
    pub fn new() -> Self {
        let mut land = Self {
            heights: vec![0.0; SIDE * SIDE],
            cover: vec![Cover::Meadow; SIDE * SIDE],
        };
        for j in 0..SIDE {
            for i in 0..SIDE {
                let (x, z) = (MIN + i as f32 * SPACING, MIN + j as f32 * SPACING);
                land.heights[j * SIDE + i] = shape(x, z);
            }
        }
        land.place_places();
        land.dig_river();
        land.dig_lake();
        land.lay_roads();
        // Small bumps last, so that nothing is ever perfectly level.
        for j in 0..SIDE {
            for i in 0..SIDE {
                let (x, z) = (MIN + i as f32 * SPACING, MIN + j as f32 * SPACING);
                land.heights[j * SIDE + i] += 0.5 * fbm(x / 13.0, z / 13.0, 3, 83);
            }
        }
        land.choose_cover();
        land
    }

    /// Visits the samples within `reach` of p with their distance to it.
    fn around(&mut self, p: Vec2, reach: f32, mut visit: impl FnMut(&mut f32, &mut Cover, Vec2)) {
        let index = |v: f32| ((v - MIN) / SPACING).clamp(0.0, (SIDE - 1) as f32) as usize;
        for j in index(p.y - reach)..=index(p.y + reach) {
            for i in index(p.x - reach)..=index(p.x + reach) {
                let at = Vec2::new(MIN + i as f32 * SPACING, MIN + j as f32 * SPACING);
                let k = j * SIDE + i;
                visit(&mut self.heights[k], &mut self.cover[k], at);
            }
        }
    }

    fn place_places(&mut self) {
        for p in map::PLACES {
            let at = Vec2::new(p.x, p.z);
            self.around(at, p.flat * 2.5, |h, _, q| {
                *h = mix(p.y, *h, ramp(p.flat, p.flat * 2.4, q.distance(at)));
            });
        }
    }

    /// A bed that only ever falls. Its water is not there yet.
    fn dig_river(&mut self) {
        // The whole bed first: digging changes the heights it is measured from.
        let mut bed = f32::MAX;
        let mut way: Vec<(Vec2, f32)> = Vec::new();
        for pair in map::RIVER.windows(2) {
            let steps = (pair[0].distance(pair[1]) / 4.0) as u32;
            for s in 0..steps {
                let at = pair[0].lerp(pair[1], s as f32 / steps as f32);
                let wild = 26.0 * fbm(at.x / 70.0, at.y / 70.0, 3, 97);
                let at = at + Vec2::new(wild, -wild);
                bed = bed.min(self.height(at.x, at.y) - 3.0);
                way.push((at, bed));
            }
        }
        for (at, bed) in way {
            self.around(at, 90.0, |h, _, q| {
                let d = q.distance(at);
                let bank = bed + 0.45 * (d - 6.0).max(0.0);
                *h = mix(h.min(bank), *h, ramp(50.0, 90.0, d));
            });
        }
    }

    fn dig_lake(&mut self) {
        let reach = map::LAKE_SIZE.x * 1.5;
        self.around(map::LAKE, reach, |h, _, q| {
            let wild = 0.12 * fbm(q.x / 60.0, q.y / 60.0, 4, 101);
            let d = ((q - map::LAKE) / map::LAKE_SIZE).length() + wild;
            // Level with the water at 1, down to 12 m in the middle, out over a flat shore.
            let bowl = map::LAKE_LEVEL
                + if d < 1.0 {
                    12.0 * (d * d - 1.0)
                } else {
                    9.0 * (d - 1.0)
                };
            *h = mix(bowl, h.max(bowl), ramp(1.05, 1.5, d));
        });
    }

    fn lay_roads(&mut self) {
        for (from, to) in map::ROADS {
            let (a, b) = (map::PLACES[from], map::PLACES[to]);
            let (a, b) = (Vec2::new(a.x, a.z), Vec2::new(b.x, b.z));
            let across = (b - a).perp() / a.distance(b);
            let steps = (a.distance(b) / 3.0) as u32;
            for s in 0..=steps {
                let t = s as f32 / steps as f32;
                // Bends that fade out at both ends.
                let bend = 90.0
                    * fbm(t * 4.0, (from * 9 + to) as f32, 3, 103)
                    * (4.0 * t * (1.0 - t)).min(1.0);
                let at = a.lerp(b, t) + across * bend;
                let level = self.height(at.x, at.y);
                self.around(at, 7.0, |h, cover, q| {
                    let d = q.distance(at);
                    *h = mix(level, *h, ramp(1.0, 7.0, d));
                    if d < 2.2 && level > map::SEA_LEVEL + 0.5 {
                        *cover = Cover::Path;
                    }
                });
            }
        }
    }

    fn choose_cover(&mut self) {
        for j in 0..SIDE {
            for i in 0..SIDE {
                let k = j * SIDE + i;
                if self.cover[k] == Cover::Path {
                    continue;
                }
                let (x, z) = (MIN + i as f32 * SPACING, MIN + j as f32 * SPACING);
                let h = self.heights[k];
                let up = self.normal(x, z).y;
                let wild = fbm(x / 45.0, z / 45.0, 3, 107);
                let p = Vec2::new(x, z);
                // The Needle's shadow at the held hour, wider with distance: the cold has spread.
                let (off, _) = map::along(p, Vec2::ZERO, Vec2::new(620.0, -166.0));
                let wood = p.distance(Vec2::new(-560.0, -480.0)) + 130.0 * wild;
                self.cover[k] = if h < map::SEA_LEVEL + 2.5
                    || (h < map::LAKE_LEVEL + 0.8 && x < -380.0 && z < 330.0)
                {
                    Cover::Sand
                } else if up < 0.74 {
                    Cover::Rock
                } else if x > 60.0 && off + 14.0 * wild < 30.0 + 0.05 * x {
                    Cover::Frost
                } else if h > 262.0 + 40.0 * wild {
                    Cover::Snow
                } else if p.distance(Vec2::new(640.0, 390.0)) + 70.0 * wild < 300.0 {
                    Cover::Burnt
                } else if wood < 300.0 || wild - 0.5 * ramp(150.0, 500.0, z) > 0.12 {
                    Cover::Forest
                } else {
                    Cover::Meadow
                };
            }
        }
    }

    fn cell(x: f32, z: f32) -> (usize, f32, f32) {
        let last = (SIDE - 2) as f32;
        let (u, v) = ((x - MIN) / SPACING, (z - MIN) / SPACING);
        let (i, j) = (floor(u).clamp(0.0, last), floor(v).clamp(0.0, last));
        let k = j as usize * SIDE + i as usize;
        (k, (u - i).clamp(0.0, 1.0), (v - j).clamp(0.0, 1.0))
    }

    /// Exactly the drawn surface: two triangles per cell, split from the first corner (least x and z) to the last.
    pub fn height(&self, x: f32, z: f32) -> f32 {
        let (k, u, v) = Self::cell(x, z);
        let h = &self.heights;
        let (a, d) = (h[k], h[k + SIDE + 1]);
        if u > v {
            let b = h[k + 1];
            a + (b - a) * u + (d - b) * v
        } else {
            let c = h[k + SIDE];
            a + (c - a) * v + (d - c) * u
        }
    }

    /// Smoothed over a few metres, so that feet and speed do not jump between triangles.
    pub fn normal(&self, x: f32, z: f32) -> Vec3 {
        let e = SPACING;
        let dx = self.height(x + e, z) - self.height(x - e, z);
        let dz = self.height(x, z + e) - self.height(x, z - e);
        Vec3::new(-dx, 2.0 * e, -dz).normalize()
    }

    pub fn cover(&self, x: f32, z: f32) -> Cover {
        let (k, u, v) = Self::cell(x, z);
        self.cover[k + usize::from(u > 0.5) + SIDE * usize::from(v > 0.5)]
    }

    /// The water's surface over this point, when it is under water.
    pub fn water(&self, x: f32, z: f32) -> Option<f32> {
        let d = (Vec2::new(x, z) - map::LAKE) / map::LAKE_SIZE;
        let level = if d.length() < 1.25 {
            map::LAKE_LEVEL
        } else if z > 600.0 {
            map::SEA_LEVEL
        } else {
            return None;
        };
        (self.height(x, z) < level).then_some(level)
    }

    /// Distance along the unit vector `dir` to the ground, None beyond `max`. Steps grow with the height above it.
    pub fn ray(&self, from: Vec3, dir: Vec3, max: f32) -> Option<f32> {
        let mut t = 0.0;
        let mut before = 0.0;
        while t < max {
            let p = from + dir * t;
            let gap = p.y - self.height(p.x, p.z);
            if gap < 0.0 {
                // Between `before` and `t`.
                let (mut lo, mut hi) = (before, t);
                for _ in 0..8 {
                    let mid = 0.5 * (lo + hi);
                    let q = from + dir * mid;
                    if q.y < self.height(q.x, q.z) {
                        hi = mid;
                    } else {
                        lo = mid;
                    }
                }
                return Some(hi);
            }
            before = t;
            t += (gap * 0.5).clamp(0.25, 12.0);
        }
        None
    }
}

impl Default for Land {
    fn default() -> Self {
        Self::new()
    }
}
