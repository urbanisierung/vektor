//! Helpers for places: boxes in a turned frame, ramps, and what a solid is for.

use super::Built;
use crate::{Solid, held::Held};
use netplay::glam::{EulerRot, Quat, Vec3};

/// `Solid::kind` is what it is made of (three bits) and what the picture makes of it: the place's own number.
pub const fn part(made_of: u8, role: u8) -> u8 {
    made_of | role << 3
}

/// A corner of the world with its own directions.
#[derive(Clone, Copy)]
pub struct Frame {
    pub at: Vec3,
    pub yaw: f32,
    pub place: u8,
}

impl Frame {
    pub fn new(at: Vec3, yaw: f32, place: u8) -> Self {
        Self { at, yaw, place }
    }
    pub fn turn(&self) -> Quat {
        Quat::from_rotation_y(self.yaw)
    }
    /// From here to the world.
    pub fn out(&self, p: Vec3) -> Vec3 {
        self.at + self.turn() * p
    }
    /// Another one inside of it.
    pub fn inner(&self, at: Vec3, yaw: f32) -> Self {
        Self {
            at: self.out(at),
            yaw: self.yaw + yaw,
            ..*self
        }
    }
    /// A box from corner to corner.
    pub fn span(&self, out: &mut Built, min: [f32; 3], max: [f32; 3], kind: u8) {
        let (min, max) = (Vec3::from(min), Vec3::from(max));
        let middle = self.out((min + max) * 0.5);
        let solid = Solid::new(middle, (max - min) * 0.5, kind, self.place);
        out.solids.push(solid.turned(self.turn()));
    }
    /// A plank, ramp or beam: the middle of its upper side runs from a to b.
    pub fn bar(&self, out: &mut Built, a: [f32; 3], b: [f32; 3], wide: f32, thick: f32, kind: u8) {
        let (a, b) = (Vec3::from(a), Vec3::from(b));
        let way = b - a;
        let flat = libm::sqrtf(way.x * way.x + way.z * way.z);
        let (yaw, pitch) = (libm::atan2f(-way.x, -way.z), libm::atan2f(way.y, flat));
        let turn = self.turn() * Quat::from_euler(EulerRot::YXZ, yaw, pitch, 0.0);
        let half = Vec3::new(wide * 0.5, thick * 0.5, way.length() * 0.5);
        let middle = self.out((a + b) * 0.5) - turn * Vec3::Y * half.y;
        out.solids
            .push(Solid::new(middle, half, kind, self.place).turned(turn));
    }
    /// Puts a held thing, given in this frame, into the world.
    pub fn hold(&self, out: &mut Built, thing: Held) -> u16 {
        out.held.push(Held {
            at: self.out(thing.at),
            yaw: self.yaw + thing.yaw,
            travel: self.turn() * thing.travel,
            ..thing
        });
        out.held.len() as u16 - 1
    }
}
