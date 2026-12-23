//! Parkour Tag: a round of tag in a concrete courtyard. Rules and movement; netcode is `netplay`.
//! Plan: docs/plan/arcade/tag-sim.md.
#![no_std]

#[cfg(test)]
extern crate std;

mod cues;
pub mod draw;
pub mod level;
pub mod movement;
pub mod rules;

pub use cues::cue;

use movement::Runner;
use netplay::{
    Cues, Game, Input, MAX_SEATS, Reader, TICK_HZ, Turn, Who, Writer, glam::Vec3, solid,
};
use rules::{COUNTDOWN_TICKS, NOBODY, RESULTS_TICKS, SAFE_TICKS};

/// The level holds at most this many solids.
pub const MAX_SOLIDS: usize = 512;
pub type Solids = solid::Level<MAX_SOLIDS>;

pub const ROUND_TICKS: u32 = 180 * TICK_HZ;

/// ABI (`Button` in packages/tag-wasm/src/index.ts).
pub mod button {
    pub const JUMP: u16 = 1;
    pub const CROUCH: u16 = 2;
    pub const LUNGE: u16 = 4;
}

/// ABI (`Phase`).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Phase {
    #[default]
    Lobby = 0,
    Countdown = 1,
    Playing = 2,
    Results = 3,
}

/// ABI (`Mode`).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Mode {
    /// One is It; whoever was It for the shortest time wins.
    #[default]
    HotPotato = 0,
    /// The plaza burns; who is tagged joins the hunters.
    Lava = 1,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Tag {
    pub phase: Phase,
    pub mode: Mode,
    pub ticks_left: u32,
    pub runners: [Runner; MAX_SEATS],
    /// Bit per seat: It, or the hunters.
    pub hunters: u8,
    /// Ticks as It, or ticks survived.
    pub scores: [u16; MAX_SEATS],
    /// Decides spawns and hunters.
    pub seed: u32,
    /// The number of the match.
    pub round: u16,
    /// Of the last `step`.
    pub tick: u32,
    /// Bit per seat, in the results.
    pub winners: u8,
    /// Who may not be tagged back, for `safe_ticks` more; `NOBODY`.
    pub safe: u8,
    pub safe_ticks: u8,
    /// Per seat, who last tagged it in this match; `NOBODY`, also for the burnt.
    pub tagged_by: [u8; MAX_SEATS],
}

impl Game for Tag {
    const VERSION: u16 = 3;
    const SEATS: usize = MAX_SEATS;
    const FILL: usize = 4;
    type Level = Solids;
    type Bots = ();

    fn level() -> Solids {
        level::courtyard()
    }

    /// `options`: the `Mode` of the first match.
    fn new(seed: u32, options: u32) -> Self {
        Self {
            mode: if options & 1 == 1 {
                Mode::Lava
            } else {
                Mode::HotPotato
            },
            seed,
            safe: NOBODY,
            tagged_by: [NOBODY; MAX_SEATS],
            ..Self::default()
        }
    }

    fn join(&mut self, _level: &Solids, seat: usize) {
        self.enter(seat);
    }

    fn leave(&mut self, seat: usize) {
        self.quit(seat);
    }

    fn seated(&self, seat: usize) -> bool {
        self.runners[seat].active
    }

    fn step(&mut self, level: &Solids, turn: &Turn<'_, Self>) {
        for (seat, input) in turn.inputs.iter().enumerate() {
            if self.seated(seat) {
                self.run_seat(level, seat, *input, turn.tick);
            }
        }
        self.tick = turn.tick;
        self.rules(level, turn);
    }

    fn predict(&mut self, level: &Solids, seat: usize, input: Input, tick: u32) {
        self.run_seat(level, seat, input, tick);
    }

    fn write(&self, _base: Option<&Self>, w: &mut Writer<'_>) {
        w.u8(self.phase as u8);
        w.u8(self.mode as u8);
        w.u32(self.ticks_left);
        w.u32(self.seed);
        w.u16(self.round);
        w.u32(self.tick);
        for v in [self.hunters, self.winners, self.safe, self.safe_ticks] {
            w.u8(v);
        }
        w.bytes(&self.tagged_by);
        let mask = self.taken();
        w.u8(mask);
        for seat in (0..MAX_SEATS).filter(|i| mask & (1 << i) != 0) {
            w.u16(self.scores[seat]);
            self.runners[seat].write(w);
        }
    }

    fn read(_base: Option<&Self>, r: &mut Reader<'_>) -> Option<Self> {
        let mut game = Self {
            phase: match r.u8()? {
                0 => Phase::Lobby,
                1 => Phase::Countdown,
                2 => Phase::Playing,
                3 => Phase::Results,
                _ => return None,
            },
            mode: match r.u8()? {
                0 => Mode::HotPotato,
                1 => Mode::Lava,
                _ => return None,
            },
            ticks_left: r.u32()?,
            seed: r.u32()?,
            round: r.u16()?,
            tick: r.u32()?,
            hunters: r.u8()?,
            winners: r.u8()?,
            safe: r.u8()?,
            safe_ticks: r.u8()?,
            tagged_by: r.take()?,
            ..Self::default()
        };
        let mask = r.u8()?;
        for seat in (0..MAX_SEATS).filter(|i| mask & (1 << i) != 0) {
            game.scores[seat] = r.u16()?;
            game.runners[seat] = Runner::read(r)?;
            if game.runners[seat].grace > movement::GRACE_TICKS {
                return None;
            }
        }
        let ticks = match game.phase {
            Phase::Lobby => 0..=0,
            Phase::Countdown => 1..=COUNTDOWN_TICKS,
            Phase::Playing => 1..=ROUND_TICKS,
            Phase::Results => 1..=RESULTS_TICKS,
        };
        let seat = |s: u8| s == NOBODY || usize::from(s) < MAX_SEATS;
        let fine = ticks.contains(&game.ticks_left)
            && game.hunters & !mask == 0
            && game.winners & !mask == 0
            && (game.winners == 0 || game.phase == Phase::Results)
            && seat(game.safe)
            && game.safe_ticks <= SAFE_TICKS
            && game.tagged_by.iter().all(|s| seat(*s));
        fine.then_some(game)
    }

    fn pos(&self, seat: usize) -> Vec3 {
        self.runners[seat].pos
    }

    /// Runs in circles until the workstream gives the bots a head.
    fn drive(&self, _level: &Solids, _bots: &mut (), seat: usize, _skill: u32) -> Input {
        Input {
            y: 127,
            yaw: (self.ticks_left as u16)
                .wrapping_mul(200)
                .wrapping_add(seat as u16 * 8000),
            ..Input::default()
        }
    }

    fn bot_name(seat: usize) -> &'static str {
        [
            "Ando", "Bo Bardi", "Kahn", "Lasdun", "Niemeyer", "Rudolph", "Scarpa", "Zumthor",
        ][seat % 8]
    }

    fn cues(old: &Self, new: &Self, who: Who, out: &mut Cues) {
        cues::cues(old, new, who, out);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use netplay::{Client, host::soak_hash, room::Room, wire::MAX_PACKET};

    #[test]
    fn a_full_game_fits_a_packet_and_comes_back_bit_for_bit() {
        let mut room = Room::<Tag>::new(3);
        (0..Tag::SEATS).for_each(|_| assert!(room.join().is_some()));
        (0..200).for_each(|_| room.step());
        let mut buf = [0; MAX_PACKET];
        assert!(room.snapshot(0, &mut buf) > 0);
        let mut w = Writer::new(&mut buf);
        room.game.write(None, &mut w);
        let n = w.finish().unwrap();
        assert_eq!(Tag::read(None, &mut Reader(&buf[..n])), Some(room.game));
    }

    #[test]
    fn soaks_are_repeatable() {
        assert_eq!(soak_hash::<Tag>(600), soak_hash::<Tag>(600));
    }

    #[test]
    fn a_player_can_walk_offline() {
        let mut client = Client::<Tag>::new();
        let start = client.game.pos(0);
        for _ in 0..60 {
            client.step(Input {
                y: 127,
                ..Input::default()
            });
        }
        assert!((client.game.pos(0) - start).length() > 3.0);
    }
}
