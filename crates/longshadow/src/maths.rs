//! Maths without std, the same bits everywhere.

use netplay::glam::{Vec2, Vec3};

pub fn sin_cos(a: f32) -> (f32, f32) {
    let v = Vec2::from_angle(a);
    (v.y, v.x)
}

pub fn sqrt(v: f32) -> f32 {
    libm::sqrtf(v)
}

/// For numbers that fit into an i32. Much faster than libm's in the browser.
pub fn floor(v: f32) -> f32 {
    let whole = v as i32 as f32;
    if whole > v { whole - 1.0 } else { whole }
}

/// Straight lines between the powers of two.
pub fn rough_log2(v: f32) -> f32 {
    v.to_bits() as f32 / 8_388_608.0 - 127.0
}

/// Within a tenth of a percent, and several times as fast as `sqrt`.
pub fn rough_sqrt(v: f32) -> f32 {
    let y = f32::from_bits(0x1fbd_1df5 + (v.to_bits() >> 1));
    0.5 * (y + v / y)
}

/// 0 at `a`, 1 at `b`, either way round.
pub fn ramp(a: f32, b: f32, v: f32) -> f32 {
    let t = ((v - a) / (b - a)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

pub fn mix(a: f32, b: f32, t: f32) -> f32 {
    a + (b - a) * t
}

/// 0..1 for a grid point.
pub fn hash(x: i32, z: i32, salt: u32) -> f32 {
    let mut h = (x as u32).wrapping_mul(0x9e37_79b1) ^ (z as u32).wrapping_mul(0x85eb_ca77) ^ salt;
    h = (h ^ (h >> 15)).wrapping_mul(0x2c1b_3c6d);
    h = (h ^ (h >> 12)).wrapping_mul(0x297a_2d39);
    (h ^ (h >> 15)) as f32 / 4_294_967_300.0
}

/// Smooth value noise, -1..1, one feature per unit.
pub fn noise(x: f32, z: f32, salt: u32) -> f32 {
    let (fx, fz) = (floor(x), floor(z));
    let (ix, iz) = (fx as i32, fz as i32);
    let ease = |t: f32| t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
    let (u, v) = (ease(x - fx), ease(z - fz));
    let top = mix(hash(ix, iz, salt), hash(ix + 1, iz, salt), u);
    let low = mix(hash(ix, iz + 1, salt), hash(ix + 1, iz + 1, salt), u);
    mix(top, low, v) * 2.0 - 1.0
}

/// Sum of octaves, each turned so that they do not line up. About -1..1.
pub fn fbm(mut x: f32, mut z: f32, octaves: u32, salt: u32) -> f32 {
    let (mut sum, mut amount) = (0.0, 0.5);
    for o in 0..octaves {
        sum += amount * noise(x, z, salt + o);
        (x, z) = (1.6 * x + 1.2 * z + 7.3, 1.6 * z - 1.2 * x + 3.1);
        amount *= 0.5;
    }
    sum
}

/// Sharp crests, 0..1.
pub fn ridges(mut x: f32, mut z: f32, octaves: u32, salt: u32) -> f32 {
    let (mut sum, mut amount, mut before) = (0.0, 0.5, 1.0);
    for o in 0..octaves {
        let n = 1.0 - noise(x, z, salt + o).abs();
        let n = n * n * before;
        sum += amount * n;
        before = n;
        (x, z) = (1.6 * x + 1.2 * z + 5.7, 1.6 * z - 1.2 * x + 1.9);
        amount *= 0.5;
    }
    sum
}

pub fn toward(from: Vec3, to: Vec3, step: f32) -> Vec3 {
    let d = to - from;
    let length = d.length();
    if length <= step {
        to
    } else {
        from + d * (step / length)
    }
}
