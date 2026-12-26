//! Numbers that come out the same everywhere: libm for what is not exact, and one random generator.
use core::ops::{Add, Mul, Sub};
use serde::{Deserialize, Serialize};

pub use core::f32::consts::PI;
pub fn sin(v: f32) -> f32 {
    libm::sinf(v)
}
pub fn cos(v: f32) -> f32 {
    libm::cosf(v)
}
pub fn atan2(y: f32, x: f32) -> f32 {
    libm::atan2f(y, x)
}
pub fn sqrt(v: f32) -> f32 {
    libm::sqrtf(v)
}
pub fn smooth(low: f32, high: f32, v: f32) -> f32 {
    let t = ((v - low) / (high - low)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

/// A place or a way on the map.
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct V2 {
    pub x: f32,
    pub z: f32,
}
pub const fn v2(x: f32, z: f32) -> V2 {
    V2 { x, z }
}
impl Add for V2 {
    type Output = Self;
    fn add(self, o: Self) -> Self {
        v2(self.x + o.x, self.z + o.z)
    }
}
impl Sub for V2 {
    type Output = Self;
    fn sub(self, o: Self) -> Self {
        v2(self.x - o.x, self.z - o.z)
    }
}
impl Mul<f32> for V2 {
    type Output = Self;
    fn mul(self, k: f32) -> Self {
        v2(self.x * k, self.z * k)
    }
}
impl V2 {
    pub fn dot(self, o: Self) -> f32 {
        self.x * o.x + self.z * o.z
    }
    /// Above 0 when `o` lies to the right of this way.
    pub fn cross(self, o: Self) -> f32 {
        self.x * o.z - self.z * o.x
    }
    pub fn length(self) -> f32 {
        sqrt(self.dot(self))
    }
    pub fn unit(self) -> Self {
        self * (1.0 / self.length().max(1e-6))
    }
    /// The way to the right of this one.
    pub fn right(self) -> Self {
        v2(-self.z, self.x)
    }
    pub fn lerp(self, o: Self, t: f32) -> Self {
        self + (o - self) * t
    }
}

/// xorshift: small, and saved with the city.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Rng(u32);
impl Rng {
    pub fn new(seed: u32) -> Self {
        Self(seed.wrapping_mul(0x9e37_79b1) | 1)
    }
    pub fn draw(&mut self) -> u32 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 17;
        self.0 ^= self.0 << 5;
        self.0
    }
    /// 0 up to `n`, without it.
    pub fn below(&mut self, n: usize) -> usize {
        ((u64::from(self.draw()) * n as u64) >> 32) as usize
    }
    /// 0..1.
    pub fn share(&mut self) -> f32 {
        (self.draw() >> 8) as f32 / 16_777_216.0
    }
}

fn hash(x: i32, z: i32, seed: u32) -> f32 {
    let mut h = (x as u32).wrapping_mul(0x27d4_eb2d) ^ (z as u32).wrapping_mul(0x1656_67b1) ^ seed;
    h = (h ^ (h >> 15)).wrapping_mul(0x85eb_ca6b);
    h = (h ^ (h >> 13)).wrapping_mul(0xc2b2_ae35);
    ((h ^ (h >> 16)) >> 8) as f32 / 16_777_216.0
}
/// Smooth noise, 0..1, with features of about one unit.
pub fn noise(x: f32, z: f32, seed: u32) -> f32 {
    // As `floor`, without a call.
    let floor = |v: f32| v as i32 - i32::from(v < 0.0);
    let (i, j) = (floor(x), floor(z));
    let ease = |t: f32| t * t * (3.0 - 2.0 * t);
    let (u, v) = (ease(x - i as f32), ease(z - j as f32));
    let a = hash(i, j, seed) * (1.0 - u) + hash(i + 1, j, seed) * u;
    let b = hash(i, j + 1, seed) * (1.0 - u) + hash(i + 1, j + 1, seed) * u;
    a * (1.0 - v) + b * v
}
/// `noise` for all places of a grid, row by row: many times faster than asking for each.
pub struct Weave {
    size: f32,
    seed: u32,
    /// Per column of the grid: which of `line` lies before it, and how far on it is, eased.
    at: Vec<(u32, f32)>,
    first: i32,
    /// The noise in this row wherever it is not smoothed along x.
    line: Vec<f32>,
}
impl Weave {
    /// Columns lie at `from + i * step`.
    pub fn new(size: f32, seed: u32, from: f32, step: f32, columns: usize) -> Self {
        let first = libm::floorf(from / size) as i32;
        let at: Vec<(u32, f32)> = (0..columns)
            .map(|i| {
                let x = (from + i as f32 * step) / size;
                let k = libm::floorf(x);
                (((k as i32) - first) as u32, ease(x - k))
            })
            .collect();
        let long = at.last().map_or(0, |a| a.0 as usize) + 2;
        Self {
            size,
            seed,
            at,
            first,
            line: vec![0.0; long],
        }
    }
    pub fn row(&mut self, z: f32) {
        let z = z / self.size;
        let j = libm::floorf(z);
        let v = ease(z - j);
        for (k, out) in self.line.iter_mut().enumerate() {
            let of = |j: i32| hash(self.first + k as i32, j, self.seed);
            *out = of(j as i32) * (1.0 - v) + of(j as i32 + 1) * v;
        }
    }
    #[inline]
    pub fn at(&self, i: usize) -> f32 {
        let (k, u) = self.at[i];
        let k = k as usize;
        self.line[k] * (1.0 - u) + self.line[k + 1] * u
    }
}
fn ease(t: f32) -> f32 {
    t * t * (3.0 - 2.0 * t)
}
/// Several sizes of noise at once, 0..1.
pub fn rough(x: f32, z: f32, seed: u32) -> f32 {
    let mut sum = 0.0;
    let mut part = 0.5;
    let (mut x, mut z) = (x, z);
    for k in 0..5 {
        sum += part * noise(x, z, seed + k);
        part *= 0.5;
        (x, z) = (1.6 * x + 1.2 * z, 1.6 * z - 1.2 * x);
    }
    sum / 0.96875
}
