//! One rover: a box on four suspension rays.

use crate::level::Mount;
use netplay::{
    Reader, Writer,
    glam::{Quat, Vec3},
};

/// Half the box, without wheels: x right, y up, z back.
pub const HALF: Vec3 = Vec3::new(0.3, 0.14, 0.42);
/// The dome with camera and weapon, above the middle of the box.
pub const DOME: f32 = 0.34;

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Rover {
    pub pos: Vec3,
    pub rot: Quat,
    pub vel: Vec3,
    pub ang_vel: Vec3,
    /// Length of each suspension in 1/500 m: FL FR RL RR.
    pub wheels: [u8; 4],
}

impl Rover {
    pub fn at(start: Mount) -> Self {
        let yaw = f32::from(start.yaw) * (core::f32::consts::TAU / 65536.0);
        Self {
            pos: start.pos,
            rot: Quat::from_rotation_y(yaw),
            wheels: [100; 4],
            ..Self::default()
        }
    }

    pub fn dome(&self) -> Vec3 {
        self.pos + self.rot * Vec3::Y * DOME
    }

    pub fn write(&self, w: &mut Writer<'_>) {
        w.vec3(self.pos);
        w.quat(self.rot);
        w.vec3(self.vel);
        w.vec3(self.ang_vel);
        w.bytes(&self.wheels);
    }

    pub fn read(r: &mut Reader<'_>) -> Option<Self> {
        Some(Self {
            pos: r.vec3()?,
            rot: r.quat()?,
            vel: r.vec3()?,
            ang_vel: r.vec3()?,
            wheels: r.take()?,
        })
    }
}
