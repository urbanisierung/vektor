//! The autopilot: flies tasks and tours with the wishes of easy flight, as a player would.

use crate::body::{Body, Stick};
use crate::city::{City, WATER};
use crate::maths::{atan2, cos, sin, sqrt, wrap};
use crate::tasks::{Step, What};
use crate::{HERON, WASP, wing};
use netplay::glam::Vec3;

/// Bearing of a way over ground, clockwise from north.
fn bearing(way: Vec3) -> f32 {
    atan2(way.x, -way.z)
}

/// See `line`. Between the shores there is no room for sharp turns.
const RUNWAY: f32 = 0.006;
const RIVER: f32 = 0.003;

/// The direction to fly to come to `to` along a heading, and metres to it along that. `eager`: radians per metre off the line.
fn line(pos: Vec3, to: Vec3, heading: f32, eager: f32) -> (f32, f32) {
    let way = Vec3::new(sin(heading), 0.0, -cos(heading));
    let off = pos - to;
    // Positive when it is right of the line.
    let aside = off.x * -way.z + off.z * way.x;
    (heading - (aside * eager).clamp(-0.8, 0.8), -off.dot(way))
}

pub fn fly(
    city: &City,
    body: &Body,
    aircraft: u8,
    target: Option<&Step>,
    next: Option<&Step>,
) -> Stick {
    if aircraft == WASP {
        rotor(city, body, target)
    } else {
        wings(city, body, aircraft, target, next)
    }
}

/// The place inside a step with the most open water around, as it may lie on a pier.
fn water(city: &City, step: &Step) -> Vec3 {
    let open = |at: Vec3| {
        (0..24)
            .filter(|i| {
                let turn = *i as f32 * core::f32::consts::TAU / 8.0;
                let far = 60.0 * (1 + i / 8) as f32;
                city.cover_at(at.x + sin(turn) * far, at.z + cos(turn) * far) == WATER
            })
            .count()
    };
    let mut best = (open(step.at), step.at.with_y(0.0));
    for i in 0..16 {
        let turn = i as f32 * core::f32::consts::TAU / 16.0;
        let way = Vec3::new(sin(turn), 0.0, cos(turn));
        let at = step.at.with_y(0.0) + way * (step.radius * 0.6);
        let free = open(at);
        if free > best.0 {
            best = (free, at);
        }
    }
    // Lakes lie high up in the mountains.
    let at = best.1;
    at.with_y(city.ground(at.x, at.z))
}

/// Lifts or lowers the nose for a height over the sea.
fn climb(body: &Body, height: f32) -> f32 {
    let rise = ((height - body.pos.y) * 0.02).clamp(-0.13, 0.11);
    (rise / if rise > 0.0 { 0.17 } else { 0.24 }).clamp(-1.0, 1.0)
}

fn wings(
    city: &City,
    body: &Body,
    aircraft: u8,
    target: Option<&Step>,
    next: Option<&Step>,
) -> Stick {
    let mut stick = Stick {
        throttle: (0.62 + (55.0 - body.air().0) * 0.05).clamp(0.3, 1.0),
        ..Stick::default()
    };
    let Some(step) = target else {
        // Nothing to do: wide circles.
        stick.roll = 0.18;
        return stick;
    };
    let pos = body.pos;
    let at = if aircraft == HERON && step.what == What::Land {
        water(city, step)
    } else {
        step.at
    };
    let to = at - pos;
    let mut way = bearing(to);
    match step.what {
        What::Land => {
            // The Heron comes down along the line it is on.
            let (heading, far) = if step.heading >= 0.0 {
                let (h, far) = line(pos, step.at, step.heading.to_radians(), RUNWAY);
                (h, far)
            } else {
                let far = to.with_y(0.0).length();
                let swims = body.feel.on_water && body.vel.length() < 9.0;
                let ahead =
                    far > step.radius * 0.5 && (swims || far > 250.0 && to.dot(body.vel) > 0.0);
                (
                    if ahead { way } else { bearing(body.vel) },
                    if ahead { far } else { 0.0 },
                )
            };
            way = heading;
            let kind = if aircraft == HERON {
                &wing::HERON
            } else {
                &wing::KITE
            };
            let speed = wing::stall_speed(body, kind) * 1.4;
            let height = pos.y - city.floor(pos, 1.0).0 - 1.35;
            stick.flaps = 1.0;
            stick.throttle = (0.4 + (speed - body.air().0) * 0.08).clamp(0.0, 0.9);
            // On the water it glides on for long.
            let short = if aircraft == HERON { 400.0 } else { 0.0 };
            stick.pitch = climb(body, at.y + 1.0 + (far - short).max(0.0) * 0.055);
            if height < 6.0 {
                (stick.throttle, stick.pitch) = (0.0, -0.4);
            }
            if body.feel.carried {
                (stick.pitch, stick.brakes) = (0.0, true);
                if body.feel.on_water && far > 0.0 && far < 1500.0 && body.vel.length() < 8.0 {
                    // On its own floats for the rest.
                    stick.throttle = 0.25;
                }
            }
        }
        What::Through => {
            (way, _) = line(pos, step.at, step.heading.to_radians(), RIVER);
            // Far off, first come near.
            if to.with_y(0.0).length() > 900.0 {
                way = bearing(to);
            }
            stick.pitch = climb(body, step.at.y);
        }
        _ => {
            // Cut the corner a little.
            if let Some(next) = next {
                let far = to.with_y(0.0).length();
                let lead = (1.0 - (far - step.radius) / 900.0).clamp(0.0, 0.4);
                way += wrap(bearing(next.at - pos) - way) * lead;
            }
            stick.pitch = climb(body, step.at.y);
        }
    }
    let off = wrap(way - bearing(body.vel));
    if body.feel.carried {
        stick.roll = (off * 1.5).clamp(-0.5, 0.5);
    } else {
        stick.roll = (off * 1.3).clamp(-0.75, 0.75);
    }
    stick
}

fn rotor(city: &City, body: &Body, target: Option<&Step>) -> Stick {
    let mut stick = Stick {
        throttle: 0.5,
        ..Stick::default()
    };
    let Some(step) = target else {
        return stick;
    };
    let to = (step.at - body.pos).with_y(0.0);
    let far = to.length();
    let (.., heading) = body.attitude();
    let mut way = bearing(to);
    if step.what == What::Through && far < 900.0 {
        // Along the river, not across the shore.
        (way, _) = line(body.pos, step.at, step.heading.to_radians(), RIVER);
    }
    let off = wrap(way - heading);
    let mut height = step.at.y;
    let slow = step.what == What::Land;
    let low = city.floor(body.pos, 1.0).0;
    if slow {
        if body.feel.carried && far < step.radius {
            stick.throttle = 0.0;
            return stick;
        }
        // Over the roofs, then straight down.
        let mut over = city.roof(body.pos.x, body.pos.z).unwrap_or(0.0).max(low);
        // And over the hills on the way.
        for share in [0.25, 0.5, 1.0] {
            let at = body.pos + to.normalize_or_zero() * (far.min(900.0) * share);
            over = over.max(city.ground(at.x, at.z));
        }
        height = if far > 4.0 {
            (step.at.y + 25.0 + far * 0.15)
                .min((step.at.y + 60.0).max(200.0))
                .max(over + 20.0)
        } else {
            -100.0
        };
    }
    let most: f32 = if slow {
        sqrt(far * 1.6).min(45.0)
    } else {
        50.0
    };
    if far > 25.0 {
        stick.rudder = (off * 1.5).clamp(-1.0, 1.0);
        let speed = most * cos(off).max(0.0);
        stick.pitch = -(speed / 54.0).min(1.0);
        if body.vel.length() > 12.0 {
            stick.roll = (off * 1.5).clamp(-0.8, 0.8);
        }
    } else {
        // Slides the last metres.
        let ahead = cos(off) * far * 0.35;
        stick.pitch = -(ahead / if ahead > 0.0 { 54.0 } else { 14.0 }).clamp(-0.3, 0.3);
        stick.roll = (sin(off) * far * 0.35 / 11.0).clamp(-0.4, 0.4);
    }
    stick.throttle = (0.5 + (height - body.pos.y) * 0.03).clamp(0.0, 1.0);
    stick
}
