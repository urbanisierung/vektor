//! The ground: a grid of heights and what covers it. The picture uses the same numbers.

pub mod erode;
pub mod line;
pub mod shape;
pub mod ways;

use crate::{
    map,
    maths::{fbm, floor, mix, ramp, rough_log2, rough_sqrt},
};
use alloc::{vec, vec::Vec};
use erode::Grid;
use line::{Bank, Nearest};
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
    Chalk,
    /// Rounded stones at streams and on beaches.
    Shingle,
    /// Loose stones under walls of rock.
    Scree,
    RedRock,
    /// Short dry turf high up.
    Alp,
    /// Wet ground with reeds.
    Marsh,
}

pub struct Land {
    pub heights: Vec<f32>,
    pub cover: Vec<Cover>,
    /// The streams, point after point.
    pub banks: Vec<Bank>,
    /// Per sample the nearest of `banks` when it is wet there, else `line::NONE`.
    pub stream: Vec<u16>,
    /// How much water comes together, 0..1 for a dry crest to a river, on every other sample.
    pub damp: Vec<f32>,
    /// The paths, as points `ways::STEP` apart.
    pub ways: Vec<Vec<Vec2>>,
}

/// Rock lies in beds: ledges with walls between them. `h` in metres, `thick` of a bed.
fn beds(h: f32, thick: f32) -> f32 {
    let bed = floor(h / thick);
    let t = h / thick - bed;
    // A ledge that rises a little, then a wall.
    thick * (bed + 0.16 * ramp(0.0, 0.55, t) + 0.84 * ramp(0.42, 1.0, t))
}

/// Exactly the drawn surface: two triangles per cell, split from the first corner (least x and z) to the last.
fn height(h: &[f32], x: f32, z: f32) -> f32 {
    let (k, u, v) = Land::cell(x, z);
    let (a, d) = (h[k], h[k + SIDE + 1]);
    if u > v {
        let b = h[k + 1];
        a + (b - a) * u + (d - b) * v
    } else {
        let c = h[k + SIDE];
        a + (c - a) * v + (d - c) * u
    }
}

fn position(k: usize) -> Vec2 {
    Vec2::new(
        MIN + (k % SIDE) as f32 * SPACING,
        MIN + (k / SIDE) as f32 * SPACING,
    )
}

impl Land {
    pub fn new() -> Self {
        let banks = shape::streams();
        let mut land = Self {
            heights: vec![0.0; SIDE * SIDE],
            cover: vec![Cover::Meadow; SIDE * SIDE],
            stream: Vec::new(),
            banks,
            damp: Vec::new(),
            ways: Vec::new(),
        };
        let rain = shape::eroded(&land.banks);
        land.refine(&rain);
        land.level_places();
        land.open_the_burn();
        land.dig_lakes();
        land.dig_streams();
        land.ways = ways::find(&land.heights, &|p| {
            land.water(p.x, p.y)
                .map_or(0.0, |w| w - land.height(p.x, p.y))
        });
        let wet = land.stream.clone();
        land.calm();
        let path = ways::cut(&mut land.heights, &land.ways, &|k| wet[k] != line::NONE);
        land.dig_pits();
        land.damp = rain
            .area
            .iter()
            .map(|a| (rough_log2(*a) - 4.0) / 16.0)
            .collect();
        land.choose_cover(&path);
        land
    }

    /// From the 4 m between the samples of the rain to 2 m: beds of rock, gullies, bumps.
    fn refine(&mut self, rain: &Grid) {
        let n = rain.n;
        let slopes: Vec<f32> = (0..n * n)
            .map(|k| {
                let (i, j) = (k % n, k / n);
                let (left, right) = (i.max(1) - 1, (i + 1).min(n - 1));
                let (up, down) = (j.max(1) - 1, (j + 1).min(n - 1));
                let dx = rain.h[j * n + right] - rain.h[j * n + left];
                let dz = rain.h[down * n + i] - rain.h[up * n + i];
                rough_sqrt(dx * dx + dz * dz) / (2.0 * rain.cell)
            })
            .collect();
        for k in 0..self.heights.len() {
            let p = position(k);
            let (u, v) = ((k % SIDE) as f32 * 0.5, (k / SIDE) as f32 * 0.5);
            let slope = Grid::linear(&slopes, rain.n, u, v);
            let mut h = Grid::sample(&rain.h, rain.n, u, v);
            let red = shape::burn(p.x, p.y);
            let rock = ramp(0.45, 0.8, slope).max(red * ramp(0.2, 0.45, slope));
            let steps = shape::stair(p.x, p.y) * ramp(0.12, 0.25, slope);
            let rock = rock.max(steps);
            if rock > 0.0 {
                let wild = fbm(p.x / 34.0, p.y / 34.0, 4, 113);
                h += rock * 5.0 * wild;
                // The beds dip to the east and bend.
                let dip = 0.09 * (p.x + p.y) + 34.0 * fbm(p.x / 210.0, p.y / 210.0, 3, 127);
                // Some beds are thick, some thin.
                let dip = dip + 7.0 * fbm((h + dip) / 31.0, 0.5, 2, 157);
                let big = beds(h + dip, mix(18.0, 13.0, red)) - dip;
                // Not every wall is layered.
                let layered = ramp(-0.15, 0.3, fbm(p.x / 60.0, p.y / 60.0, 3, 149))
                    .max(red)
                    .max(steps);
                h = mix(h, big, rock * mix(0.3, 0.95, layered));
            }
            let bump = 0.5 + 1.2 * rock;
            self.heights[k] = h + bump * fbm(p.x / 11.0, p.y / 11.0, 2, 83);
        }
    }

    /// Takes off what sticks out of its surroundings by a single sample.
    fn calm(&mut self) {
        let h = &mut self.heights;
        for k in SIDE + 1..h.len() - SIDE - 1 {
            let (mut low, mut high) = (f32::MAX, f32::MIN);
            for d in [1, SIDE - 1, SIDE, SIDE + 1] {
                low = low.min(h[k - d]).min(h[k + d]);
                high = high.max(h[k - d]).max(h[k + d]);
            }
            h[k] = h[k].clamp(low - 1.0, high + 1.5);
        }
    }

    fn level_places(&mut self) {
        for p in map::PLACES {
            let at = Vec2::new(p.x, p.z);
            self.around(at, p.flat * 1.9, |h, q| {
                let level = p.y + 0.35 * fbm(q.x / 17.0, q.y / 17.0, 3, 89);
                *h = mix(level, *h, ramp(p.flat, p.flat * 1.8, q.distance(at)));
            });
        }
    }

    /// Visits the samples within `reach` of p.
    fn around(&mut self, p: Vec2, reach: f32, mut visit: impl FnMut(&mut f32, Vec2)) {
        let index = |v: f32| ((v - MIN) / SPACING).clamp(0.0, (SIDE - 1) as f32) as usize;
        for j in index(p.y - reach)..=index(p.y + reach) {
            for i in index(p.x - reach)..=index(p.x + reach) {
                let k = j * SIDE + i;
                visit(&mut self.heights[k], position(k));
            }
        }
    }

    /// The held hour's sun has shone into the hollow for 23 years: its western wall came down in terraces.
    fn open_the_burn(&mut self) {
        let p = map::PLACES[6];
        let at = Vec2::new(p.x, p.z);
        // Towards the sun, and across.
        let (sin, cos) = crate::maths::sin_cos(255f32.to_radians());
        let way = Vec2::new(sin, -cos);
        self.around(at, 190.0, |h, q| {
            let (far, side) = ((q - at).dot(way), (q - at).perp_dot(way).abs());
            if far < 20.0 {
                return;
            }
            let wild = fbm(q.x / 26.0, q.y / 26.0, 3, 163);
            let slope = p.y + 0.24 * (far - 20.0) + 5.0 * wild;
            let step = beds(slope, 4.2);
            let open = 1.0 - ramp(26.0, 48.0, side + 10.0 * wild);
            let open = open * (1.0 - ramp(150.0, 190.0, far));
            *h = mix(*h, h.min(step), open);
        });
    }

    fn dig_pits(&mut self) {
        for pit in &map::PITS {
            let at = Vec2::new(pit.x, pit.z);
            self.around(at, pit.reach + 8.0, |h, q| {
                let d = q.distance(at);
                if d < pit.reach {
                    *h = pit.y;
                } else {
                    *h = mix(pit.top, *h, ramp(pit.reach + 3.0, pit.reach + 8.0, d));
                }
            });
        }
    }

    fn dig_lakes(&mut self) {
        for (middle, size, level, deep, shore) in [
            (map::LAKE, map::LAKE_SIZE, map::LAKE_LEVEL, 12.0, 9.0),
            (map::TARN, map::TARN_SIZE, map::TARN_LEVEL, 9.0, 7.0),
        ] {
            self.around(middle, size.x * 1.5, |h, q| {
                let d = shape::lake(q, middle, size);
                // Level with the water at 1, deep in the middle, out over a flat shore.
                let slope = if d < 1.0 { deep * (d + 1.0) } else { shore };
                let bowl = level + slope * (d - 1.0);
                *h = mix(bowl, *h, ramp(1.03, 1.45, d));
            });
        }
    }

    fn dig_streams(&mut self) {
        let near = Nearest::new(self.banks.iter().map(|b| b.at), 44.0);
        self.stream = vec![line::NONE; SIDE * SIDE];
        for k in 0..self.heights.len() {
            if near.index[k] == line::NONE {
                continue;
            }
            let (b, d, p) = (
                self.banks[usize::from(near.index[k])],
                near.distance[k],
                position(k),
            );
            let still = shape::lake(p, map::LAKE, map::LAKE_SIZE) < 1.0
                || shape::lake(p, map::TARN, map::TARN_SIZE) < 1.0;
            if still {
                continue;
            }
            let out = d - b.half;
            let h = &mut self.heights[k];
            if out < 0.0 {
                let t = d / b.half;
                *h = b.level - 0.1 - b.depth * (1.0 - t * t);
            } else {
                // Banks: never lower than the water, and gentle near it.
                let wild = 0.5 + fbm(p.x / 50.0, p.y / 50.0, 2, 139);
                let high = b.level + 0.3 + mix(0.45, 1.1, wild) * out + 0.02 * out * out;
                *h = h.min(high);
                if out < 7.0 && b.level > 0.5 {
                    *h = h.max(b.level + 0.25 - 0.3 * ramp(4.0, 7.0, out));
                }
            }
            if b.wet && out < 3.0 {
                self.stream[k] = near.index[k];
            }
        }
    }

    fn choose_cover(&mut self, path: &[f32]) {
        for (k, &way) in path.iter().enumerate() {
            let Vec2 { x, y: z } = position(k);
            let h = self.heights[k];
            // The y of the normal.
            let at = |k: usize| self.heights[k.min(SIDE * SIDE - 1)];
            let dx = at(k + 1) - at(k.max(1) - 1);
            let dz = at(k + SIDE) - at(k.max(SIDE) - SIDE);
            let up = 2.0 * SPACING / rough_sqrt(4.0 * SPACING * SPACING + dx * dx + dz * dz);
            let wild = fbm(x / 45.0, z / 45.0, 3, 107);
            let p = Vec2::new(x, z);
            let damp = self.damp(x, z);
            let (off, _) = map::along(p, Vec2::ZERO, map::SHADOW_END);
            let wood = p.distance(Vec2::new(-560.0, -480.0)) + 130.0 * wild;
            let red = shape::burn(x, z);
            let shore = z > 700.0 && z > shape::coast(x) - 90.0;
            let lake = shape::lake(p, map::LAKE, map::LAKE_SIZE);
            let tarn = shape::lake(p, map::TARN, map::TARN_SIZE);
            let stream = self.stream[k] != line::NONE;
            let high = h + 40.0 * wild;
            // The walls beside a fall are bare.
            self.cover[k] = if stream && up > 0.62 {
                Cover::Shingle
            } else if way < 1.5 && h > map::SEA_LEVEL + 0.4 {
                Cover::Path
            } else if shore && up < 0.78 && shape::chalk(x) > 0.3 {
                Cover::Chalk
            } else if shore && h < map::SEA_LEVEL + 3.5 + 3.0 * wild {
                if wild > 0.22 {
                    Cover::Shingle
                } else {
                    Cover::Sand
                }
            } else if lake < 1.07 {
                Cover::Sand
            } else if lake < 1.2 + 0.2 * wild {
                Cover::Marsh
            } else if tarn < 1.08 {
                Cover::Shingle
            } else if x > 5.0 && off + 14.0 * wild < map::shadow_width(x) {
                if up < 0.7 { Cover::Rock } else { Cover::Frost }
            } else if shape::slide(x, z) > 0.4 + 0.5 * wild {
                if up < 0.62 { Cover::Rock } else { Cover::Scree }
            } else if red + 0.4 * wild > 0.5 {
                if up < 0.8 {
                    Cover::RedRock
                } else {
                    Cover::Burnt
                }
            } else if up < 0.7 && !(high > 285.0 && up > mix(0.62, 0.42, ramp(285.0, 350.0, high)))
            {
                Cover::Rock
            } else if high > 285.0 {
                Cover::Snow
            } else if up < 0.8 && high > 120.0 {
                Cover::Scree
            } else if wood < 300.0
                || (high < 190.0
                    && wild + 0.2 * ramp(0.31, 0.5, damp) - 0.5 * ramp(150.0, 500.0, z) > 0.14)
            {
                Cover::Forest
            } else if high > 135.0 || p.distance(Vec2::new(670.0, 390.0)) + 110.0 * wild < 385.0 {
                // High up, and where the heat of the Burn reaches.
                Cover::Alp
            } else {
                Cover::Meadow
            };
        }
    }

    fn cell(x: f32, z: f32) -> (usize, f32, f32) {
        let last = (SIDE - 2) as f32;
        let (u, v) = ((x - MIN) / SPACING, (z - MIN) / SPACING);
        let (i, j) = (floor(u).clamp(0.0, last), floor(v).clamp(0.0, last));
        let k = j as usize * SIDE + i as usize;
        (k, (u - i).clamp(0.0, 1.0), (v - j).clamp(0.0, 1.0))
    }

    /// Exactly the drawn surface.
    pub fn height(&self, x: f32, z: f32) -> f32 {
        height(&self.heights, x, z)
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

    /// The nearest point of the stream that is here, an index of `banks`.
    pub fn bank(&self, x: f32, z: f32) -> Option<usize> {
        let (k, u, v) = Self::cell(x, z);
        let near = self.stream[k + usize::from(u > 0.5) + SIDE * usize::from(v > 0.5)];
        (near != line::NONE).then_some(usize::from(near))
    }

    /// The water's surface over this point, when it is under water.
    pub fn water(&self, x: f32, z: f32) -> Option<f32> {
        let p = Vec2::new(x, z);
        let within = |middle: Vec2, size: Vec2| ((p - middle) / size).length() < 1.25;
        let level = if let Some(near) = self.bank(x, z) {
            self.banks[near].level
        } else if within(map::LAKE, map::LAKE_SIZE) {
            map::LAKE_LEVEL
        } else if within(map::TARN, map::TARN_SIZE) {
            map::TARN_LEVEL
        } else if z > 600.0 {
            map::SEA_LEVEL
        } else {
            return None;
        };
        (self.height(x, z) < level).then_some(level)
    }

    /// How much water comes together here, 0..1.
    pub fn damp(&self, x: f32, z: f32) -> f32 {
        let (u, v) = ((x - MIN) / SPACING * 0.5, (z - MIN) / SPACING * 0.5);
        Grid::linear(&self.damp, SIDE / 2 + 1, u, v)
    }

    /// The way a stream runs here, as a unit vector, or zero away from streams.
    pub fn flow(&self, x: f32, z: f32) -> Vec2 {
        let Some(i) = self.bank(x, z) else {
            return Vec2::ZERO;
        };
        let same = |i: usize| self.banks.get(i).filter(|b| !b.first);
        let (from, to) = match same(i + 1) {
            Some(next) => (self.banks[i].at, next.at),
            None if i > 0 => (self.banks[i - 1].at, self.banks[i].at),
            None => return Vec2::ZERO,
        };
        (to - from).normalize_or_zero()
    }

    /// How strongly warm air rises over this ground while the sun is on it, 0..1: the parasol lifts there.
    pub fn lifts(&self, x: f32, z: f32) -> f32 {
        match self.cover(x, z) {
            Cover::Burnt | Cover::RedRock => 1.0,
            Cover::Rock | Cover::Scree | Cover::Chalk => 0.8,
            Cover::Path | Cover::Sand | Cover::Shingle => 0.6,
            Cover::Alp => 0.4,
            Cover::Meadow => 0.15,
            Cover::Forest | Cover::Marsh | Cover::Frost | Cover::Snow => 0.0,
        }
    }

    /// Distance along the unit vector `dir` to the ground, None beyond `max`. Steps grow with the height above it.
    pub fn ray(&self, from: Vec3, dir: Vec3, max: f32) -> Option<f32> {
        march(from, dir, max, |x, z| self.height(x, z))
    }
}

/// `Land::ray` over any ground.
pub fn march(from: Vec3, dir: Vec3, max: f32, height: impl Fn(f32, f32) -> f32) -> Option<f32> {
    {
        let mut t = 0.0;
        let mut before = 0.0;
        loop {
            let p = from + dir * t;
            let gap = p.y - height(p.x, p.z);
            if gap < 0.0 {
                // Between `before` and `t`.
                let (mut lo, mut hi) = (before, t);
                for _ in 0..8 {
                    let mid = 0.5 * (lo + hi);
                    let q = from + dir * mid;
                    if q.y < height(q.x, q.z) {
                        hi = mid;
                    } else {
                        lo = mid;
                    }
                }
                return Some(hi);
            }
            if t >= max {
                return None;
            }
            before = t;
            t = (t + (gap * 0.5).clamp(0.25, 40.0)).min(max);
        }
    }
}

impl Default for Land {
    fn default() -> Self {
        Self::new()
    }
}
