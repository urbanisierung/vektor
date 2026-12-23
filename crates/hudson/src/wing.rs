//! The Kite and the Heron: forces on a light aircraft with a high wing and a propeller in front.
//! Coefficients are those of a Cessna 172 (Roskam, Airplane Flight Dynamics, appendix B), drag and pull fitted to its
//! handbook: see the tests. Each half of the wing stalls by itself, which is what drops a wing and makes it spin.

use crate::body::{Body, Foot, Frame, GRAVITY, Push, Stick};
use crate::maths::{sin, smooth, sqrt};
use netplay::glam::Vec3;

const CHORD: f32 = 1.49;
const SPAN: f32 = 10.9;
pub const AREA: f32 = 16.2;
/// Lift per radian, and without any angle.
const SLOPE: f32 = 5.14;
const LIFT: f32 = 0.31;
const FLAP_LIFT: f32 = 0.5;
/// Metres squared that the propeller sweeps.
const PROPELLER: f32 = 2.8;
/// How far the rudders go, radians: ailerons, elevator, rudder.
const AILERON: f32 = 0.30;
const ELEVATOR: f32 = 0.42;
const RUDDER: f32 = 0.28;

pub struct Wing {
    pub frame: Frame,
    /// Drag without lift, and per lift squared.
    drag: f32,
    induced: f32,
    /// Of the pull.
    engine: f32,
}

const HULL: [(Vec3, f32); 7] = [
    (Vec3::new(0.0, 0.0, -2.2), 0.45),
    (Vec3::new(0.0, 0.1, 0.0), 0.6),
    (Vec3::new(0.0, 0.4, 5.0), 0.2),
    (Vec3::new(-5.2, 0.9, -0.2), 0.2),
    (Vec3::new(5.2, 0.9, -0.2), 0.2),
    (Vec3::new(0.0, 0.9, -0.2), 0.3),
    (Vec3::new(0.0, 1.5, 4.8), 0.2),
];
const fn foot(x: f32, y: f32, z: f32, steers: bool) -> Foot {
    Foot {
        at: Vec3::new(x, y, z),
        spring: 45_000.0,
        damp: 5000.0,
        steers,
        rolls: true,
    }
}
pub static KITE: Wing = Wing {
    frame: Frame {
        mass: 1043.0,
        inertia: Vec3::new(1825.0, 2667.0, 1285.0),
        feet: &[
            foot(0.0, -1.35, -1.6, true),
            foot(-1.3, -1.35, 0.45, false),
            foot(1.3, -1.35, 0.45, false),
        ],
        hull: &HULL,
    },
    drag: 0.031,
    induced: 0.060,
    engine: 1.0,
};
/// On floats: heavier, more drag, a stronger engine. Its feet are the floats' keels, for when they meet land.
pub static HERON: Wing = Wing {
    frame: Frame {
        mass: 1110.0,
        inertia: Vec3::new(2350.0, 3200.0, 1700.0),
        feet: &[
            skid(-1.25, -1.6),
            skid(1.25, -1.6),
            skid(-1.25, 1.6),
            skid(1.25, 1.6),
        ],
        hull: &HULL,
    },
    drag: 0.044,
    induced: 0.060,
    engine: 1.18,
};
const fn skid(x: f32, z: f32) -> Foot {
    Foot {
        at: Vec3::new(x, -1.62, z),
        spring: 60_000.0,
        damp: 7000.0,
        steers: false,
        rolls: false,
    }
}

/// The angle at which the wing lets go.
fn stall_angle(flaps: f32) -> f32 {
    0.258 - 0.03 * flaps
}
/// Newton at full power.
fn pull(speed: f32) -> f32 {
    let v = speed.min(90.0);
    (0.244 * v * v - 44.1 * v + 3193.0).min(2500.0)
}

/// Lift of a part of the wing, and how far it has let go, 0..1.
fn lift(alpha: f32, flaps: f32) -> (f32, f32) {
    let stall = stall_angle(flaps);
    let clean = LIFT + FLAP_LIFT * flaps + SLOPE * alpha;
    let past = if alpha > 0.0 {
        alpha - stall
    } else {
        -alpha - 0.27
    };
    let gone = smooth(0.0, 0.15, past);
    (clean + (1.15 * sin(2.0 * alpha) - clean) * gone, gone)
}

/// Air speed (m/s) at which it stalls in level flight.
pub fn stall_speed(body: &Body, wing: &Wing) -> f32 {
    let most = LIFT + FLAP_LIFT * body.flaps + SLOPE * stall_angle(body.flaps) - 0.06;
    sqrt(2.0 * wing.frame.mass * GRAVITY / (body.density() * AREA * most))
}

/// The angle of attack that lifts `newton`, and the elevator that holds it, -1..1. Never closer to the stall than
/// is safe.
pub fn hold(body: &Body, wing: &Wing, newton: f32) -> (f32, f32) {
    let (speed, ..) = body.air();
    let press = 0.5 * body.density() * speed * speed * AREA;
    let tail = press + 0.7 * pull(speed) * wing.engine * body.power / PROPELLER * AREA;
    let wanted = newton / press.max(1.0) - LIFT - FLAP_LIFT * body.flaps;
    let alpha = (wanted / SLOPE).clamp(-0.12, stall_angle(body.flaps) * 0.82);
    (
        alpha,
        (0.89 * alpha - 0.02 + 0.05 * body.flaps) / (1.28 * ELEVATOR) * press / tail.max(1.0),
    )
}

/// `height` is that of the body over what lies below.
pub fn push(body: &mut Body, wing: &Wing, stick: Stick, height: f32, dt: f32, out: &mut Push) {
    body.power += (stick.throttle - body.power) * 1.8 * dt;
    let (speed, alpha, beta) = body.air();
    let density = body.density();
    let dynamic = 0.5 * density * speed * speed;
    let press = dynamic * AREA;
    let v = speed.max(12.0);
    // Roll, pitch and yaw rate as the books have them: right wing down, nose up, nose right.
    let (p, q, r) = (-body.spin.z, body.spin.x, -body.spin.y);
    let (pn, qn, rn) = (
        p * SPAN / (2.0 * v),
        q * CHORD / (2.0 * v),
        r * SPAN / (2.0 * v),
    );
    let trim = body.trim.clamp(-0.5, 0.5);
    let (aileron, elevator, rudder) = (
        stick.roll * AILERON,
        (stick.pitch + trim).clamp(-1.0, 1.0) * ELEVATOR,
        stick.rudder * RUDDER,
    );
    let flaps = body.flaps;

    // Pull, and the brake of a propeller that the air has to turn.
    let thin = density / 1.225;
    let thrust = pull(speed) * wing.engine * body.power * thin;
    let idle = 0.020 * (1.0 - body.power * 3.0).max(0.0);
    // The propeller blows over the tail.
    let blown = thrust / PROPELLER;
    let tail = (dynamic + 0.7 * blown) * AREA;

    // The half that goes down meets the air at a larger angle and lets go first.
    let sides = [(-1.0_f32, alpha - pn * 0.5), (1.0, alpha + pn * 0.5)];
    let (mut up, mut gone, mut drop, mut drag_side) = (0.0, 0.0, 0.0, 0.0);
    for (side, a) in sides {
        let (l, g) = lift(a, flaps);
        let clean = LIFT + FLAP_LIFT * flaps + SLOPE * a;
        let fast = 1.0 - side * rn;
        up += 0.5 * l * fast;
        gone += 0.5 * g;
        drop += side * (clean - l) * 0.070;
        drag_side += side * g * sin(a.abs().min(1.57)) * 0.11;
    }
    // Close to the ground the air cannot turn down behind the wing.
    let h = 16.0 * (height + 0.9).max(0.3) / SPAN;
    let near = h * h / (1.0 + h * h);
    let cl = up * (1.0 + 0.08 * (1.0 - near)) + 3.9 * qn;
    let drag = wing.drag
        + idle
        + wing.induced * near * cl * cl
        + 0.045 * flaps
        + 0.2 * gone
        + 1.4 * gone * sin(alpha.abs().min(1.57)) * sin(alpha.abs().min(1.57));
    let side = -0.31 * beta + 0.21 * rn;

    let through = (body.vel - body.wind).normalize_or_zero();
    let right = body.rot * Vec3::X;
    let lift_way = right.cross(through).normalize_or_zero();
    let forward = body.rot * Vec3::NEG_Z;
    out.force += forward * thrust
        + (lift_way * cl - through * drag + right * side) * press
        + (right * (0.187 * rudder) - body.rot * Vec3::Y * (0.43 * elevator)) * tail;

    let roll = -0.089 * beta - (0.47 + 0.05 * gone) * pn + 0.096 * rn + 0.178 * aileron * (1.0 - 0.6 * gone)
        + drop
        // The air's torque is trimmed out for the cruise.
        + 0.0009;
    let pitch = 0.02
        - 0.89 * alpha
        - 6.0 * qn
        - 0.05 * flaps
        - 0.26 * gone
        - 0.06 * (1.0 - near) * alpha.max(0.0);
    let yaw =
        0.065 * beta - 0.03 * pn - (0.099 + 0.25 * gone) * rn - 0.02 * aileron + drag_side + 0.0006;
    out.moment += Vec3::new(pitch * CHORD, -yaw * SPAN, -roll * SPAN) * press;
    // What the tail does it does in the propeller's wind.
    out.moment += Vec3::new(
        (1.28 * elevator - 6.4 * qn) * CHORD,
        -(0.0657 * rudder - 0.003 * blown / (dynamic + 60.0)) * SPAN,
        -(0.0147 * rudder) * SPAN,
    ) * tail;
    // The engine turns the propeller to the right, and the aircraft to the left.
    out.moment.z += 330.0 * wing.engine * body.power;

    let near_stall = (alpha + pn.abs() * 0.5) / stall_angle(flaps);
    body.feel.stall = if speed < 14.0 {
        0.0
    } else {
        near_stall.clamp(0.0, 1.0)
    };
    body.feel.wash = (blown / 900.0).min(1.0) * (1.0 - smooth(3.0, 12.0, height));
}
