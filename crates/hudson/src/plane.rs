//! A light single-engined aircraft with fixed wheels: forces, moments, wheels, what breaks it.
//! Coefficients are those of a Cessna 172 (Roskam, Airplane Flight Dynamics, appendix B).
//!
//! Body axes as everywhere in the engine: x right, y up, -z forward.

use crate::city::City;
use crate::maths::{asin, atan2, exp, sqrt};
use netplay::DT;
use netplay::glam::{Quat, Vec3};

const MASS: f32 = 1043.0;
const GRAVITY: f32 = 9.81;
/// Of the wings: area, span, chord.
const AREA: f32 = 16.2;
const SPAN: f32 = 10.9;
const CHORD: f32 = 1.49;
/// Moments of inertia about right, up and forward.
const INERTIA: Vec3 = Vec3::new(1825.0, 2667.0, 1285.0);
/// Of the propeller: watts that reach the air, and the most it pulls standing still.
const POWER: f32 = 94_000.0;
const PULL: f32 = 2600.0;
const STEPS: u32 = 4;

/// Wheels: nose, left, right.
const WHEELS: [Vec3; 3] = [
    Vec3::new(0.0, -1.35, -1.6),
    Vec3::new(-1.3, -1.35, 0.45),
    Vec3::new(1.3, -1.35, 0.45),
];
/// What must not touch anything: nose, tail, wing tips, fin.
const HULL: [Vec3; 5] = [
    Vec3::new(0.0, 0.0, -2.4),
    Vec3::new(0.0, 0.3, 5.0),
    Vec3::new(-5.4, 0.9, -0.2),
    Vec3::new(5.4, 0.9, -0.2),
    Vec3::new(0.0, 1.6, 4.8),
];

/// What the pilot holds, each -1..1 but the throttle and the flaps, 0..1.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Stick {
    /// Positive to the right.
    pub roll: f32,
    /// Positive lifts the nose.
    pub pitch: f32,
    /// Positive turns the nose right.
    pub rudder: f32,
    pub throttle: f32,
    pub flaps: f32,
    pub brakes: bool,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Plane {
    pub pos: Vec3,
    pub rot: Quat,
    pub vel: Vec3,
    /// Radians per second about the body's axes.
    pub spin: Vec3,
    /// Of the engine, 0..1; follows the throttle.
    pub power: f32,
    pub flaps: f32,
}

/// Why a flight ended.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Touch {
    Ground,
    Water,
    Building,
}

impl Plane {
    /// Flying level at `speed`, nose towards `heading` (radians, 0 north, growing to the left).
    pub fn flying(pos: Vec3, heading: f32, speed: f32) -> Self {
        let rot = Quat::from_rotation_y(heading);
        Self {
            pos,
            rot,
            vel: rot * Vec3::NEG_Z * speed,
            spin: Vec3::ZERO,
            power: 0.65,
            flaps: 0.0,
        }
    }

    /// Air speed (there is no wind yet), angle of attack, angle of sideslip.
    pub fn air(&self) -> (f32, f32, f32) {
        let v = self.rot.conjugate() * self.vel;
        let speed = v.length();
        if speed < 1.0 {
            return (speed, 0.0, 0.0);
        }
        (speed, atan2(-v.y, -v.z), asin(v.x / speed))
    }

    pub fn step(&mut self, city: &City, stick: Stick) -> Option<Touch> {
        self.power += (stick.throttle - self.power) * 0.03;
        self.flaps += (stick.flaps - self.flaps) * 0.01;
        for _ in 0..STEPS {
            self.push(city, stick, DT / STEPS as f32);
        }
        self.touched(city)
    }

    fn push(&mut self, city: &City, stick: Stick, dt: f32) {
        let (speed, alpha, beta) = self.air();
        let density = 1.225 * exp(-self.pos.y / 8500.0);
        let press = 0.5 * density * speed * speed * AREA;
        let v = speed.max(20.0);
        // Roll, pitch and yaw rate as the books have them: right wing down, nose up, nose right.
        let (p, q, r) = (-self.spin.z, self.spin.x, -self.spin.y);
        let (pn, qn, rn) = (
            p * SPAN / (2.0 * v),
            q * CHORD / (2.0 * v),
            r * SPAN / (2.0 * v),
        );
        let (aileron, elevator, rudder) =
            (stick.roll * 0.30, stick.pitch * 0.38, stick.rudder * 0.28);

        // Beyond this angle the air no longer follows the wing.
        let stall = 0.26;
        let clean = 0.31 + 0.7 * self.flaps + 5.14 * alpha.clamp(-stall, stall);
        let lost = ((alpha.abs() - stall) * 4.0).clamp(0.0, 0.75);
        let lift = clean * (1.0 - lost) + 0.43 * elevator + 3.9 * qn;
        let drag =
            0.031 + 0.054 * lift * lift + 0.05 * self.flaps + 1.1 * lost * alpha.abs().min(1.5);
        let side = -0.31 * beta + 0.187 * rudder + 0.21 * rn;

        let wind = self.vel.normalize_or_zero();
        let right = self.rot * Vec3::X;
        let up = right.cross(wind).normalize_or_zero();
        let forward = self.rot * Vec3::NEG_Z;
        let pull = (POWER / speed.max(1.0)).min(PULL) * self.power;
        let mut force = Vec3::NEG_Y * (MASS * GRAVITY)
            + forward * pull
            + (up * lift - wind * drag + right * side) * press;

        let roll = -0.089 * beta - 0.47 * pn + 0.096 * rn + 0.178 * aileron + 0.0147 * rudder;
        let pitch = 0.02 - 0.89 * alpha - 12.4 * qn + 1.28 * elevator - 0.05 * self.flaps;
        let yaw = 0.065 * beta - 0.03 * pn - 0.099 * rn - 0.02 * aileron + 0.0657 * rudder;
        let mut moment = Vec3::new(pitch * CHORD, -yaw * SPAN, -roll * SPAN) * press;

        for wheel in WHEELS {
            let arm = self.rot * wheel;
            let at = self.pos + arm;
            let depth = city.ground(at.x, at.z) - at.y;
            if depth <= 0.0 || depth > 1.0 {
                continue;
            }
            let moves = self.vel + self.rot * self.spin.cross(wheel);
            let load = (45_000.0 * depth - 5000.0 * moves.y).max(0.0);
            let along = Vec3::new(forward.x, 0.0, forward.z).normalize_or_zero();
            let across = Vec3::new(-along.z, 0.0, along.x);
            let grip = |speed: f32, most: f32| -(speed * 2.0).clamp(-1.0, 1.0) * most * load;
            let steer = if wheel.x == 0.0 {
                stick.rudder * 0.5
            } else {
                0.0
            };
            let turned = (along + across * steer).normalize_or_zero();
            let slip = Vec3::new(-turned.z, 0.0, turned.x);
            let hold = if stick.brakes { 0.5 } else { 0.03 };
            let f = Vec3::Y * load
                + turned * grip(moves.dot(turned), hold)
                + slip * grip(moves.dot(slip), 0.7);
            force += f;
            moment += wheel.cross(self.rot.conjugate() * f);
        }

        self.vel += force * (dt / MASS);
        self.pos += self.vel * dt;
        let turning = self.spin.cross(INERTIA * self.spin);
        self.spin += (moment - turning) / INERTIA * dt;
        self.spin = self.spin.clamp(Vec3::splat(-6.0), Vec3::splat(6.0));
        self.rot = (self.rot * Quat::from_scaled_axis(self.spin * dt)).normalize();
    }

    fn touched(&self, city: &City) -> Option<Touch> {
        for part in HULL {
            let at = self.pos + self.rot * part;
            if city.roof(at.x, at.z).is_some_and(|top| at.y < top) {
                return Some(Touch::Building);
            }
            if at.y < city.ground(at.x, at.z) {
                return Some(self.below(city));
            }
        }
        // The legs give way.
        let low = self.pos.y - 1.0 < city.ground(self.pos.x, self.pos.z);
        (low || self.pos.y < 1.0).then(|| self.below(city))
    }

    fn below(&self, city: &City) -> Touch {
        if city.cover_at(self.pos.x, self.pos.z) == crate::city::WATER {
            Touch::Water
        } else {
            Touch::Ground
        }
    }

    /// Radians: nose up, right wing down, heading clockwise from north (0..2 pi).
    pub fn attitude(&self) -> (f32, f32, f32) {
        let forward = self.rot * Vec3::NEG_Z;
        let right = self.rot * Vec3::X;
        let up = self.rot * Vec3::Y;
        let level = sqrt(right.x * right.x + right.z * right.z);
        let bank = atan2(-right.y, if up.y < 0.0 { -level } else { level });
        let heading = atan2(forward.x, -forward.z);
        let turn = core::f32::consts::TAU;
        (
            asin(forward.y),
            bank,
            if heading < 0.0 {
                heading + turn
            } else {
                heading
            },
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fly(plane: &mut Plane, seconds: u32, stick: impl Fn(&Plane) -> Stick) {
        let city = City::new();
        for _ in 0..seconds * 60 {
            let s = stick(plane);
            assert_eq!(plane.step(&city, s), None, "at {:?}", plane.pos);
        }
    }
    const CRUISE: Stick = Stick {
        roll: 0.0,
        pitch: 0.0,
        rudder: 0.0,
        throttle: 0.65,
        flaps: 0.0,
        brakes: false,
    };

    #[test]
    fn hands_off_it_flies_on_level() {
        let mut plane = Plane::flying(Vec3::new(0.0, 500.0, 0.0), 0.0, 55.0);
        fly(&mut plane, 60, |_| CRUISE);
        let (speed, ..) = plane.air();
        assert!((45.0..65.0).contains(&speed), "{speed} m/s");
        assert!((400.0..620.0).contains(&plane.pos.y), "{} m", plane.pos.y);
        assert!(plane.pos.z < -2500.0, "north is -z: {}", plane.pos.z);
    }

    #[test]
    fn the_stick_does_what_it_says() {
        let start = Plane::flying(Vec3::new(0.0, 500.0, 0.0), 0.0, 55.0);
        let (mut right, mut up) = (start, start);
        fly(&mut right, 1, |_| Stick {
            roll: 0.5,
            ..CRUISE
        });
        assert!(right.attitude().1 > 0.2, "{:?}", right.attitude());
        fly(&mut right, 6, |p| Stick {
            roll: (0.6 - p.attitude().1) - p.spin.z * -0.3,
            pitch: 0.15,
            ..CRUISE
        });
        assert!((0.3..3.0).contains(&right.attitude().2), "it turns right");
        fly(&mut up, 1, |_| Stick {
            pitch: 0.4,
            ..CRUISE
        });
        assert!(up.attitude().0 > 0.08, "{:?}", up.attitude());
    }

    #[test]
    fn water_ends_the_flight() {
        let city = City::new();
        let mut plane = Plane::flying(Vec3::new(0.0, 30.0, 0.0), 0.0, 55.0);
        let nose_down = Stick {
            pitch: -0.4,
            ..CRUISE
        };
        let end = (0..600).find_map(|_| plane.step(&city, nose_down));
        assert_eq!(end, Some(Touch::Water));
    }
}
