//! The parasol in the air, and water.

use super::*;
use crate::map;
use netplay::glam::Vec2;

// Gliding. A parasol is no wing: it is slow to answer, and falls when it is held back too long.
const CRUISE: f32 = 9.5;
const FAST: f32 = 13.5;
const SLOW: f32 = 5.0;
/// Below this speed it no longer carries.
const STALL: f32 = 5.6;
const GLIDE_TURN: f32 = 1.5;
/// Metres a second and second along the flight.
const GLIDE_PULL: f32 = 5.0;
/// Radians, in the tightest turn.
const BANK: f32 = 0.6;
/// How fast the parasol catches a fall, m/s².
const CATCH: f32 = 26.0;

// Water. Her feet float this far under the surface.
const FLOAT: f32 = 1.35;
const SWIM: f32 = 2.4;
const SWIM_FAST: f32 = 3.2;
const SWIM_SPENT: f32 = 1.3;
const DIVE: f32 = 2.2;
/// Of a river, m/s, and how far from its middle.
const CURRENT: f32 = 1.4;
const RIVER: f32 = 12.0;
/// Out of breath in deep water, an ember goes out every so many ticks.
const COLD: u16 = 240;

/// Warm ground that lifts a parasol while the sun is on it: place, radius, m/s. Until the valley has its own.
const LIFTS: [(Vec2, f32, f32); 6] = [
    (Vec2::new(-330.0, 380.0), 45.0, 4.0),
    (Vec2::new(-60.0, 130.0), 50.0, 4.5),
    (Vec2::new(160.0, 140.0), 50.0, 4.5),
    (Vec2::new(560.0, 330.0), 80.0, 5.5),
    (Vec2::new(690.0, 470.0), 60.0, 5.5),
    (Vec2::new(120.0, 640.0), 50.0, 4.5),
];

/// Metres a second upwards at p.
fn lift(now: &Now<'_>, p: Vec3) -> f32 {
    let (at, over) = (Vec2::new(p.x, p.z), p.y - now.valley.land.height(p.x, p.z));
    let sun = crate::maths::ramp(0.1, 0.35, now.light.sun().y);
    let fades = crate::maths::ramp(110.0, 70.0, over);
    LIFTS
        .iter()
        .map(|(middle, radius, up)| {
            up * crate::maths::ramp(*radius, radius * 0.5, at.distance(*middle))
        })
        .sum::<f32>()
        * sun
        * fades
}

/// The river's pull at p. Lake and sea stand still.
fn current(p: Vec3, water: Option<f32>) -> Vec3 {
    let still = |level: f32| water.is_none_or(|w| (w - level).abs() < 0.01);
    if still(map::LAKE_LEVEL) || still(map::SEA_LEVEL) {
        return Vec3::ZERO;
    }
    let at = Vec2::new(p.x, p.z);
    let mut best = (RIVER * 3.0, Vec2::ZERO);
    for pair in map::RIVER.windows(2) {
        let (d, _) = map::along(at, pair[0], pair[1]);
        if d < best.0 {
            best = (d, (pair[1] - pair[0]).normalize());
        }
    }
    let way = best.1 * CURRENT * crate::maths::ramp(RIVER * 3.0, RIVER, best.0);
    Vec3::new(way.x, 0.0, way.y)
}

impl Hero {
    pub(super) fn glide(&mut self, now: &Now<'_>, want: &Want) {
        let up = lift(now, self.pos);
        self.breathe(if up > 1.0 { 0.0 } else { COST_GLIDE });
        if want.presses(button::PARASOL) || want.presses(button::DODGE) || self.spent {
            self.become_(Act::Air);
            return;
        }
        let (sin, cos) = sin_cos(self.yaw);
        let ahead = Vec3::new(-sin, 0.0, -cos);
        let along = want.dir.dot(ahead);
        // Left is positive, like yaw.
        let left = want.dir.dot(Vec3::new(-cos, 0.0, sin));
        let turn = if want.dir.length() < 0.1 || along < -0.7 {
            0.0
        } else {
            libm::atan2f(left, along).clamp(-1.0, 1.0)
        };
        self.bank += (turn * BANK - self.bank) * 0.07;
        self.yaw = turn_to(self.yaw, self.yaw + self.bank / BANK * GLIDE_TURN * DT, PI);

        let speed = flat(self.vel).length();
        let wish = if want.holds(button::SPRINT) {
            FAST
        } else if along < -0.3 {
            SLOW
        } else {
            CRUISE
        };
        let speed = speed + (wish - speed).clamp(-GLIDE_PULL * DT, GLIDE_PULL * DT);
        // Sinks least at cruising speed, faster in a dive, and like a stone in a stall.
        let sink = 1.6
            + 3.4 * crate::maths::ramp(CRUISE, FAST, speed)
            + 5.0 * crate::maths::ramp(STALL, SLOW - 0.6, speed)
            + 1.2 * self.bank.abs() / BANK;
        let falls = self.vel.y + (up - sink - self.vel.y) * 0.08;
        let most = CATCH * DT;
        self.vel.y = self.vel.y + (falls - self.vel.y).clamp(-most, most);
        let (sin, cos) = sin_cos(self.yaw);
        let way = Vec3::new(-sin, 0.0, -cos);
        // The body swings out before it follows.
        let across = toward(flat(self.vel), way * speed, 16.0 * DT);
        self.vel = across.with_y(self.vel.y);
        if self.push_on(now, want, 4) {
            return;
        }
        self.fall_on(now);
        if self.act == Act::Glide && self.vel.y >= 0.0 {
            // Rising past an edge she must not sink into the slope.
            self.pos.y = self
                .pos
                .y
                .max(now.valley.land.height(self.pos.x, self.pos.z));
        }
    }

    pub(super) fn enter_water(&mut self, now: &Now<'_>, water: Option<f32>) {
        let swims = matches!(self.act, Act::Swim | Act::Dive);
        let deep = water.is_some_and(|w| {
            let bed = now.valley.land.height(self.pos.x, self.pos.z);
            w - self.pos.y > if swims { DEEP - 0.25 } else { DEEP } && w - bed > DEEP - 0.2
        });
        let busy = matches!(self.act, Act::Climb | Act::Leap | Act::Mantle | Act::Down);
        if deep && !swims && !busy {
            self.on = None;
            // A dive into water does not hurt, it takes her down.
            self.become_(if self.vel.y < -9.0 {
                Act::Dive
            } else {
                Act::Swim
            });
        } else if !deep && swims {
            self.become_(Act::Ground);
        }
    }

    pub(super) fn swim(&mut self, now: &Now<'_>, want: &Want, water: Option<f32>) {
        let surface = water.unwrap_or(self.pos.y + FLOAT) - FLOAT;
        let bed = now.valley.land.height(self.pos.x, self.pos.z);
        let down = want.holds(button::DODGE) && !self.spent;
        let fast = want.holds(button::SPRINT) && !self.spent && want.dir != Vec3::ZERO;
        let dives = self.act == Act::Dive;
        let speed = if self.spent {
            SWIM_SPENT
        } else if fast {
            SWIM_FAST
        } else {
            SWIM
        };
        if down {
            self.become_(Act::Dive);
        } else if dives && self.pos.y > surface - 0.1 && self.vel.y >= 0.0 {
            self.become_(Act::Swim);
        }
        self.breathe(if self.act == Act::Dive {
            COST_DIVE
        } else if fast {
            COST_SPRINT
        } else if want.dir != Vec3::ZERO {
            COST_SWIM
        } else {
            -BACK * 0.25
        });
        if self.spent && self.since % COLD == COLD - 1 {
            self.hurt(1);
            if self.act == Act::Down {
                return;
            }
        }
        if self.jump < EARLY && self.act == Act::Swim && self.pos.y > surface - 0.15 {
            // Out of the water as far as her hips: enough for an edge.
            self.vel = flat(self.vel).with_y(JUMP * 0.8);
            self.jump = EARLY;
            self.grace = 0;
            self.pos.y = surface + FLOAT - DEEP + 0.05;
            self.become_(Act::Air);
            return;
        }
        let rise = if self.act == Act::Dive {
            if down { -DIVE } else { DIVE }
        } else {
            ((surface - self.pos.y) * 4.0).clamp(-2.0, DIVE)
        };
        let aim = (want.dir * speed + current(self.pos, water)).with_y(rise);
        // Water stops a fall.
        self.vel.y = self.vel.y.max(mix(self.vel.y, -DIVE, 0.09));
        self.vel = toward(self.vel, aim, 9.0 * DT);
        self.look_along(want.dir, TURN * 0.35);
        if self.act == Act::Swim && self.push_on(now, want, 6) {
            return;
        }
        self.travel(now, false);
        self.pos.y = self.pos.y.max(bed);
        let shore = now.valley.land.height(self.pos.x, self.pos.z);
        self.pos.y = self.pos.y.max(shore);
    }
}
