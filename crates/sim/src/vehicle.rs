//! Vehicle dynamics. Foundation stub: a kinematic car on the lowest deck, just enough to drive
//! and slide a little. Owner: ws/sim replaces the body of `step` (raycast suspension, tyres,
//! drivetrain); the signature stays.

use crate::{
    DT,
    car::{Car, RIDE_HEIGHT, WHEEL_RADIUS},
    input::{BTN_HANDBRAKE, Input},
    level::{HALF_X, HALF_Z, Level},
};
use glam::{Quat, Vec3};

pub fn step(car: &mut Car, input: Input, _level: &Level) {
    let forward = car.forward();
    let right = car.right();
    let mut along = car.vel.dot(forward);
    let mut across = car.vel.dot(right);
    let handbrake = input.pressed(BTN_HANDBRAKE);

    along += (input.throttle_f() * 9.0 - input.brake_f() * 12.0) * DT;
    along *= 1.0 - 0.25 * DT;
    along = along.clamp(-8.0, 38.0);
    across *= 1.0 - if handbrake { 1.2 } else { 7.0 } * DT;

    car.steer += (input.steer_f() * 0.6 - car.steer) * (10.0 * DT);
    let grip = if handbrake { 1.5 } else { 1.0 };
    let yaw_rate = -car.steer * grip * along / (2.7 + 0.12 * along.abs());
    car.ang_vel = Vec3::Y * yaw_rate;
    car.rot = (Quat::from_rotation_y(yaw_rate * DT) * car.rot).normalize();

    car.vel = forward * along + right * across;
    car.pos += car.vel * DT;
    let limit = Vec3::new(HALF_X - 2.5, 0.0, HALF_Z - 2.5);
    car.pos = car.pos.clamp(-limit, limit);
    car.pos.y = RIDE_HEIGHT;

    car.gear = if along < -0.1 {
        -1
    } else {
        1 + (along / 9.0) as i8
    };
    car.rpm = 900.0 + (along.abs() % 9.0) / 9.0 * 6000.0;
    let slip = (across.abs() / 5.0).min(1.0);
    for wheel in &mut car.wheels {
        wheel.spin_vel = along / WHEEL_RADIUS;
        wheel.spin = (wheel.spin + wheel.spin_vel * DT) % core::f32::consts::TAU;
        wheel.slip = slip;
        wheel.grounded = true;
    }
}
