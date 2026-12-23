//! The match: lobby, countdown, play, results. Who hunts, who is tagged, who wins.

use crate::{
    Mode, Phase, ROUND_TICKS, Solids, Tag,
    level::{self, kind},
    movement::{GRACE_TICKS, Move, RADIUS, Runner},
};
use netplay::{Input, MAX_SEATS, TICK_HZ, Turn, glam::Quat, glam::Vec3};

pub const COUNTDOWN_TICKS: u32 = 5 * TICK_HZ;
pub const RESULTS_TICKS: u32 = 10 * TICK_HZ;
/// So long nobody tags back.
pub const SAFE_TICKS: u8 = 90;
/// No seat.
pub const NOBODY: u8 = 255;

const TAG_RADIUS: f32 = 0.6;
const TAG_REACH: f32 = 1.2;
const TAG_LUNGE_REACH: f32 = 2.2;
/// Of the runner's height, above the feet.
const CHEST: f32 = 0.65;

/// Numbers that look random, the same everywhere.
fn hash(seed: u32, round: u16, salt: u32) -> u32 {
    let mut x = seed ^ u32::from(round).wrapping_mul(0x9e37_79b9) ^ salt.wrapping_mul(0x85eb_ca6b);
    x = (x ^ (x >> 16)).wrapping_mul(0x21f0_aaad);
    x = (x ^ (x >> 15)).wrapping_mul(0x735a_2d97);
    x ^ (x >> 15)
}

fn shuffle(list: &mut [usize], seed: u32, round: u16, salt: u32) {
    for i in (1..list.len()).rev() {
        let j = hash(seed, round, salt + i as u32) % (i as u32 + 1);
        list.swap(i, j as usize);
    }
}

fn chest(r: &Runner) -> Vec3 {
    r.pos + Vec3::Y * (CHEST * r.height())
}

/// The squared distance between the segments `a..b` and `c..d`, neither of length 0.
fn apart(a: Vec3, b: Vec3, c: Vec3, d: Vec3) -> f32 {
    let (u, v, w) = (b - a, d - c, a - c);
    let (uu, uv, vv) = (u.dot(u), u.dot(v), v.dot(v));
    let (uw, vw) = (u.dot(w), v.dot(w));
    let det = uu * vv - uv * uv;
    let s = if det > 1e-6 {
        ((uv * vw - uw * vv) / det).clamp(0.0, 1.0)
    } else {
        0.0
    };
    let t = ((uv * s + vw) / vv).clamp(0.0, 1.0);
    let s = ((uv * t - uw) / uu).clamp(0.0, 1.0);
    (w + u * s - v * t).length_squared()
}

/// Sets `seat`'s bit in a mask.
fn bit(seat: usize) -> u8 {
    1 << seat
}

impl Tag {
    /// Bit per seat taken.
    pub(crate) fn taken(&self) -> u8 {
        (0..MAX_SEATS).fold(0, |m, s| m | (u8::from(self.runners[s].active) << s))
    }

    fn hunts(&self, seat: usize) -> bool {
        self.hunters & bit(seat) != 0
    }

    /// Which spawn `seat` starts this match on; no two get the same.
    fn start(&self, seat: usize) -> Vec3 {
        let mut order: [usize; MAX_SEATS] = core::array::from_fn(|i| i);
        shuffle(&mut order, self.seed, self.round, 0);
        level::spawn(order[seat])
    }

    /// One tick of one runner, all of it that can be foreseen: `predict` and `step`.
    pub(crate) fn run_seat(&mut self, level: &Solids, seat: usize, mut input: Input, tick: u32) {
        // A client runs ahead of `self.tick`, maybe past the end of the phase.
        let over = tick.wrapping_sub(self.tick) > self.ticks_left;
        let phase = match self.phase {
            Phase::Countdown if over => Phase::Playing,
            Phase::Playing if over => Phase::Results,
            phase => phase,
        };
        if phase == Phase::Countdown {
            (input.x, input.y, input.buttons) = (0, 0, 0);
        }
        let hunter = self.hunts(seat);
        let fast = self.mode == Mode::HotPotato && hunter;
        let runner = &mut self.runners[seat];
        runner.step(level, input, fast);
        runner.grace = if self.mode == Mode::Lava && phase == Phase::Playing && !hunter {
            if on_plaza(level, runner) {
                runner.grace.saturating_sub(1)
            } else {
                runner.grace.saturating_add(1).min(GRACE_TICKS)
            }
        } else {
            GRACE_TICKS
        };
    }

    /// What follows the movement of one tick.
    pub(crate) fn rules(&mut self, level: &Solids, turn: &Turn<'_, Self>) {
        if self.taken().count_ones() < 2 {
            if self.phase != Phase::Lobby {
                self.back_to_lobby();
            }
            return;
        }
        match self.phase {
            Phase::Lobby => self.count_down(),
            Phase::Countdown => {
                self.ticks_left = self.ticks_left.saturating_sub(1);
                if self.ticks_left == 0 {
                    self.phase = Phase::Playing;
                    self.ticks_left = ROUND_TICKS;
                }
            }
            Phase::Playing => self.play(level, turn),
            Phase::Results => {
                self.ticks_left = self.ticks_left.saturating_sub(1);
                if self.ticks_left == 0 {
                    self.next_match();
                    self.count_down();
                }
            }
        }
    }

    fn next_match(&mut self) {
        self.round = self.round.wrapping_add(1);
        self.mode = match self.mode {
            Mode::HotPotato => Mode::Lava,
            Mode::Lava => Mode::HotPotato,
        };
    }

    fn back_to_lobby(&mut self) {
        // This one was played to its end.
        if self.phase == Phase::Results {
            self.next_match();
        }
        self.phase = Phase::Lobby;
        self.ticks_left = 0;
        self.hunters = 0;
        self.winners = 0;
        (self.safe, self.safe_ticks) = (NOBODY, 0);
        self.tagged_by = [NOBODY; MAX_SEATS];
    }

    fn count_down(&mut self) {
        self.phase = Phase::Countdown;
        self.ticks_left = COUNTDOWN_TICKS;
        self.scores = [0; MAX_SEATS];
        self.winners = 0;
        (self.safe, self.safe_ticks) = (NOBODY, 0);
        self.tagged_by = [NOBODY; MAX_SEATS];
        let mut seats = [0; MAX_SEATS];
        let mut n = 0;
        for seat in (0..MAX_SEATS).filter(|s| self.runners[*s].active) {
            seats[n] = seat;
            n += 1;
        }
        for seat in &seats[..n] {
            self.runners[*seat] = Runner::at(self.start(*seat));
        }
        shuffle(&mut seats[..n], self.seed, self.round, 100);
        let hunters = match self.mode {
            Mode::HotPotato => 1,
            Mode::Lava => n.div_ceil(4),
        };
        self.hunters = seats[..hunters].iter().fold(0, |m, s| m | bit(*s));
    }

    fn play(&mut self, level: &Solids, turn: &Turn<'_, Self>) {
        // Who joins the hunters now does not tag in this tick.
        let mut fresh = 0;
        if self.mode == Mode::Lava {
            for seat in 0..MAX_SEATS {
                let r = &self.runners[seat];
                if r.active && !self.hunts(seat) && r.grace == 0 {
                    self.convert(seat, NOBODY);
                    fresh |= bit(seat);
                }
            }
        }
        let mut passed = false;
        for hunter in 0..MAX_SEATS {
            if !self.hunts(hunter) || fresh & bit(hunter) != 0 {
                continue;
            }
            let Some(target) = self.reached(level, turn, hunter) else {
                continue;
            };
            self.convert(target, hunter as u8);
            fresh |= bit(target);
            if self.mode == Mode::HotPotato {
                self.hunters = bit(target);
                (self.safe, self.safe_ticks) = (hunter as u8, SAFE_TICKS);
                passed = true;
            }
        }
        if !passed && self.safe_ticks > 0 {
            self.safe_ticks -= 1;
            if self.safe_ticks == 0 {
                self.safe = NOBODY;
            }
        }
        // As It, or free.
        let counting = match self.mode {
            Mode::HotPotato => self.hunters,
            Mode::Lava => self.taken() & !self.hunters,
        };
        for (seat, score) in self.scores.iter_mut().enumerate() {
            if counting & bit(seat) != 0 {
                *score = score.saturating_add(1);
            }
        }
        self.ticks_left = self.ticks_left.saturating_sub(1);
        // Two play until the runner is caught.
        let last = u32::from(self.taken().count_ones() > 2);
        let decided = self.mode == Mode::Lava && counting.count_ones() <= last;
        if decided || self.ticks_left == 0 {
            self.finish();
        }
    }

    fn convert(&mut self, seat: usize, by: u8) {
        self.hunters |= bit(seat);
        self.tagged_by[seat] = by;
        self.runners[seat].grace = GRACE_TICKS;
    }

    /// The nearest one that `hunter` tags now.
    fn reached(&self, level: &Solids, turn: &Turn<'_, Self>, hunter: usize) -> Option<usize> {
        let h = &self.runners[hunter];
        let look = Input {
            yaw: h.yaw,
            pitch: h.pitch,
            ..Input::default()
        };
        let dir = Quat::from_rotation_y(look.yaw_f())
            * Quat::from_rotation_x(look.pitch_f())
            * Vec3::NEG_Z;
        let reach = if h.lunging() {
            TAG_LUNGE_REACH
        } else {
            TAG_REACH
        };
        let from = chest(h);
        let mut best: Option<(f32, usize)> = None;
        for seat in 0..MAX_SEATS {
            let present = &self.runners[seat];
            if !present.active || self.hunts(seat) || usize::from(self.safe) == seat {
                continue;
            }
            // Where the hunter saw them.
            let seen = turn.seen_by(hunter).map(|past| &past.runners[seat]);
            let t = seen.filter(|r| r.active).unwrap_or(present);
            let low = t.pos + Vec3::Y * RADIUS;
            let high = t.pos + Vec3::Y * (t.height() - RADIUS);
            let most = TAG_RADIUS + RADIUS;
            if apart(from, from + dir * reach, low, high) > most * most {
                continue;
            }
            let to = chest(t) - from;
            let far = to.length();
            let walled = far > 0.0 && level.ray(from, to / far, far, |_| false).is_some();
            if !walled && best.is_none_or(|(d, _)| far < d) {
                best = Some((far, seat));
            }
        }
        best.map(|(_, seat)| seat)
    }

    fn finish(&mut self) {
        let taken = self.taken();
        let seats = || (0..MAX_SEATS).filter(move |s| taken & bit(*s) != 0);
        let with = |score: Option<u16>| {
            seats()
                .filter(|s| Some(self.scores[*s]) == score)
                .fold(0, |m, s| m | bit(s))
        };
        self.winners = match self.mode {
            Mode::HotPotato => with(seats().map(|s| self.scores[s]).min()),
            Mode::Lava if taken & !self.hunters != 0 => taken & !self.hunters,
            // Caught last.
            Mode::Lava => with(seats().map(|s| self.scores[s]).max()),
        };
        self.phase = Phase::Results;
        self.ticks_left = RESULTS_TICKS;
        (self.safe, self.safe_ticks) = (NOBODY, 0);
    }

    /// `Game::join`.
    pub(crate) fn enter(&mut self, seat: usize) {
        let worst = (0..MAX_SEATS)
            .filter(|s| *s != seat && self.runners[*s].active)
            .map(|s| self.scores[s])
            .max();
        let mid = self.phase == Phase::Playing;
        let at = if self.phase == Phase::Countdown {
            self.start(seat)
        } else {
            level::spawn(seat)
        };
        self.runners[seat] = Runner::at(at);
        self.tagged_by[seat] = NOBODY;
        self.scores[seat] = match self.mode {
            Mode::HotPotato if mid => worst.unwrap_or(0),
            _ => 0,
        };
        if mid && self.mode == Mode::Lava {
            self.hunters |= bit(seat);
        }
    }

    /// `Game::leave`.
    pub(crate) fn quit(&mut self, seat: usize) {
        let hunted = self.hunts(seat);
        self.runners[seat] = Runner::default();
        self.scores[seat] = 0;
        self.hunters &= !bit(seat);
        self.winners &= !bit(seat);
        self.tagged_by[seat] = NOBODY;
        for by in &mut self.tagged_by {
            if usize::from(*by) == seat {
                *by = NOBODY;
            }
        }
        if usize::from(self.safe) == seat {
            (self.safe, self.safe_ticks) = (NOBODY, 0);
        }
        if hunted && self.hunters == 0 {
            let next = (1..MAX_SEATS)
                .map(|i| (seat + i) % MAX_SEATS)
                .find(|s| self.runners[*s].active);
            if let Some(next) = next {
                self.convert(next, NOBODY);
                if usize::from(self.safe) == next {
                    (self.safe, self.safe_ticks) = (NOBODY, 0);
                }
            }
        }
    }
}

/// Feet on the ground that burns.
pub(crate) fn on_plaza(level: &Solids, r: &Runner) -> bool {
    matches!(r.state, Move::Ground | Move::Slide)
        && level
            .ray(r.pos + Vec3::Y * 0.1, Vec3::NEG_Y, 0.5, |_| false)
            .is_some_and(|hit| level.solids()[hit.solid].kind == kind::PLAZA)
}

#[cfg(test)]
#[path = "rules_tests.rs"]
mod tests;
