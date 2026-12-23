//! Sweep and slide.

use glam::Vec3;

use crate::{Capsule, Contact, Level, shape};

/// The distance [`Level::slide`] keeps from solids.
pub const SKIN: f32 = 0.005;

const MOVES: usize = 4;
const PUSHES: usize = 4;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Slide {
    pub pos: Vec3,
    /// What is left of the velocity after clipping.
    pub vel: Vec3,
    /// What was touched; `depth` is how far it had to push out, 0 for a clean touch.
    pub hits: [Contact; 4],
    pub len: usize,
}

struct Planes {
    normals: [Vec3; PUSHES + MOVES],
    len: usize,
}

impl Planes {
    fn add(&mut self, n: Vec3) {
        self.normals[self.len] = n;
        self.len += 1;
    }

    /// The part of `v` that goes into none of the planes: along one of them,
    /// along the crease of two, or nothing.
    fn clip(&self, v: Vec3) -> Vec3 {
        let planes = &self.normals[..self.len];
        let slack = -1e-5 * v.length();
        let clear = |w: Vec3| planes.iter().all(|&n| w.dot(n) >= slack);
        if clear(v) {
            return v;
        }
        for &n in planes {
            let w = v - n * v.dot(n).min(0.0);
            if clear(w) {
                return w;
            }
        }
        for (i, &a) in planes.iter().enumerate() {
            for &b in &planes[i + 1..] {
                let crease = a.cross(b).normalize_or_zero();
                let w = crease * crease.dot(v);
                if clear(w) {
                    return w;
                }
            }
        }
        Vec3::ZERO
    }
}

impl Slide {
    fn touch(&mut self, c: Contact) {
        let seen = self.hits[..self.len]
            .iter()
            .any(|h| h.solid == c.solid && h.normal.dot(c.normal) > 0.999);
        if !seen && self.len < self.hits.len() {
            self.hits[self.len] = c;
            self.len += 1;
        }
    }
}

impl<const N: usize> Level<N> {
    /// Sweep and slide with depenetration. Keeps [`SKIN`] distance.
    pub fn slide(
        &self,
        shape: &Capsule,
        vel: Vec3,
        dt: f32,
        open: impl Fn(usize) -> bool + Copy,
    ) -> Slide {
        let mut out = Slide {
            pos: shape.pos,
            vel,
            hits: [Contact::default(); 4],
            len: 0,
        };
        let mut planes = Planes {
            normals: [Vec3::ZERO; PUSHES + MOVES],
            len: 0,
        };
        let fat = |pos| Capsule {
            pos,
            radius: shape.radius + SKIN,
            ..*shape
        };

        for _ in 0..PUSHES {
            let Some(c) = self.overlap(&fat(out.pos), open) else {
                break;
            };
            // shallower than this is the rounding left over from a sweep
            if c.depth <= 2e-4 {
                break;
            }
            let thin = Capsule {
                pos: out.pos,
                ..*shape
            };
            let push = c.normal * c.depth;
            // the push must not carry the shape into something it was clear of
            let blocked = self.sweep(&thin, push, |i| {
                open(i) || shape::near(&self.solids[i], thin.pos, thin.half).dist < thin.radius
            });
            let part = blocked.map_or(1.0, |h| h.t);
            out.pos += push * part;
            planes.add(c.normal);
            out.touch(c);
            if let Some(h) = blocked {
                planes.add(h.normal);
                break;
            }
        }

        out.vel = planes.clip(vel);
        let mut left = dt;
        // running out of moves leaves the shape at its last contact
        for _ in 0..MOVES {
            let motion = out.vel * left;
            if motion.length_squared() <= 1e-12 {
                break;
            }
            let Some(hit) = self.sweep(&fat(out.pos), motion, open) else {
                out.pos += motion;
                break;
            };
            out.pos += motion * hit.t;
            left *= 1.0 - hit.t;
            out.touch(Contact {
                normal: hit.normal,
                depth: 0.0,
                solid: hit.solid,
            });
            planes.add(hit.normal);
            // always clip the velocity we came in with, so corners cannot bounce it
            out.vel = planes.clip(vel);
            if out.vel.dot(vel) <= 0.0 {
                out.vel = Vec3::ZERO;
            }
        }
        out
    }
}
