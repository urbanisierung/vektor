//! The Wasp, a small helicopter: a rotor by momentum theory with the air that it moves, a tail rotor, skids. From this come
//! by themselves: the cushion near the ground, less power needed once it moves, and sinking into its own wash.

use crate::body::{Body, Foot, Frame, GRAVITY, Push, Stick};
use crate::maths::{smooth, sqrt};
use netplay::glam::Vec3;

/// Metres; the rotor's middle over the body's.
const RADIUS: f32 = 5.0;
const MAST: f32 = 1.9;
const DISC: f32 = 78.5;
/// Of the blades' tips, metres per second.
const TIP: f32 = 200.0;
/// Newton per radian of the blades' angle, thirds and halves as the books have them.
const BLADES: f32 = 279_300.0;
/// Watts: the engine's most, and what the blades' own drag takes.
const ENGINE: f32 = 150_000.0;
const PROFILE: f32 = 25_000.0;
/// Of the blades at the lever's lowest, and the lever's whole way, radians.
const LOWEST: f32 = 0.02;
const WAY: f32 = 0.24;
/// Drag area of the cabin, metres squared: ahead, sideways, up.
const CABIN: Vec3 = Vec3::new(4.5, 4.0, 0.75);

const fn skid(x: f32, z: f32) -> Foot {
    Foot {
        at: Vec3::new(x, -1.35, z),
        spring: 40_000.0,
        damp: 5000.0,
        steers: false,
        rolls: false,
    }
}
pub static FRAME: Frame = Frame {
    mass: 900.0,
    inertia: Vec3::new(1400.0, 1500.0, 600.0),
    feet: &[
        skid(-1.0, -1.2),
        skid(1.0, -1.2),
        skid(-1.0, 1.1),
        skid(1.0, 1.1),
    ],
    hull: &[
        (Vec3::new(0.0, 0.0, -1.3), 0.7),
        (Vec3::new(0.0, 0.3, 0.6), 0.7),
        (Vec3::new(0.0, 0.7, 5.6), 0.5),
        (Vec3::new(-4.8, MAST, 0.0), 0.15),
        (Vec3::new(4.8, MAST, 0.0), 0.15),
        (Vec3::new(0.0, MAST, -4.8), 0.15),
        (Vec3::new(3.4, MAST, -3.4), 0.15),
        (Vec3::new(-3.4, MAST, -3.4), 0.15),
        (Vec3::new(3.4, MAST, 3.4), 0.15),
        (Vec3::new(-3.4, MAST, 3.4), 0.15),
    ],
};
/// Turns of the rotor and of the tail rotor per second.
pub const TURNS: [f32; 2] = [6.4, 39.0];

fn air(body: &Body) -> Vec3 {
    body.rot.conjugate() * (body.vel - body.wind)
}
/// Where the lever has to stand so that the rotor lifts `newton` now.
pub fn lever(body: &Body, newton: f32) -> f32 {
    let through = (body.inflow + air(body).y) / TIP;
    let angle = 3.0 * (newton / (BLADES * body.density() / 1.225) + 0.5 * through);
    ((angle - LOWEST) / WAY).clamp(0.0, 1.0)
}
/// Metres per second squared by which the air brakes it, ahead and to the right.
pub fn brakes(body: &Body) -> (f32, f32) {
    let d = drag(body) / FRAME.mass;
    (-d.z, d.x)
}
fn drag(body: &Body) -> Vec3 {
    let v = air(body);
    -v * v.length() * CABIN * (0.5 * body.density())
}

/// `height` is that of the body over what lies below.
pub fn push(body: &mut Body, stick: Stick, height: f32, dt: f32, out: &mut Push) {
    let v = air(body);
    let density = body.density();
    let along = sqrt(v.x * v.x + v.z * v.z);
    body.collective += (stick.throttle.clamp(0.0, 1.0) - body.collective) * 12.0 * dt;
    // The engine gives no more than it has: the blades flatten.
    let given = body.collective - (body.power - 1.0).max(0.0) * 0.6;
    let angle = LOWEST + WAY * given.max(0.0);
    let advance = along / TIP;
    let through = (body.inflow + v.y) / TIP;
    let thrust = (BLADES * density / 1.225
        * (angle / 3.0 * (1.0 + 1.5 * advance * advance) - through * 0.5))
        .clamp(-3000.0, 22_000.0);

    // The air that it moves, half a second behind.
    let weight = FRAME.mass * GRAVITY;
    let hover = sqrt(weight / (2.0 * density * DISC));
    let flow = sqrt(along * along + (body.inflow + v.y) * (body.inflow + v.y));
    let sinks = -v.y / hover;
    let ring = smooth(0.45, 0.8, sinks)
        * (1.0 - smooth(1.5, 2.1, sinks))
        * (1.0 - smooth(5.0, 11.0, along));
    let hub = (height + MAST).max(RADIUS * 0.5);
    let near = RADIUS / (4.0 * hub);
    let wanted = thrust.max(0.0) / (2.0 * density * DISC * flow.max(hover * 0.5))
        * (1.0 - near * near)
        * (1.0 + 1.1 * ring);
    body.inflow += (wanted - body.inflow) * (4.0 * dt);

    let climbs = thrust * (body.inflow * 1.15 + v.y);
    let needs = (climbs + PROFILE * (1.0 + 3.0 * advance * advance)).max(6000.0) / ENGINE;
    body.power += (needs - body.power) * 5.0 * dt;

    // The rotor leans where the stick says, and the wind of flight blows it back a little.
    let back = stick.pitch * 0.14 + (-v.z * 0.0006).clamp(-0.03, 0.03);
    let lean = stick.roll * 0.11 + (-v.x * 0.0006).clamp(-0.03, 0.03);
    body.disc[0] += (back - body.disc[0]) * 14.0 * dt;
    body.disc[1] += (lean - body.disc[1]) * 14.0 * dt;
    let [back, right] = body.disc;
    let way = body.rot * Vec3::new(right, 1.0, back).normalize();
    out.at(body.rot, Vec3::new(0.0, MAST, 0.0), way * thrust);
    out.force += body.rot * drag(body);
    out.moment += Vec3::new(5000.0 * back, 0.0, -4000.0 * right);
    // The rotor resists being turned; the tail's fins like the wind from ahead.
    let speed = v.length();
    out.moment -= body.spin * Vec3::new(3300.0 + 25.0 * speed, 2600.0 + 20.0 * speed, 2300.0);
    out.moment.x += 3.0 * v.y * speed;
    out.moment.y -= 9.0 * v.x * speed + stick.rudder * 3400.0;
    // The rotor drags the cabin around when the lever moves; the pedals usually see to it.
    out.moment.y -= (body.collective - 0.5) * 900.0;

    body.feel.stall = 0.0;
    body.feel.shake = body
        .feel
        .shake
        .max(ring * 0.6 + smooth(8.0, 14.0, along) * (1.0 - smooth(14.0, 20.0, along)) * 0.12);
    body.feel.wash = (thrust / weight).clamp(0.0, 1.3) * (1.0 - smooth(4.0, 18.0, height));
}
