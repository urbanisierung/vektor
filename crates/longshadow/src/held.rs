//! Held matter: things that go on only in the light. The places say where they are, this file how they behave.

use crate::{Valley, light::Light};
use netplay::{Reader, Writer, glam::Vec3};

pub const MAX_HELD: usize = 256;
/// Light is looked up for each thing every so many ticks.
const TURNS: usize = 8;

/// `HeldKind` in packages/longshadow-wasm.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Kind {
    /// Falls from `at` to the ground over `time`, then stays there.
    Rock,
    /// Runs in the light; can be climbed in shade. `size`: width, height, depth.
    Fall,
    /// Turns in the light, round and round, once per `time`.
    Wheel,
    /// Goes from shut to open in the light and stops where it is in shade.
    Gate,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Held {
    pub kind: Kind,
    pub at: Vec3,
    pub yaw: f32,
    pub size: Vec3,
    /// Seconds in the light from beginning to end.
    pub time: f32,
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
    pub fn step(&mut self, valley: &Valley, light: &Light, lamp: Option<Vec3>, tick: u32) {
        for (i, thing) in valley.held.iter().enumerate().take(MAX_HELD) {
            if i % TURNS == tick as usize % TURNS {
                self.awake[i] = light.lit(valley, self.place(thing, i), lamp);
            }
            if !self.awake[i] {
                continue;
            }
            let step = (65535.0 / 60.0 / thing.time.max(0.1)) as u16;
            self.progress[i] = match thing.kind {
                Kind::Wheel | Kind::Fall => self.progress[i].wrapping_add(step),
                Kind::Rock | Kind::Gate => self.progress[i].saturating_add(step),
            };
        }
    }

    /// Where the thing is now.
    pub fn place(&self, thing: &Held, i: usize) -> Vec3 {
        let done = f32::from(self.progress[i]) / 65535.0;
        match thing.kind {
            Kind::Rock => thing.at - Vec3::Y * thing.size.y * done * done,
            _ => thing.at,
        }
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
