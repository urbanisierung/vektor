//! Tam: how she moves on the ground, and what all her moves share. Climbing is in `climb`, gliding and water in `air`.
//!
//! All numbers of moving on the ground, falling and breath are here, the others at the top of their files. Metres, seconds, radians.

mod air;
pub mod bot;
mod climb;
mod tools;

pub use tools::{Blow, Deed, LampIs, Offer, Struck, Tools};

use crate::{
    button, cue, flags,
    land::WALKABLE,
    maths::{mix, sin_cos, sqrt, toward},
    now::Now,
    plants::{self, Kind},
};
use core::f32::consts::{PI, TAU};
use netplay::{DT, Input, Reader, Writer, glam::Vec3, solid::Capsule};

/// Of her capsule. `pos` is between her feet.
pub const RADIUS: f32 = 0.32;
pub const HEIGHT: f32 = 1.7;
/// Seconds of breath.
pub const BREATH: f32 = 12.0;
pub const EMBERS: u8 = 5;

// Ground.
const WALK: f32 = 4.6;
const SPRINT: f32 = 7.4;
/// Speeding up, stopping, and turning while she sprints: the more, the lighter she is.
const START: f32 = 30.0;
const STOP: f32 = 17.0;
const SPRINT_TURN: f32 = 21.0;
/// Of her speed, straight up the steepest slope she can walk.
const UPHILL: f32 = 0.45;
/// What she steps on to without a jump.
const STEP: f32 = 0.45;
/// How fast she turns round, radians a second.
const TURN: f32 = 13.0;
/// Speed in water up to her waist.
const WADE: f32 = 0.5;
/// Deeper than this she swims.
const DEEP: f32 = 1.25;

// Slopes too steep to stand on.
const SCREE_PULL: f32 = 11.0;
const SCREE_DRAG: f32 = 0.55;
const SCREE_STEER: f32 = 7.0;
const SCREE_MAX: f32 = 13.0;
/// Ticks on steep ground before it goes, so that one stone does not throw her.
const SCREE_AFTER: u8 = 9;

// Jumps and falls.
const JUMP: f32 = 6.3;
const GRAVITY: f32 = 17.0;
/// Of gravity, while she rises and the key is up already.
const SHORT: f32 = 2.6;
const AIR: f32 = 9.0;
/// Ticks in which a jump still counts after an edge, and before the ground.
const GRACE: u8 = 7;
const EARLY: u8 = 8;
/// Landing faster than this she rolls when she moves; than that, it hurts. 3.3 m and 7 m.
const ROLLS: f32 = 10.6;
const HURTS: f32 = 15.4;
/// Another ember for every so many m/s more.
const HURTS_MORE: f32 = 3.2;
const ROLL_TICKS: u16 = 30;
const ROLL: f32 = 6.2;
/// A press this many ticks before landing saves an ember.
const ROLL_EARLY: u8 = 16;
/// Out of embers: ticks until she wakes.
const DOWN_TICKS: u16 = 180;

// Breath, seconds of it per second.
const COST_SPRINT: f32 = 0.8;
const COST_CLIMB: f32 = 1.0;
const COST_HOLD: f32 = 0.3;
const COST_LEAP: f32 = 1.6;
const COST_GLIDE: f32 = 0.35;
/// Calm strokes give a little back: a lake is wide.
const COST_SWIM: f32 = -0.15;
const COST_DIVE: f32 = 1.4;
const BACK: f32 = 3.6;
/// On a ledge for the feet in a wall.
const BACK_LEDGE: f32 = 1.5;
/// Out of breath she needs this much again before the next effort.
const SPENT_UNTIL: f32 = 5.0;
/// With so much of her breath left her grip slips, once until this much is back: it tells what a gauge would.
const SLIPS: f32 = 0.2;
const SLIPS_AGAIN: f32 = 0.4;
const SLIP_TICKS: u8 = 18;
const SLIP: f32 = 1.0;

/// `Act` in packages/longshadow-wasm.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Act {
    #[default]
    Ground,
    Air,
    Climb,
    Glide,
    Swim,
    /// Down a slope that is too steep to stand on.
    Slide,
    Roll,
    /// Over an edge, up to `aim`.
    Mantle,
    /// A jump along a wall.
    Leap,
    Dive,
    Strike,
    Heavy,
    Dodge,
    Throw,
    Hurt,
    /// Out of embers.
    Down,
    Reach,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Hero {
    pub pos: Vec3,
    pub vel: Vec3,
    /// Radians, 0 looks along -Z and grows to the left.
    pub yaw: f32,
    pub act: Act,
    /// Ticks in this act.
    pub since: u16,
    /// Seconds left.
    pub breath: f32,
    /// Out of breath, until some of it is back.
    pub spent: bool,
    pub embers: u8,
    pub lamp_on: bool,
    /// Buttons of the last tick, to see what is newly pressed.
    pub before: u16,
    /// Of what she stands on, slides on or holds.
    pub normal: Vec3,
    /// The same, smoothed for the picture.
    pub leans: Vec3,
    /// Of a glide, radians, positive to the left.
    pub bank: f32,
    /// Climbing with a ledge under her feet.
    pub rests: bool,
    /// The held thing she stands on or holds, and goes along with.
    pub on: Option<u16>,
    /// Where a mantle ends, and its ticks.
    aim: Vec3,
    span: u16,
    /// From `pos` to where the picture still shows her, so that steps and corners are no jumps.
    lag: Vec3,
    /// Ticks: left to jump after an edge, since jump was pressed, since dodge was pressed, pushing against a wall,
    /// on steep ground, until she may grip again.
    grace: u8,
    jump: u8,
    tuck: u8,
    push: u8,
    skid: u8,
    loose: u8,
    /// Where she wakes: the last lamp she rested at.
    pub rest: Vec3,
    /// Where she last stood on firm ground: a save made in the air or on a wall continues there.
    stood: Vec3,
    /// The most she can have, see `most`.
    most_embers: u8,
    most_breath: f32,
    /// Ticks left of a slip, and whether she has slipped.
    slip: u8,
    slipped: bool,
    pub tools: Tools,
}

/// What the player wants in this tick.
#[derive(Clone, Copy)]
struct Want {
    /// Along the ground, as the camera looks; length 0..1.
    dir: Vec3,
    /// To the right of the camera.
    right: Vec3,
    /// The stick itself.
    x: f32,
    y: f32,
    held: u16,
    pressed: u16,
}

impl Want {
    fn new(input: Input, before: u16) -> Self {
        let (sin, cos) = sin_cos(input.yaw_f());
        let (x, y) = (f32::from(input.x) / 127.0, f32::from(input.y) / 127.0);
        let dir = Vec3::new(cos * x - sin * y, 0.0, -sin * x - cos * y);
        Self {
            dir: dir.clamp_length_max(1.0),
            right: Vec3::new(cos, 0.0, -sin),
            x,
            y,
            held: input.buttons,
            pressed: input.buttons & !before,
        }
    }
    fn holds(&self, button: u16) -> bool {
        self.held & button != 0
    }
    fn presses(&self, button: u16) -> bool {
        self.pressed & button != 0
    }
}

/// What carries her feet.
struct Floor {
    y: f32,
    normal: Vec3,
    held: Option<u16>,
    /// Ground, not a wall's top.
    land: bool,
}

fn body(feet: Vec3) -> Capsule {
    Capsule {
        pos: feet + Vec3::Y * (HEIGHT / 2.0),
        half: HEIGHT / 2.0 - RADIUS,
        radius: RADIUS,
    }
}

/// Whether she has room there, a finger's breadth of touch allowed.
fn fits(now: &Now<'_>, feet: Vec3) -> bool {
    let thin = Capsule {
        radius: RADIUS - 0.02,
        ..body(feet + Vec3::Y * 0.02)
    };
    now.shapes().overlap(&thin, |_| false).is_none()
}

/// Straight up a slope, along it.
fn up_along(normal: Vec3) -> Vec3 {
    (Vec3::Y - normal * normal.y).normalize_or(Vec3::Y)
}

fn flat(v: Vec3) -> Vec3 {
    v.with_y(0.0)
}

/// The yaw that looks along `dir`.
pub fn facing(dir: Vec3) -> f32 {
    libm::atan2f(-dir.x, -dir.z)
}

fn turn_to(from: f32, to: f32, step: f32) -> f32 {
    let mut d = to - from;
    while d > PI {
        d -= TAU;
    }
    while d < -PI {
        d += TAU;
    }
    let yaw = from + d.clamp(-step, step);
    if yaw > PI {
        yaw - TAU
    } else if yaw < -PI {
        yaw + TAU
    } else {
        yaw
    }
}

impl Hero {
    pub fn new(pos: Vec3) -> Self {
        Self {
            pos,
            rest: pos,
            stood: pos,
            most_embers: EMBERS,
            most_breath: BREATH,
            breath: BREATH,
            embers: EMBERS,
            normal: Vec3::Y,
            leans: Vec3::Y,
            jump: EARLY,
            tuck: ROLL_EARLY,
            ..Self::default()
        }
    }
    pub fn at(land: &crate::land::Land, x: f32, z: f32) -> Self {
        Self::new(Vec3::new(x, land.height(x, z), z))
    }

    /// Where the picture shows her feet.
    pub fn shown(&self) -> Vec3 {
        self.pos + self.lag
    }

    /// `HeroBit` in packages/longshadow-wasm.
    pub fn bits(&self) -> u8 {
        let tools = &self.tools;
        u8::from(self.spent)
            | u8::from(self.rests) << 1
            | u8::from(tools.guards) << 2
            | u8::from(tools.parasol.is_some()) << 3
            | u8::from(tools.lamp != LampIs::OnBelt) << 4
            | u8::from(self.safe()) << 5
            | u8::from(self.slip > 0) << 6
    }

    /// 0..1
    pub fn breath_left(&self) -> f32 {
        self.breath / self.most_breath
    }

    /// Every sixth lost minute gives an ember, every bell two seconds of breath.
    fn grow(&mut self, now: &Now<'_>) {
        self.most_embers = EMBERS + (now.flags.count(flags::MINUTES, 24) / 6) as u8;
        self.most_breath = BREATH + 2.0 * now.flags.count(flags::BELLS + 1, 5) as f32;
        self.embers = self.embers.min(self.most_embers);
        self.breath = self.breath.min(self.most_breath);
    }

    fn become_(&mut self, act: Act) {
        if self.act != act {
            self.act = act;
            self.since = 0;
            self.slip = 0;
        }
    }

    /// Returns what she did to the world.
    pub fn step(&mut self, now: &Now<'_>, input: Input) -> Deed {
        let mut want = Want::new(input, self.before);
        self.before = input.buttons;
        self.since = self.since.saturating_add(1);
        self.tick(&want);
        self.go_along(now);

        let water = now.valley.land.water(self.pos.x, self.pos.z);
        self.enter_water(now, water);
        self.crush(now);
        let mut deed = Deed::default();
        self.handle(now, &mut want, &mut deed);
        self.grow(now);
        match self.act {
            Act::Ground => self.ground(now, &want, water),
            Act::Air => self.air(now, &want),
            Act::Slide => self.slide(now, &want),
            Act::Roll => self.roll(now, &want),
            Act::Climb | Act::Leap => self.climb(now, &want),
            Act::Mantle => self.mantle(),
            Act::Glide => self.glide(now, &want),
            Act::Swim | Act::Dive => self.swim(now, &want, water),
            Act::Down => self.down(now),
            Act::Strike | Act::Heavy => self.blow(now, &want),
            Act::Dodge => self.dodge(now),
            Act::Hurt => self.stagger_on(now),
            Act::Throw => self.throws(now),
            Act::Reach => self.reach(now),
        }
        if self.act == Act::Ground && self.on.is_none() {
            self.stood = self.pos;
        }

        // The edge of the world.
        let edge = 1016.0;
        self.pos.x = self.pos.x.clamp(-edge, edge);
        self.pos.z = self.pos.z.clamp(-edge, edge);
        self.lag *= 0.8;
        if !matches!(self.act, Act::Climb | Act::Leap) {
            self.rests = false;
        }
        if self.act != Act::Glide {
            self.bank *= 0.85;
        }
        let upright = matches!(self.act, Act::Air | Act::Glide | Act::Swim | Act::Dive);
        let normal = if upright { Vec3::Y } else { self.normal };
        self.leans = (self.leans + (normal - self.leans) * 0.22).normalize_or(normal);
        deed
    }

    /// Running water pushes her, and a falling stone or a gate that catches her hurts.
    fn crush(&mut self, now: &Now<'_>) {
        if now.near.flow != Vec3::ZERO && self.act != Act::Mantle {
            self.vel += (now.near.flow - self.vel) * 0.12;
            if self.act == Act::Ground && now.near.flow.y < -2.0 {
                self.become_(Act::Air);
            }
        }
        let thin = Capsule {
            radius: RADIUS - 0.08,
            ..body(self.pos + Vec3::Y * 0.1)
        };
        let Some(hit) = now.shapes().overlap(&thin, |_| false) else {
            return;
        };
        if let Some(held) = now.held_at(hit.solid) {
            let speed = now.speed(held, self.pos + Vec3::Y);
            if speed.dot(hit.normal) > 3.0 || speed.y < -4.0 {
                self.strike_at(self.pos - speed, 1, 1.0, true);
            }
        }
    }

    fn tick(&mut self, want: &Want) {
        for left in [&mut self.grace, &mut self.loose] {
            *left = left.saturating_sub(1);
        }
        for (since, button) in [
            (&mut self.jump, button::JUMP),
            (&mut self.tuck, button::DODGE),
        ] {
            *since = if want.presses(button) {
                0
            } else {
                since.saturating_add(1)
            };
        }
    }

    /// A lift, a gate or a stone takes her with it.
    fn go_along(&mut self, now: &Now<'_>) {
        let Some(on) = self.on else { return };
        let (to, turn) = now.ride(on, self.pos);
        let ahead = turn * Vec3::NEG_Z;
        self.aim = now.ride(on, self.aim).0;
        self.yaw = turn_to(self.yaw, self.yaw + facing(ahead), PI);
        self.normal = turn * self.normal;
        self.pos = to;
    }

    /// How fast what she stands on moves.
    fn carried(&self, now: &Now<'_>) -> Vec3 {
        self.on
            .map_or(Vec3::ZERO, |on| now.speed(on, self.pos))
            .clamp_length_max(12.0)
    }

    /// Takes breath, or gives it back when negative.
    fn breathe(&mut self, cost: f32) {
        self.breath = (self.breath - cost * DT).clamp(0.0, self.most_breath);
        if self.breath <= 0.0 {
            self.spent = true;
        } else if self.breath >= SPENT_UNTIL {
            self.spent = false;
        }
        self.slipped &= self.breath_left() < SLIPS_AGAIN;
    }

    pub fn hurt(&mut self, embers: u8) {
        if self.safe() || embers == 0 {
            return;
        }
        self.spare();
        self.embers = self.embers.saturating_sub(embers);
        if self.embers == 0 {
            self.become_(Act::Down);
            self.vel = Vec3::ZERO;
        }
    }

    fn down(&mut self, now: &Now<'_>) {
        if self.since < DOWN_TICKS {
            self.vel = toward(self.vel, Vec3::ZERO, STOP * DT);
            self.fall_on(now);
            return;
        }
        *self = Self {
            lamp_on: self.lamp_on,
            before: self.before,
            yaw: self.yaw,
            embers: self.most_embers,
            ..Self::new(self.rest)
        };
    }

    // ---- Ground

    fn ground(&mut self, now: &Now<'_>, want: &Want, water: Option<f32>) {
        let sprints = want.holds(button::SPRINT)
            && !self.spent
            && !self.tools.guards
            && want.dir != Vec3::ZERO;
        self.breathe(if sprints { COST_SPRINT } else { -BACK });

        let wide = now.valley.land.normal(self.pos.x, self.pos.z);
        let hill = if self.skid_ground(now) {
            wide
        } else {
            self.normal
        };
        let climbs = -flat(hill).dot(want.dir) / sqrt(1.0 - WALKABLE * WALKABLE);
        let slope = if climbs > 0.0 {
            mix(1.0, UPHILL, climbs.min(1.0))
        } else {
            1.0 + 0.1 * climbs.max(-1.0).abs()
        };
        let depth = water.map_or(0.0, |w| (w - self.pos.y).max(0.0));
        let wade = mix(1.0, WADE, (depth / DEEP).min(1.0));
        let slow = if self.tools.guards || self.tools.charge() > 0.0 {
            tools::GUARD_WALK
        } else {
            1.0
        };
        let speed = if sprints { SPRINT } else { WALK } * slope * wade * slow;

        let quick = if want.dir == Vec3::ZERO {
            STOP
        } else if self.vel.length() > WALK + 0.5 {
            SPRINT_TURN
        } else {
            START
        };
        self.vel = toward(flat(self.vel), want.dir * speed, quick * DT);
        let look = match self.towards_foe(now) {
            Some(foe) if !sprints => foe,
            _ if self.tools.guards => want.right.cross(Vec3::NEG_Y),
            _ => want.dir,
        };
        self.look_along(look, TURN);

        if self.jump < EARLY {
            self.leave(now, JUMP);
            self.travel(now, false);
            return;
        }
        if self.push_on(now, want, 9) {
            return;
        }
        self.travel(now, true);
        self.stand(now, STEP);
        if self.act == Act::Ground && self.skid >= SCREE_AFTER {
            self.become_(Act::Slide);
        }
    }

    /// Counts how long she has been on ground too steep to stand on.
    fn skid_ground(&mut self, now: &Now<'_>) -> bool {
        let on_land = self.pos.y <= now.valley.land.height(self.pos.x, self.pos.z) + 0.05;
        let steep = on_land && now.slope(self.pos.x, self.pos.z).y < WALKABLE;
        self.skid = if steep {
            self.skid.saturating_add(1)
        } else {
            0
        };
        on_land
    }

    /// Up into the air, with the speed of what she stood on.
    fn leave(&mut self, now: &Now<'_>, up: f32) {
        let carried = self.carried(now);
        self.vel = flat(self.vel + carried).with_y(up + carried.y.max(0.0));
        self.jump = EARLY;
        self.grace = 0;
        self.on = None;
        self.become_(Act::Air);
    }

    fn look_along(&mut self, dir: Vec3, rate: f32) {
        if dir.length_squared() > 0.01 {
            self.yaw = turn_to(self.yaw, facing(dir), rate * DT);
        }
    }

    /// Finds the floor after a move: keeps to it going downhill and down stairs, or falls.
    fn stand(&mut self, now: &Now<'_>, snap: f32) {
        match self.floor(now).filter(|f| f.y >= self.pos.y - snap) {
            Some(floor) => {
                let step = self.pos.y - floor.y;
                if !floor.land || step.abs() > 0.12 {
                    self.lag.y = (self.lag.y + step).clamp(-0.6, 0.6);
                }
                self.pos.y = floor.y;
                self.normal = floor.normal;
                self.on = floor.held;
            }
            None => {
                let carried = self.carried(now);
                self.vel += carried;
                self.on = None;
                self.grace = GRACE;
                self.become_(Act::Air);
            }
        }
    }

    /// The highest thing under her feet that can be stood on, from a quarter metre above them down to a step below.
    fn floor(&self, now: &Now<'_>) -> Option<Floor> {
        const LIFT: f32 = 0.25;
        let land = &now.valley.land;
        let mut best = Floor {
            y: land.height(self.pos.x, self.pos.z),
            normal: land.normal(self.pos.x, self.pos.z),
            held: None,
            land: true,
        };
        let shapes = now.shapes();
        let down = Vec3::NEG_Y * (LIFT + STEP + 0.05);
        if let Some(hit) = shapes.sweep(&body(self.pos + Vec3::Y * LIFT), down, |_| false) {
            let mut found = (hit.normal.y > WALKABLE)
                .then_some((self.pos.y + LIFT + down.y * hit.t, hit.normal));
            if found.is_none() && hit.normal.y > 0.0 {
                // On an edge: the face behind it carries her, at its full height.
                let inside = hit.point - flat(hit.normal).normalize_or_zero() * 0.03;
                found = shapes
                    .ray(inside + Vec3::Y * 0.2, Vec3::NEG_Y, 0.3, |_| false)
                    .filter(|h| h.normal.y > WALKABLE)
                    .map(|h| (h.point.y, h.normal));
            }
            if let Some((y, normal)) = found.filter(|f| f.0 > best.y) {
                best = Floor {
                    y,
                    normal,
                    held: now.held_at(hit.solid),
                    land: false,
                };
            }
        }
        for (middle, radius) in now.boulders(self.pos, 3.0) {
            let off = flat(self.pos - middle).length_squared();
            let y = middle.y + sqrt((radius * radius - off).max(0.0));
            let top = off < radius * radius * (1.0 - WALKABLE * WALKABLE);
            if top && y > best.y && y < self.pos.y + LIFT {
                best = Floor {
                    y,
                    normal: (self.pos.with_y(y) - middle) / radius,
                    held: None,
                    land: false,
                };
            }
        }
        Some(best)
    }

    /// Moves by `vel` against walls, held things, trunks and cliffs. Who `walks` goes up steps.
    fn travel(&mut self, now: &Now<'_>, walks: bool) {
        self.stop_at_cliffs(now);
        let from = self.pos;
        let was = self.vel;
        let middle = Vec3::Y * (HEIGHT / 2.0);
        let slide = now.shapes().slide(&body(from), was, DT, |_| false);
        self.pos = slide.pos - middle;
        self.vel = slide.vel;
        if walks {
            let wall = slide.hits[..slide.len]
                .iter()
                .find(|h| h.normal.y < WALKABLE && flat(h.normal).dot(was) < -0.01);
            if let Some(up) = wall.and_then(|h| step_up(now, from + flat(was) * DT, h.normal)) {
                self.lag.y = (self.lag.y + self.pos.y - up.y).clamp(-0.6, 0.6);
                self.pos = up;
                self.vel = flat(was);
            }
        }

        for plant in now.valley.plants.near(self.pos, 3.0) {
            let radius = plants::size(plant.kind).0 * plant.scale;
            if plant.kind == Kind::Boulder || (self.pos.y - plant.pos.y).abs() > 6.0 {
                continue;
            }
            self.keep_off(plant.pos, radius + RADIUS);
        }
        for (rock, radius) in now.boulders(self.pos, 3.0) {
            // As wide as it is at her knees, or not at all when she stands on it.
            let up = (self.pos.y + 0.3 - rock.y).max(0.0);
            if up < radius * WALKABLE {
                self.keep_off(rock, sqrt(radius * radius - up * up) + RADIUS * 0.6);
            }
        }
        // Nobody walks up a cliff, whatever pushed her into it.
        let land = &now.valley.land;
        let rise = land.height(self.pos.x, self.pos.z) - self.pos.y;
        if rise > STEP + flat(self.pos - from).length() * 1.5 {
            self.pos = from.with_y(self.pos.y.min(from.y));
            self.vel = Vec3::Y * self.vel.y;
        }
    }

    /// Pushes her out of a round thing this wide, seen from above.
    pub(crate) fn keep_off(&mut self, middle: Vec3, reach: f32) {
        let away = flat(self.pos - middle);
        let d = away.length();
        if d < reach && d > 1e-4 {
            self.pos += away * (reach / d - 1.0);
            // Slides round it, also when she runs straight at the middle.
            let out = away / d;
            let into = self.vel.dot(out);
            if into < -0.5 {
                let round = Vec3::new(out.z, 0.0, -out.x);
                let side = if self.vel.dot(round) < 0.0 { -1.0 } else { 1.0 };
                self.pos += round * (side * 0.3 * -into * DT);
            }
        }
    }

    /// Takes away the speed into ground that is too steep to walk.
    fn stop_at_cliffs(&mut self, now: &Now<'_>) {
        let way = flat(self.vel);
        let speed = way.length();
        if speed < 0.01 {
            return;
        }
        let ahead = self.pos + way * (DT + RADIUS * 0.8 / speed);
        let normal = now.slope(ahead.x, ahead.z);
        let rise = now.valley.land.height(ahead.x, ahead.z) - self.pos.y;
        if normal.y < WALKABLE && rise > 0.15 {
            let uphill = -flat(normal).normalize_or_zero();
            self.vel -= uphill * self.vel.dot(uphill).max(0.0);
        }
    }

    // ---- Air

    fn air(&mut self, now: &Now<'_>, want: &Want) {
        if self.jump < EARLY && self.grace > 0 {
            self.leave(now, JUMP);
        }
        let folded = self.tools.parasol.is_none() && now.flags.get(flags::TOOLS + 1);
        if want.presses(button::PARASOL) && folded {
            self.become_(Act::Glide);
            return;
        }
        let speed = flat(self.vel).length();
        let across = toward(flat(self.vel), want.dir * speed.max(WALK), AIR * DT);
        let rises = self.vel.y > 0.0;
        let short = rises && !want.holds(button::JUMP);
        let pull = GRAVITY * if short { SHORT } else { 1.0 };
        self.vel = across.with_y((self.vel.y - pull * DT).max(-45.0));
        self.look_along(want.dir, TURN * 0.4);
        if self.vel.y < 3.5 && self.push_on(now, want, 0) {
            return;
        }
        self.fall_on(now);
    }

    /// One tick through the air, and the landing.
    fn fall_on(&mut self, now: &Now<'_>) {
        let falls = -self.vel.y;
        self.on = None;
        self.travel(now, false);
        if falls <= 0.0 {
            self.pos.y = self
                .pos
                .y
                .max(now.valley.land.height(self.pos.x, self.pos.z));
            return;
        }
        // Slack: coming down gently she rests a little over what carries her, and would hang there.
        let Some(floor) = self.floor(now).filter(|f| f.y >= self.pos.y - 0.02) else {
            return;
        };
        self.lag.y = (self.lag.y + self.pos.y - floor.y).clamp(-0.6, 0.6);
        self.pos.y = floor.y;
        self.normal = floor.normal;
        self.on = floor.held;
        if self.act == Act::Down {
            self.vel.y = 0.0;
            return;
        }
        if floor.land && now.slope(self.pos.x, self.pos.z).y < WALKABLE {
            // Down on a steep slope: what goes along it stays.
            let into = -self.vel.dot(floor.normal);
            self.vel += floor.normal * into;
            self.skid = SCREE_AFTER;
            self.become_(Act::Slide);
            self.fall_hurts(into);
            return;
        }
        self.vel.y = 0.0;
        self.land(falls);
    }

    /// Falling at this speed, she meets the ground.
    fn land(&mut self, falls: f32) {
        let moves = flat(self.vel).length() > 2.0;
        self.become_(Act::Ground);
        if falls > ROLLS && moves {
            self.become_(Act::Roll);
        }
        self.fall_hurts(falls);
    }

    fn fall_hurts(&mut self, falls: f32) {
        if falls > HURTS {
            let embers = 1 + ((falls - HURTS) / HURTS_MORE) as u8;
            self.hurt(embers - u8::from(self.tuck < ROLL_EARLY));
        }
    }

    fn roll(&mut self, now: &Now<'_>, want: &Want) {
        self.breathe(-BACK);
        let way = flat(self.vel).normalize_or_zero();
        let speed = flat(self.vel).length();
        let steer = (way + want.dir * 0.06).normalize_or(way);
        self.vel = steer * mix(speed, ROLL, 0.1);
        self.look_along(steer, TURN);
        self.travel(now, true);
        self.stand(now, STEP);
        if self.act == Act::Roll && self.since >= ROLL_TICKS {
            self.become_(Act::Ground);
        }
    }

    // ---- Steep ground

    fn slide(&mut self, now: &Now<'_>, want: &Want) {
        self.breathe(-BACK * 0.3);
        let normal = now.slope(self.pos.x, self.pos.z);
        self.normal = normal;
        if self.push_on(now, want, 6) {
            return;
        }
        if self.jump < EARLY {
            self.vel += flat(normal) * 3.0;
            self.leave(now, JUMP * 0.8);
            self.travel(now, false);
            return;
        }
        let down = -up_along(normal);
        let steep = sqrt(1.0 - normal.y * normal.y);
        let side = flat(down.cross(normal)).normalize_or_zero();
        self.vel -= normal * self.vel.dot(normal);
        self.vel +=
            down * (SCREE_PULL * steep * DT) + side * (want.dir.dot(side) * SCREE_STEER * DT);
        self.vel -= self.vel * (SCREE_DRAG * DT);
        self.vel = self.vel.clamp_length_max(SCREE_MAX);
        self.look_along(flat(self.vel), TURN * 0.5);
        let falls = -self.vel.y;
        self.travel(now, true);
        let land = now.valley.land.height(self.pos.x, self.pos.z);
        if self.pos.y > land + 0.6 {
            self.on = None;
            self.become_(Act::Air);
            return;
        }
        self.pos.y = self.pos.y.max(land);
        self.stand(now, 0.6);
        if now.slope(self.pos.x, self.pos.z).y > WALKABLE + 0.04 {
            self.skid = 0;
            self.vel = flat(self.vel);
            self.land(falls.min(HURTS));
        }
    }
}

/// Where she stands after a step on to what blocks her way to `to`.
fn step_up(now: &Now<'_>, to: Vec3, wall: Vec3) -> Option<Vec3> {
    let inside = to - flat(wall).normalize_or_zero() * (RADIUS + 0.04);
    let from = inside + Vec3::Y * (STEP + 0.02);
    let top = now
        .shapes()
        .ray(from, Vec3::NEG_Y, STEP + 0.02, |_| false)?;
    let feet = to.with_y(top.point.y + 0.005);
    (top.normal.y > WALKABLE && fits(now, feet)).then_some(feet)
}

impl Hero {
    pub fn write(&self, w: &mut Writer<'_>) {
        w.vec3(self.stood);
        w.vec3(self.rest);
        w.f32(self.yaw);
        w.u8(self.embers);
        let (lamp, parasol) = (self.tools.lamp == LampIs::Set, self.tools.parasol);
        w.u8(u8::from(self.lamp_on) | u8::from(lamp) << 1 | u8::from(parasol.is_some()) << 2);
        w.vec3(self.tools.lamp_at);
        w.vec3(parasol.unwrap_or_default());
    }
    pub fn read(r: &mut Reader<'_>) -> Option<Self> {
        let (stood, rest, yaw) = (r.vec3()?, r.vec3()?, r.f32()?);
        let (embers, bits) = (r.u8()?, r.u8()?);
        let (lamp_at, parasol) = (r.vec3()?, r.vec3()?);
        let good = [stood, rest, lamp_at, parasol]
            .iter()
            .all(|p| p.is_finite());
        if !good || !yaw.is_finite() {
            return None;
        }
        // Saved while she was out of embers: she wakes.
        let mut hero = Self::new(if embers == 0 { rest } else { stood });
        hero.rest = rest;
        hero.yaw = yaw;
        hero.embers = if embers == 0 { EMBERS } else { embers };
        hero.lamp_on = bits & 1 != 0;
        if bits & 2 != 0 {
            hero.tools.lamp = LampIs::Set;
            hero.tools.lamp_at = lamp_at;
        }
        hero.tools.parasol = (bits & 4 != 0).then_some(parasol);
        hero.tools.fresh = true;
        Some(hero)
    }
}

pub fn cues(old: &Hero, new: &Hero, push: &mut impl FnMut(u32, u32, Vec3, f32)) {
    let mut say = |kind, strength| push(kind, 0, new.pos, strength);
    let falls = -old.vel.y;
    if new.act != old.act {
        match (old.act, new.act) {
            (Act::Ground | Act::Slide | Act::Climb, Act::Air) if new.vel.y > 1.0 => {
                say(cue::JUMP, 0.0);
            }
            (Act::Air | Act::Glide, Act::Ground | Act::Slide) => say(cue::LAND, falls),
            (Act::Air, Act::Roll) => {
                say(cue::LAND, falls);
                say(cue::ROLL, 0.0);
            }
            (Act::Swim | Act::Dive, Act::Swim | Act::Dive) => {}
            (_, Act::Swim | Act::Dive) => say(cue::SPLASH, falls),
            (_, Act::Climb | Act::Leap | Act::Mantle) => say(cue::GRIP, 0.0),
            (Act::Down, _) => say(cue::WAKE, 0.0),
            _ => {}
        }
        if (old.act == Act::Glide) != (new.act == Act::Glide) {
            say(cue::OPEN, f32::from(u8::from(new.act == Act::Glide)));
        }
    }
    let (was, is) = (&old.tools, &new.tools);
    if is.blow.is_some() {
        say(cue::STRIKE, is.blow.map_or(0.0, |b| b.force));
    }
    if is.clangs != was.clangs {
        say(cue::HIT, 0.0);
    }
    if is.lamp != was.lamp {
        say(cue::LAMP, f32::from(u8::from(is.lamp == LampIs::Set)));
    }
    if is.parasol.is_some() != was.parasol.is_some() {
        say(cue::PLANT, f32::from(u8::from(is.parasol.is_some())));
    }
    if new.spent && !old.spent {
        say(cue::TIRED, 0.0);
    }
    if new.slip > 0 && old.slip == 0 {
        say(cue::SLIP, 0.0);
    }
    if new.embers < old.embers {
        say(cue::HURT, f32::from(old.embers - new.embers));
    }
}
