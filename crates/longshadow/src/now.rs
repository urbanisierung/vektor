//! What a tick looks at: the valley, its light, and the held things near Tam as solids.

use crate::{
    Solid, Valley,
    flags::Flags,
    foes::Foes,
    held::{HeldState, Kind as Held, MAX_HELD},
    land::march,
    light::{Light, Lights},
    plants::{self, Kind},
};
use netplay::{
    glam::{Quat, Vec3},
    solid::Shapes,
};

const NEAR: usize = 16;
/// Among the ids of `Near`: a waterfall that stands, no held thing.
const ICE: u16 = u16::MAX;

/// The held things around one point, as they stand in this tick.
#[derive(Clone, Debug, Default)]
pub struct Near {
    solids: [Solid; NEAR],
    ids: [u16; NEAR],
    len: usize,
    /// Of the running water at that point, m/s.
    pub flow: Vec3,
}

impl Near {
    /// Those that reach within `reach` metres of p, the nearest when there are too many. `on` always belongs to them.
    pub fn new(valley: &Valley, held: &HeldState, p: Vec3, reach: f32, on: Option<u16>) -> Self {
        let mut near = Self::default();
        let mut gaps = [0.0_f32; NEAR];
        for (i, thing) in valley.held.iter().enumerate().take(MAX_HELD) {
            let far = reach + thing.reach();
            if thing.at.distance_squared(p) > far * far {
                continue;
            }
            let Some(solid) = held.solid(thing, i) else {
                if thing.kind == Held::Fall && held.awake[i] && thing.holds(p + Vec3::Y) {
                    near.flow += thing.travel;
                }
                continue;
            };
            let on = on == Some(i as u16);
            let gap = if on {
                -1.0
            } else {
                solid.center.distance(p) - thing.size.max_element() * 0.5
            };
            let slot = if near.len < NEAR {
                near.len += 1;
                near.len - 1
            } else {
                let far = |a: &usize, b: &usize| gaps[*a].total_cmp(&gaps[*b]);
                match (0..NEAR).max_by(far) {
                    Some(k) if gaps[k] > gap => k,
                    _ => continue,
                }
            };
            near.solids[slot] = solid;
            near.ids[slot] = i as u16;
            gaps[slot] = gap;
        }
        for (i, stretch) in valley.streams.list.iter().enumerate() {
            let Some(ice) = stretch.ice.filter(|_| held.runs.stands(i)) else {
                continue;
            };
            for solid in ice {
                let far = reach + solid.half.length();
                if solid.center.distance_squared(p) < far * far && near.len < NEAR {
                    near.solids[near.len] = solid;
                    near.ids[near.len] = ICE;
                    near.len += 1;
                }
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
    pub lights: &'a Lights,
    /// As they were at the end of the last tick.
    pub foes: &'a Foes,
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
        self.light.lit(self.valley, p, self.lights)
    }

    /// The surface of a stream that stands here, when it covers the ground.
    pub fn ice(&self, x: f32, z: f32) -> Option<f32> {
        self.valley.ice(self.held, x, z)
    }

    /// Ground, or the stream that stands on it.
    pub fn height(&self, x: f32, z: f32) -> f32 {
        self.valley.floor(self.held, x, z)
    }

    /// Like `Land::normal`, of `height`.
    pub fn normal(&self, x: f32, z: f32) -> Vec3 {
        if self.ice(x, z).is_some() {
            self.slope(x, z)
        } else {
            self.valley.land.normal(x, z)
        }
    }

    /// The surface of water that moves, when it covers the ground here.
    pub fn water(&self, x: f32, z: f32) -> Option<f32> {
        let stands = self.ice(x, z).is_some();
        self.valley.land.water(x, z).filter(|_| !stands)
    }

    /// Walls and near held things.
    pub fn shapes(&self) -> Shapes<'a> {
        self.valley.field.shapes().with(self.near.solids())
    }

    /// How fast a point fixed to a held thing moves, m/s.
    pub fn speed(&self, held: u16, p: Vec3) -> Vec3 {
        let (i, thing) = (usize::from(held), &self.valley.held[usize::from(held)]);
        let (was, turned) = self.before.pose(thing, i);
        let (is, turns) = self.held.pose(thing, i);
        let then = was + turned * (turns.conjugate() * (p - is));
        (p - then) / netplay::DT
    }

    /// The held thing that solid `i` of `shapes` is.
    pub fn held_at(&self, i: usize) -> Option<u16> {
        let first = self.valley.field.shapes().solids.len();
        i.checked_sub(first)
            .map(|k| self.near.ids[k])
            .filter(|id| *id != ICE)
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
        if let Some(t) = self.ground(from, dir, reach(&best)) {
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

    /// Like `Land::ray`, in steps short enough for hands and feet on a steep cliff.
    fn ground(&self, from: Vec3, dir: Vec3, max: f32) -> Option<f32> {
        if max > 3.0 {
            return march(from, dir, max, |x, z| self.height(x, z));
        }
        let under = |t: f32| {
            let p = from + dir * t;
            p.y < self.height(p.x, p.z)
        };
        if under(0.0) {
            return Some(0.0);
        }
        let steps = (max / 0.25) as u32 + 1;
        let length = max / steps as f32;
        let hit = (1..=steps).find(|i| under(*i as f32 * length))?;
        let (mut lo, mut hi) = ((hit - 1) as f32 * length, hit as f32 * length);
        for _ in 0..8 {
            let mid = 0.5 * (lo + hi);
            if under(mid) {
                hi = mid;
            } else {
                lo = mid;
            }
        }
        Some(hi)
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
        let dx = self.height(x + E, z) - self.height(x - E, z);
        let dz = self.height(x, z + E) - self.height(x, z - E);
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
