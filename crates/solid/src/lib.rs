//! Static collision against oriented boxes. Metres, +Y up.
//! Same bits on native and wasm: no std maths, no clocks, no allocation.
#![no_std]

extern crate alloc;

mod bvh;
mod shape;
mod slide;

use alloc::{vec, vec::Vec};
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

    /// Everything that can be asked of the solids.
    pub fn shapes(&self) -> Shapes<'_> {
        Shapes {
            solids: self.solids(),
            nodes: self.nodes(),
            more: &[],
        }
    }

    /// See [`Shapes::ray`].
    pub fn ray(
        &self,
        from: Vec3,
        dir: Vec3,
        max: f32,
        open: impl Fn(usize) -> bool,
    ) -> Option<Hit> {
        self.shapes().ray(from, dir, max, open)
    }

    /// See [`Shapes::sweep`].
    pub fn sweep(
        &self,
        shape: &Capsule,
        motion: Vec3,
        open: impl Fn(usize) -> bool,
    ) -> Option<Hit> {
        self.shapes().sweep(shape, motion, open)
    }

    /// See [`Shapes::overlap`].
    pub fn overlap(&self, shape: &Capsule, open: impl Fn(usize) -> bool) -> Option<Contact> {
        self.shapes().overlap(shape, open)
    }

    /// See [`Shapes::slide`].
    pub fn slide(
        &self,
        shape: &Capsule,
        vel: Vec3,
        dt: f32,
        open: impl Fn(usize) -> bool + Copy,
    ) -> Slide {
        self.shapes().slide(shape, vel, dt, open)
    }
}

/// Any number of solids and a BVH over them, on the heap: for worlds too large for a `Level`.
#[derive(Clone, Default)]
pub struct Field {
    solids: Vec<Solid>,
    nodes: Vec<bvh::Node>,
}

impl Field {
    /// Solids keep their order and index.
    pub fn new(solids: Vec<Solid>) -> Self {
        let mut nodes = vec![bvh::Node::default(); (2 * solids.len()).saturating_sub(1)];
        let mut order: Vec<usize> = (0..solids.len()).collect();
        bvh::build(&mut nodes, &solids, &mut order);
        Self { solids, nodes }
    }

    pub fn shapes(&self) -> Shapes<'_> {
        Shapes {
            solids: &self.solids,
            nodes: &self.nodes,
            more: &[],
        }
    }
}

/// Borrowed solids with their BVH: the queries of [`Level`] and [`Field`].
#[derive(Clone, Copy)]
pub struct Shapes<'a> {
    pub solids: &'a [Solid],
    nodes: &'a [bvh::Node],
    more: &'a [Solid],
}

impl<'a> Shapes<'a> {
    /// The same with a few solids that move. Every query looks at each of them; their indices follow the others'.
    pub fn with(self, more: &'a [Solid]) -> Self {
        Self { more, ..self }
    }

    pub fn solid(&self, i: usize) -> &'a Solid {
        self.solids
            .get(i)
            .unwrap_or_else(|| &self.more[i - self.solids.len()])
    }

    /// The nearer of `best` and what `test` finds among the moving ones.
    fn moving(&self, best: Option<Hit>, test: impl Fn(usize) -> Option<Hit>) -> Option<Hit> {
        let first = self.solids.len();
        (first..first + self.more.len())
            .filter_map(test)
            .fold(best, |best, hit| match best {
                Some(b) if b.t <= hit.t => best,
                _ => Some(hit),
            })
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
        let test = |i| {
            if open(i) {
                return None;
            }
            shape::ray(self.solid(i), i, from, dir).filter(|h| h.t <= max)
        };
        self.moving(bvh::first(self.nodes, &path, max, test), test)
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
        let test = |i| {
            if open(i) {
                return None;
            }
            shape::sweep(self.solid(i), i, shape, motion)
        };
        self.moving(bvh::first(self.nodes, &path, 1.0, test), test)
    }

    /// The deepest overlap.
    pub fn overlap(&self, shape: &Capsule, open: impl Fn(usize) -> bool) -> Option<Contact> {
        let e = extent(shape);
        let mut best: Option<Contact> = None;
        let mut test = |i| {
            if open(i) {
                return;
            }
            let near = shape::near(self.solid(i), shape.pos, shape.half);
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
        };
        bvh::touching(self.nodes, shape.pos - e, shape.pos + e, &mut test);
        (self.solids.len()..self.solids.len() + self.more.len()).for_each(test);
        best
    }
}

/// Metres along the unit vector `dir` to one solid, at most `max`.
pub fn ray(solid: &Solid, from: Vec3, dir: Vec3, max: f32) -> Option<f32> {
    let hit = shape::ray(solid, 0, from, dir)?;
    (hit.t <= max).then_some(hit.t)
}

fn extent(shape: &Capsule) -> Vec3 {
    Vec3::new(shape.radius, shape.half + shape.radius, shape.radius) + Vec3::splat(bvh::MARGIN)
}
