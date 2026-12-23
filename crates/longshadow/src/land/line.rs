//! Streams and paths: a line of points, and for every sample of the land the nearest of them.

use super::{MIN, SIDE, SPACING};
use crate::maths::sqrt;
use alloc::{vec, vec::Vec};
use netplay::glam::Vec2;

pub const NONE: u16 = u16::MAX;

/// A point of a stream.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Bank {
    pub at: Vec2,
    /// Of the water's surface.
    pub level: f32,
    /// Half its width.
    pub half: f32,
    /// In the middle.
    pub depth: f32,
    /// Of its stream.
    pub first: bool,
    pub wet: bool,
}

/// Index of the nearest point and the distance to it, for samples within `reach`.
pub struct Nearest {
    pub index: Vec<u16>,
    pub distance: Vec<f32>,
}

impl Nearest {
    pub fn new(points: impl Iterator<Item = Vec2>, reach: f32) -> Self {
        let mut all = Self {
            index: vec![NONE; SIDE * SIDE],
            distance: vec![f32::MAX; SIDE * SIDE],
        };
        let sample = |v: f32| ((v - MIN) / SPACING).clamp(0.0, (SIDE - 1) as f32) as usize;
        for (i, p) in points.enumerate() {
            for j in sample(p.y - reach)..=sample(p.y + reach) {
                for k in sample(p.x - reach)..=sample(p.x + reach) {
                    let q = Vec2::new(MIN + k as f32 * SPACING, MIN + j as f32 * SPACING);
                    // Squared until the end.
                    let (d, k) = (q.distance_squared(p), j * SIDE + k);
                    if d < reach * reach && d < all.distance[k] {
                        all.distance[k] = d;
                        all.index[k] = i as u16;
                    }
                }
            }
        }
        for (d, i) in all.distance.iter_mut().zip(&all.index) {
            if *i != NONE {
                *d = sqrt(*d);
            }
        }
        all
    }
}

/// Points every `step` metres on a smooth curve through `knots`: the place, and how far along it is (0.5 is
/// halfway from the first knot to the second).
pub fn curve(knots: &[Vec2], step: f32) -> Vec<(Vec2, f32)> {
    let mut out = Vec::new();
    let mut left = 0.0;
    let mut before = knots[0];
    let at = |i: isize| knots[i.clamp(0, knots.len() as isize - 1) as usize];
    out.push((before, 0.0));
    for i in 0..knots.len() as isize - 1 {
        let (a, b, c, d) = (at(i - 1), at(i), at(i + 1), at(i + 2));
        let fine = (b.distance(c) / 0.5) as u32 + 1;
        for s in 1..=fine {
            let t = s as f32 / fine as f32;
            let p = b + 0.5
                * t
                * (c - a + t * (2.0 * a - 5.0 * b + 4.0 * c - d + t * (3.0 * (b - c) + d - a)));
            left += p.distance(before);
            before = p;
            if left >= step {
                left = 0.0;
                out.push((p, i as f32 + t));
            }
        }
    }
    out
}
