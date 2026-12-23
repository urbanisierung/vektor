//! What every game after Deck 9 shares: the `Game` trait, the wire format, client prediction,
//! solo play against bots, and the C exports of a game's Wasm module (`export!`).
//!
//! The server owns the game and steps all of it. A client predicts only its own seat, ahead of the
//! server; everyone else is drawn a little in the past, between two snapshots. The client tells
//! the server which tick it was looking at, so a hit can be judged on what the player saw
//! (`Turn::seen_by`).
//!
//! No clocks, no randomness, no allocation, no std: server and browser compute the same bits.
#![no_std]

pub mod client;
pub mod host;
pub mod room;
#[cfg(test)]
mod toy;
pub mod wire;

pub use client::Client;
pub use host::{Host, View};
pub use solid::{self, glam};
pub use wire::{Reader, Writer};

use glam::Vec3;

pub const TICK_HZ: u32 = 60;
pub const DT: f32 = 1.0 / TICK_HZ as f32;
pub const MAX_SEATS: usize = 8;
/// Ticks between two snapshots.
pub const SNAPSHOT_EVERY: u32 = 2;
/// How far back (ticks) a hit may be judged: 200 ms. Who sees an older picture has to lead.
pub const MAX_REWIND: u32 = 12;

/// One player's controls for one tick, eight bytes on the wire. What the buttons mean is up to
/// the game.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Input {
    /// -127..=127, positive right.
    pub x: i8,
    /// -127..=127, positive forward.
    pub y: i8,
    pub buttons: u16,
    /// A full turn is 65536; 0 looks along -Z, positive turns left (counter-clockwise from above).
    pub yaw: u16,
    /// 32767 is straight up.
    pub pitch: i16,
}

impl Input {
    pub fn from_words(a: u32, b: u32) -> Self {
        Self {
            x: a as i8,
            y: (a >> 8) as i8,
            buttons: (a >> 16) as u16,
            yaw: b as u16,
            pitch: (b >> 16) as i16,
        }
    }

    pub fn to_words(self) -> (u32, u32) {
        (
            u32::from(self.x as u8) | u32::from(self.y as u8) << 8 | u32::from(self.buttons) << 16,
            u32::from(self.yaw) | u32::from(self.pitch as u16) << 16,
        )
    }

    pub fn pressed(self, button: u16) -> bool {
        self.buttons & button != 0
    }

    /// Radians, 0..2 pi.
    pub fn yaw_f(self) -> f32 {
        f32::from(self.yaw) * (core::f32::consts::TAU / 65536.0)
    }

    /// Radians, -pi/2..=pi/2.
    pub fn pitch_f(self) -> f32 {
        f32::from(self.pitch) * (core::f32::consts::FRAC_PI_2 / 32767.0)
    }
}

/// What one authoritative tick is computed from.
pub struct Turn<'a, G> {
    /// The tick this step leads to.
    pub tick: u32,
    pub inputs: &'a [Input; MAX_SEATS],
    /// Per seat, the game as that player saw it.
    pub(crate) seen: [Option<&'a G>; MAX_SEATS],
}

impl<'a, G> Turn<'a, G> {
    /// Everybody sees the present.
    pub fn new(tick: u32, inputs: &'a [Input; MAX_SEATS]) -> Self {
        Self {
            tick,
            inputs,
            seen: [None; MAX_SEATS],
        }
    }

    /// `past` is what the player of `seat` had on screen.
    pub fn look_back(&mut self, seat: usize, past: &'a G) {
        self.seen[seat] = Some(past);
    }

    /// The game as `seat` saw it when they pressed the buttons of this tick, at most MAX_REWIND
    /// ticks old. None: judge by the present. Use it for others' positions only.
    pub fn seen_by(&self, seat: usize) -> Option<&'a G> {
        self.seen[seat]
    }
}

/// Cosmetic: something worth a sound or particles. Never sent and never fed back; the game finds
/// them by comparing two states.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Cue {
    /// The game's own list.
    pub kind: u32,
    pub seat: u32,
    pub pos: Vec3,
    pub dir: Vec3,
    pub strength: f32,
}

pub const MAX_CUES: usize = 64;

/// Drops what does not fit.
#[derive(Clone, Debug)]
pub struct Cues {
    list: [Cue; MAX_CUES],
    len: usize,
}

impl Cues {
    pub fn push(&mut self, cue: Cue) {
        if let Some(slot) = self.list.get_mut(self.len) {
            *slot = cue;
            self.len += 1;
        }
    }
    pub fn as_slice(&self) -> &[Cue] {
        &self.list[..self.len]
    }
    pub fn clear(&mut self) {
        self.len = 0;
    }
}

impl Default for Cues {
    fn default() -> Self {
        Self {
            list: [Cue::default(); MAX_CUES],
            len: 0,
        }
    }
}

/// Whose changes `Game::cues` should look at. Between two snapshots a client asks for everybody
/// else and the shared world, and after each of its own ticks for itself.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Who {
    /// This seat only.
    Own(usize),
    /// The shared world and every seat but this one.
    Others(usize),
    All,
}

impl Who {
    pub fn seat(self, seat: usize) -> bool {
        match self {
            Self::Own(own) => seat == own,
            Self::Others(own) => seat != own,
            Self::All => true,
        }
    }
    pub fn world(self) -> bool {
        !matches!(self, Self::Own(_))
    }
}

/// The whole state of one match: all that changes, small enough to copy 64 times. What never
/// changes is in `Level`.
pub trait Game: Clone {
    /// Raise it with every change to the wire format or the rules.
    const VERSION: u16;
    /// At most MAX_SEATS.
    const SEATS: usize;
    /// While somebody plays online, bots fill the room up to this many seats and make place for
    /// players who come. 0: no bots online.
    const FILL: usize;

    type Level;
    /// What the bots remember. Never sent.
    type Bots: Default + Clone;

    fn level() -> Self::Level;
    /// An empty match. `options` is the choice from the solo menu, 0 online.
    fn new(seed: u32, options: u32) -> Self;
    fn join(&mut self, level: &Self::Level, seat: usize);
    fn leave(&mut self, seat: usize);
    fn seated(&self, seat: usize) -> bool;

    /// One tick of everything: players, rules, world. Runs on the server and offline.
    fn step(&mut self, level: &Self::Level, turn: &Turn<'_, Self>);
    /// One tick of what `seat` can foresee alone: its own movement and what that needs. Must do to
    /// this seat what `step` does as long as nobody else interferes. Never decide a hit here.
    fn predict(&mut self, level: &Self::Level, seat: usize, input: Input, tick: u32);

    /// Everything, or only what differs from `base`, which the receiver has.
    fn write(&self, base: Option<&Self>, w: &mut Writer<'_>);
    /// Untrusted bytes: None for anything out of range. Must give back exactly what was written,
    /// or prediction starts from other bits than the server's.
    fn read(base: Option<&Self>, r: &mut Reader<'_>) -> Option<Self>;

    /// Where `seat` is, to smooth corrections.
    fn pos(&self, seat: usize) -> Vec3;
    /// The input of a bot in `seat`. `skill` is 0 easy, 1 normal, 2 hard.
    fn drive(&self, level: &Self::Level, bots: &mut Self::Bots, seat: usize, skill: u32) -> Input;
    /// At most 16 bytes.
    fn bot_name(seat: usize) -> &'static str;
    fn cues(old: &Self, new: &Self, who: Who, out: &mut Cues);
}

/// `a - b` for counters that wrap.
pub fn diff(a: u32, b: u32) -> i32 {
    a.wrapping_sub(b) as i32
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn inputs_survive_the_words_the_browser_sends() {
        let input = Input {
            x: -127,
            y: 90,
            buttons: 0x8001,
            yaw: 65535,
            pitch: -32767,
        };
        let (a, b) = input.to_words();
        assert_eq!(Input::from_words(a, b), input);
        assert!((input.pitch_f() + core::f32::consts::FRAC_PI_2).abs() < 1e-6);
    }
}
