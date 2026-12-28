//! The Heron's floats on the water: they swim, climb onto the step and plane, and may bounce when held wrong.

use crate::body::{Body, Push, Stick};
use crate::city::{City, WATER};
use crate::maths::{sin, smooth};
use netplay::glam::Vec3;

/// Places along each keel: z, y, and how much the bottom there rises towards the front, radians. Behind the step the
/// bottom lies higher.
const KEEL: [(f32, f32, f32); 5] = [
    (-2.4, -1.36, 0.30),
    (-1.5, -1.58, 0.10),
    (-0.6, -1.64, 0.035),
    (0.3, -1.64, 0.035),
    (1.8, -1.48, -0.06),
];
const APART: f32 = 1.25;
/// Of water, kilograms per cubic metre; metres squared of bottom at each place.
const WET: f32 = 1000.0;
const BOTTOM: f32 = 0.5;

/// Height of the water with its waves.
pub fn surface(wind: Vec3, at: Vec3, seconds: f32) -> f32 {
    let speed = (wind.x * wind.x + wind.z * wind.z).min(200.0);
    let high = 0.015 + 0.0014 * speed;
    let t = seconds % 3600.0;
    high * (0.5 * sin(at.x * 0.61 + at.z * 0.23 - t * 2.1)
        + 0.3 * sin(at.z * 0.83 - at.x * 0.31 + t * 2.6)
        + 0.2 * sin(at.x * 1.37 + at.z * 1.1 - t * 3.7))
}

pub fn push(body: &mut Body, city: &City, stick: Stick, seconds: f32, out: &mut Push) {
    if city.cover_at(body.pos.x, body.pos.z) != WATER {
        return;
    }
    // Lakes lie higher than the sea.
    let level = city.ground(body.pos.x, body.pos.z);
    if body.pos.y > level + 4.0 {
        return;
    }
    let (rot, wind) = (body.rot, body.wind);
    let up = rot * Vec3::Y;
    let forward = rot * Vec3::NEG_Z;
    let along = Vec3::new(forward.x, 0.0, forward.z).normalize_or_zero();
    let across = Vec3::new(-along.z, 0.0, along.x);
    let speed = body.vel.dot(along);
    for side in 0..2 {
        let mut hull = body.feel.hulls[side];
        let (mut planes, mut swims) = (0.0, 0.0);
        for (i, (z, y, rise)) in KEEL.into_iter().enumerate() {
            let arm = Vec3::new(if side == 0 { -APART } else { APART }, y, z);
            let at = body.pos + rot * arm;
            let depth = (level + surface(wind, at, seconds) - at.y).min(0.8);
            if depth <= 0.0 {
                continue;
            }
            let moves = body.vel + rot * body.spin.cross(arm);
            let wet = BOTTOM * (depth * 6.0).min(1.0);
            let lift = 4600.0 * depth;
            // Water that the slanted bottom throws down.
            let against = -moves.dot(up) + speed.max(0.0) * rise;
            let plane = (0.5 * WET * wet * (speed.abs() * 0.8 + 1.5) * against).clamp(0.0, 9000.0);
            let wave = 7.0 * depth * speed * speed.abs().min(9.0);
            let skin = 0.5 * WET * 0.0024 * wet * speed * speed.abs() + 25.0 * depth * speed;
            let sideways = moves.dot(across);
            let mut turn = -sideways * depth * 1500.0 * (1.0 + 0.3 * speed.abs());
            if i + 1 == KEEL.len() {
                // The water rudder.
                turn -= stick.rudder * 60.0 * speed * speed.abs().min(6.0) + stick.rudder * 60.0;
            }
            out.at(
                rot,
                arm,
                Vec3::Y * lift + up * plane - along * (wave + skin) + across * turn,
            );
            hull.depth = hull.depth.max(depth);
            planes += plane;
            swims += lift;
        }
        hull.planing = planes / (planes + swims + 1.0) * smooth(4.0, 14.0, speed);
        hull.spray = smooth(3.0, 14.0, speed) * (hull.depth * 5.0).min(1.0);
        if hull.depth > 0.0 {
            body.feel.carried = true;
            body.feel.on_water = true;
            body.feel.shake = body.feel.shake.max((speed * 0.012).min(0.35));
        }
        body.feel.hulls[side] = hull;
    }
}
