//! Static collision against oriented boxes. Metres, +Y up.
//! Same bits on native and wasm: no std maths, no clocks, no allocation.
#![no_std]

mod bvh;
mod shape;
mod slide;

pub use glam;
use glam::{Quat, Vec3};

pub use slide::{SKIN, Slide};

/// An oriented box. `kind` and `room` belong to the game.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Solid {
    pub center: Vec3,
    pub half: Vec3,
    pub rot: Quat,
    pub kind: u8,
    pub room: u8,
}

impl Solid {
    pub const fn new(center: Vec3, half: Vec3, kind: u8, room: u8) -> Self {
        Self {
            center,
            half,
            rot: Quat::IDENTITY,
            kind,
            room,
        }
    }

    pub fn turned(self, rot: Quat) -> Self {
        Self { rot, ..self }
    }

    /// Corner to corner.
    pub fn span(min: Vec3, max: Vec3, kind: u8, room: u8) -> Self {
        Self::new((min + max) * 0.5, (max - min) * 0.5, kind, room)
    }
}

/// A vertical capsule; `half` is half the length of its axis, 0 makes a sphere.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Capsule {
    pub pos: Vec3,
    pub half: f32,
    pub radius: f32,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Hit {
    /// Fraction of the motion for sweeps, metres for rays.
    pub t: f32,
    pub point: Vec3,
    /// Unit, away from the solid.
    pub normal: Vec3,
    pub solid: usize,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Contact {
    pub normal: Vec3,
    pub depth: f32,
    pub solid: usize,
}

/// Up to `N` solids and a BVH over them.
#[derive(Clone)]
pub struct Level<const N: usize> {
    solids: [Solid; N],
    len: usize,
    // a tree over n leaves has 2n - 1 nodes; `2 * N` is not a legal array length
    nodes: [[bvh::Node; 2]; N],
}

impl<const N: usize> Level<N> {
    /// Panics with more than `N` solids. Solids keep their order and index.
    pub fn new(solids: &[Solid]) -> Self {
        assert!(solids.len() <= N, "too many solids");
        let mut level = Self {
            solids: [Solid::default(); N],
            len: solids.len(),
            nodes: [[bvh::Node::default(); 2]; N],
        };
        level.solids[..solids.len()].copy_from_slice(solids);
        let mut order: [usize; N] = core::array::from_fn(|i| i);
        bvh::build(
            level.nodes.as_flattened_mut(),
            solids,
            &mut order[..solids.len()],
        );
        level
    }

    pub fn solids(&self) -> &[Solid] {
        &self.solids[..self.len]
    }

    fn nodes(&self) -> &[bvh::Node] {
        &self.nodes.as_flattened()[..(2 * self.len).saturating_sub(1)]
    }

    /// Nearest hit along the unit vector `dir`. A ray starting inside a solid
    /// ignores that solid. `open(i)` true: solid `i` lets everything through.
    pub fn ray(
        &self,
        from: Vec3,
        dir: Vec3,
        max: f32,
        open: impl Fn(usize) -> bool,
    ) -> Option<Hit> {
        let path = bvh::Path::new(from, dir, Vec3::splat(bvh::MARGIN));
        bvh::first(self.nodes(), &path, max, |i| {
            if open(i) {
                return None;
            }
            shape::ray(&self.solids[i], i, from, dir).filter(|h| h.t <= max)
        })
    }

    /// First touch. Motion that leaves or grazes along an already touched solid
    /// does not hit it.
    pub fn sweep(
        &self,
        shape: &Capsule,
        motion: Vec3,
        open: impl Fn(usize) -> bool,
    ) -> Option<Hit> {
        if motion.length_squared() <= 0.0 {
            return None;
        }
        let path = bvh::Path::new(shape.pos, motion, extent(shape));
        bvh::first(self.nodes(), &path, 1.0, |i| {
            if open(i) {
                return None;
            }
            shape::sweep(&self.solids[i], i, shape, motion)
        })
    }

    /// The deepest overlap.
    pub fn overlap(&self, shape: &Capsule, open: impl Fn(usize) -> bool) -> Option<Contact> {
        let e = extent(shape);
        let mut best: Option<Contact> = None;
        bvh::touching(self.nodes(), shape.pos - e, shape.pos + e, |i| {
            if open(i) {
                return;
            }
            let near = shape::near(&self.solids[i], shape.pos, shape.half);
            let depth = shape.radius - near.dist;
            if depth > 0.0
                && best.is_none_or(|b| depth > b.depth || (depth == b.depth && i < b.solid))
            {
                best = Some(Contact {
                    normal: near.normal,
                    depth,
                    solid: i,
                });
            }
        });
        best
    }
}

fn extent(shape: &Capsule) -> Vec3 {
    Vec3::new(shape.radius, shape.half + shape.radius, shape.radius) + Vec3::splat(bvh::MARGIN)
}
