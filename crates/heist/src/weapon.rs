//! Lasers and EMPs of the turrets and rovers.

use crate::{Heist, TURRETS, level};
use netplay::{Input, glam::Vec3};

/// Ticks from the trigger to the shot, and to the next one.
pub const CHARGE: u8 = 12;
pub const COOLDOWN: u8 = 30;
pub const EMP_COOLDOWN: u8 = 180;

/// The direction of a raw yaw and pitch.
pub fn aim(yaw: u16, pitch: i16) -> Vec3 {
    let input = Input {
        yaw,
        pitch,
        ..Input::default()
    };
    let (sin_yaw, cos_yaw) = sin_cos(input.yaw_f());
    let (sin, cos) = sin_cos(input.pitch_f());
    Vec3::new(-sin_yaw * cos, sin, -cos_yaw * cos)
}

/// `f32::sin_cos` needs std; glam brings libm.
fn sin_cos(angle: f32) -> (f32, f32) {
    let v = netplay::glam::Vec2::from_angle(angle);
    (v.y, v.x)
}

impl Heist {
    /// Where the camera and the weapon of a node are.
    pub fn muzzle(&self, node: usize) -> Vec3 {
        if node < TURRETS {
            level::TURRETS[node].pos
        } else {
            self.rovers[node - TURRETS].dome()
        }
    }
}
