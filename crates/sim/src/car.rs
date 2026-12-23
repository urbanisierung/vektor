//! Car state (everything a snapshot must carry) and fixed car dimensions.
//! Space: metres, +Y up, right-handed. Car local: -Z forward, +X right. Wheels: FL, FR, RL, RR.

use crate::WHEELS;
use glam::{Mat4, Quat, Vec3};

/// Body half extents.
pub const HALF: Vec3 = Vec3::new(0.93, 0.42, 2.2);
pub const WHEEL_RADIUS: f32 = 0.34;
pub const WHEEL_WIDTH: f32 = 0.27;
/// Suspension length at rest, from mount to wheel centre.
pub const SUSPENSION_REST: f32 = 0.32;
/// Suspension mounts in car space; a wheel centre is `mount - Y * suspension length`.
pub const MOUNTS: [Vec3; WHEELS] = [
    Vec3::new(-0.8, -0.02, -1.36),
    Vec3::new(0.8, -0.02, -1.36),
    Vec3::new(-0.8, -0.02, 1.36),
    Vec3::new(0.8, -0.02, 1.36),
];
/// Body centre height above flat ground at rest.
pub const RIDE_HEIGHT: f32 = 0.68;

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Wheel {
    /// Current suspension length.
    pub length: f32,
    /// rad/s, positive rolling forward.
    pub spin_vel: f32,
    /// Visual only, never sent.
    pub spin: f32,
    /// 0 grip ..= 1 full slide. Drives smoke, skid marks and tyre sound. Never sent.
    pub slip: f32,
    /// Never sent.
    pub grounded: bool,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Car {
    pub active: bool,
    pub pos: Vec3,
    pub rot: Quat,
    pub vel: Vec3,
    /// World space.
    pub ang_vel: Vec3,
    /// Front wheel angle in radians, positive right.
    pub steer: f32,
    pub rpm: f32,
    /// -1 reverse, 0 neutral, 1..
    pub gear: i8,
    /// 0..=1
    pub boost: f32,
    /// Ticks spent standing or lying still, saturating at one second. Gates BTN_RESET.
    pub still: u8,
    pub wheels: [Wheel; WHEELS],
}

impl Car {
    pub fn at(pos: Vec3, yaw: f32) -> Self {
        Self {
            active: true,
            pos: pos + Vec3::Y * RIDE_HEIGHT,
            rot: Quat::from_rotation_y(yaw),
            gear: 1,
            boost: 1.0,
            wheels: [Wheel {
                length: SUSPENSION_REST,
                ..Wheel::default()
            }; WHEELS],
            ..Self::default()
        }
    }

    pub fn forward(&self) -> Vec3 {
        self.rot * Vec3::NEG_Z
    }
    pub fn right(&self) -> Vec3 {
        self.rot * Vec3::X
    }

    pub fn body_matrix(&self) -> Mat4 {
        Mat4::from_rotation_translation(self.rot, self.pos)
    }

    pub fn wheel_matrix(&self, i: usize) -> Mat4 {
        let w = &self.wheels[i];
        let steer = if i < 2 { self.steer } else { 0.0 };
        let local = Mat4::from_rotation_translation(
            Quat::from_rotation_y(-steer) * Quat::from_rotation_x(-w.spin),
            MOUNTS[i] - Vec3::Y * w.length,
        );
        self.body_matrix() * local
    }
}
