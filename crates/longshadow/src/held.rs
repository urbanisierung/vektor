//! Held matter: things that go on only in the light. The places say where they are, this file how they behave.

use crate::{Solid, Valley, light::Light, maths::ramp, places::kind as matter};
use core::f32::consts::{FRAC_PI_2, TAU};
use netplay::{
    Reader, Writer,
    glam::{Quat, Vec3},
};

pub const MAX_HELD: usize = 256;
/// Light is looked up for each thing every so many ticks.
const TURNS: usize = 8;

/// `HeldKind` in packages/longshadow-wasm. All are boxes of `size` round `at`, and solid.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Kind {
    /// Falls by `travel` over `time`, then lies there.
    Rock,
    /// Runs in the light; solid ice-smooth glass to climb in shade.
    Fall,
    /// Turns once per `time` round its own z axis.
    Wheel,
    /// Goes by `travel` over `time` and stays there.
    Gate,
    /// Goes by `travel` and back, over and over; `time` for one way.
    Lift,
    /// Comes down from upright to level over `time`. `at` is the hinge, `size.z` its length.
    Bridge,
    /// A leaf as large as a table that follows the sun.
    Leaf,
    /// Turned by hand; passes sunlight on.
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
    /// Set when it has come to its end; of wheels and sails: while it turns.
    pub sets: Option<u16>,
    /// Driven: goes on while that one (its index) does, in the light or not.
    pub by: Option<u16>,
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
    /// How far from `at` any part of it can ever be.
    pub fn reach(&self) -> f32 {
        self.travel.length() + self.size.length()
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct HeldState {
    /// How far each has come, 0..=65535 of its `time`.
    pub progress: [u16; MAX_HELD],
    pub awake: [bool; MAX_HELD],
}

impl Default for HeldState {
    fn default() -> Self {
        Self {
            progress: [0; MAX_HELD],
            awake: [false; MAX_HELD],
        }
    }
}

impl HeldState {
    pub fn step(&mut self, valley: &Valley, light: &Light, lamps: &[Vec3], tick: u32) {
        for (i, thing) in valley.held.iter().enumerate().take(MAX_HELD) {
            if i % TURNS == tick as usize % TURNS {
                self.awake[i] = light.lit(valley, self.pose(thing, i).0, lamps);
            }
            if !self.awake[i] {
                continue;
            }
            let step = (65535.0 / 60.0 / thing.time.max(0.1)) as u16;
            self.progress[i] = match thing.kind {
                Kind::Wheel | Kind::Fall | Kind::Lift | Kind::Sail => {
                    self.progress[i].wrapping_add(step)
                }
                Kind::Rock | Kind::Gate | Kind::Bridge => self.progress[i].saturating_add(step),
                Kind::Leaf | Kind::Mirror => self.progress[i],
            };
        }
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
            Kind::Leaf | Kind::Mirror => (thing.at, turn * Quat::from_rotation_y(done * TAU)),
            Kind::Fall => (thing.at, turn),
        }
    }

    /// None: nothing to stand on or bump into now.
    pub fn solid(&self, thing: &Held, i: usize) -> Option<Solid> {
        let made_of = match thing.kind {
            Kind::Fall if self.awake[i] => return None,
            Kind::Rock | Kind::Fall => matter::STONE,
            Kind::Mirror => matter::BRONZE,
            _ => matter::WOOD,
        };
        let (at, turn) = self.pose(thing, i);
        Some(Solid::new(at, thing.size * 0.5, made_of, 0).turned(turn))
    }

    pub fn write(&self, w: &mut Writer<'_>) {
        // Coarse is enough for a save, and it has to fit into one packet.
        self.progress.iter().for_each(|p| w.u8((p >> 8) as u8));
    }
    pub fn read(r: &mut Reader<'_>) -> Option<Self> {
        let mut state = Self::default();
        for p in &mut state.progress {
            *p = u16::from(r.u8()?) * 257;
        }
        Some(state)
    }
}
