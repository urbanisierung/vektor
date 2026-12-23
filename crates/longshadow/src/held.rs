//! Held matter: things that go on only in the light. The places say where they are, this file how they behave.

use crate::{
    Solid, Valley,
    flags::Flags,
    light::{BEAM, Glow, Light, Lights, TURN},
    maths::{ramp, sin_cos},
    places::kind as matter,
    runs::Runs,
};
use core::f32::consts::{FRAC_PI_2, TAU};
use netplay::{
    Reader, Writer,
    glam::{Quat, Vec3},
};

pub const MAX_HELD: usize = 256;
/// Light is looked up for each thing every so many ticks.
const TURNS: usize = 8;
/// Farther from Tam than this everything sleeps.
const NEAR: f32 = 140.0;
/// A stone that has fallen hangs again when the hour has changed and she is farther away than this.
const AGAIN: f32 = 60.0;
/// A leaf turns once in so many seconds, a mirror by hand.
const LEAF: f32 = 12.0;
const HAND: f32 = 14.0;
/// How far a mirror throws its beam.
const THROW: f32 = 500.0;
/// Smaller things throw no shadow that counts.
const SHADES: f32 = 1.4;

/// `HeldKind` in packages/longshadow-wasm. All are boxes of `size` round `at`, and solid.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Kind {
    /// Falls by `travel` over `time`, then lies there.
    Rock,
    /// Water that runs in the light and pushes by `travel`, m/s; solid glass to climb in shade. When `travel` goes
    /// up it is smoke: never solid, and only rising carries.
    Fall,
    /// Turns once per `time` round its own z axis.
    Wheel,
    /// Goes by `travel` over `time` and stays there.
    Gate,
    /// Goes by `travel` and back, over and over; `time` for one way.
    Lift,
    /// Comes down from upright to level over `time`. `at` is the hinge, `size.z` its length.
    Bridge,
    /// A leaf as large as a table that turns to the sun and slopes down towards it, by `travel.x` radians.
    Leaf,
    /// Turned by hand. Lit by the sun or by another mirror it throws a beam where it looks, `travel.x` radians up.
    Mirror,
    /// Turns once per `time` in the wind, like a wheel.
    Sail,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Held {
    pub kind: Kind,
    pub at: Vec3,
    pub yaw: f32,
    /// Width, height, depth.
    pub size: Vec3,
    /// Seconds in the light from beginning to end.
    pub time: f32,
    pub travel: Vec3,
    /// Goes on only while this flag is set.
    pub needs: Option<u16>,
    /// Set for good when it has come to its end; of what has no end: when it first goes on.
    pub sets: Option<u16>,
    /// Driven: goes on while that one (its index) does, in the light or not.
    pub by: Option<u16>,
    /// Goes on in shade too, and far from Tam at once to its end: what a flag does, not the light.
    pub always: bool,
    /// How the page draws it, `Look` in packages/longshadow-wasm: 0 plain, below 64 the western places, below 128 the eastern.
    pub look: u8,
}

impl Held {
    pub const fn new(kind: Kind, at: Vec3, size: Vec3, time: f32) -> Self {
        Self {
            kind,
            at,
            yaw: 0.0,
            size,
            time,
            travel: Vec3::ZERO,
            needs: None,
            sets: None,
            by: None,
            always: false,
            look: 0,
        }
    }
    pub const fn yaw(self, yaw: f32) -> Self {
        Self { yaw, ..self }
    }
    pub const fn travel(self, travel: Vec3) -> Self {
        Self { travel, ..self }
    }
    pub const fn needs(self, flag: u16) -> Self {
        Self {
            needs: Some(flag),
            ..self
        }
    }
    pub const fn sets(self, flag: u16) -> Self {
        Self {
            sets: Some(flag),
            ..self
        }
    }
    pub const fn by(self, index: u16) -> Self {
        Self {
            by: Some(index),
            ..self
        }
    }
    /// For things with `needs`.
    pub const fn always(self) -> Self {
        Self {
            always: true,
            ..self
        }
    }
    pub const fn look(self, look: u8) -> Self {
        Self { look, ..self }
    }
    /// Whether p is inside the box round `at`.
    pub fn holds(&self, p: Vec3) -> bool {
        let q = Quat::from_rotation_y(-self.yaw) * (p - self.at);
        q.abs().cmple(self.size * 0.5).all()
    }
    /// How far from `at` any part of it can ever be.
    pub fn reach(&self) -> f32 {
        let goes = matches!(self.kind, Kind::Rock | Kind::Gate | Kind::Lift);
        self.size.length() + if goes { self.travel.length() } else { 0.0 }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct HeldState {
    /// How far each has come, 0..=65535 of its `time`.
    pub progress: [u16; MAX_HELD],
    pub awake: [bool; MAX_HELD],
    /// Rivers and brooks.
    pub runs: Runs,
}

impl Default for HeldState {
    fn default() -> Self {
        Self {
            progress: [0; MAX_HELD],
            awake: [false; MAX_HELD],
            runs: Runs::default(),
        }
    }
}

impl HeldState {
    /// `eye`: only what is near Tam goes on.
    pub fn step(
        &mut self,
        valley: &Valley,
        light: &Light,
        lights: &Lights,
        flags: &mut Flags,
        eye: Vec3,
        tick: u32,
    ) {
        self.runs.step(valley, light, lights, eye, tick);
        // The first tick of a new hour.
        let turns = light.left == TURN - 1;
        for (i, thing) in valley.held.iter().enumerate().take(MAX_HELD) {
            let far = thing.at.distance_squared(eye);
            if turns && thing.kind == Kind::Rock && thing.sets.is_none() && far > AGAIN * AGAIN {
                self.progress[i] = 0;
            }
            // Beams go from hill to hill.
            let every = if far > NEAR * NEAR { 8 * TURNS } else { TURNS };
            let asleep =
                thing.kind != Kind::Mirror && far > (NEAR + thing.reach()) * (NEAR + thing.reach());
            let allowed = thing.needs.is_none_or(|f| flags.get(f));
            if thing.always && allowed && asleep {
                self.progress[i] = u16::MAX;
            }
            if asleep || !allowed {
                self.awake[i] = false;
            } else if thing.always {
                self.awake[i] = self.progress[i] < u16::MAX;
            } else if let Some(by) = thing.by {
                self.awake[i] = self.awake.get(usize::from(by)).is_some_and(|on| *on);
            } else if i % every == tick as usize % every {
                let at = self.pose(thing, i).0;
                self.awake[i] =
                    light.lit_thing(valley, at, lights, i as u16, thing.size.max_element() * 0.5);
            }
            if self.awake[i] {
                self.go_on(thing, i, light);
            }
            if let Some(flag) = thing.sets {
                match thing.kind {
                    Kind::Wheel | Kind::Sail | Kind::Fall | Kind::Lift | Kind::Mirror => {
                        if self.awake[i] {
                            flags.set(flag, true);
                        }
                    }
                    _ if self.progress[i] == u16::MAX => flags.set(flag, true),
                    _ => {}
                }
            }
        }
    }

    fn go_on(&mut self, thing: &Held, i: usize, light: &Light) {
        // There and back.
        let ways = if thing.kind == Kind::Lift { 2.0 } else { 1.0 };
        let step = (65535.0 / 60.0 / (thing.time.max(0.1) * ways)).max(1.0) as u16;
        self.progress[i] = match thing.kind {
            Kind::Wheel | Kind::Fall | Kind::Lift | Kind::Sail => {
                self.progress[i].wrapping_add(step)
            }
            Kind::Rock | Kind::Gate | Kind::Bridge => self.progress[i].saturating_add(step),
            Kind::Leaf => {
                let sun = light.sun();
                let yaw = libm::atan2f(-sun.x, -sun.z) - thing.yaw;
                let aim = (yaw / TAU * 65536.0) as i32 as u16;
                let step = (65536.0 / 60.0 / LEAF) as i32;
                let way = i32::from(aim.wrapping_sub(self.progress[i]) as i16);
                self.progress[i].wrapping_add_signed(way.clamp(-step, step) as i16)
            }
            Kind::Mirror => self.progress[i],
        };
    }

    /// Turns mirror `i` by hand for one tick, `way` -1..1.
    pub fn turn(&mut self, i: usize, way: f32) {
        let step = way * 65536.0 / 60.0 / HAND;
        if let Some(p) = self.progress.get_mut(i) {
            *p = p.wrapping_add_signed(step as i16);
        }
    }

    /// Adds the beams of the mirrors near `eye`, and what throws a shadow there.
    pub fn light_up(&self, valley: &Valley, eye: Vec3, out: &mut Lights) {
        for (i, thing) in valley.held.iter().enumerate().take(MAX_HELD) {
            let gap = thing.at.distance(eye);
            if gap > NEAR {
                continue;
            }
            if thing.size.max_element() > SHADES
                && thing.kind != Kind::Mirror
                && let Some(solid) = self.solid(thing, i)
            {
                out.blind(i as u16, solid, gap);
            }
        }
        for (i, thing) in valley.held.iter().enumerate().take(MAX_HELD) {
            if thing.kind == Kind::Mirror && self.awake[i] && !out.full() {
                let (from, turn) = self.pose(thing, i);
                let (up, flat) = sin_cos(thing.travel.x);
                let dir = turn * Vec3::new(0.0, up, -flat);
                out.add(Glow {
                    from,
                    to: from + dir * self.throw(valley, from, dir, i),
                    reach: BEAM,
                    of: Some(i as u16),
                });
            }
        }
    }

    /// Metres a beam goes: to a wall, the ground or a held thing.
    fn throw(&self, valley: &Valley, from: Vec3, dir: Vec3, own: usize) -> f32 {
        let mut reach = valley.ray(None, from, dir, THROW);
        for (i, thing) in valley.held.iter().enumerate().take(MAX_HELD) {
            let to = thing.at - from;
            let along = to.dot(dir).clamp(0.0, reach);
            if i == own || (to - dir * along).length() > thing.reach() {
                continue;
            }
            if let Some(solid) = self.solid(thing, i) {
                // Into the thing, so that it lies in the light.
                let hit = netplay::solid::ray(&solid, from, dir, reach);
                reach = hit.map_or(reach, |t| t + 0.3);
            }
        }
        reach
    }

    /// Middle and turn of the thing now.
    pub fn pose(&self, thing: &Held, i: usize) -> (Vec3, Quat) {
        let done = f32::from(self.progress[i]) / 65535.0;
        let turn = Quat::from_rotation_y(thing.yaw);
        match thing.kind {
            Kind::Rock => (thing.at + thing.travel * done * done, turn),
            Kind::Gate => (thing.at + thing.travel * ramp(0.0, 1.0, done), turn),
            Kind::Lift => {
                let way = 1.0 - (2.0 * done - 1.0).abs();
                (thing.at + thing.travel * ramp(0.0, 1.0, way), turn)
            }
            Kind::Wheel | Kind::Sail => (thing.at, turn * Quat::from_rotation_z(done * TAU)),
            Kind::Bridge => {
                let turn = turn * Quat::from_rotation_x((1.0 - ramp(0.0, 1.0, done)) * FRAC_PI_2);
                (thing.at + turn * Vec3::NEG_Z * thing.size.z * 0.5, turn)
            }
            Kind::Mirror => (thing.at, turn * Quat::from_rotation_y(done * TAU)),
            Kind::Leaf => {
                let slope = Quat::from_rotation_x(-thing.travel.x);
                (thing.at, turn * Quat::from_rotation_y(done * TAU) * slope)
            }
            Kind::Fall => (thing.at, turn),
        }
    }

    /// None: nothing to stand on or bump into now.
    pub fn solid(&self, thing: &Held, i: usize) -> Option<Solid> {
        let made_of = match thing.kind {
            Kind::Fall if self.awake[i] || thing.travel.y > 0.0 => return None,
            Kind::Rock | Kind::Fall => matter::STONE,
            Kind::Mirror => matter::BRONZE,
            _ => matter::WOOD,
        };
        let (at, turn) = self.pose(thing, i);
        Some(Solid::new(at, thing.size * 0.5, made_of, 0).turned(turn))
    }

    pub fn write(&self, w: &mut Writer<'_>) {
        self.progress.iter().for_each(|p| w.u16(*p));
    }
    pub fn read(r: &mut Reader<'_>) -> Option<Self> {
        let mut state = Self::default();
        for p in &mut state.progress {
            *p = r.u16()?;
        }
        Some(state)
    }
}
