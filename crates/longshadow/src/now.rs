//! What a tick looks at: the valley, its light, and the held things near Tam as solids.

use crate::{
    Solid, Valley,
    flags::Flags,
    held::HeldState,
    light::Light,
    plants::{self, Kind},
};
use netplay::{
    glam::{Quat, Vec3},
    solid::Shapes,
};

const NEAR: usize = 16;

/// The held things around one point, as they stand in this tick.
#[derive(Clone, Debug, Default)]
pub struct Near {
    solids: [Solid; NEAR],
    ids: [u16; NEAR],
    len: usize,
}

impl Near {
    /// Those that reach within `reach` metres of p; what does not fit is left out.
    pub fn new(valley: &Valley, held: &HeldState, p: Vec3, reach: f32) -> Self {
        let mut near = Self::default();
        for (i, thing) in valley.held.iter().enumerate() {
            let far = reach + thing.reach();
            if thing.at.distance_squared(p) > far * far || near.len == NEAR {
                continue;
            }
            if let Some(solid) = held.solid(thing, i) {
                near.solids[near.len] = solid;
                near.ids[near.len] = i as u16;
                near.len += 1;
            }
        }
        near
    }
    pub fn solids(&self) -> &[Solid] {
        &self.solids[..self.len]
    }
}

#[derive(Clone, Copy)]
pub struct Now<'a> {
    pub valley: &'a Valley,
    pub light: &'a Light,
    /// Every lamp that burns near Tam.
    pub lamps: &'a [Vec3],
    pub flags: &'a Flags,
    pub near: &'a Near,
    /// Held things in this tick and in the last one.
    pub held: &'a HeldState,
    pub before: &'a HeldState,
    pub tick: u32,
}

/// Something to stand on or to hold on to.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Touch {
    pub t: f32,
    pub point: Vec3,
    pub normal: Vec3,
    /// Index of the held thing it belongs to.
    pub held: Option<u16>,
}

impl<'a> Now<'a> {
    pub fn lit(&self, p: Vec3) -> bool {
        self.light.lit(self.valley, p, self.lamps)
    }

    /// Walls and near held things.
    pub fn shapes(&self) -> Shapes<'a> {
        self.valley.field.shapes().with(self.near.solids())
    }

    /// The held thing that solid `i` of `shapes` is.
    pub fn held_at(&self, i: usize) -> Option<u16> {
        let first = self.valley.field.shapes().solids.len();
        i.checked_sub(first).map(|k| self.near.ids[k])
    }

    /// The first wall, held thing, boulder or ground along the unit vector `dir`.
    pub fn feel(&self, from: Vec3, dir: Vec3, max: f32) -> Option<Touch> {
        let mut best = self.shapes().ray(from, dir, max, |_| false).map(|h| Touch {
            t: h.t,
            point: h.point,
            normal: h.normal,
            held: self.held_at(h.solid),
        });
        let reach = |best: &Option<Touch>| best.map_or(max, |b| b.t);
        if let Some(t) = self.valley.land.ray(from, dir, reach(&best)) {
            let point = from + dir * t;
            best = Some(Touch {
                t,
                point,
                normal: self.slope(point.x, point.z),
                held: None,
            });
        }
        for (middle, radius) in self.boulders(from, max + 2.0) {
            let to = middle - from;
            let along = to.dot(dir);
            let off = to.length_squared() - along * along;
            let t = along - crate::maths::sqrt((radius * radius - off).max(0.0));
            if off < radius * radius && t > 0.0 && t < reach(&best) {
                let point = from + dir * t;
                best = Some(Touch {
                    t,
                    point,
                    normal: (point - middle) / radius,
                    held: None,
                });
            }
        }
        best
    }

    /// Middle and radius.
    pub fn boulders(&self, p: Vec3, reach: f32) -> impl Iterator<Item = (Vec3, f32)> + use<'a> {
        let near = self.valley.plants.near(p, reach);
        near.filter(|b| b.kind == Kind::Boulder).map(|b| {
            let (_, radius, height) = plants::size(b.kind);
            (b.pos + Vec3::Y * height * b.scale, radius * b.scale)
        })
    }

    /// The ground's normal, sharper than `Land::normal`: a cliff begins where it is drawn.
    pub fn slope(&self, x: f32, z: f32) -> Vec3 {
        const E: f32 = 0.6;
        let land = &self.valley.land;
        let dx = land.height(x + E, z) - land.height(x - E, z);
        let dz = land.height(x, z + E) - land.height(x, z - E);
        Vec3::new(-dx, 2.0 * E, -dz).normalize()
    }

    /// Where a point fixed to a held thing has gone since the last tick, and how the thing has turned.
    pub fn ride(&self, held: u16, p: Vec3) -> (Vec3, Quat) {
        let i = usize::from(held);
        let thing = &self.valley.held[i];
        let (was, turned) = self.before.pose(thing, i);
        let (is, turns) = self.held.pose(thing, i);
        let turn = turns * turned.conjugate();
        (is + turn * (p - was), turn)
    }
}
