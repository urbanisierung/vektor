//! Narrow phase, all in the box's own space.

use glam::Vec3;

use crate::{Capsule, Hit, Solid};

/// How close counts as touching in a sweep.
const TOUCH: f32 = 1e-4;
/// Running out of these stops the shape where it got to, short of the solid.
const STEPS: usize = 32;

pub struct Near {
    /// From the capsule's axis to the box; negative when the axis is inside it.
    pub dist: f32,
    /// Unit, from the box to the axis.
    pub normal: Vec3,
    /// On the box, in world space.
    pub point: Vec3,
}

/// Where on `p + d * t`, `t` in 0..=1, the box is closest. The squared distance
/// is convex and piecewise quadratic, so its slope is piecewise linear and
/// rising, with corners only where the segment crosses a face plane.
fn closest(p: Vec3, d: Vec3, half: Vec3) -> f32 {
    let slope = |t: f32| {
        let q = p + d * t;
        d.dot(q - q.clamp(-half, half))
    };
    let (mut lo, mut low) = (0.0, slope(0.0));
    if low >= 0.0 {
        return 0.0;
    }
    let (mut hi, mut high) = (1.0, slope(1.0));
    if high <= 0.0 {
        return 1.0;
    }
    for axis in 0..3 {
        if d[axis] == 0.0 {
            continue;
        }
        for face in [-half[axis], half[axis]] {
            let t = (face - p[axis]) / d[axis];
            if t > lo && t < hi {
                let v = slope(t);
                if v < 0.0 {
                    (lo, low) = (t, v);
                } else {
                    (hi, high) = (t, v);
                }
            }
        }
    }
    lo + (hi - lo) * (-low / (high - low))
}

/// The capsule axis at `pos` against the box.
pub fn near(s: &Solid, pos: Vec3, half: f32) -> Near {
    let inv = s.rot.conjugate();
    let up = inv * Vec3::new(0.0, half, 0.0);
    let mid = inv * (pos - s.center);
    let a = mid - up;
    let d = up * 2.0;
    let p = a + d * closest(a, d, s.half);
    let q = p.clamp(-s.half, s.half);
    let gap = p - q;
    let dist = gap.length();
    if dist > 1e-6 {
        return Near {
            dist,
            normal: s.rot * (gap / dist),
            point: s.center + s.rot * q,
        };
    }
    // the axis is in the box: leave through the face that needs the least travel
    let min = a.min(a + d);
    let max = a.max(a + d);
    let mut best = (f32::INFINITY, 0, 1.0);
    for axis in [1, 0, 2] {
        for (travel, side) in [
            (s.half[axis] - min[axis], 1.0),
            (max[axis] + s.half[axis], -1.0),
        ] {
            if travel < best.0 {
                best = (travel, axis, side);
            }
        }
    }
    let (travel, axis, side) = best;
    let mut n = Vec3::ZERO;
    n[axis] = side;
    let mut on = q;
    on[axis] = side * s.half[axis];
    Near {
        dist: -travel.max(0.0),
        normal: s.rot * n,
        point: s.center + s.rot * on,
    }
}

/// Conservative advancement. The distance is convex in `t`, so stepping by
/// gap over closing speed cannot pass the first touch.
pub fn sweep(s: &Solid, solid: usize, shape: &Capsule, motion: Vec3) -> Option<Hit> {
    let graze = 1e-5 * motion.length();
    let mut t = 0.0;
    let mut step = 0;
    loop {
        let near = near(s, shape.pos + motion * t, shape.half);
        let gap = near.dist - shape.radius;
        let closing = -motion.dot(near.normal);
        if closing <= graze {
            return None;
        }
        if gap <= TOUCH || step == STEPS {
            return Some(Hit {
                t,
                point: near.point,
                normal: near.normal,
                solid,
            });
        }
        t += gap / closing;
        if t > 1.0 {
            return None;
        }
        step += 1;
    }
}

/// Slab test. None from inside.
pub fn ray(s: &Solid, solid: usize, from: Vec3, dir: Vec3) -> Option<Hit> {
    let inv = s.rot.conjugate();
    let o = inv * (from - s.center);
    let d = inv * dir;
    let mut enter = f32::NEG_INFINITY;
    let mut leave = f32::INFINITY;
    let mut face = Vec3::ZERO;
    for axis in 0..3 {
        if d[axis] == 0.0 {
            if o[axis].abs() > s.half[axis] {
                return None;
            }
            continue;
        }
        let side = if d[axis] > 0.0 { -1.0 } else { 1.0 };
        let near = (side * s.half[axis] - o[axis]) / d[axis];
        let far = (-side * s.half[axis] - o[axis]) / d[axis];
        if near > enter {
            enter = near;
            face = Vec3::ZERO;
            face[axis] = side;
        }
        leave = leave.min(far);
    }
    (enter >= 0.0 && enter <= leave).then(|| Hit {
        t: enter,
        point: from + dir * enter,
        normal: s.rot * face,
        solid,
    })
}
