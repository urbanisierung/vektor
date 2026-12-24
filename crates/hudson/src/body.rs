//! What all three aircraft are: a body that forces push, legs that carry it, a hull that must not touch.
//!
//! Body axes as everywhere in the engine: x right, y up, -z forward.

use crate::city::{City, Floor, RUNWAY, WATER};
use crate::maths::{asin, atan2, exp, sqrt};
use crate::{HERON, WASP, floats, wasp, wing};
use netplay::DT;
use netplay::glam::{Quat, Vec3};

pub const GRAVITY: f32 = 9.81;
const STEPS: u32 = 4;

/// Where the rudders stand, each -1..1 but the throttle and the flaps, 0..1.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Stick {
    /// Positive to the right.
    pub roll: f32,
    /// Positive lifts the nose.
    pub pitch: f32,
    /// Positive turns the nose right.
    pub rudder: f32,
    /// The Wasp's collective lever.
    pub throttle: f32,
    pub flaps: f32,
    pub brakes: bool,
}

/// A leg or a skid's end: pressed in (m), load as a share of the weight, turns of the wheel per second.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Leg {
    pub pressed: f32,
    pub load: f32,
    pub turns: f32,
}
/// A float: depth of the keel (m), share that planes, spray.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Hull {
    pub depth: f32,
    pub planing: f32,
    pub spray: f32,
}
/// What the last tick was like. For the picture and the helpers, computed anew each tick.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Feel {
    pub legs: [Leg; 4],
    pub hulls: [Hull; 2],
    /// Share of the way to the stall, 1 stalled.
    pub stall: f32,
    /// On the seat, in g: right, up.
    pub seat: [f32; 2],
    /// Something carries it: wheels, skids or floats.
    pub carried: bool,
    pub on_water: bool,
    pub on_roof: bool,
    /// Metres per second downwards at the moment of touching, else 0.
    pub touchdown: f32,
    pub scrape: bool,
    pub shake: f32,
    pub wash: f32,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Body {
    pub pos: Vec3,
    pub rot: Quat,
    pub vel: Vec3,
    /// Radians per second about the body's axes.
    pub spin: Vec3,
    /// Of the engine, 0..1; follows the throttle. The Wasp's: share of its greatest power.
    pub power: f32,
    pub flaps: f32,
    /// The air's own movement here.
    pub wind: Vec3,
    /// Of the elevator: follows what the pilot holds for long.
    pub trim: f32,
    /// Height (m) that easy flight holds while nobody asks for another; below 0: none.
    pub level: f32,
    /// The Wasp's: air through the rotor (m/s), tilt of the rotor back and right, collective 0..1.
    pub inflow: f32,
    pub disc: [f32; 2],
    pub collective: f32,
    pub feel: Feel,
}

/// Why a flight ended.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Touch {
    Ground,
    Water,
    Building,
}

/// Forces of one step: in the world, and about the body's axes.
pub struct Push {
    pub force: Vec3,
    pub moment: Vec3,
}
impl Push {
    /// A force of the world at a place of the body.
    pub fn at(&mut self, rot: Quat, arm: Vec3, force: Vec3) {
        self.force += force;
        self.moment += arm.cross(rot.conjugate() * force);
    }
}

/// A leg of an aircraft.
pub struct Foot {
    pub at: Vec3,
    /// Newton per metre, and per metre a second.
    pub spring: f32,
    pub damp: f32,
    pub steers: bool,
    /// Skids slide, wheels roll.
    pub rolls: bool,
}

/// What an aircraft is made of.
pub struct Frame {
    pub mass: f32,
    /// About right, up and forward.
    pub inertia: Vec3,
    pub feet: &'static [Foot],
    /// Balls that must not touch anything: place and radius.
    pub hull: &'static [(Vec3, f32)],
}

pub fn frame(aircraft: u8) -> &'static Frame {
    match aircraft {
        HERON => &wing::HERON.frame,
        WASP => &wasp::FRAME,
        _ => &wing::KITE.frame,
    }
}

impl Body {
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
            wind: Vec3::ZERO,
            trim: 0.0,
            level: -1.0,
            inflow: 6.0,
            disc: [0.0; 2],
            collective: 0.5,
            feel: Feel::default(),
        }
    }

    /// Air speed, angle of attack, angle of sideslip.
    pub fn air(&self) -> (f32, f32, f32) {
        let v = self.rot.conjugate() * (self.vel - self.wind);
        let speed = v.length();
        if speed < 1.0 {
            return (speed, 0.0, 0.0);
        }
        (speed, atan2(-v.y, -v.z), asin(v.x / speed))
    }
    /// Kilograms per cubic metre.
    pub fn density(&self) -> f32 {
        1.225 * exp(-self.pos.y / 8500.0)
    }

    /// One tick. The rudders stand as `stick` says; `seconds` is for the waves.
    pub fn step(&mut self, city: &City, aircraft: u8, stick: Stick, seconds: f32) -> Option<Touch> {
        let frame = frame(aircraft);
        let was_carried = self.feel.carried;
        let sink = -self.vel.y;
        self.flaps += (stick.flaps - self.flaps) * 0.01;
        self.feel = Feel::default();
        let (under, _) = city.floor(self.pos, 0.5);
        let dt = DT / STEPS as f32;
        for _ in 0..STEPS {
            let mut push = Push {
                force: Vec3::NEG_Y * (frame.mass * GRAVITY),
                moment: Vec3::ZERO,
            };
            match aircraft {
                WASP => wasp::push(self, stick, self.pos.y - under, dt, &mut push),
                HERON => {
                    wing::push(self, &wing::HERON, stick, self.pos.y - under, dt, &mut push);
                    floats::push(self, city, stick, seconds, &mut push);
                }
                _ => wing::push(self, &wing::KITE, stick, self.pos.y - under, dt, &mut push),
            }
            self.stand(city, frame, stick, &mut push);
            let acceleration = push.force / frame.mass;
            let seat = self.rot.conjugate() * (acceleration + Vec3::Y * GRAVITY) / GRAVITY;
            self.feel.seat[0] += seat.x / STEPS as f32;
            self.feel.seat[1] += seat.y / STEPS as f32;
            self.vel += acceleration * dt;
            self.pos += self.vel * dt;
            let turning = self.spin.cross(frame.inertia * self.spin);
            self.spin += (push.moment - turning) / frame.inertia * dt;
            self.spin = self.spin.clamp(Vec3::splat(-6.0), Vec3::splat(6.0));
            self.rot = (self.rot * Quat::from_scaled_axis(self.spin * dt)).normalize();
        }
        if self.feel.carried && !was_carried {
            self.feel.touchdown = sink.max(0.01);
        }
        let rough = if self.feel.carried && !self.feel.on_water {
            let paved = city.cover_at(self.pos.x, self.pos.z) == RUNWAY || self.feel.on_roof;
            (self.vel.length() * if paved { 0.006 } else { 0.02 }).min(0.5)
        } else {
            0.0
        };
        let buffet = ((self.feel.stall - 0.85) * 5.0).clamp(0.0, 0.7);
        self.feel.shake = rough.max(buffet).max(self.feel.shake);
        self.touched(city, frame, aircraft)
    }

    /// Wheels and skids.
    fn stand(&mut self, city: &City, frame: &Frame, stick: Stick, push: &mut Push) {
        let forward = self.rot * Vec3::NEG_Z;
        let along = Vec3::new(forward.x, 0.0, forward.z).normalize_or_zero();
        let across = Vec3::new(-along.z, 0.0, along.x);
        for (i, foot) in frame.feet.iter().enumerate() {
            let at = self.pos + self.rot * foot.at;
            let (height, floor) = city.floor(at, 0.6);
            let depth = height - at.y;
            if depth <= 0.0 || depth > 0.6 || floor == Floor::Water {
                continue;
            }
            let moves = self.vel + self.rot * self.spin.cross(foot.at);
            let load = (foot.spring * depth - foot.damp * moves.y).max(0.0);
            let grip = |speed: f32, most: f32| -(speed * 2.0).clamp(-1.0, 1.0) * most * load;
            let steer = if foot.steers { stick.rudder * 0.4 } else { 0.0 };
            let turned = (along + across * steer).normalize_or_zero();
            let slip = Vec3::new(-turned.z, 0.0, turned.x);
            let paved = floor == Floor::Roof || city.cover_at(at.x, at.z) == RUNWAY;
            let (hold, side) = if !foot.rolls {
                (0.45, 0.45)
            } else {
                let roll = if paved { 0.025 } else { 0.06 };
                (
                    if stick.brakes && !foot.steers {
                        0.45
                    } else {
                        roll
                    },
                    0.7,
                )
            };
            let speed = moves.dot(turned);
            let force =
                Vec3::Y * load + turned * grip(speed, hold) + slip * grip(moves.dot(slip), side);
            push.at(self.rot, foot.at, force);
            self.feel.carried = true;
            self.feel.on_roof |= floor == Floor::Roof;
            if let Some(leg) = self.feel.legs.get_mut(i) {
                *leg = Leg {
                    pressed: depth,
                    load: load / (frame.mass * GRAVITY),
                    turns: if foot.rolls { speed / 1.25 } else { 0.0 },
                };
            }
        }
    }

    /// Whether this ends the flight; a slow scrape only pushes it away.
    fn touched(&mut self, city: &City, frame: &Frame, aircraft: u8) -> Option<Touch> {
        for &(place, radius) in frame.hull {
            let arm = self.rot * place;
            let at = self.pos + arm;
            let (normal, depth, what) = if let Some(hit) = city.hit(at, radius) {
                (hit.normal, hit.depth, Touch::Building)
            } else {
                let depth = city.ground(at.x, at.z) - (at.y - radius);
                if depth <= 0.0 {
                    continue;
                }
                let water = city.cover_at(at.x, at.z) == WATER;
                (
                    Vec3::Y,
                    depth,
                    if water { Touch::Water } else { Touch::Ground },
                )
            };
            let moves = self.vel + self.rot * self.spin.cross(place);
            let into = -moves.dot(normal);
            let soft = into < 2.0 && moves.length() < 5.0;
            // Floats keep the Heron up; for the others any water is too much.
            if !soft || (what == Touch::Water && aircraft != HERON) || depth > 2.0 {
                return Some(what);
            }
            self.feel.scrape = true;
            self.pos += normal * depth;
            let away = into.max(0.0) * normal;
            self.vel = (self.vel + away) * 0.98;
            self.spin *= 0.9;
        }
        // The legs give way.
        let hard = self.feel.touchdown > 5.0 || self.feel.legs.iter().any(|leg| leg.pressed > 0.45);
        let floats_on_land = aircraft == HERON
            && self.feel.legs.iter().any(|leg| leg.load > 0.0)
            && self.vel.length() > 3.0;
        if hard || floats_on_land {
            return Some(match (self.feel.on_water, self.feel.on_roof) {
                (true, _) => Touch::Water,
                (_, true) => Touch::Building,
                _ => Touch::Ground,
            });
        }
        // Fell through everything, as when a tile arrives late.
        (self.pos.y < city.ground(self.pos.x, self.pos.z) - 1.0).then_some(Touch::Ground)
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
