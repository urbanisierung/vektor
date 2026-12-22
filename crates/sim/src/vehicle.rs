//! Vehicle dynamics: a rigid body on four suspension rays, slip-based tyres, a rear-wheel
//! drivetrain and the assists that make it drivable with a keyboard.
//!
//! A tick is `begin`, then `substeps`, then `end`. A substep turns forces into velocity, solves
//! the contacts of all cars together and then turns velocity into position. Nothing here reads `spin`, `slip` or `grounded`.

use crate::{
    DT, MAX_CARS, WHEELS,
    car::{Car, HALF, MOUNTS, RIDE_HEIGHT, SUSPENSION_REST, WHEEL_RADIUS, Wheel},
    contact::{self, Tally},
    input::{BTN_BOOST, BTN_HANDBRAKE, BTN_RESET, Input},
    level::{DECKS, Level, STOREY},
    tyre,
};
use glam::{Quat, Vec2, Vec3};

pub const SUBSTEPS: u32 = 4;
const H: f32 = DT / SUBSTEPS as f32;

mod tune {
    /// kg.
    pub const MASS: f32 = 1250.0;
    /// m/s^2.
    pub const GRAVITY: f32 = 9.81;

    // Suspension.
    /// N/m: about 1.9 Hz with a quarter of the mass.
    pub const SPRING: f32 = 44_500.0;
    /// N s/m: about 0.45 of critical, one settle after a landing.
    pub const DAMPER: f32 = 3_350.0;
    /// m: ray start above the mount, so a wheel pushed into the floor still hits.
    pub const RAY_LIFT: f32 = 0.3;
    /// m: travel limits of `Wheel.length`; MAX is also "in the air".
    pub const MIN_LENGTH: f32 = 0.12;
    pub const MAX_LENGTH: f32 = 0.42;
    /// m: the bump stop starts below this length.
    pub const BUMP_START: f32 = 0.17;
    /// N/m and N/m^2: progressive, stops a 2 m drop before the belly hits.
    pub const BUMP: f32 = 80_000.0;
    pub const BUMP_PROGRESS: f32 = 1_500_000.0;
    /// N/m of left-right difference; stiffer front keeps the limit in understeer.
    pub const ANTI_ROLL: [f32; 2] = [16_000.0, 9_000.0];
    /// Share of the height between patch and centre of mass at which lateral force acts,
    /// so the body leans without tipping.
    pub const ROLL_LIFT: f32 = 0.6;
    /// m/s: below this a tyre is static friction, so a parked car cannot creep.
    pub const STATIC_SPEED: f32 = 1.0;
    /// Gauss-Seidel passes over the static contacts.
    pub const STATIC_ITERATIONS: u32 = 8;
    /// m/s: without pedals the brakes hold below this.
    pub const HOLD_SPEED: f32 = 0.3;
    /// m/s: rolling back faster than this in a forward gear, the brake pedal brakes and does
    /// not select reverse, which would push the car on.
    pub const REVERSE_ENTRY: f32 = 1.0;

    // Drivetrain.
    /// kg m^2 per wheel, with its share of the driveline.
    pub const WHEEL_INERTIA: f32 = 1.5;
    /// rad/s: a free wheel in the air cannot exceed this.
    pub const MAX_SPIN: f32 = 200.0;
    /// (rpm, Nm). The fall to zero at the end is the limiter and sets top speed.
    pub const TORQUE: [(f32, f32); 6] = [
        (900.0, 300.0),
        (2500.0, 400.0),
        (4500.0, 460.0),
        (6000.0, 450.0),
        (7200.0, 400.0),
        (7500.0, 0.0),
    ];
    pub const IDLE_RPM: f32 = 900.0;
    pub const MAX_RPM: f32 = 7500.0;
    /// rpm the clutch lets the engine flare to from rest at full throttle.
    pub const LAUNCH_RPM: f32 = 4000.0;
    pub const GEARS: [f32; 6] = [3.2, 2.45, 2.05, 1.8, 1.62, 1.47];
    pub const REVERSE: f32 = 3.0;
    pub const FINAL: f32 = 3.7;
    pub const EFFICIENCY: f32 = 0.9;
    /// Upshift at this rpm; downshift when the lower gear would turn below DOWN_RPM.
    pub const UP_RPM: f32 = 7000.0;
    pub const DOWN_RPM: f32 = 5800.0;
    /// Nm at the crank at MAX_RPM with the throttle shut.
    pub const ENGINE_BRAKE: f32 = 45.0;
    /// Share of the rear speed difference the limited-slip removes per substep.
    pub const LSD: f32 = 0.2;
    /// N per (m/s)^2.
    pub const DRAG: f32 = 0.55;
    /// Rolling resistance as a share of load.
    pub const ROLLING: f32 = 0.012;
    /// Nm per wheel at full pedal, front and rear: 60/40.
    pub const BRAKE: [f32; 2] = [1500.0, 1000.0];
    /// Slip ratio the brakes may reach (ABS), front and rear. The rear stops well short of
    /// the peak to keep lateral grip, so braking into a corner does not swap ends.
    pub const ABS_RATIO: [f32; 2] = [0.11, 0.06];

    // Boost.
    /// Extra push as a share of drive force, and its cap in N.
    pub const BOOST: f32 = 0.35;
    pub const BOOST_MAX: f32 = 2_800.0;
    /// s from full to empty.
    pub const BOOST_DRAIN: f32 = 2.5;
    /// s of drifting from empty to full.
    pub const BOOST_FILL: f32 = 4.0;
    /// Rear slip angle (rad) and speed (m/s) that count as drifting.
    pub const DRIFT_ANGLE: f32 = 0.21;
    pub const DRIFT_SPEED: f32 = 6.0;

    // Assists.
    /// rad.
    pub const MAX_STEER: f32 = 0.62;
    pub const LOW_SPEED_STEER: f32 = 0.6;
    /// Share of the Ackermann angle in that limit. Following the front axle already turns the
    /// wheels into a corner, so all of it would push the fronts far past their peak.
    pub const ACKERMANN: f32 = 0.5;
    /// rad/s the front wheels turn at.
    pub const STEER_RATE: f32 = 2.5;
    /// Share of the front axle's travel direction added to the steering.
    pub const COUNTERSTEER: f32 = 0.9;
    pub const COUNTERSTEER_SPEED: f32 = 5.0;
    /// Rear slip ratio traction control allows when straight, and fully released.
    pub const TC_RATIO: f32 = 0.10;
    pub const TC_FREE: f32 = 0.9;
    /// Body slip (rad) where traction control starts to let go, and the range it takes.
    pub const TC_RELEASE: f32 = 0.10;
    pub const TC_RANGE: f32 = 0.25;
    /// 1/s: damping of yaw rate beyond what grip can sustain.
    pub const YAW_DAMPING: f32 = 5.0;
    /// Body slip (rad) past which a restoring moment grows, and its Nm per rad.
    pub const SLIDE_LIMIT: f32 = 0.73;
    pub const SLIDE_RESTORE: f32 = 40_000.0;
    /// Excess (rad) at which the moment stops growing, and the body slip past which the car
    /// counts as going backwards and is left alone.
    pub const SLIDE_EXCESS_MAX: f32 = 0.6;
    pub const BACKWARDS: f32 = 2.5;
    /// 1/s: yaw damping past the slide limit.
    pub const SLIDE_DAMPING: f32 = 4.0;
    /// Air control: damping 1/s, levelling and stick authority rad/s^2.
    pub const AIR_DAMPING: f32 = 1.0;
    pub const AIR_LEVEL: f32 = 4.0;
    pub const AIR_STICK: f32 = 1.5;

    /// m/s into the ground that makes a landing worth an event.
    pub const LAND_SPEED: f32 = 2.5;
    /// Ticks of standing still before a reset is allowed.
    pub const STILL_TICKS: u8 = 60;
}
pub(crate) use tune::MASS;
use tune::*;

const QUARTER: f32 = MASS * GRAVITY / 4.0;

/// A hard landing this tick, for sparks and sound.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Landing {
    pub pos: Vec3,
    pub normal: Vec3,
    /// m/s into the ground.
    pub speed: f32,
}

/// Per-tick controls, derived by `begin` from the input and the snapshot state only.
#[derive(Clone, Copy, Debug, Default)]
pub struct Controls {
    throttle: f32,
    /// 0..=1 on the pedal that drives in the current gear.
    drive: f32,
    /// 0..=1 on the pedal that brakes in the current gear.
    brake: f32,
    steer: f32,
    handbrake: bool,
    boost: bool,
    landing: Option<Landing>,
}

/// Body slip: angle of travel from the nose, positive when moving to the right of it.
fn body_slip(car: &Car) -> f32 {
    Vec2::new(car.vel.dot(car.forward()), car.vel.dot(car.right())).to_angle()
}

/// Engine rpm for a road or wheel speed (m/s) in a gear.
fn rpm_at(speed: f32, ratio: f32) -> f32 {
    speed.abs() / WHEEL_RADIUS * ratio * FINAL * 60.0 / core::f32::consts::TAU
}

fn ratio(gear: i8) -> f32 {
    if gear < 0 {
        REVERSE
    } else {
        GEARS[(gear.max(1) as usize - 1).min(GEARS.len() - 1)]
    }
}

fn torque(rpm: f32) -> f32 {
    let mut prev = TORQUE[0];
    for p in TORQUE {
        if rpm <= p.0 {
            let t = if p.0 > prev.0 {
                ((rpm - prev.0) / (p.0 - prev.0)).max(0.0)
            } else {
                1.0
            };
            return prev.1 + (p.1 - prev.1) * t;
        }
        prev = p;
    }
    prev.1
}

/// Rigid-body helper: inverse inertia of the box, applied in world space.
pub(crate) fn inv_inertia(rot: Quat, v: Vec3) -> Vec3 {
    let s = HALF * HALF;
    let inertia = Vec3::new(s.y + s.z, s.x + s.z, s.x + s.y) * (MASS / 3.0);
    rot * ((rot.conjugate() * v) / inertia)
}

/// Impulse `p` at offset `r` from the centre of mass.
fn push(car: &mut Car, r: Vec3, p: Vec3) {
    car.vel += p / MASS;
    car.ang_vel += inv_inertia(car.rot, r.cross(p));
}

/// Mass the body shows to an impulse along unit `d` at offset `r`.
fn effective_mass(rot: Quat, r: Vec3, d: Vec3) -> f32 {
    let a = r.cross(d);
    1.0 / (1.0 / MASS + a.dot(inv_inertia(rot, a)))
}

/// Upright on the nearest free spot with a way out; `others` are the cars to stay clear of.
fn reset(car: &mut Car, level: &Level, others: &[Car]) {
    let mut f = car.forward();
    f.y = 0.0;
    if f.length_squared() < 1e-4 {
        // Nose straight up or down: the roof or belly still tells the heading.
        f = car.rot * Vec3::Y * -car.forward().y.signum();
        f.y = 0.0;
    }
    let yaw = Vec2::new(-f.z, -f.x).to_angle();
    let found = level
        .way_out(car.pos, yaw, others)
        .or_else(|| Some((level.free_spot(car.pos, yaw, others)?, yaw)));
    let (pos, yaw) = found.unwrap_or_else(|| {
        // Nowhere free: stand up where it is.
        let origin = car.pos + Vec3::Y * 0.3;
        let floor = match level.raycast(origin, Vec3::NEG_Y, 50.0) {
            Some((t, _)) => origin.y - t,
            None => ((car.pos.y / STOREY).max(0.0) as usize).min(DECKS - 1) as f32 * STOREY,
        };
        (Vec3::new(car.pos.x, floor + RIDE_HEIGHT, car.pos.z), yaw)
    });
    car.pos = pos;
    car.rot = Quat::from_rotation_y(yaw);
    car.vel = Vec3::ZERO;
    car.ang_vel = Vec3::ZERO;
    car.steer = 0.0;
    car.rpm = IDLE_RPM;
    car.gear = 1;
    car.still = 0;
    car.wheels = [Wheel {
        length: SUSPENSION_REST,
        ..Wheel::default()
    }; WHEELS];
}

/// Per tick, before the substeps: reset, gearbox, steering and boost. A reset keeps clear of
/// the active cars in `others`, which must not hold this one.
pub fn begin(car: &mut Car, input: Input, level: &Level, others: &[Car]) -> Controls {
    car.still = if car.vel.length() < 0.5 && car.ang_vel.length() < 0.5 {
        (car.still + 1).min(STILL_TICKS)
    } else {
        0
    };
    if input.pressed(BTN_RESET) && car.still == STILL_TICKS {
        reset(car, level, others);
    }

    let handbrake = input.pressed(BTN_HANDBRAKE);
    let (throttle, pedal) = (input.throttle_f(), input.brake_f());
    let forward_speed = car.vel.dot(car.forward());

    // Gearbox. Shifts follow road speed, so wheelspin and a locked axle cannot confuse it.
    if car.gear == 0 {
        car.gear = 1;
    }
    let near_rest = forward_speed < 0.5 && forward_speed > -REVERSE_ENTRY;
    if car.gear > 0 && pedal > 0.0 && throttle == 0.0 && !handbrake && near_rest {
        car.gear = -1;
    } else if car.gear < 0 && (forward_speed > 0.5 || (throttle > 0.0 && forward_speed > -0.5)) {
        car.gear = 1;
    } else if car.gear > 0 {
        let rpm = rpm_at(forward_speed, ratio(car.gear));
        let rear_spin =
            (car.wheels[2].spin_vel + car.wheels[3].spin_vel) * 0.5 * WHEEL_RADIUS - forward_speed;
        let sliding =
            rear_spin > 0.25 * forward_speed.abs().max(8.0) || body_slip(car).abs() > 0.35;
        if rpm > UP_RPM && (car.gear as usize) < GEARS.len() && !sliding {
            car.gear += 1;
        } else if car.gear > 1 && rpm * ratio(car.gear - 1) / ratio(car.gear) < DOWN_RPM {
            car.gear -= 1;
        }
    }
    let (drive, brake) = if car.gear < 0 {
        (pedal, throttle)
    } else {
        (throttle, pedal)
    };

    // Steering: the player's share shrinks to what the tyres can use at this speed, and the
    // wheels otherwise point where the front axle is going.
    let speed = car.vel.length();
    let wheelbase = MOUNTS[2].z - MOUNTS[0].z;
    let ackermann = wheelbase * tyre::MU * GRAVITY / (speed * speed).max(1.0);
    let limit = (tyre::PEAK_ANGLE + ACKERMANN * ackermann).min(LOW_SPEED_STEER);
    let mut target = input.steer_f() * limit;
    let front = car.vel
        + car
            .ang_vel
            .cross(car.rot * Vec3::new(0.0, 0.0, MOUNTS[0].z));
    let (along, across) = (front.dot(car.forward()), front.dot(car.right()));
    if along > COUNTERSTEER_SPEED {
        target += COUNTERSTEER * Vec2::new(along, across).to_angle();
    }
    let target = target.clamp(-MAX_STEER, MAX_STEER);
    car.steer += (target - car.steer).clamp(-STEER_RATE * DT, STEER_RATE * DT);

    // Boost pushes the body, past the tyres, so it would drag a car held on the handbrake.
    let boost =
        input.pressed(BTN_BOOST) && !handbrake && throttle > 0.0 && car.boost > 0.0 && car.gear > 0;
    if boost {
        car.boost = (car.boost - DT / BOOST_DRAIN).max(0.0);
    }

    Controls {
        throttle,
        drive,
        brake,
        steer: input.steer_f(),
        handbrake,
        boost,
        landing: None,
    }
}

#[derive(Clone, Copy, Default)]
struct Contact {
    grounded: bool,
    /// Contact point minus centre of mass.
    r: Vec3,
    normal: Vec3,
    /// Uncapped suspension length.
    length: f32,
    load: f32,
    fwd: Vec3,
    side: Vec3,
}

/// Rays, springs and dampers. Writes wheel lengths and records a landing.
fn suspension(car: &mut Car, ctl: &mut Controls, level: &Level) -> [Contact; WHEELS] {
    let up = car.rot * Vec3::Y;
    let airborne = car.wheels.iter().all(|w| w.length >= MAX_LENGTH);
    let mut contacts = [Contact::default(); WHEELS];
    for (i, c) in contacts.iter_mut().enumerate() {
        c.length = MAX_LENGTH;
        let mount = car.pos + car.rot * MOUNTS[i];
        let reach = RAY_LIFT + MAX_LENGTH + WHEEL_RADIUS;
        let Some((t, normal)) = level.raycast(mount + up * RAY_LIFT, -up, reach) else {
            continue;
        };
        let length = t - RAY_LIFT - WHEEL_RADIUS;
        // A surface seen edge-on or from a car on its side is no road.
        if length >= MAX_LENGTH || normal.dot(up) < 0.3 {
            continue;
        }
        c.grounded = true;
        c.length = length;
        c.normal = normal;
        c.r = mount - up * (t - RAY_LIFT) - car.pos;
    }

    for (i, c) in contacts.into_iter().enumerate() {
        car.wheels[i].length = c.length.clamp(MIN_LENGTH, MAX_LENGTH);
        car.wheels[i].grounded = c.grounded;
    }

    for (i, c) in contacts.iter_mut().enumerate() {
        if !c.grounded {
            continue;
        }
        let into = -(car.vel + car.ang_vel.cross(c.r)).dot(c.normal);
        if airborne && into > LAND_SPEED && ctl.landing.is_none_or(|l| into > l.speed) {
            ctl.landing = Some(Landing {
                pos: car.pos + c.r,
                normal: c.normal,
                speed: into,
            });
        }
        let bump = (BUMP_START - c.length).max(0.0);
        // Never more damping than would stop the wheel's motion within this substep.
        let stop = into.abs() * effective_mass(car.rot, c.r, c.normal).min(MASS / 4.0) / H;
        let roll = car.wheels[i ^ 1].length - car.wheels[i].length;
        c.load = (QUARTER
            + SPRING * (SUSPENSION_REST - c.length)
            + bump * (BUMP + BUMP_PROGRESS * bump)
            + (DAMPER * into).clamp(-stop, stop)
            + ANTI_ROLL[i / 2] * roll)
            .max(0.0);
    }
    contacts
}

/// Wheel spin and tyre forces for all grounded wheels.
fn tyres(car: &mut Car, ctl: &Controls, contacts: &mut [Contact; WHEELS], slip: f32) {
    let up = car.rot * Vec3::Y;
    let right = car.right();
    let nose = car.forward();
    let forward_speed = car.vel.dot(nose);
    let reverse = car.gear < 0;
    let direction = if reverse { -1.0 } else { 1.0 };

    let held = ctl.drive == 0.0
        && (ctl.brake == 0.0 || ctl.handbrake)
        && contacts
            .iter()
            .all(|c| (car.vel + car.ang_vel.cross(c.r)).length() < HOLD_SPEED);

    // Engine torque at each rear wheel.
    let gearing = ratio(car.gear) * FINAL * EFFICIENCY;
    let driven = (car.wheels[2].spin_vel + car.wheels[3].spin_vel) * 0.5 * WHEEL_RADIUS;
    let revs = |speed: f32| {
        rpm_at(speed, ratio(car.gear))
            .max(IDLE_RPM + ctl.drive * (LAUNCH_RPM - IDLE_RPM))
            .min(MAX_RPM)
    };
    // Wheels turning against the gear must not hit the limiter, or the engine could not stop
    // a car rolling the wrong way. Engine braking follows the speed either way.
    let engine = torque(revs((driven * direction).max(0.0))) * ctl.drive;
    let rpm = revs(driven);
    let drive = direction * engine * gearing * 0.5;
    let engine_brake = if ctl.drive == 0.0 {
        ENGINE_BRAKE * gearing * 0.5 * rpm / MAX_RPM
    } else {
        0.0
    };
    let release = ((slip.abs() - TC_RELEASE) / TC_RANGE).clamp(0.0, 1.0);
    let traction = TC_RATIO + (TC_FREE - TC_RATIO) * release;

    let mut stick = [false; WHEELS];
    let mut lock = [false; WHEELS];
    let mut impulses = [(Vec3::ZERO, Vec3::ZERO); WHEELS];
    for (i, c) in contacts.iter_mut().enumerate() {
        let rear = i >= 2;
        let locked = held || (rear && ctl.handbrake);
        let brake = ctl.brake * BRAKE[i / 2] + if rear { engine_brake } else { 0.0 };
        let mut spin = car.wheels[i].spin_vel;
        if !c.grounded {
            if rear {
                spin += drive / WHEEL_INERTIA * H;
            }
            let stop = brake / WHEEL_INERTIA * H;
            spin = if locked {
                0.0
            } else {
                spin - spin.clamp(-stop, stop)
            };
            car.wheels[i].spin_vel = spin.clamp(-MAX_SPIN, MAX_SPIN);
            car.wheels[i].slip = 0.0;
            continue;
        }
        let heading = if rear {
            nose
        } else {
            let turn = Vec2::from_angle(car.steer);
            nose * turn.x + right * turn.y
        };
        c.fwd = (heading - c.normal * heading.dot(c.normal)).normalize_or_zero();
        c.side = c.fwd.cross(c.normal);
        let v = car.vel + car.ang_vel.cross(c.r);
        let (long, lat) = (v.dot(c.fwd), v.dot(c.side));
        let reference = long.abs().max(tyre::MIN_SPEED);
        let slow = Vec2::new(long, lat).length() < STATIC_SPEED;
        let grip = tyre::grip(c.load, QUARTER);
        stick[i] = slow;
        // The brake holds the wheel when it is stronger than what the engine puts into it.
        let torque = if rear { drive.abs() } else { 0.0 };
        lock[i] = locked || ctl.brake * BRAKE[i / 2] > torque;

        let angle = -lat / reference;
        let ratio_at = |spin: f32| (spin * WHEEL_RADIUS - long) / reference;
        let (force, stiffness, s) = tyre::force(ratio_at(spin), angle, grip);
        let mut fx = force.x;
        if slow && lock[i] {
            spin = 0.0;
        } else if locked {
            spin = 0.0;
            fx = tyre::force(ratio_at(spin), angle, grip).0.x;
        } else {
            // Implicit in the wheel speed: the tyre is far stiffer than the wheel is heavy.
            let k = stiffness * WHEEL_RADIUS / reference;
            let denom = WHEEL_INERTIA / H + WHEEL_RADIUS * k;
            let torque = if rear { drive } else { 0.0 };
            let mut next = spin + (torque - WHEEL_RADIUS * force.x) / denom;
            let stop = brake / denom;
            next -= next.clamp(-stop, stop);
            // ABS: braking may not slow the wheel past the peak.
            if ctl.brake > 0.0 {
                let floor = (long.abs() - ABS_RATIO[i / 2] * reference).max(0.0) / WHEEL_RADIUS;
                if long >= 0.0 && next >= 0.0 {
                    next = next.max(floor.min(spin.max(0.0)));
                } else if long < 0.0 && next <= 0.0 {
                    next = next.min((-floor).max(spin.min(0.0)));
                }
            }
            // Traction control on the driven axle.
            if rear && ctl.drive > 0.0 {
                let cap = (long * direction + traction * reference).max(0.0) / WHEEL_RADIUS;
                if next * direction > cap {
                    next = cap * direction;
                }
            }
            fx = (force.x + k * (next - spin)).clamp(-grip, grip);
            spin = next;
        }
        car.wheels[i].spin_vel = spin;
        car.wheels[i].slip = ((s - 1.0) / 1.5).clamp(0.0, 1.0);

        if !slow {
            // A tyre may remove its slip velocity within a substep but never reverse it.
            let cap = |m: f32, v: f32| m.min(MASS / 4.0) * v.abs() / H;
            let sliding = long - spin * WHEEL_RADIUS;
            let max = cap(effective_mass(car.rot, c.r, c.fwd), sliding);
            let fx = fx.clamp(-max, max);
            let r_lat = c.r - up * (c.r.dot(up) * ROLL_LIFT);
            let max = cap(effective_mass(car.rot, r_lat, c.side), lat);
            let fy = force.y.clamp(-max, max);
            impulses[i] = (c.fwd * fx * H, c.side * fy * H);
        } else if !lock[i] {
            // Slow but rolling or driving: longitudinal from the curve, lateral is static.
            let max = effective_mass(car.rot, c.r, c.fwd).min(MASS / 4.0)
                * (long - spin * WHEEL_RADIUS).abs()
                / H;
            impulses[i] = (c.fwd * fx.clamp(-max, max) * H, Vec3::ZERO);
        }
    }

    for (i, c) in contacts.iter().enumerate() {
        if c.grounded {
            let (long, lat) = impulses[i];
            push(car, c.r, long);
            push(car, c.r - up * (c.r.dot(up) * ROLL_LIFT), lat);
        }
    }

    // A light pedal holds only lightly, or a touch of brake would stop the car dead.
    let hard_locked = |i: usize| held || (i >= 2 && ctl.handbrake);

    // Static friction, solved together so that a parked car stops exactly.
    // The body does not turn while they are solved, so each wheel's response is computed once.
    let response: [[(Vec3, f32); 2]; WHEELS] = core::array::from_fn(|i| {
        let c = &contacts[i];
        [c.fwd, c.side].map(|d| {
            if !stick[i] {
                return (Vec3::ZERO, 0.0);
            }
            let arm = c.r.cross(d);
            let turn = inv_inertia(car.rot, arm);
            (turn, 1.0 / (1.0 / MASS + arm.dot(turn)))
        })
    });
    let mut total = [Vec2::ZERO; WHEELS];
    for _ in 0..STATIC_ITERATIONS {
        for (i, c) in contacts.iter().enumerate() {
            if !c.grounded || !stick[i] {
                continue;
            }
            let v = car.vel + car.ang_vel.cross(c.r);
            let mut want = total[i];
            let grip = tyre::grip(c.load, QUARTER) * H;
            if lock[i] {
                let max = if hard_locked(i) {
                    grip
                } else {
                    grip * ctl.brake
                };
                want.x -= v.dot(c.fwd) * response[i][0].1;
                want.x = want.x.clamp(-max, max);
            }
            want.y -= v.dot(c.side) * response[i][1].1;
            let want = want.clamp_length_max(grip);
            let d = want - total[i];
            total[i] = want;
            car.vel += (c.fwd * d.x + c.side * d.y) / MASS;
            car.ang_vel += response[i][0].0 * d.x + response[i][1].0 * d.y;
        }
    }

    // Limited-slip differential.
    if !ctl.handbrake {
        let d = (car.wheels[2].spin_vel - car.wheels[3].spin_vel) * 0.5 * LSD;
        car.wheels[2].spin_vel -= d;
        car.wheels[3].spin_vel += d;
    }

    // Boost pushes the body, so it is felt even when the tyres are at their limit.
    if ctl.boost && contacts[2..].iter().any(|c| c.grounded) && forward_speed > -0.5 {
        let force = (BOOST * engine * gearing / WHEEL_RADIUS).min(BOOST_MAX);
        car.vel += nose * (force / MASS * H);
    }
}

/// Yaw damping and slide recovery on the ground, attitude control in the air.
fn assists(car: &mut Car, ctl: &Controls, grounded: usize, slip: f32) {
    let up = car.rot * Vec3::Y;
    if grounded == 0 {
        car.ang_vel *= 1.0 - AIR_DAMPING * H;
        let level = up.cross(Vec3::Y) * AIR_LEVEL;
        let stick = car.right() * ((ctl.brake - ctl.throttle) * AIR_STICK)
            + car.forward() * (ctl.steer * AIR_STICK);
        car.ang_vel += (level + stick) * H;
        return;
    }
    let speed = car.vel.length();
    if grounded < 2 || speed < COUNTERSTEER_SPEED || car.gear < 0 {
        return;
    }
    let mut yaw = car.ang_vel.dot(up);
    let before = yaw;
    let sustainable = tyre::MU * GRAVITY / speed;
    yaw -= (yaw - yaw.clamp(-sustainable, sustainable)) * (YAW_DAMPING * H);
    let excess = (slip.abs() - SLIDE_LIMIT).min(SLIDE_EXCESS_MAX);
    if excess > 0.0 && slip.abs() < BACKWARDS {
        let s = HALF * HALF;
        let inertia = MASS / 3.0 * (s.x + s.z);
        // Travel left of the nose (slip < 0) wants the nose brought left, which is +yaw.
        yaw -= slip.signum() * excess * SLIDE_RESTORE / inertia * H;
        // Stop the rotation that is opening the slide further.
        if yaw * slip > 0.0 {
            yaw -= yaw * (SLIDE_DAMPING * H);
        }
    }
    car.ang_vel += up * (yaw - before);
}

/// Forces into velocity, for one substep.
fn substep(car: &mut Car, ctl: &mut Controls, level: &Level) {
    let slip = if car.vel.length() > 3.0 && car.gear > 0 {
        body_slip(car)
    } else {
        0.0
    };
    let mut contacts = suspension(car, ctl, level);

    car.vel.y -= GRAVITY * H;
    let grounded = contacts.iter().filter(|c| c.grounded).count();
    for c in contacts.iter().filter(|c| c.grounded) {
        push(car, c.r, c.normal * (c.load * H));
    }
    let speed = car.vel.length();
    if speed > 0.0 {
        let load: f32 = contacts.iter().map(|c| c.load).sum();
        let drag = (DRAG * speed * speed + ROLLING * load) * H / MASS;
        car.vel -= car.vel * (drag / speed).min(1.0);
    }
    tyres(car, ctl, &mut contacts, slip);
    assists(car, ctl, grounded, slip);
}

/// Velocity into position, for one substep. `push` is the contact solver's pseudo velocity
/// (linear, angular), which moves the body without speeding it up.
fn integrate(car: &mut Car, push: (Vec3, Vec3)) {
    car.pos += (car.vel + push.0) * H;
    let spin = Quat::from_vec4(((car.ang_vel + push.1) * (0.5 * H)).extend(0.0));
    let dq = spin * car.rot;
    car.rot = Quat::from_vec4(glam::Vec4::from(car.rot) + glam::Vec4::from(dq)).normalize();
}

/// The substeps of one tick for all cars together, so they can collide. At most MAX_CARS.
pub(crate) fn substeps(cars: &mut [Car], ctl: &mut [Controls], level: &Level, tally: &mut Tally) {
    for _ in 0..SUBSTEPS {
        let mut start = [(Vec3::ZERO, Vec3::ZERO); MAX_CARS];
        for ((car, ctl), start) in cars.iter_mut().zip(ctl.iter_mut()).zip(&mut start) {
            if car.active {
                *start = (car.vel, car.ang_vel);
                substep(car, ctl, level);
            }
        }
        let pushes = contact::solve(cars, &start, level, tally);
        for (car, push) in cars.iter_mut().zip(pushes) {
            if car.active {
                integrate(car, push);
            }
        }
    }
}

/// Per tick, after the substeps: engine note, wheel visuals, boost refill.
pub fn end(car: &mut Car, ctl: &Controls) -> Option<Landing> {
    let driven = (car.wheels[2].spin_vel + car.wheels[3].spin_vel) * 0.5 * WHEEL_RADIUS;
    let target = rpm_at(driven, ratio(car.gear))
        .max(IDLE_RPM + ctl.drive * (LAUNCH_RPM - IDLE_RPM) * 0.5)
        .min(MAX_RPM);
    car.rpm += (target - car.rpm) * 0.35;

    let rear = car.vel
        + car
            .ang_vel
            .cross(car.rot * Vec3::new(0.0, 0.0, MOUNTS[2].z));
    let angle = Vec2::new(rear.dot(car.forward()).abs(), rear.dot(car.right()).abs()).to_angle();
    let grounded = car.wheels[2].length < MAX_LENGTH || car.wheels[3].length < MAX_LENGTH;
    if grounded && car.gear > 0 && rear.length() > DRIFT_SPEED && angle > DRIFT_ANGLE {
        car.boost = (car.boost + DT / BOOST_FILL).min(1.0);
    }
    for w in &mut car.wheels {
        w.spin = (w.spin + w.spin_vel * DT) % core::f32::consts::TAU;
    }
    ctl.landing
}

/// One tick for an active car on its own.
pub fn step(car: &mut Car, input: Input, level: &Level) -> Option<Landing> {
    let mut ctl = [begin(car, input, level, &[])];
    substeps(
        core::slice::from_mut(car),
        &mut ctl,
        level,
        &mut Tally::new(),
    );
    end(car, &ctl[0])
}

#[cfg(test)]
mod tests {
    extern crate std;

    use super::*;
    use crate::{
        MAX_CARS, TICK_HZ,
        level::RAMP_Z,
        world::{EventKind, World},
    };
    use core::f32::consts::{FRAC_PI_2, PI};
    use std::{println, vec::Vec};

    fn input(steer: i8, throttle: u8, brake: u8, buttons: u8) -> Input {
        Input {
            steer,
            throttle,
            brake,
            buttons,
        }
    }
    const IDLE: Input = Input {
        steer: 0,
        throttle: 0,
        brake: 0,
        buttons: 0,
    };
    const GAS: Input = Input {
        steer: 0,
        throttle: 255,
        brake: 0,
        buttons: 0,
    };

    fn world(level: Level, car: Car) -> World {
        let mut w = World::new(level);
        w.cars[0] = car;
        w
    }
    fn flat() -> World {
        world(Level::flat(), Car::at(Vec3::ZERO, 0.0))
    }
    fn tick(w: &mut World, i: Input) -> Car {
        let mut inputs = [IDLE; MAX_CARS];
        inputs[0] = i;
        w.step(&inputs);
        w.cars[0]
    }
    fn run(w: &mut World, i: Input, seconds: f32) -> Car {
        for _ in 0..(seconds * TICK_HZ as f32) as u32 {
            tick(w, i);
        }
        w.cars[0]
    }
    /// Full throttle until the car does `kmh`.
    fn reach(w: &mut World, kmh: f32) -> u32 {
        for t in 1..3600 {
            if tick(w, GAS).vel.length() >= kmh / 3.6 {
                return t;
            }
        }
        panic!("never reached {kmh} km/h: {}", w.cars[0].vel.length() * 3.6);
    }
    /// Angle between nose and travel in degrees, positive when travelling right of the nose.
    fn slip_deg(c: &Car) -> f32 {
        body_slip(c).to_degrees()
    }

    fn stays_put(mut w: World, i: Input) {
        run(&mut w, i, 1.0);
        let start = w.cars[0].pos;
        let mut worst = 0.0f32;
        for _ in 0..600 {
            worst = worst.max(tick(&mut w, i).pos.distance(start));
        }
        println!("moved {} mm", worst * 1000.0);
        assert!(worst <= 0.001, "moved {worst} m");
        assert!(up_y(&w.cars[0]) > 0.95);
    }

    fn up_y(c: &Car) -> f32 {
        (c.rot * Vec3::Y).y
    }

    /// Half way up the first ramp, nose up or across.
    fn on_ramp(yaw: f32) -> World {
        let level = Level::deck9();
        let ramp = *level
            .boxes()
            .iter()
            .find(|b| b.kind == crate::level::BoxKind::Ramp)
            .unwrap();
        let mut car = Car::at(Vec3::ZERO, 0.0);
        car.rot = ramp.rot * Quat::from_rotation_y(yaw);
        car.pos = Vec3::new(0.0, 0.5 * STOREY, RAMP_Z) + ramp.rot * Vec3::Y * RIDE_HEIGHT;
        world(level, car)
    }

    #[test]
    fn rests_on_the_flat() {
        stays_put(flat(), IDLE);
    }
    #[test]
    fn rests_on_a_ramp_with_the_handbrake() {
        stays_put(on_ramp(-FRAC_PI_2), input(0, 0, 0, BTN_HANDBRAKE));
    }
    #[test]
    fn rests_on_a_ramp_with_no_input() {
        stays_put(on_ramp(-FRAC_PI_2), IDLE);
    }
    #[test]
    fn rests_across_a_ramp() {
        stays_put(on_ramp(0.3), IDLE);
    }

    #[test]
    fn accelerates_to_100_in_4_to_5_seconds() {
        let t = reach(&mut flat(), 100.0) as f32 / TICK_HZ as f32;
        println!("0-100 km/h: {t} s");
        assert!((4.0..=5.0).contains(&t), "{t} s");
    }

    #[test]
    fn top_speed_is_160_to_180() {
        let c = run(&mut flat(), GAS, 60.0);
        let kmh = c.vel.length() * 3.6;
        println!("top speed {kmh} km/h, gear {}", c.gear);
        assert!((160.0..=180.0).contains(&kmh), "{kmh}");
    }

    #[test]
    fn boost_cannot_pass_70() {
        let mut w = flat();
        let mut top = 0.0f32;
        for _ in 0..3600 {
            w.cars[0].boost = 1.0;
            top = top.max(tick(&mut w, input(0, 255, 0, BTN_BOOST)).vel.length());
        }
        println!("top speed with endless boost {} km/h", top * 3.6);
        assert!(top <= 70.0, "{top}");
    }

    #[test]
    fn brakes_from_100_in_under_50_m_and_straight() {
        let mut w = flat();
        reach(&mut w, 100.0);
        let start = w.cars[0];
        let mut c = start;
        for _ in 0..600 {
            c = tick(&mut w, input(0, 0, 255, 0));
            if c.vel.dot(c.forward()) < 0.5 {
                break;
            }
        }
        let distance = c.pos.distance(start.pos);
        let turned = c.forward().angle_between(start.forward()).to_degrees();
        println!("100-0: {distance} m, heading change {turned} deg");
        assert!(distance < 50.0, "{distance} m");
        assert!(turned < 3.0, "{turned} deg");
    }

    /// Drives ramp `deck` at 50 km/h along its centre line, `up` or down.
    fn ramp(deck: usize, up: bool) {
        let side = if deck.is_multiple_of(2) { 1.0 } else { -1.0 };
        let dir = if up { side } else { -side };
        let (from, to) = if up {
            (deck, deck + 1)
        } else {
            (deck + 1, deck)
        };
        let z = side * RAMP_Z;
        let start = Vec3::new(-24.0 * dir, from as f32 * STOREY, z);
        let mut car = Car::at(start, -dir * FRAC_PI_2);
        car.vel = Vec3::X * dir * 14.0;
        let level = Level::deck9();
        let mut w = world(level.clone(), car);
        let mut c = car;
        for _ in 0..600 {
            let want = Vec3::new(dir * 10.0, 0.0, z - c.pos.z).normalize();
            let steer = (c.right().dot(want) * 300.0).clamp(-127.0, 127.0) as i8;
            let throttle = ((14.0 - c.vel.length()) * 200.0).clamp(0.0, 255.0) as u8;
            c = tick(&mut w, input(steer, throttle, 0, 0));
            assert!(up_y(&c) > 0.7, "rolled at {}", c.pos);
            let floor = level.raycast(c.pos, Vec3::NEG_Y, 10.0);
            let clear = floor.map(|(t, _)| t);
            assert!(
                clear.is_some_and(|t| t > 0.35 && t < 1.5),
                "clearance {clear:?} at {}",
                c.pos
            );
            if c.pos.x * dir > 22.0 {
                break;
            }
        }
        assert!(c.pos.x * dir > 22.0, "did not get across: {}", c.pos);
        let height = c.pos.y - to as f32 * STOREY;
        println!("ramp {deck} up={up}: ended {height} above deck {to}");
        assert!((height - RIDE_HEIGHT).abs() < 0.15, "{}", c.pos);
    }

    #[test]
    fn ramp_0_up() {
        ramp(0, true);
    }
    #[test]
    fn ramp_0_down() {
        ramp(0, false);
    }
    #[test]
    fn ramp_1_up() {
        ramp(1, true);
    }
    #[test]
    fn ramp_1_down() {
        ramp(1, false);
    }
    #[test]
    fn ramp_2_up() {
        ramp(2, true);
    }
    #[test]
    fn ramp_2_down() {
        ramp(2, false);
    }

    /// Handbrake turn at 60 km/h, then full throttle held into the turn for `seconds`.
    /// Returns the world and the slip per tick after the handbrake is let go.
    fn drift(side: i8, seconds: f32) -> (World, Vec<f32>) {
        let mut w = flat();
        reach(&mut w, 60.0);
        run(&mut w, input(127 * side, 0, 0, BTN_HANDBRAKE), 0.5);
        let slips = (0..(seconds * 60.0) as u32)
            .map(|_| slip_deg(&tick(&mut w, input(127 * side, 255, 0, 0))))
            .collect();
        (w, slips)
    }

    #[test]
    fn handbrake_turn_becomes_a_held_drift_both_ways() {
        let (w, right) = drift(1, 5.0);
        let (_, left) = drift(-1, 5.0);
        for (t, s) in right.iter().enumerate().step_by(15) {
            println!("{:.2} s slip {s}", t as f32 / 60.0);
        }
        println!("end speed {} km/h", w.cars[0].vel.length() * 3.6);
        // One second to settle, then three seconds in the band. A right turn travels left of
        // the nose, which is negative slip.
        let held = &right[60..240];
        let (lo, hi) = held
            .iter()
            .fold((f32::MAX, f32::MIN), |(l, h), s| (l.min(-s), h.max(-s)));
        println!("drift band {lo}..{hi} deg");
        assert!(lo >= 25.0 && hi <= 50.0, "{lo}..{hi}");
        for (r, l) in right.iter().zip(&left) {
            assert!((r + l).abs() <= 1.0, "right {r} left {l}");
        }
    }

    #[test]
    fn letting_go_of_a_drift_straightens_without_spinning() {
        let (mut w, _) = drift(1, 2.0);
        let mut worst = 0.0f32;
        let mut c = w.cars[0];
        for _ in 0..180 {
            c = tick(&mut w, IDLE);
            if c.vel.length() > 1.0 {
                worst = worst.max(slip_deg(&c).abs());
            }
        }
        println!("worst slip after release {worst}, final {}", slip_deg(&c));
        assert!(worst < 90.0, "{worst}");
        assert!(slip_deg(&c).abs() < 5.0 && c.ang_vel.length() < 0.2);
    }

    #[test]
    fn full_throttle_and_lock_from_rest_never_spins() {
        let mut w = flat();
        let mut worst = 0.0f32;
        for _ in 0..600 {
            let c = tick(&mut w, input(127, 255, 0, 0));
            if c.vel.length() > 5.0 {
                worst = worst.max(slip_deg(&c).abs());
            }
        }
        println!("worst slip {worst}, speed {}", w.cars[0].vel.length() * 3.6);
        assert!(worst < 90.0, "{worst}");
    }

    #[test]
    fn a_hard_turn_at_80_does_not_lift() {
        let mut w = flat();
        reach(&mut w, 80.0);
        let start = w.cars[0].forward();
        let mut lowest = 1.0f32;
        let mut turned = 0.0f32;
        for _ in 0..240 {
            let throttle = if w.cars[0].vel.length() < 22.2 {
                255
            } else {
                0
            };
            let c = tick(&mut w, input(127, throttle, 0, 0));
            lowest = lowest.min(up_y(&c));
            turned += c.ang_vel.y.abs() / 60.0;
        }
        let c = w.cars[0];
        println!(
            "up.y {lowest}, turned {turned} rad, from {start} to {}",
            c.forward()
        );
        assert!(lowest > 0.95, "{lowest}");
        assert!(turned > 1.0, "did not actually turn: {turned}");
    }

    #[test]
    fn brake_reverses_and_throttle_returns() {
        let mut w = flat();
        let c = run(&mut w, input(0, 0, 255, 0), 3.0);
        assert!(c.gear == -1 && c.vel.dot(c.forward()) < -3.0, "{c:?}");
        let c = run(&mut w, GAS, 4.0);
        assert!(c.gear >= 1 && c.vel.dot(c.forward()) > 3.0, "{c:?}");
    }

    #[test]
    fn boost_drains_in_two_and_a_half_seconds() {
        let mut w = flat();
        let mut plain = flat();
        let mut t = 0;
        while w.cars[0].boost > 1e-4 && t < 600 {
            tick(&mut w, input(0, 255, 0, BTN_BOOST));
            tick(&mut plain, GAS);
            t += 1;
        }
        let gain = w.cars[0].vel.length() / plain.cars[0].vel.length();
        println!(
            "boost empty after {} s, speed ratio {gain}",
            t as f32 / 60.0
        );
        assert!((144..=156).contains(&t), "{t} ticks");
        assert!(gain > 1.15, "{gain}");
    }

    #[test]
    fn drifting_refills_boost() {
        let (mut w, _) = drift(1, 0.0);
        w.cars[0].boost = 0.0;
        let c = run(&mut w, input(127, 255, 0, 0), 4.0);
        println!("boost after 4 s of drift {}", c.boost);
        assert!(c.boost > 0.7, "{}", c.boost);
        let mut w = flat();
        reach(&mut w, 60.0);
        w.cars[0].boost = 0.5;
        assert_eq!(run(&mut w, GAS, 2.0).boost, 0.5);
    }

    #[test]
    fn seams_are_smooth_at_100() {
        let mut car = Car::at(Vec3::new(-75.0, 0.0, -1.5), -FRAC_PI_2);
        car.vel = Vec3::X * 27.8;
        car.gear = 4;
        let mut w = world(Level::tiled(), car);
        let mut worst = 0.0f32;
        // A slow drift sideways takes the wheels across the lengthwise seam too.
        w.cars[0].vel.z = 0.5;
        for _ in 0..240 {
            let throttle = if w.cars[0].vel.length() < 27.8 {
                255
            } else {
                0
            };
            let c = tick(&mut w, input(0, throttle, 0, 0));
            worst = worst.max(c.vel.y.abs());
        }
        assert!(w.cars[0].pos.x > 30.0, "{}", w.cars[0].pos);
        println!("worst vertical speed over seams {worst} m/s");
        assert!(worst < 0.1, "{worst}");
    }

    #[test]
    fn upside_down_resets_after_a_second_and_not_before() {
        let mut w = flat();
        let car = &mut w.cars[0];
        car.pos = Vec3::new(1.0, 1.0, 2.0);
        car.rot = Quat::from_rotation_y(1.0) * Quat::from_rotation_z(PI);
        for wheel in &mut car.wheels {
            wheel.length = 0.42;
        }
        let mut c = w.cars[0];
        let mut t = 0;
        while up_y(&c) < 0.0 && t < 300 {
            c = tick(&mut w, input(0, 0, 0, BTN_RESET));
            t += 1;
        }
        // It falls, then has to lie still for a second.
        assert!((60..180).contains(&t), "reset at tick {t}");
        assert!(up_y(&c) > 0.999 && c.still == 0, "{c:?}");
        assert!(
            (c.pos - Vec3::new(1.0, RIDE_HEIGHT, 2.0)).length() < 0.02,
            "{}",
            c.pos
        );
        let heading = Quat::from_rotation_y(1.0) * Vec3::NEG_Z;
        assert!(c.forward().dot(heading) > 0.999, "{}", c.forward());
    }

    /// The lanes beside every ramp, on the deck it starts from and the deck it reaches.
    #[test]
    fn a_reset_beside_a_ramp_leaves_a_way_out() {
        use crate::level::{BoxKind, RAMP_HALF_Z};
        let level = Level::deck9();
        let ramps = level.boxes().iter().filter(|b| b.kind == BoxKind::Ramp);
        let (mut n, mut stuck) = (0, Vec::new());
        for ramp in ramps {
            for deck in [ramp.deck, ramp.deck + 1] {
                for x in [0.0, 9.0] {
                    for beside in [-1.7, 1.2, 4.5] {
                        let z = ramp.center.z + f32::signum(beside) * RAMP_HALF_Z + beside;
                        let at = Vec3::new(x, deck as f32 * STOREY, z);
                        for k in [1, 4, 9, 15] {
                            let mut car = Car::at(at, k as f32 * PI / 8.0);
                            car.still = 60;
                            let mut w = world(level.clone(), car);
                            let stood = tick(&mut w, input(0, 0, 0, BTN_RESET));
                            let out = [GAS, input(0, 0, 255, 0)].iter().any(|&pedal| {
                                let mut w = world(level.clone(), stood);
                                (0..4 * TICK_HZ)
                                    .any(|_| tick(&mut w, pedal).pos.distance(stood.pos) >= 10.0)
                            });
                            n += 1;
                            if !out {
                                stuck.push((deck, x, z, k, stood.pos));
                            }
                        }
                    }
                }
            }
        }
        let first = &stuck[..stuck.len().min(20)];
        assert!(stuck.is_empty(), "{} of {n} stuck: {first:?}", stuck.len());
    }

    #[test]
    fn a_reset_on_the_open_floor_keeps_the_heading() {
        let keeps = |level: Level, at: Vec3, k: u8| {
            let yaw = f32::from(k) * PI / 8.0;
            let mut car = Car::at(at, yaw);
            car.still = 60;
            let c = tick(&mut world(level, car), input(0, 0, 0, BTN_RESET));
            let heading = Quat::from_rotation_y(yaw) * Vec3::NEG_Z;
            assert!(
                c.forward().dot(heading) > 0.999,
                "{at} {k}: {}",
                c.forward()
            );
        };
        let roof = Vec3::Y * (3.0 * STOREY);
        for k in 0..16 {
            keeps(Level::flat(), Vec3::ZERO, k);
            keeps(Level::deck9(), roof, k);
        }
        // The middle aisle of deck 9, along and across it.
        for k in [0, 4, 8, 12] {
            keeps(Level::deck9(), Vec3::ZERO, k);
        }
    }

    #[test]
    fn a_two_metre_drop_lands_once() {
        let mut car = Car::at(Vec3::Y * 2.0, 0.0);
        car.wheels = [Wheel {
            length: 0.42,
            ..Wheel::default()
        }; 4];
        let mut w = world(Level::flat(), car);
        let mut landings = Vec::new();
        let mut bottom = f32::MAX;
        for t in 0..300 {
            let c = tick(&mut w, IDLE);
            landings.extend(
                w.events()
                    .iter()
                    .filter(|e| e.kind == EventKind::Land)
                    .map(|e| (t, e.strength)),
            );
            for x in [-HALF.x, HALF.x] {
                for z in [-HALF.z, HALF.z] {
                    bottom =
                        bottom.min((c.body_matrix().transform_point3(Vec3::new(x, -HALF.y, z))).y);
                }
            }
        }
        println!("landings {landings:?}, lowest corner {bottom} m");
        assert!(!landings.is_empty() && landings.last().unwrap().0 - landings[0].0 <= 3);
        assert!(bottom > -0.05, "{bottom}");
        assert!((w.cars[0].pos.y - RIDE_HEIGHT).abs() < 0.01);
    }

    /// Flat ground, rolling backwards at `speed` with the wheels turning to match.
    fn backwards(speed: f32, gear: i8) -> World {
        let mut w = flat();
        let c = &mut w.cars[0];
        c.vel = Vec3::Z * speed;
        c.gear = gear;
        for wheel in &mut c.wheels {
            wheel.spin_vel = -speed / WHEEL_RADIUS;
        }
        w
    }

    /// m/s lost backwards from `speed` after `seconds` of `i`.
    fn lost(speed: f32, gear: i8, i: Input, seconds: f32) -> f32 {
        let c = run(&mut backwards(speed, gear), i, seconds);
        speed + c.vel.dot(c.forward())
    }

    fn pedal_beats_coasting(speed: f32, gear: i8, i: Input, seconds: f32) {
        let coast = lost(speed, gear, IDLE, seconds);
        let pedal = lost(speed, gear, i, seconds);
        println!("{speed} m/s back, gear {gear}: coast lost {coast}, pedal lost {pedal}");
        assert!(pedal > 2.0 * coast && pedal > 6.0, "{pedal} vs {coast}");
    }

    #[test]
    fn throttle_slows_a_car_rolling_backwards_fast() {
        pedal_beats_coasting(30.0, 1, GAS, 3.0);
    }
    #[test]
    fn brake_slows_a_car_rolling_backwards_fast() {
        pedal_beats_coasting(30.0, 1, input(0, 0, 255, 0), 3.0);
    }
    #[test]
    fn brake_slows_a_car_rolling_backwards_in_a_forward_gear() {
        pedal_beats_coasting(15.0, 1, input(0, 0, 255, 0), 1.0);
    }
    #[test]
    fn throttle_brakes_a_car_reversing_fast() {
        pedal_beats_coasting(30.0, -1, GAS, 3.0);
    }

    #[test]
    fn full_brake_holds_on_a_ramp_against_a_little_throttle() {
        stays_put(on_ramp(FRAC_PI_2), input(0, 8, 255, 0));
    }

    #[test]
    fn a_light_brake_at_walking_pace_does_not_jerk() {
        let mut w = flat();
        w.cars[0].vel = Vec3::NEG_Z * 0.9;
        for wheel in &mut w.cars[0].wheels {
            wheel.spin_vel = 0.9 / WHEEL_RADIUS;
        }
        let c = tick(&mut w, input(0, 0, 25, 0));
        let speed = c.vel.dot(c.forward());
        println!("0.9 m/s after one tick of 10% brake: {speed}");
        assert!(c.gear == 1 && speed > 0.85 && speed < 0.9, "{speed}");
    }

    #[test]
    fn boost_does_not_creep_against_the_handbrake() {
        let mut w = flat();
        let i = input(0, 255, 0, BTN_HANDBRAKE | BTN_BOOST);
        run(&mut w, i, 1.0);
        assert_eq!(w.cars[0].boost, 1.0);
        stays_put(w, i);
    }

    #[test]
    fn reverse_gear_rolling_forward_returns_to_first() {
        let mut w = flat();
        w.cars[0].vel = Vec3::NEG_Z * 10.0;
        w.cars[0].gear = -1;
        assert_eq!(tick(&mut w, IDLE).gear, 1);
    }

    /// Eight cars on the deck, driven by a script that uses every control. With `scramble`, the
    /// output-only wheel fields are garbage before every tick, as after a rewind to a snapshot.
    fn scripted(scramble: bool) -> [Car; MAX_CARS] {
        let mut hits = [false; 2];
        let mut w = World::new(Level::deck9());
        (0..MAX_CARS).for_each(|slot| w.spawn(slot));
        for t in 0..3000u32 {
            if scramble {
                for (slot, c) in w.cars.iter_mut().enumerate() {
                    for (i, wheel) in c.wheels.iter_mut().enumerate() {
                        let n = t as usize + slot * 3 + i;
                        wheel.spin = [f32::NAN, 1e9, -3.0][n % 3];
                        wheel.slip = [1.0, f32::NAN, 0.0][n % 3];
                        wheel.grounded = n.is_multiple_of(2);
                    }
                }
            }
            let mut inputs = [IDLE; MAX_CARS];
            for (slot, i) in inputs.iter_mut().enumerate() {
                let phase = (t / 45 + slot as u32 * 5) % 11;
                *i = match phase {
                    0..=2 => input((slot as i8 - 4) * 20, 255, 0, 0),
                    3 => input(127, 255, 0, BTN_BOOST),
                    4 => input(-127, 0, 0, BTN_HANDBRAKE),
                    5 => input(-127, 255, 0, 0),
                    6 => input(0, 0, 255, 0),
                    7 => input(60, 0, 200, 0),
                    8 => input(0, 30, 90, 0),
                    9 => input(0, 0, 0, BTN_RESET),
                    _ => IDLE,
                };
            }
            w.step(&inputs);
            for e in w.events() {
                hits[0] |= e.kind == EventKind::Scrape;
                hits[1] |= e.kind == EventKind::Crash;
            }
        }
        // The comparison has to cover cars in contact.
        assert_eq!(hits, [true; 2]);
        w.cars
    }

    #[test]
    fn output_only_wheel_fields_never_feed_back() {
        let bits = |c: &Car| {
            let mut v = Vec::new();
            v.extend(c.pos.to_array().map(f32::to_bits));
            v.extend(c.rot.to_array().map(f32::to_bits));
            v.extend(c.vel.to_array().map(f32::to_bits));
            v.extend(c.ang_vel.to_array().map(f32::to_bits));
            v.extend([c.steer, c.rpm, c.boost].map(f32::to_bits));
            v.extend([c.gear as u32, u32::from(c.still)]);
            for w in &c.wheels {
                v.extend([w.length, w.spin_vel].map(f32::to_bits));
            }
            v
        };
        for (slot, (a, b)) in scripted(false).iter().zip(&scripted(true)).enumerate() {
            assert_eq!(bits(a), bits(b), "car {slot}");
        }
    }
}
