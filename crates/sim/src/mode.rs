//! Match rules (Infected). Runs on the server; clients show the state they receive.
//! Players are the active cars. Owner: ws/game.

use crate::{
    MAX_CARS, TICK_HZ,
    car::{Car, HALF},
    world::World,
};
use glam::Vec2;

pub const COUNTDOWN_TICKS: u32 = 5 * TICK_HZ;
pub const MATCH_TICKS: u32 = 3 * 60 * TICK_HZ;
pub const RESULTS_TICKS: u32 = 10 * TICK_HZ;
pub const IMMUNITY_TICKS: u32 = TICK_HZ;

/// The discriminants are ABI and wire format.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Phase {
    #[default]
    Lobby = 0,
    Countdown = 1,
    Playing = 2,
    Results = 3,
}

impl Phase {
    pub fn from_u8(v: u8) -> Option<Self> {
        [Self::Lobby, Self::Countdown, Self::Playing, Self::Results]
            .into_iter()
            .find(|p| *p as u8 == v)
    }
}

/// Server-only memory between ticks. Never sent.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Rules {
    /// Active slots at the last tick, to see joins.
    present: u8,
    /// Ticks until the slot may infect.
    immune: [u8; MAX_CARS],
    /// Ticks survived towards the next point.
    survived: [u8; MAX_CARS],
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Match {
    pub phase: Phase,
    /// Bit per slot.
    pub infected: u8,
    /// Until the phase ends.
    pub ticks_left: u32,
    pub scores: [u16; MAX_CARS],
    pub rules: Rules,
}

const TOUCH_MARGIN: f32 = 0.2;
const TOUCH_HEIGHT: f32 = 1.5;
const INFECTION_POINTS: u16 = 10;

const fn bit(slot: usize) -> u8 {
    1 << slot
}

fn slots(mask: u8) -> impl Iterator<Item = usize> {
    (0..MAX_CARS).filter(move |&i| mask & bit(i) != 0)
}

/// One of `players`, scrambled from the tick so it needs no RNG state.
fn pick(tick: u32, players: u8) -> u8 {
    let mut h = tick ^ (u32::from(players) << 24);
    h = (h ^ (h >> 16)).wrapping_mul(0x7feb_352d);
    h = (h ^ (h >> 15)).wrapping_mul(0x846c_a68b);
    h ^= h >> 16;
    slots(players)
        .nth((h % players.count_ones()) as usize)
        .map_or(0, bit)
}

/// Body outlines overlap on the ground plane (separating axis test) at about the same height.
fn touching(a: &Car, b: &Car) -> bool {
    let flat = |v: glam::Vec3| Vec2::new(v.x, v.z);
    let sides = |c: &Car| [flat(c.right()), flat(c.forward())];
    let (sa, sb) = (sides(a), sides(b));
    let reach =
        |s: &[Vec2; 2], axis: Vec2| HALF.x * s[0].dot(axis).abs() + HALF.z * s[1].dot(axis).abs();
    let between = flat(b.pos - a.pos);
    (a.pos.y - b.pos.y).abs() < TOUCH_HEIGHT
        && sa.iter().chain(&sb).all(|side| {
            let axis = side.normalize_or_zero();
            between.dot(axis).abs() <= reach(&sa, axis) + reach(&sb, axis) + TOUCH_MARGIN
        })
}

impl Match {
    /// Forgets the car in `slot`. The server calls it on despawn, so that a slot reused before the
    /// next `step` still counts as a late joiner.
    pub fn leave(&mut self, slot: usize) {
        self.rules.present &= !bit(slot);
        self.infected &= !bit(slot);
    }

    /// Call once per tick after `World::step`.
    pub fn step(&mut self, world: &World) {
        let present = (0..MAX_CARS)
            .filter(|&i| world.cars[i].active)
            .fold(0, |m, i| m | bit(i));
        let joined = present & !self.rules.present;
        self.rules.present = present;
        self.infected &= present;
        let enough = present.count_ones() >= 2;

        match self.phase {
            Phase::Lobby => {
                if enough {
                    self.enter(Phase::Countdown, COUNTDOWN_TICKS);
                }
            }
            Phase::Countdown | Phase::Playing if !enough => {
                self.infected = 0;
                self.enter(Phase::Lobby, 0);
            }
            Phase::Countdown => {
                self.ticks_left = self.ticks_left.saturating_sub(1);
                if self.ticks_left == 0 {
                    self.enter(Phase::Playing, MATCH_TICKS);
                    self.scores = [0; MAX_CARS];
                    self.rules.immune = [0; MAX_CARS];
                    self.rules.survived = [0; MAX_CARS];
                    self.infected = pick(world.tick, present);
                }
            }
            Phase::Playing => self.play(world, present, joined),
            Phase::Results => {
                self.ticks_left = self.ticks_left.saturating_sub(1);
                if self.ticks_left == 0 {
                    self.infected = 0;
                    if enough {
                        self.enter(Phase::Countdown, COUNTDOWN_TICKS);
                    } else {
                        self.enter(Phase::Lobby, 0);
                    }
                }
            }
        }
    }

    fn enter(&mut self, phase: Phase, ticks: u32) {
        self.phase = phase;
        self.ticks_left = ticks;
    }

    fn play(&mut self, world: &World, present: u8, joined: u8) {
        // Count down first, so whoever becomes immune below keeps the full time.
        for t in &mut self.rules.immune {
            *t = t.saturating_sub(1);
        }
        for i in slots(joined) {
            self.infected |= bit(i);
            self.rules.immune[i] = IMMUNITY_TICKS as u8;
            self.rules.survived[i] = 0;
            self.scores[i] = 0;
        }
        if self.infected == 0 {
            self.infected = pick(world.tick, present);
        }

        // Only those infected at tick start can touch: no chains within a tick.
        let infected = self.infected;
        for victim in slots(present & !infected) {
            let toucher = slots(infected).find(|&i| {
                self.rules.immune[i] == 0 && touching(&world.cars[i], &world.cars[victim])
            });
            if let Some(i) = toucher {
                self.infected |= bit(victim);
                self.rules.immune[victim] = IMMUNITY_TICKS as u8;
                self.scores[i] = self.scores[i].saturating_add(INFECTION_POINTS);
            }
        }

        let clean = present & !self.infected;
        for i in slots(clean) {
            self.rules.survived[i] += 1;
            if u32::from(self.rules.survived[i]) == TICK_HZ {
                self.rules.survived[i] = 0;
                self.scores[i] = self.scores[i].saturating_add(1);
            }
        }

        self.ticks_left = self.ticks_left.saturating_sub(1);
        if clean == 0 || self.ticks_left == 0 {
            self.enter(Phase::Results, RESULTS_TICKS);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{level::Level, world::World};
    use glam::{Quat, Vec3};

    /// Cars far apart, so nothing touches until a test says so.
    fn park(w: &mut World, slot: usize) {
        w.spawn(slot);
        w.cars[slot].pos = Vec3::new(slot as f32 * 10.0, 0.7, 0.0);
        w.cars[slot].rot = Quat::IDENTITY;
    }

    fn run(m: &mut Match, w: &mut World, ticks: u32) {
        for _ in 0..ticks {
            w.tick += 1;
            m.step(w);
        }
    }

    fn lobby(slots: &[usize]) -> (Match, World) {
        let mut w = World::new(Level::deck9());
        for &s in slots {
            park(&mut w, s);
        }
        (Match::default(), w)
    }

    /// Playing, with exactly `who` infected and free to infect.
    fn playing(slots: &[usize], who: u8) -> (Match, World) {
        let (mut m, mut w) = lobby(slots);
        run(&mut m, &mut w, 1 + COUNTDOWN_TICKS);
        assert_eq!(m.phase, Phase::Playing);
        m.infected = who;
        (m, w)
    }

    /// Puts `b` beside `a` with `gap` metres between the bodies.
    fn beside(w: &mut World, a: usize, b: usize, gap: f32) {
        w.cars[b].pos = w.cars[a].pos + Vec3::X * (2.0 * HALF.x + gap);
    }

    #[test]
    fn lobby_waits_for_two_then_counts_down() {
        let (mut m, mut w) = lobby(&[0]);
        run(&mut m, &mut w, 100);
        assert_eq!((m.phase, m.ticks_left), (Phase::Lobby, 0));
        park(&mut w, 3);
        run(&mut m, &mut w, 1);
        assert_eq!((m.phase, m.ticks_left), (Phase::Countdown, COUNTDOWN_TICKS));
        run(&mut m, &mut w, COUNTDOWN_TICKS - 1);
        assert_eq!((m.phase, m.infected), (Phase::Countdown, 0));
        m.scores = [5; MAX_CARS];
        run(&mut m, &mut w, 1);
        assert_eq!((m.phase, m.ticks_left), (Phase::Playing, MATCH_TICKS));
        assert_eq!(m.scores, [0; MAX_CARS]);
        assert!(m.infected == 1 || m.infected == 1 << 3);
    }

    #[test]
    fn initial_pick_varies_with_the_tick_and_is_a_player() {
        let mut seen = 0;
        for start in 0..64 {
            let (mut m, mut w) = lobby(&[1, 4, 6]);
            w.tick = start;
            run(&mut m, &mut w, 1 + COUNTDOWN_TICKS);
            assert_eq!(m.infected.count_ones(), 1);
            seen |= m.infected;
        }
        assert_eq!(seen, 0b0101_0010);
    }

    #[test]
    fn leaving_the_countdown_returns_to_lobby_and_joining_keeps_it() {
        let (mut m, mut w) = lobby(&[0, 1]);
        run(&mut m, &mut w, 10);
        park(&mut w, 2);
        run(&mut m, &mut w, 1);
        assert_eq!(
            (m.phase, m.ticks_left),
            (Phase::Countdown, COUNTDOWN_TICKS - 10)
        );
        w.despawn(1);
        w.despawn(2);
        run(&mut m, &mut w, 1);
        assert_eq!((m.phase, m.ticks_left), (Phase::Lobby, 0));
    }

    #[test]
    fn touch_has_a_margin_a_height_limit_and_follows_rotation() {
        let (mut m, mut w) = playing(&[0, 1], 1);
        beside(&mut w, 0, 1, 0.25);
        run(&mut m, &mut w, 1);
        assert_eq!(m.infected, 1);
        beside(&mut w, 0, 1, 0.15);
        w.cars[1].pos.y += 1.6;
        run(&mut m, &mut w, 1);
        assert_eq!(m.infected, 1);
        // Turned across, its nose reaches much further sideways.
        w.cars[1].pos = w.cars[0].pos + Vec3::X * (HALF.x + HALF.z + 0.15);
        run(&mut m, &mut w, 1);
        assert_eq!(m.infected, 1);
        w.cars[1].rot = Quat::from_rotation_y(core::f32::consts::FRAC_PI_2);
        run(&mut m, &mut w, 1);
        assert_eq!((m.infected, m.scores[0]), (0b11, 10));
    }

    #[test]
    fn diagonal_neighbours_with_overlapping_bounds_do_not_touch() {
        let (mut m, mut w) = playing(&[0, 1], 1);
        let turn = Quat::from_rotation_y(core::f32::consts::FRAC_PI_4);
        w.cars[0].rot = turn;
        w.cars[1].rot = turn;
        w.cars[1].pos = w.cars[0].pos + w.cars[0].right() * 2.3;
        run(&mut m, &mut w, 1);
        assert_eq!(m.infected, 1);
    }

    #[test]
    fn the_newly_infected_are_immune_for_a_second() {
        let (mut m, mut w) = playing(&[0, 1, 2, 3], 1);
        beside(&mut w, 0, 1, 0.0);
        run(&mut m, &mut w, 1);
        assert_eq!(m.infected, 0b11);
        w.cars[0].pos.z = 50.0;
        beside(&mut w, 1, 2, 0.0);
        run(&mut m, &mut w, IMMUNITY_TICKS - 1);
        assert_eq!(m.infected, 0b11);
        run(&mut m, &mut w, 1);
        assert_eq!((m.infected, m.scores[1]), (0b111, 10));
    }

    #[test]
    fn simultaneous_touches_do_not_chain_and_count_each_victim_once() {
        // 0 - 1 - 2 in a row: 2 only touches 1, who is clean at tick start.
        let (mut m, mut w) = playing(&[0, 1, 2, 3], 1);
        beside(&mut w, 0, 1, 0.0);
        beside(&mut w, 1, 2, 0.0);
        run(&mut m, &mut w, 1);
        assert_eq!(m.infected, 0b11);

        let (mut m, mut w) = playing(&[0, 1, 2, 3], 0b101);
        beside(&mut w, 0, 1, 0.0);
        beside(&mut w, 1, 2, 0.0);
        run(&mut m, &mut w, 1);
        assert_eq!((m.infected, m.scores[0], m.scores[2]), (0b111, 10, 0));
    }

    #[test]
    fn surviving_scores_per_second_and_the_clock_ends_the_match() {
        let (mut m, mut w) = playing(&[0, 1, 2], 1);
        run(&mut m, &mut w, TICK_HZ - 1);
        assert_eq!(m.scores[1], 0);
        run(&mut m, &mut w, 1);
        assert_eq!((m.scores[0], m.scores[1], m.scores[2]), (0, 1, 1));
        run(&mut m, &mut w, MATCH_TICKS - TICK_HZ);
        assert_eq!((m.phase, m.ticks_left), (Phase::Results, RESULTS_TICKS));
        assert_eq!(u32::from(m.scores[1]), MATCH_TICKS / TICK_HZ);
    }

    #[test]
    fn last_victim_ends_the_match_then_results_lead_to_the_next_countdown() {
        let (mut m, mut w) = playing(&[0, 1], 1);
        beside(&mut w, 0, 1, 0.0);
        run(&mut m, &mut w, 1);
        assert_eq!((m.phase, m.infected), (Phase::Results, 0b11));
        run(&mut m, &mut w, RESULTS_TICKS - 1);
        assert_eq!((m.phase, m.infected), (Phase::Results, 0b11));
        run(&mut m, &mut w, 1);
        assert_eq!(
            (m.phase, m.ticks_left, m.infected),
            (Phase::Countdown, COUNTDOWN_TICKS, 0)
        );
        assert_eq!(m.scores[0], 10);
    }

    #[test]
    fn results_with_one_player_go_to_lobby_and_keep_scores() {
        let (mut m, mut w) = playing(&[0, 1], 1);
        beside(&mut w, 0, 1, 0.0);
        run(&mut m, &mut w, 1);
        w.despawn(1);
        run(&mut m, &mut w, 1);
        assert_eq!((m.phase, m.infected), (Phase::Results, 1));
        park(&mut w, 2);
        run(&mut m, &mut w, 1);
        assert_eq!((m.phase, m.infected), (Phase::Results, 1));
        w.despawn(2);
        run(&mut m, &mut w, RESULTS_TICKS);
        assert_eq!(
            (m.phase, m.infected, m.ticks_left, m.scores[0]),
            (Phase::Lobby, 0, 0, 10)
        );
    }

    #[test]
    fn late_joiners_start_infected_immune_and_at_zero() {
        let (mut m, mut w) = playing(&[0, 1], 1);
        m.scores[2] = 99;
        park(&mut w, 2);
        beside(&mut w, 2, 1, 0.0);
        run(&mut m, &mut w, 1);
        assert_eq!((m.infected, m.scores[2]), (0b101, 0));
        run(&mut m, &mut w, IMMUNITY_TICKS - 1);
        assert_eq!(m.infected, 0b101);
        run(&mut m, &mut w, 1);
        assert_eq!((m.infected, m.scores[2]), (0b111, 10));
    }

    #[test]
    fn leavers_while_playing() {
        // The last clean one leaves.
        let (mut m, mut w) = playing(&[0, 1, 2], 0b011);
        w.despawn(2);
        run(&mut m, &mut w, 1);
        assert_eq!((m.phase, m.infected), (Phase::Results, 0b011));
        // All infected leave: somebody else takes over.
        let (mut m, mut w) = playing(&[0, 1, 2], 1);
        w.despawn(0);
        run(&mut m, &mut w, 1);
        assert_eq!(m.phase, Phase::Playing);
        assert!(m.infected == 0b010 || m.infected == 0b100);
        // Too few players.
        w.despawn(1);
        run(&mut m, &mut w, 1);
        assert_eq!((m.phase, m.infected, m.ticks_left), (Phase::Lobby, 0, 0));
    }

    #[test]
    fn scores_saturate() {
        let (mut m, mut w) = playing(&[0, 1, 2], 1);
        m.scores[0] = u16::MAX - 1;
        beside(&mut w, 0, 1, 0.0);
        run(&mut m, &mut w, 1);
        assert_eq!(m.scores[0], u16::MAX);
    }

    #[test]
    fn slot_reused_within_one_tick_joins_infected() {
        let mut world = World::new(Level::deck9());
        let mut game = Match::default();
        world.spawn(0);
        world.spawn(1);
        world.spawn(2);
        for _ in 0..=COUNTDOWN_TICKS + 1 {
            game.step(&world);
        }
        assert_eq!(game.phase, Phase::Playing);
        let clean = (0..3).find(|&i| game.infected & bit(i) == 0).unwrap();
        world.despawn(clean);
        game.leave(clean);
        world.spawn(clean);
        game.step(&world);
        assert_ne!(game.infected & bit(clean), 0);
    }
}
