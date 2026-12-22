//! The garage. This list is the only description of the level: the sim collides with it and the
//! client meshes and lights it, so what you see is what you hit.
//!
//! Four decks, 64 x 44 m, floors at y = deck * STOREY. Deck 3 ("Deck 9") is the open roof.
//! Ramps alternate: from even decks at z = +12 rising towards +X, from odd decks at z = -12
//! rising towards -X.

use crate::{
    car::{Car, HALF, MOUNTS, RIDE_HEIGHT, SUSPENSION_REST, WHEEL_RADIUS},
    contact,
};
use core::f32::consts::{FRAC_PI_2, PI};
use glam::{Quat, Vec2, Vec3};

pub const MAX_BOXES: usize = 256;
pub const DECKS: usize = 4;
pub const STOREY: f32 = 3.4;
pub const HALF_X: f32 = 32.0;
pub const HALF_Z: f32 = 22.0;
pub const SLAB: f32 = 0.3;
pub const RAMP_HALF_X: f32 = 14.0;
pub const RAMP_HALF_Z: f32 = 4.0;
pub const RAMP_Z: f32 = 12.0;

/// The discriminants are ABI (`BoxKind` in packages/sim-wasm).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u32)]
pub enum BoxKind {
    #[default]
    Slab = 0,
    Ramp = 1,
    Pillar = 2,
    /// Waist-high concrete at the perimeter and around ramp openings.
    Parapet = 3,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct StaticBox {
    pub center: Vec3,
    pub half: Vec3,
    pub rot: Quat,
    pub kind: BoxKind,
    /// The deck this box stands on (for a slab, the deck it is the floor of).
    pub deck: u32,
}

/// Broad-phase grid: CELLS_X x CELLS_Z cells of CELL metres, one layer per deck.
const CELL: f32 = 4.0;
const CELLS_X: usize = 16;
const CELLS_Z: usize = 11;
/// Boxes are grown by this before rasterizing, so a query on a face still finds them.
const MARGIN: f32 = 0.1;
/// How far a deck's layer reaches below its floor, to cover the slab.
const UNDER: f32 = 0.5;
/// Metres of clear floor a reset wants ahead of the car or behind it.
const RUN: u32 = 10;

/// One bit per box, by box index.
pub type BoxMask = [u64; MAX_BOXES / 64];

/// Box indices of a mask in ascending order.
pub fn indices(mask: BoxMask) -> impl Iterator<Item = usize> {
    mask.into_iter().enumerate().flat_map(|(word, mut bits)| {
        core::iter::from_fn(move || {
            (bits != 0).then(|| {
                let i = bits.trailing_zeros() as usize;
                bits &= bits - 1;
                word * 64 + i
            })
        })
    })
}

#[derive(Clone, Debug)]
pub struct Level {
    boxes: [StaticBox; MAX_BOXES],
    len: usize,
    grid: [[[BoxMask; CELLS_X]; CELLS_Z]; DECKS],
    /// Half extents of the playable area in x and z.
    pub bounds: Vec2,
}

/// Grid cells touched by an AABB, clamped into the grid (outer cells are open-ended).
fn cells(min: Vec3, max: Vec3) -> [core::ops::RangeInclusive<usize>; 3] {
    // `as usize` saturates negatives to 0, which is the clamp we want.
    let along = |v: f32, half: f32, n: usize| (((v + half) / CELL) as usize).min(n - 1);
    // Layer d spans d * STOREY - UNDER ..= (d + 1) * STOREY, so neighbours overlap by UNDER.
    let lo = min.y / STOREY - 1.0;
    let lo =
        (lo.max(0.0) as usize + usize::from(lo > (lo.max(0.0) as usize) as f32)).min(DECKS - 1);
    let hi = (((max.y + UNDER) / STOREY).max(0.0) as usize).min(DECKS - 1);
    [
        along(min.x, HALF_X, CELLS_X)..=along(max.x, HALF_X, CELLS_X),
        lo..=hi,
        along(min.z, HALF_Z, CELLS_Z)..=along(max.z, HALF_Z, CELLS_Z),
    ]
}

/// `pos`, then eight points on each of four rings around it.
fn spots(pos: Vec3) -> impl Iterator<Item = Vec3> {
    const D: f32 = core::f32::consts::FRAC_1_SQRT_2;
    const RING: [(f32, f32); 8] = [
        (1.0, 0.0),
        (-1.0, 0.0),
        (0.0, 1.0),
        (0.0, -1.0),
        (D, D),
        (-D, D),
        (D, -D),
        (-D, -D),
    ];
    let rings = (1..=4).flat_map(move |r| {
        RING.iter()
            .map(move |&(x, z)| pos + Vec3::new(x, 0.0, z) * (2.0 * r as f32))
    });
    core::iter::once(pos).chain(rings)
}

/// World-space half extents of a box's AABB.
fn aabb_half(b: &StaticBox) -> Vec3 {
    (b.rot * Vec3::X).abs() * b.half.x
        + (b.rot * Vec3::Y).abs() * b.half.y
        + (b.rot * Vec3::Z).abs() * b.half.z
}

impl Level {
    pub fn boxes(&self) -> &[StaticBox] {
        &self.boxes[..self.len]
    }

    fn empty() -> Self {
        Self {
            boxes: [StaticBox::default(); MAX_BOXES],
            len: 0,
            grid: [[[[0; MAX_BOXES / 64]; CELLS_X]; CELLS_Z]; DECKS],
            bounds: Vec2::new(HALF_X, HALF_Z),
        }
    }

    /// Boxes that may touch the AABB (a superset), as a mask; iterate with `indices`.
    pub fn query(&self, min: Vec3, max: Vec3) -> BoxMask {
        let [xs, ys, zs] = cells(min, max);
        let mut mask = [0; MAX_BOXES / 64];
        for y in ys {
            for z in zs.clone() {
                for x in xs.clone() {
                    for (m, c) in mask.iter_mut().zip(self.grid[y][z][x]) {
                        *m |= c;
                    }
                }
            }
        }
        mask
    }

    /// Nearest drivable surface (slab or ramp) along a unit `dir`: distance and world normal.
    /// A box the ray starts inside is ignored.
    pub fn raycast(&self, origin: Vec3, dir: Vec3, max: f32) -> Option<(f32, Vec3)> {
        let end = origin + dir * max;
        let mut best: Option<(f32, Vec3)> = None;
        for i in indices(self.query(origin.min(end), origin.max(end))) {
            let b = &self.boxes[i];
            if !matches!(b.kind, BoxKind::Slab | BoxKind::Ramp) {
                continue;
            }
            let inv = b.rot.conjugate();
            let (o, d) = (inv * (origin - b.center), inv * dir);
            let (mut near, mut far) = (f32::NEG_INFINITY, f32::INFINITY);
            let mut normal = Vec3::ZERO;
            for axis in 0..3 {
                if d[axis].abs() < 1e-8 {
                    if o[axis].abs() > b.half[axis] {
                        near = f32::INFINITY;
                    }
                    continue;
                }
                let side = d[axis].signum() * b.half[axis];
                let t0 = (-side - o[axis]) / d[axis];
                let t1 = (side - o[axis]) / d[axis];
                if t0 > near {
                    near = t0;
                    normal = Vec3::ZERO;
                    normal[axis] = -d[axis].signum();
                }
                far = far.min(t1);
            }
            if near >= 0.0 && near <= far && near <= max && best.is_none_or(|(t, _)| near < t) {
                best = Some((near, b.rot * normal));
            }
        }
        best
    }

    /// The body position for an upright car near `pos`: `pos` itself or the first of rings
    /// around it, up to 8 m, where it has floor under all wheels and overlaps nothing.
    pub(crate) fn free_spot(&self, pos: Vec3, yaw: f32, others: &[Car]) -> Option<Vec3> {
        spots(pos).find_map(|at| self.stand(at, yaw, others))
    }

    /// As `free_spot`, but only a spot the car can also drive away from: along `yaw`, or else
    /// along the level's axis closest to it.
    pub(crate) fn way_out(&self, pos: Vec3, yaw: f32, others: &[Car]) -> Option<(Vec3, f32)> {
        let mut axes = [0.0, FRAC_PI_2, PI, -FRAC_PI_2];
        let heading = Vec2::from_angle(yaw);
        let near = |a: &f32| heading.dot(Vec2::from_angle(*a));
        axes.sort_unstable_by(|a, b| near(b).total_cmp(&near(a)));
        // 0 and PI are one line, as are the other two: the first two cover both.
        let [a, b, ..] = axes;
        spots(pos).find_map(|at| {
            [yaw, a, b].into_iter().find_map(|yaw| {
                let pos = self.stand(at, yaw, others)?;
                self.open(pos, yaw, others).then_some((pos, yaw))
            })
        })
    }

    /// Whether a car standing at `pos` can roll `RUN` metres forwards or backwards.
    fn open(&self, pos: Vec3, yaw: f32, others: &[Car]) -> bool {
        let forward = Quat::from_rotation_y(yaw) * Vec3::NEG_Z;
        [forward, -forward].into_iter().any(|step| {
            (0..RUN)
                .try_fold(pos, |p, _| self.stand(p + step, yaw, others))
                .is_some()
        })
    }

    fn stand(&self, at: Vec3, yaw: f32, others: &[Car]) -> Option<Vec3> {
        let floor = |p: Vec3, max: f32| self.raycast(p, Vec3::NEG_Y, max).map(|(t, _)| p.y - t);
        // Short, or a spot over a ramp hole would find the deck below.
        let y = floor(at + Vec3::Y * 0.3, 2.5)?;
        let pos = Vec3::new(at.x, y + RIDE_HEIGHT, at.z);
        let rot = Quat::from_rotation_y(yaw);
        // Every wheel on about the same floor.
        let reach = 0.3 + SUSPENSION_REST + WHEEL_RADIUS + 0.4;
        if !MOUNTS.iter().all(|&m| {
            floor(pos + rot * m + Vec3::Y * 0.3, reach).is_some_and(|h| (h - y).abs() < 0.4)
        }) {
            return None;
        }
        let extent = (rot * Vec3::X).abs() * HALF.x + (rot * Vec3::Z).abs() * HALF.z;
        if pos.x.abs() + extent.x > self.bounds.x || pos.z.abs() + extent.z > self.bounds.y {
            return None;
        }
        let half = extent + Vec3::Y * HALF.y;
        let blocked = indices(self.query(pos - half, pos + half)).any(|i| {
            let b = &self.boxes[i];
            let (mut center, mut body) = (pos, HALF);
            // A slope reaches into the belly of a level car standing on it; that is its floor.
            // From beside, the same box is a kerb.
            let over = b.rot.conjugate() * (pos - b.center);
            let on = over.x.abs() <= b.half.x && over.z.abs() <= b.half.z;
            if on && matches!(b.kind, BoxKind::Slab | BoxKind::Ramp) {
                center.y += 0.15;
                body.y -= 0.15;
            }
            contact::overlaps(center, rot, body, (b.center, b.rot, b.half))
        }) || others
            .iter()
            .any(|c| c.active && contact::overlaps(pos, rot, HALF, (c.pos, c.rot, HALF)));
        (!blocked).then_some(pos)
    }

    fn push(&mut self, kind: BoxKind, deck: usize, center: Vec3, half: Vec3, rot: Quat) {
        self.boxes[self.len] = StaticBox {
            center,
            half,
            rot,
            kind,
            deck: deck as u32,
        };
        let b = self.boxes[self.len];
        let half = aabb_half(&b) + Vec3::splat(MARGIN);
        let [xs, ys, zs] = cells(b.center - half, b.center + half);
        for y in ys {
            for z in zs.clone() {
                for x in xs.clone() {
                    self.grid[y][z][x][self.len / 64] |= 1 << (self.len % 64);
                }
            }
        }
        self.len += 1;
    }

    /// Axis-aligned slab whose top is the deck floor.
    fn slab(&mut self, deck: usize, x: (f32, f32), z: (f32, f32)) {
        let h = SLAB / 2.0;
        self.push(
            BoxKind::Slab,
            deck,
            Vec3::new(
                (x.0 + x.1) / 2.0,
                deck as f32 * STOREY - h,
                (z.0 + z.1) / 2.0,
            ),
            Vec3::new((x.1 - x.0) / 2.0, h, (z.1 - z.0) / 2.0),
            Quat::IDENTITY,
        );
    }

    fn parapet(&mut self, deck: usize, x: f32, z: f32, hx: f32, hz: f32) {
        let hy = 0.55;
        self.push(
            BoxKind::Parapet,
            deck,
            Vec3::new(x, deck as f32 * STOREY + hy, z),
            Vec3::new(hx, hy, hz),
            Quat::IDENTITY,
        );
    }

    pub fn deck9() -> Self {
        let mut l = Self::empty();
        for deck in 0..DECKS {
            // The ramp from below arrives through a hole: +Z side on odd decks, -Z on even ones.
            if deck == 0 {
                l.slab(deck, (-HALF_X, HALF_X), (-HALF_Z, HALF_Z));
            } else {
                let side = if deck % 2 == 1 { 1.0 } else { -1.0 };
                let (z0, z1) = (side * RAMP_Z - RAMP_HALF_Z, side * RAMP_Z + RAMP_HALF_Z);
                l.slab(deck, (-HALF_X, HALF_X), (-HALF_Z, z0));
                l.slab(deck, (-HALF_X, HALF_X), (z1, HALF_Z));
                l.slab(deck, (-HALF_X, -RAMP_HALF_X), (z0, z1));
                l.slab(deck, (RAMP_HALF_X, HALF_X), (z0, z1));
                // Fence the long edges and the low end; the high end is where cars drive out.
                l.parapet(deck, 0.0, z0 - 0.15, RAMP_HALF_X, 0.15);
                l.parapet(deck, 0.0, z1 + 0.15, RAMP_HALF_X, 0.15);
                l.parapet(
                    deck,
                    -side * (RAMP_HALF_X + 0.15),
                    side * RAMP_Z,
                    0.15,
                    RAMP_HALF_Z + 0.3,
                );
            }
            l.parapet(deck, 0.0, HALF_Z - 0.15, HALF_X, 0.15);
            l.parapet(deck, 0.0, 0.15 - HALF_Z, HALF_X, 0.15);
            l.parapet(deck, HALF_X - 0.15, 0.0, 0.15, HALF_Z);
            l.parapet(deck, 0.15 - HALF_X, 0.0, 0.15, HALF_Z);
            if deck + 1 == DECKS {
                continue;
            }
            for ix in 0..8 {
                for z in [-20.0, -6.0, 6.0, 20.0] {
                    let h = (STOREY - SLAB) / 2.0;
                    l.push(
                        BoxKind::Pillar,
                        deck,
                        Vec3::new(-28.0 + 8.0 * ix as f32, deck as f32 * STOREY + h, z),
                        Vec3::new(0.35, h, 0.35),
                        Quat::IDENTITY,
                    );
                }
            }
            let side = if deck % 2 == 0 { 1.0 } else { -1.0 };
            let run = 2.0 * RAMP_HALF_X;
            let angle = glam::Vec2::new(run, STOREY).to_angle();
            let rot = Quat::from_rotation_z(side * angle);
            let half = Vec3::new(
                Vec3::new(run, STOREY, 0.0).length() / 2.0,
                SLAB / 2.0,
                RAMP_HALF_Z,
            );
            let top_mid = Vec3::new(0.0, (deck as f32 + 0.5) * STOREY, side * RAMP_Z);
            l.push(
                BoxKind::Ramp,
                deck,
                top_mid - rot * Vec3::Y * half.y,
                half,
                rot,
            );
        }
        l
    }

    /// An endless floor with its top at y = 0.
    #[cfg(test)]
    pub fn flat() -> Self {
        let mut l = Self::empty();
        l.bounds = Vec2::splat(5000.0);
        l.slab(0, (-5000.0, 5000.0), (-5000.0, 5000.0));
        l
    }

    /// A floor of 4 x 5 m tiles, to drive across seams.
    #[cfg(test)]
    pub fn tiled() -> Self {
        let mut l = Self::empty();
        l.bounds = Vec2::splat(5000.0);
        for i in 0..40 {
            let x = -80.0 + 4.0 * i as f32;
            for z in [-5.0, 0.0] {
                l.slab(0, (x, x + 4.0), (z, z + 5.0));
            }
        }
        l
    }

    /// Flat, with a long wall whose near face is at x = 10.
    #[cfg(test)]
    pub fn walled() -> Self {
        let mut l = Self::flat();
        l.push(
            BoxKind::Parapet,
            0,
            Vec3::new(10.15, 0.55, 0.0),
            Vec3::new(0.15, 0.55, 500.0),
            Quat::IDENTITY,
        );
        l
    }

    /// Start slot for a car: position on the floor and yaw (0 faces -Z).
    pub fn spawn(&self, slot: usize) -> (Vec3, f32) {
        let x = -24.0 + 16.0 * (slot % 4) as f32;
        let south = slot % 8 < 4;
        let (z, yaw) = if south {
            (3.0, 0.0)
        } else {
            (-3.0, core::f32::consts::PI)
        };
        (Vec3::new(x + 4.0, 0.0, z), yaw)
    }
}

#[cfg(test)]
mod tests {
    extern crate std;
    use super::*;

    #[test]
    fn ramps_meet_the_decks_they_join() {
        let l = Level::deck9();
        let ramps = l.boxes().iter().filter(|b| b.kind == BoxKind::Ramp);
        let mut n = 0;
        for r in ramps {
            let ends =
                [-1.0, 1.0].map(|s| r.center + r.rot * Vec3::new(s * r.half.x, r.half.y, 0.0));
            let (lo, hi) = if ends[0].y < ends[1].y {
                (ends[0], ends[1])
            } else {
                (ends[1], ends[0])
            };
            assert!((lo.y - r.deck as f32 * STOREY).abs() < 1e-3);
            assert!((hi.y - (r.deck + 1) as f32 * STOREY).abs() < 1e-3);
            assert!((lo.x.abs() - RAMP_HALF_X).abs() < 1e-3);
            n += 1;
        }
        assert_eq!(n, DECKS - 1);
    }

    #[test]
    fn grid_query_finds_every_overlapping_box() {
        let l = Level::deck9();
        // A plain LCG: repeatable samples without a dependency.
        let mut seed = 1u32;
        let mut rand = |lo: f32, hi: f32| {
            seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            lo + (hi - lo) * (seed >> 8) as f32 / (1u32 << 24) as f32
        };
        for _ in 0..4000 {
            let c = Vec3::new(rand(-40.0, 40.0), rand(-4.0, 18.0), rand(-30.0, 30.0));
            let h = Vec3::new(rand(0.0, 5.0), rand(0.0, 3.0), rand(0.0, 5.0));
            let found: std::vec::Vec<usize> = indices(l.query(c - h, c + h)).collect();
            assert!(found.windows(2).all(|w| w[0] < w[1]));
            for (i, b) in l.boxes().iter().enumerate() {
                if (b.center - c).abs().cmple(aabb_half(b) + h).all() {
                    assert!(found.contains(&i), "box {i} missing at {c} {h}");
                }
            }
        }
    }

    #[test]
    fn rays_hit_floors_and_ramps() {
        let l = Level::deck9();
        let (t, n) = l
            .raycast(Vec3::new(0.0, 1.0, 0.0), Vec3::NEG_Y, 5.0)
            .unwrap();
        assert!((t - 1.0).abs() < 1e-5 && n == Vec3::Y);
        // Half way up the first ramp.
        let (t, n) = l
            .raycast(Vec3::new(0.0, 3.0, 12.0), Vec3::NEG_Y, 5.0)
            .unwrap();
        assert!((t - 1.3).abs() < 1e-3 && n.y > 0.99 && n.x < -0.1);
        // Starting inside a slab ignores it.
        let (t, _) = l
            .raycast(Vec3::new(20.0, 3.3, 0.0), Vec3::NEG_Y, 5.0)
            .unwrap();
        assert!((t - 3.3).abs() < 1e-5);
    }

    #[test]
    fn a_free_spot_beside_a_ramp_hole_stays_on_its_deck() {
        let l = Level::deck9();
        let start = STOREY + RIDE_HEIGHT;
        for ix in 0..48 {
            for z in [5.0, 6.5, 17.5, 18.27] {
                let at = Vec3::new(-12.0 + 0.5 * ix as f32, start, z);
                // A car on the spot, so the rings are searched.
                let others = [Car::at(Vec3::new(at.x, STOREY, at.z), 0.0)];
                for yaw in [0.0, 1.5] {
                    if let Some(p) = l.free_spot(at, yaw, &others) {
                        // Down the ramp is fine; the deck below is not.
                        assert!(p.y > start - 2.5, "{at} -> {p}");
                    }
                }
            }
        }
    }

    #[test]
    fn spawns_are_clear_of_boxes() {
        let l = Level::deck9();
        for slot in 0..crate::MAX_CARS {
            let p = l.spawn(slot).0 + Vec3::Y;
            for b in l.boxes() {
                let d = (b.rot.inverse() * (p - b.center)).abs() - b.half;
                assert!(d.max_element() > 0.5, "slot {slot} hits {b:?}");
            }
        }
    }
}
