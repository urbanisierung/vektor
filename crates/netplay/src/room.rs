//! The authoritative side of one match, without any transport: seats, input queues, bots, history,
//! snapshots. `crates/server` moves the bytes.

use crate::{
    Game, Input, MAX_REWIND, MAX_SEATS, SNAPSHOT_EVERY, TICK_HZ, Turn,
    client::HISTORY,
    diff,
    wire::{MAX_INPUTS, MAX_PACKET, MAX_STATE, Packet, Writer, encode},
};

/// Inputs are buffered this many ticks ahead.
const RING: u32 = 64;
/// Ticks in a row a missing input repeats the last one before the player stands still.
const NEUTRAL_AFTER: u32 = TICK_HZ;

#[derive(Clone, Copy)]
struct Player {
    /// tick, input, ticks between it and what was on screen
    ring: [Option<(u32, Input, u8)>; RING as usize],
    last: Input,
    behind: u8,
    /// Tick of the newest real input applied.
    input_tick: u32,
    missed: u32,
    /// Newest snapshot the client has. None before the first.
    ack: Option<u32>,
}

/// Large (64 copies of the game), so keep it on the heap.
pub struct Room<G: Game> {
    pub level: G::Level,
    pub game: G,
    pub tick: u32,
    players: [Option<Player>; MAX_SEATS],
    /// The state after each of the last ticks.
    history: [Option<G>; HISTORY as usize],
    bots: G::Bots,
    /// Seats a bot sits in.
    filled: [bool; MAX_SEATS],
}

impl<G: Game> Room<G> {
    pub fn new(seed: u32) -> Self {
        Self::with_options(seed, 0)
    }

    /// `options` is the game's own, such as its mode.
    pub fn with_options(seed: u32, options: u32) -> Self {
        Self {
            level: G::level(),
            game: G::new(seed, options),
            tick: 0,
            players: [None; MAX_SEATS],
            history: [const { None }; HISTORY as usize],
            bots: G::Bots::default(),
            filled: [false; MAX_SEATS],
        }
    }

    pub fn players(&self) -> usize {
        self.players.iter().flatten().count()
    }

    pub fn is_bot(&self, seat: usize) -> bool {
        self.filled[seat]
    }

    /// Takes the lowest seat without a player, a bot's if need be. None: full.
    pub fn join(&mut self) -> Option<usize> {
        let free = |s: &usize| self.players[*s].is_none();
        let seat = (0..G::SEATS)
            .filter(free)
            .min_by_key(|s| (self.filled[*s], *s))?;
        self.sit(seat);
        Some(seat)
    }

    /// Puts a player into this seat, in place of a bot if need be. Who sits there already stays in
    /// the match as they are: only their connection starts over.
    pub fn sit(&mut self, seat: usize) {
        let new = self.players[seat].is_none();
        if core::mem::take(&mut self.filled[seat]) {
            self.game.leave(seat);
        }
        self.players[seat] = Some(Player {
            ring: [None; RING as usize],
            last: Input::default(),
            behind: 0,
            input_tick: 0,
            missed: 0,
            ack: None,
        });
        if new {
            self.game.join(&self.level, seat);
            self.fill();
        }
    }

    pub fn leave(&mut self, seat: usize) {
        if self.players[seat].take().is_some() {
            self.game.leave(seat);
            self.fill();
        }
    }

    /// Bots come and go so that FILL seats are taken.
    fn fill(&mut self) {
        let players = self.players();
        let want = if players == 0 {
            0
        } else {
            G::FILL.min(G::SEATS).saturating_sub(players)
        };
        let mut have = self.filled.iter().filter(|f| **f).count();
        for seat in (0..G::SEATS).rev() {
            if have > want && self.filled[seat] {
                self.filled[seat] = false;
                self.game.leave(seat);
                have -= 1;
            }
        }
        for seat in 0..G::SEATS {
            if have < want && !self.filled[seat] && self.players[seat].is_none() {
                self.filled[seat] = true;
                self.game.join(&self.level, seat);
                have += 1;
            }
        }
    }

    pub fn inputs(&mut self, seat: usize, tick: u32, ack: u32, behind: u8, inputs: &[Input]) {
        let now = self.tick;
        let Some(player) = &mut self.players[seat] else {
            return;
        };
        // Only what we can have sent, and never back.
        let age = diff(now, ack);
        if (0..HISTORY as i32).contains(&age) && player.ack.is_none_or(|old| diff(ack, old) > 0) {
            player.ack = Some(ack);
        }
        for (age, input) in inputs.iter().take(MAX_INPUTS).enumerate() {
            let at = tick.wrapping_sub(age as u32);
            let ahead = diff(at, now);
            if ahead > 0 && ahead <= RING as i32 {
                let slot = &mut player.ring[(at % RING) as usize];
                // The first copy was made closest to that tick.
                if slot.is_none_or(|(old, ..)| old != at) {
                    *slot = Some((at, *input, behind));
                }
            }
        }
    }

    /// Advances one tick.
    pub fn step(&mut self) {
        let tick = self.tick.wrapping_add(1);
        let mut inputs = [Input::default(); MAX_SEATS];
        for (seat, input) in inputs.iter_mut().enumerate() {
            if self.filled[seat] {
                *input = self.game.drive(&self.level, &mut self.bots, seat, 1);
            }
            let Some(player) = &mut self.players[seat] else {
                continue;
            };
            match player.ring[(tick % RING) as usize] {
                Some((at, next, behind)) if at == tick => {
                    player.last = next;
                    player.behind = behind;
                    player.input_tick = tick;
                    player.missed = 0;
                }
                _ => {
                    player.missed = player.missed.saturating_add(1);
                    if player.missed > NEUTRAL_AFTER {
                        // Looking the same way: nobody's head should snap round.
                        player.last = Input {
                            yaw: player.last.yaw,
                            pitch: player.last.pitch,
                            ..Input::default()
                        };
                    }
                }
            }
            *input = player.last;
        }
        let mut turn = Turn::new(tick, &inputs);
        for (seat, player) in self.players.iter().enumerate() {
            let Some(player) = player else { continue };
            let back = u32::from(player.behind).min(MAX_REWIND);
            if back > 0
                && let Some(past) = &self.history[(tick.wrapping_sub(back) % HISTORY) as usize]
            {
                turn.look_back(seat, past);
            }
        }
        self.game.step(&self.level, &turn);
        self.tick = tick;
        self.history[(tick % HISTORY) as usize] = Some(self.game.clone());
    }

    /// True after a tick that `snapshot` should follow for every seat.
    pub fn snapshot_due(&self) -> bool {
        self.tick.is_multiple_of(SNAPSHOT_EVERY)
    }

    /// Writes the snapshot for `seat` into `buf` (at least MAX_PACKET bytes); returns its length,
    /// 0 for an empty seat or a state that is too long.
    pub fn snapshot(&self, seat: usize, buf: &mut [u8]) -> usize {
        let Some(player) = &self.players[seat] else {
            return 0;
        };
        let age = player
            .ack
            .map_or(HISTORY, |ack| self.tick.wrapping_sub(ack));
        let base = if (1..HISTORY).contains(&age) {
            self.history[(self.tick.wrapping_sub(age) % HISTORY) as usize].as_ref()
        } else {
            None
        };
        let mut state = [0; MAX_STATE];
        let mut w = Writer::new(&mut state);
        self.game.write(base, &mut w);
        let Some(n) = w.finish() else {
            debug_assert!(false, "the state does not fit into a packet");
            return 0;
        };
        encode(
            &Packet::Snapshot {
                tick: self.tick,
                input_tick: player.input_tick,
                base: if base.is_some() { age as u8 } else { 0 },
                state: &state[..n],
            },
            &mut buf[..MAX_PACKET],
        )
    }

    /// The input the last tick used for `seat`.
    pub fn last_input(&self, seat: usize) -> Input {
        self.players[seat].map(|p| p.last).unwrap_or_default()
    }
}
