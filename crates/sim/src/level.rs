//! The garage. This list is the only description of the level: the sim collides with it and the
//! client meshes and lights it, so what you see is what you hit.
//!
//! Four decks, 64 x 44 m, floors at y = deck * STOREY. Deck 3 ("Deck 9") is the open roof.
//! Ramps alternate: from even decks at z = +12 rising towards +X, from odd decks at z = -12
//! rising towards -X.

use glam::{Quat, Vec3};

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

#[derive(Clone, Debug)]
pub struct Level {
    boxes: [StaticBox; MAX_BOXES],
    len: usize,
}

impl Level {
    pub fn boxes(&self) -> &[StaticBox] {
        &self.boxes[..self.len]
    }

    fn push(&mut self, kind: BoxKind, deck: usize, center: Vec3, half: Vec3, rot: Quat) {
        self.boxes[self.len] = StaticBox {
            center,
            half,
            rot,
            kind,
            deck: deck as u32,
        };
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
        let mut l = Self {
            boxes: [StaticBox::default(); MAX_BOXES],
            len: 0,
        };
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
