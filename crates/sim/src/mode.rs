//! Match rules: Infected, King of the Roof, Escape. Runs on the server; clients show the state they receive.
//! Players are the active cars. Owner: ws/game.

use crate::{
    MAX_CARS, TICK_HZ,
    bot::Goal,
    car::{Car, HALF},
    level::{DECKS, STOREY},
    world::World,
};
use glam::{Vec2, Vec3};

pub const COUNTDOWN_TICKS: u32 = 5 * TICK_HZ;
pub const MATCH_TICKS: u32 = 3 * 60 * TICK_HZ;
pub const RESULTS_TICKS: u32 = 10 * TICK_HZ;
pub const IMMUNITY_TICKS: u32 = TICK_HZ;
/// A new king cannot lose the crown for this long.
pub const CROWN_TICKS: u32 = 5 * TICK_HZ;
/// Escape: nobody is arrested this early.
pub const HEAD_START_TICKS: u32 = 10 * TICK_HZ;
/// Escape: the time left when the first exit opens.
pub const EXIT_TICKS: u32 = 3 * EXIT_EVERY;
/// Escape: then another one takes over this often, so that nobody can just wait at the gate.
pub const EXIT_EVERY: u32 = 45 * TICK_HZ;
/// `Match::arrest` at which a robber is caught.
pub const ARREST_TICKS: u8 = 240;
/// The ground floor exits: the middle of each zone, on the floor. Zones lie between pillars.
pub const EXITS: [Vec3; 3] = [
    Vec3::new(-29.5, 0.0, -12.0),
    Vec3::new(29.5, 0.0, 12.0),
    Vec3::new(0.0, 0.0, -19.5),
];
/// Half extents of an exit zone, x and z.
pub const EXIT_HALF: Vec2 = Vec2::new(3.2, 3.2);

/// The discriminants are ABI and wire format.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Mode {
    #[default]
    Infected = 0,
    /// Whoever wears the crown scores while on the roof. A touch takes it.
    King = 1,
    /// Robbers dodge the cops until an exit opens, then race for it.
    Escape = 2,
}

impl Mode {
    pub const ALL: [Self; 3] = [Self::Infected, Self::King, Self::Escape];

    pub fn from_u8(v: u8) -> Option<Self> {
        Self::ALL.into_iter().find(|m| *m as u8 == v)
    }
}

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
    /// Infected: ticks until the slot may infect. King: ticks until it may lose the crown.
    immune: [u16; MAX_CARS],
    /// Ticks towards the next point.
    held: [u8; MAX_CARS],
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Match {
    pub mode: Mode,
    pub phase: Phase,
    /// Bit per slot: the infected, the king, or the cops.
    pub marked: u8,
    /// Bit per slot: robbers who got away.
    pub out: u8,
    /// How many got away, also counting those who have left the game since.
    pub away: u8,
    /// The open exit, as an index into `EXITS` plus one; 0 while all are shut.
    pub exit: u8,
    /// How close each robber is to being caught, up to `ARREST_TICKS`.
    pub arrest: [u8; MAX_CARS],
    /// Until the phase ends.
    pub ticks_left: u32,
    pub scores: [u16; MAX_CARS],
    pub rules: Rules,
}

const TOUCH_MARGIN: f32 = 0.2;
const TOUCH_HEIGHT: f32 = 1.5;
const INFECTION_POINTS: u16 = 10;
const ARREST_POINTS: u16 = 20;
const ESCAPE_POINTS: u16 = 50;
const ROOF_Y: f32 = (DECKS - 1) as f32 * STOREY;
/// Where a driver without a king to chase goes: the open middle of the roof.
const ROOF: Vec3 = Vec3::new(0.0, ROOF_Y, 0.0);
/// A cop this near stops a robber slower than `ARREST_SPEED`.
const ARREST_REACH: f32 = 5.0;
const ARREST_SPEED: f32 = 2.0;

const fn bit(slot: usize) -> u8 {
    1 << slot
}

fn slots(mask: u8) -> impl Iterator<Item = usize> {
    (0..MAX_CARS).filter(move |&i| mask & bit(i) != 0)
}

/// One of `players` (0 for none), scrambled from the tick so it needs no RNG state.
fn pick(tick: u32, players: u8) -> u8 {
    if players == 0 {
        return 0;
    }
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

fn on_roof(car: &Car) -> bool {
    car.pos.y > ROOF_Y
}

/// Escape: one cop for every four players.
fn cops(players: u8) -> u32 {
    (players.count_ones() / 4).max(1)
}

impl Match {
    pub fn new(mode: Mode) -> Self {
        Self {
            mode,
            ..Self::default()
        }
    }

    /// The middle of the open exit.
    pub fn exit_at(&self) -> Option<Vec3> {
        EXITS.get(usize::from(self.exit).checked_sub(1)?).copied()
    }

    /// The goal of a computer driver in `slot`.
    pub fn goal(&self, world: &World, slot: usize) -> Goal {
        match self.phase {
            // Spread out before it starts.
            Phase::Countdown => return Goal::Avoid(0xff),
            Phase::Playing if self.out & bit(slot) == 0 => {}
            _ => return Goal::Wander,
        }
        let marked = self.marked & bit(slot) != 0;
        match self.mode {
            Mode::King if marked => Goal::Hold(0xff),
            Mode::King if self.marked != 0 => Goal::Catch(self.marked),
            Mode::King if on_roof(&world.cars[slot]) => Goal::Hold(0xff),
            Mode::King => Goal::Go(ROOF),
            _ if marked => Goal::Catch(!self.marked & !self.out),
            _ => self.exit_at().map_or(Goal::Avoid(self.marked), Goal::Go),
        }
    }

    /// Forgets the car in `slot`. The server calls it on despawn, so that a slot reused before the
    /// next `step` still counts as a late joiner.
    pub fn leave(&mut self, slot: usize) {
        self.rules.present &= !bit(slot);
        self.marked &= !bit(slot);
        self.out &= !bit(slot);
        self.arrest[slot] = 0;
    }

    /// Call once per tick after `World::step`.
    pub fn step(&mut self, world: &World) {
        let present = (0..MAX_CARS)
            .filter(|&i| world.cars[i].active)
            .fold(0, |m, i| m | bit(i));
        let joined = present & !self.rules.present;
        self.rules.present = present;
        self.marked &= present;
        self.out &= present;
        let enough = present.count_ones() >= 2;

        match self.phase {
            Phase::Lobby => {
                if enough {
                    self.enter(Phase::Countdown, COUNTDOWN_TICKS);
                }
            }
            Phase::Countdown | Phase::Playing if !enough => {
                self.clear();
                self.enter(Phase::Lobby, 0);
            }
            Phase::Countdown => {
                self.ticks_left = self.ticks_left.saturating_sub(1);
                if self.ticks_left == 0 {
                    self.enter(Phase::Playing, MATCH_TICKS);
                    self.scores = [0; MAX_CARS];
                    self.rules.immune = [0; MAX_CARS];
                    self.rules.held = [0; MAX_CARS];
                    self.clear();
                    match self.mode {
                        Mode::Infected => self.marked = pick(world.tick, present),
                        // The first one up there takes it.
                        Mode::King => {}
                        Mode::Escape => {
                            for i in 0..cops(present) {
                                let left = present & !self.marked;
                                self.marked |= pick(world.tick.wrapping_add(i), left);
                            }
                        }
                    }
                }
            }
            Phase::Playing => {
                // Count down first, so whoever becomes immune below keeps the full time.
                for t in &mut self.rules.immune {
                    *t = t.saturating_sub(1);
                }
                for i in slots(joined) {
                    self.rules.immune[i] = 0;
                    self.rules.held[i] = 0;
                    self.scores[i] = 0;
                    self.arrest[i] = 0;
                }
                self.ticks_left = self.ticks_left.saturating_sub(1);
                let decided = match self.mode {
                    Mode::Infected => self.infect(world, present, joined),
                    Mode::King => self.reign(world, present),
                    Mode::Escape => self.escape(world, present, joined),
                };
                if decided || self.ticks_left == 0 {
                    self.exit = 0;
                    self.arrest = [0; MAX_CARS];
                    self.enter(Phase::Results, RESULTS_TICKS);
                }
            }
            Phase::Results => {
                self.ticks_left = self.ticks_left.saturating_sub(1);
                if self.ticks_left == 0 {
                    self.clear();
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

    fn clear(&mut self) {
        (self.marked, self.out, self.away, self.exit) = (0, 0, 0, 0);
        self.arrest = [0; MAX_CARS];
    }

    fn award(&mut self, slot: usize, points: u16) {
        self.scores[slot] = self.scores[slot].saturating_add(points);
    }

    /// A point per second for each of `who`.
    fn tick_points(&mut self, who: u8) {
        for i in slots(who) {
            self.rules.held[i] += 1;
            if u32::from(self.rules.held[i]) == TICK_HZ {
                self.rules.held[i] = 0;
                self.award(i, 1);
            }
        }
    }

    /// One tick of Infected; true when nobody is clean.
    fn infect(&mut self, world: &World, present: u8, joined: u8) -> bool {
        for i in slots(joined) {
            self.marked |= bit(i);
            self.rules.immune[i] = IMMUNITY_TICKS as u16;
        }
        if self.marked == 0 {
            self.marked = pick(world.tick, present);
        }

        // Only those infected at tick start can touch: no chains within a tick.
        let infected = self.marked;
        for victim in slots(present & !infected) {
            let toucher = slots(infected).find(|&i| {
                self.rules.immune[i] == 0 && touching(&world.cars[i], &world.cars[victim])
            });
            if let Some(i) = toucher {
                self.marked |= bit(victim);
                self.rules.immune[victim] = IMMUNITY_TICKS as u16;
                self.award(i, INFECTION_POINTS);
            }
        }

        let clean = present & !self.marked;
        self.tick_points(clean);
        clean == 0
    }

    /// One tick of King of the Roof. Only the clock ends it.
    fn reign(&mut self, world: &World, present: u8) -> bool {
        let up = slots(present)
            .filter(|&i| on_roof(&world.cars[i]))
            .fold(0, |m, i| m | bit(i));
        // Leaving the roof drops the crown.
        self.marked &= up;
        let heir = match slots(self.marked).next() {
            None => up,
            Some(king) if self.rules.immune[king] == 0 => slots(up & !self.marked)
                .filter(|&i| touching(&world.cars[i], &world.cars[king]))
                .fold(0, |m, i| m | bit(i)),
            Some(_) => 0,
        };
        if heir != 0 {
            self.marked = pick(world.tick, heir);
            for i in slots(self.marked) {
                self.rules.immune[i] = CROWN_TICKS as u16;
            }
        }
        self.tick_points(self.marked);
        false
    }

    /// One tick of Escape; true when no robber is left to catch. Caught robbers join the cops.
    fn escape(&mut self, world: &World, present: u8, joined: u8) -> bool {
        self.marked |= joined;
        let free = present & !self.marked & !self.out;
        if self.marked == 0 {
            if free.count_ones() < 2 {
                // Nobody is left to chase the last one.
                self.out |= free;
                self.away += free.count_ones() as u8;
                for i in slots(free) {
                    self.award(i, ESCAPE_POINTS);
                }
                return true;
            }
            self.marked = pick(world.tick, free);
            for i in slots(self.marked) {
                self.arrest[i] = 0;
            }
        }
        if (1..=EXIT_TICKS).contains(&self.ticks_left) && self.ticks_left.is_multiple_of(EXIT_EVERY)
        {
            let shut = ((1u8 << EXITS.len()) - 1) & !((1u8 << self.exit) >> 1);
            self.exit = pick(world.tick, shut).trailing_zeros() as u8 + 1;
        }

        // Only those who are cops at tick start arrest: no chains within a tick.
        let cops = self.marked;
        let early = self.ticks_left > MATCH_TICKS - HEAD_START_TICKS;
        for i in slots(free & !cops) {
            let car = &world.cars[i];
            if self.exit_at().is_some_and(|exit| {
                let d = (car.pos - exit).abs();
                d.x < EXIT_HALF.x && d.z < EXIT_HALF.y && d.y < TOUCH_HEIGHT
            }) {
                self.out |= bit(i);
                self.away = self.away.saturating_add(1);
                self.arrest[i] = 0;
                self.award(i, ESCAPE_POINTS);
                continue;
            }
            let slow = car.vel.length() < ARREST_SPEED;
            let holding = slots(cops)
                .filter(|&c| {
                    let cop = &world.cars[c];
                    touching(cop, car)
                        || (slow
                            && (cop.pos.y - car.pos.y).abs() < TOUCH_HEIGHT
                            && cop.pos.distance(car.pos) < ARREST_REACH)
                })
                .fold(0, |m, c| m | bit(c));
            if holding == 0 || early {
                self.arrest[i] = self.arrest[i].saturating_sub(1);
                continue;
            }
            self.arrest[i] += 1;
            if self.arrest[i] >= ARREST_TICKS {
                self.arrest[i] = 0;
                self.marked |= bit(i);
                for c in slots(holding) {
                    self.award(c, ARREST_POINTS);
                }
            }
        }
        let free = present & !self.marked & !self.out;
        self.tick_points(free);
        free == 0
    }
}

#[cfg(test)]
mod tests {
    extern crate std;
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
        m.marked = who;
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
        assert_eq!((m.phase, m.marked), (Phase::Countdown, 0));
        m.scores = [5; MAX_CARS];
        run(&mut m, &mut w, 1);
        assert_eq!((m.phase, m.ticks_left), (Phase::Playing, MATCH_TICKS));
        assert_eq!(m.scores, [0; MAX_CARS]);
        assert!(m.marked == 1 || m.marked == 1 << 3);
    }

    #[test]
    fn initial_pick_varies_with_the_tick_and_is_a_player() {
        let mut seen = 0;
        for start in 0..64 {
            let (mut m, mut w) = lobby(&[1, 4, 6]);
            w.tick = start;
            run(&mut m, &mut w, 1 + COUNTDOWN_TICKS);
            assert_eq!(m.marked.count_ones(), 1);
            seen |= m.marked;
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
        assert_eq!(m.marked, 1);
        beside(&mut w, 0, 1, 0.15);
        w.cars[1].pos.y += 1.6;
        run(&mut m, &mut w, 1);
        assert_eq!(m.marked, 1);
        // Turned across, its nose reaches much further sideways.
        w.cars[1].pos = w.cars[0].pos + Vec3::X * (HALF.x + HALF.z + 0.15);
        run(&mut m, &mut w, 1);
        assert_eq!(m.marked, 1);
        w.cars[1].rot = Quat::from_rotation_y(core::f32::consts::FRAC_PI_2);
        run(&mut m, &mut w, 1);
        assert_eq!((m.marked, m.scores[0]), (0b11, 10));
    }

    #[test]
    fn diagonal_neighbours_with_overlapping_bounds_do_not_touch() {
        let (mut m, mut w) = playing(&[0, 1], 1);
        let turn = Quat::from_rotation_y(core::f32::consts::FRAC_PI_4);
        w.cars[0].rot = turn;
        w.cars[1].rot = turn;
        w.cars[1].pos = w.cars[0].pos + w.cars[0].right() * 2.3;
        run(&mut m, &mut w, 1);
        assert_eq!(m.marked, 1);
    }

    #[test]
    fn the_newly_infected_are_immune_for_a_second() {
        let (mut m, mut w) = playing(&[0, 1, 2, 3], 1);
        beside(&mut w, 0, 1, 0.0);
        run(&mut m, &mut w, 1);
        assert_eq!(m.marked, 0b11);
        w.cars[0].pos.z = 50.0;
        beside(&mut w, 1, 2, 0.0);
        run(&mut m, &mut w, IMMUNITY_TICKS - 1);
        assert_eq!(m.marked, 0b11);
        run(&mut m, &mut w, 1);
        assert_eq!((m.marked, m.scores[1]), (0b111, 10));
    }

    #[test]
    fn simultaneous_touches_do_not_chain_and_count_each_victim_once() {
        // 0 - 1 - 2 in a row: 2 only touches 1, who is clean at tick start.
        let (mut m, mut w) = playing(&[0, 1, 2, 3], 1);
        beside(&mut w, 0, 1, 0.0);
        beside(&mut w, 1, 2, 0.0);
        run(&mut m, &mut w, 1);
        assert_eq!(m.marked, 0b11);

        let (mut m, mut w) = playing(&[0, 1, 2, 3], 0b101);
        beside(&mut w, 0, 1, 0.0);
        beside(&mut w, 1, 2, 0.0);
        run(&mut m, &mut w, 1);
        assert_eq!((m.marked, m.scores[0], m.scores[2]), (0b111, 10, 0));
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
        assert_eq!((m.phase, m.marked), (Phase::Results, 0b11));
        run(&mut m, &mut w, RESULTS_TICKS - 1);
        assert_eq!((m.phase, m.marked), (Phase::Results, 0b11));
        run(&mut m, &mut w, 1);
        assert_eq!(
            (m.phase, m.ticks_left, m.marked),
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
        assert_eq!((m.phase, m.marked), (Phase::Results, 1));
        park(&mut w, 2);
        run(&mut m, &mut w, 1);
        assert_eq!((m.phase, m.marked), (Phase::Results, 1));
        w.despawn(2);
        run(&mut m, &mut w, RESULTS_TICKS);
        assert_eq!(
            (m.phase, m.marked, m.ticks_left, m.scores[0]),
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
        assert_eq!((m.marked, m.scores[2]), (0b101, 0));
        run(&mut m, &mut w, IMMUNITY_TICKS - 1);
        assert_eq!(m.marked, 0b101);
        run(&mut m, &mut w, 1);
        assert_eq!((m.marked, m.scores[2]), (0b111, 10));
    }

    #[test]
    fn leavers_while_playing() {
        // The last clean one leaves.
        let (mut m, mut w) = playing(&[0, 1, 2], 0b011);
        w.despawn(2);
        run(&mut m, &mut w, 1);
        assert_eq!((m.phase, m.marked), (Phase::Results, 0b011));
        // All infected leave: somebody else takes over.
        let (mut m, mut w) = playing(&[0, 1, 2], 1);
        w.despawn(0);
        run(&mut m, &mut w, 1);
        assert_eq!(m.phase, Phase::Playing);
        assert!(m.marked == 0b010 || m.marked == 0b100);
        // Too few players.
        w.despawn(1);
        run(&mut m, &mut w, 1);
        assert_eq!((m.phase, m.marked, m.ticks_left), (Phase::Lobby, 0, 0));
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
        let clean = (0..3).find(|&i| game.marked & bit(i) == 0).unwrap();
        world.despawn(clean);
        game.leave(clean);
        world.spawn(clean);
        game.step(&world);
        assert_ne!(game.marked & bit(clean), 0);
    }

    fn start(mode: Mode, slots: &[usize]) -> (Match, World) {
        let (_, mut w) = lobby(slots);
        let mut m = Match::new(mode);
        run(&mut m, &mut w, 1 + COUNTDOWN_TICKS);
        assert_eq!((m.phase, m.mode), (Phase::Playing, mode));
        (m, w)
    }

    /// Escape after the head start, with exactly `cops` as cops.
    fn hunt(slots: &[usize], cops: u8) -> (Match, World) {
        let (mut m, mut w) = start(Mode::Escape, slots);
        m.marked = cops;
        for &s in slots {
            w.cars[s].vel = Vec3::X * 20.0;
        }
        run(&mut m, &mut w, HEAD_START_TICKS);
        (m, w)
    }

    fn lift(w: &mut World, slot: usize) {
        w.cars[slot].pos.y = ROOF_Y + 0.5;
    }

    #[test]
    fn the_first_on_the_roof_is_king_and_scores_only_up_there() {
        let (mut m, mut w) = start(Mode::King, &[0, 1]);
        run(&mut m, &mut w, TICK_HZ);
        assert_eq!((m.marked, m.scores), (0, [0; MAX_CARS]));
        assert_eq!(m.goal(&w, 1), Goal::Go(ROOF));
        lift(&mut w, 1);
        run(&mut m, &mut w, TICK_HZ);
        assert_eq!((m.marked, m.scores[1]), (0b10, 1));
        assert_eq!(
            (m.goal(&w, 0), m.goal(&w, 1)),
            (Goal::Catch(0b10), Goal::Hold(0xff))
        );
        lift(&mut w, 0);
        run(&mut m, &mut w, 1);
        assert_eq!(m.marked, 0b10, "being there is not enough");
        w.cars[1].pos.y = 0.5;
        run(&mut m, &mut w, 1);
        assert_eq!(m.marked, 0b01, "the crown passes to who is up there");
        w.cars[0].pos.y = 0.5;
        run(&mut m, &mut w, 1);
        assert_eq!(m.marked, 0);
    }

    #[test]
    fn a_touch_takes_the_crown_once_it_is_no_longer_safe() {
        let (mut m, mut w) = start(Mode::King, &[0, 1]);
        lift(&mut w, 0);
        run(&mut m, &mut w, 1);
        lift(&mut w, 1);
        beside(&mut w, 0, 1, 0.0);
        run(&mut m, &mut w, CROWN_TICKS - 1);
        assert_eq!(m.marked, 0b01);
        run(&mut m, &mut w, 1);
        assert_eq!(m.marked, 0b10);
        run(&mut m, &mut w, CROWN_TICKS - 1);
        assert_eq!(m.marked, 0b10);
    }

    #[test]
    fn king_survives_joins_and_leaves_and_ends_by_the_clock() {
        let (mut m, mut w) = start(Mode::King, &[0, 1]);
        lift(&mut w, 0);
        run(&mut m, &mut w, 1);
        park(&mut w, 2);
        m.scores[2] = 9;
        run(&mut m, &mut w, 1);
        assert_eq!((m.marked, m.scores[2]), (0b001, 0));
        w.despawn(0);
        m.leave(0);
        run(&mut m, &mut w, 1);
        assert_eq!((m.phase, m.marked), (Phase::Playing, 0));
        run(&mut m, &mut w, MATCH_TICKS - 3);
        assert_eq!(m.phase, Phase::Results);
    }

    #[test]
    fn one_in_four_is_a_cop_and_at_least_one() {
        for (n, cops) in [(2, 1), (4, 1), (7, 1), (8, 2)] {
            let all: std::vec::Vec<usize> = (0..n).collect();
            let (m, _) = start(Mode::Escape, &all);
            assert_eq!(m.marked.count_ones(), cops, "{n} players");
        }
    }

    #[test]
    fn a_held_robber_is_arrested_and_joins_the_cops() {
        let (mut m, mut w) = hunt(&[0, 1, 2], 1);
        // Near but fast: nothing.
        w.cars[1].pos = w.cars[0].pos + Vec3::X * 4.0;
        run(&mut m, &mut w, 10);
        assert_eq!(m.arrest[1], 0);
        w.cars[1].vel = Vec3::ZERO;
        run(&mut m, &mut w, 30);
        assert_eq!(m.arrest[1], 30);
        // Touching holds even a fast one.
        w.cars[1].vel = Vec3::X * 20.0;
        beside(&mut w, 0, 1, 0.0);
        run(&mut m, &mut w, 10);
        assert_eq!(m.arrest[1], 40);
        w.cars[1].pos.x += 20.0;
        run(&mut m, &mut w, 15);
        assert_eq!(m.arrest[1], 25, "it wears off");
        beside(&mut w, 0, 1, 0.0);
        let before = m.scores[0];
        run(&mut m, &mut w, u32::from(ARREST_TICKS) - 25);
        assert_eq!((m.marked, m.arrest[1]), (0b011, 0));
        assert_eq!(m.scores[0], before + 20);
        assert_eq!(m.phase, Phase::Playing);
        assert_eq!(m.goal(&w, 1), Goal::Catch(!0b011));
    }

    #[test]
    fn no_arrest_in_the_head_start() {
        let (mut m, mut w) = start(Mode::Escape, &[0, 1]);
        m.marked = 1;
        beside(&mut w, 0, 1, 0.0);
        run(&mut m, &mut w, HEAD_START_TICKS - 1);
        assert_eq!((m.marked, m.arrest[1]), (1, 0));
        run(&mut m, &mut w, u32::from(ARREST_TICKS) + 1);
        assert_eq!((m.marked, m.phase), (0b11, Phase::Results));
    }

    #[test]
    fn an_exit_opens_in_the_last_minute_and_robbers_drive_out() {
        let (mut m, mut w) = hunt(&[0, 1, 2], 1);
        // Every zone is shut until then.
        w.cars[1].pos = EXITS[1] + Vec3::Y * 0.5;
        let shut = m.ticks_left - EXIT_TICKS - 1;
        run(&mut m, &mut w, shut);
        assert_eq!((m.exit, m.out, m.goal(&w, 1)), (0, 0, Goal::Avoid(1)));
        w.cars[1].pos.z = -5.0;
        run(&mut m, &mut w, 1);
        let exit = m.exit_at().expect("open");
        assert_eq!(m.goal(&w, 1), Goal::Go(exit));
        // A cop in the zone does not count, nor does a robber on the deck above.
        w.cars[0].pos = exit + Vec3::Y * 0.5;
        w.cars[1].pos = exit + Vec3::Y * (STOREY + 0.5);
        run(&mut m, &mut w, 1);
        assert_eq!(m.out, 0);
        w.cars[1].pos.y = 0.5;
        let before = m.scores[1];
        run(&mut m, &mut w, 1);
        assert_eq!(
            (m.out, m.scores[1], m.phase),
            (0b010, before + 50, Phase::Playing)
        );
        w.despawn(1);
        m.leave(1);
        w.cars[2].pos = w.cars[0].pos + Vec3::X * 3.0;
        run(&mut m, &mut w, 1);
        assert_eq!(
            (m.out, m.away, m.exit, m.phase),
            (0b100, 2, 0, Phase::Results)
        );
        park(&mut w, 1);
        run(&mut m, &mut w, 1);
        assert_eq!((m.out, m.away), (0b100, 2), "a newcomer did not escape");
        run(&mut m, &mut w, RESULTS_TICKS);
        assert_eq!((m.out, m.away, m.marked), (0, 0, 0));
    }

    #[test]
    fn escape_when_the_cops_leave_or_somebody_joins() {
        let (mut m, mut w) = hunt(&[0, 1, 2], 1);
        m.arrest = [9; MAX_CARS];
        w.despawn(0);
        run(&mut m, &mut w, 1);
        assert_eq!(m.arrest[m.marked.trailing_zeros() as usize], 0);
        assert_eq!((m.phase, m.marked.count_ones()), (Phase::Playing, 1));
        park(&mut w, 0);
        run(&mut m, &mut w, 1);
        assert_eq!(m.marked & 1, 1, "late joiners are cops");

        let (mut m, mut w) = hunt(&[0, 1, 2], 1);
        m.out = 0b010;
        w.despawn(0);
        run(&mut m, &mut w, 1);
        assert_eq!((m.phase, m.out), (Phase::Results, 0b110));
        assert!(
            m.scores[2] >= ESCAPE_POINTS,
            "got away, so the points count"
        );
    }

    #[test]
    fn exits_and_start_places_are_clear_floor() {
        let l = Level::deck9();
        for exit in EXITS {
            let half = Vec3::new(EXIT_HALF.x - 1.0, 0.5, EXIT_HALF.y - 1.0);
            for b in l.boxes() {
                let gap = (b.center - (exit + Vec3::Y)).abs() - b.half - half;
                assert!(gap.max_element() > 0.0, "{exit} hits {b:?}");
            }
            for slot in 0..MAX_CARS {
                let d = (l.spawn(slot).0 - exit).abs();
                assert!(d.x > EXIT_HALF.x || d.z > EXIT_HALF.y);
            }
        }
    }
}
