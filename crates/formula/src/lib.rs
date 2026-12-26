//! The formula game: single-seaters on circuits with the shape of real ones. The car, the road and
//! the drivers are `crates/racing`; here are the rules of a race. Plan: docs/plan/formula/README.md.

pub mod clock;
pub mod command;
pub mod draw;
pub mod track;

use clock::Clock;
use command::{Command, help};
use netplay::glam::Vec3;
use netplay::{Cue, Cues, DT, Game, Input, MAX_SEATS, Reader, Turn, Who, Writer};
use racing::car::{Control, Help};
use racing::driver::{Mind, Rival, Skill, drive};
use racing::laps::{Progress, drafts};
use racing::{Car, FORMULA, Surface, Weather, contact};
use track::{FACTS, Track};

pub const CARS: usize = 20;

/// Bits of `Input::buttons`. The stick: x steers, y drives and brakes.
pub mod button {
    pub const PUSH: u16 = 1;
    pub const WINGS: u16 = 2;
    pub const UP: u16 = 4;
    pub const DOWN: u16 = 8;
    pub const REVERSE: u16 = 16;
}

/// Kinds of `Cue`. What `strength` means stands in packages/formula-wasm.
pub mod cue {
    /// One of the five lights is on.
    pub const LIGHT: u32 = 1;
    pub const GO: u32 = 2;
    pub const HIT: u32 = 3;
    pub const LAP: u32 = 4;
    pub const SECTOR: u32 = 5;
    pub const FINISH: u32 = 6;
    pub const SHIFT: u32 = 7;
    pub const CUT: u32 = 8;
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Phase {
    /// On the grid, the lights come on one after the other.
    #[default]
    Lights = 0,
    Race = 1,
    /// The player is over the line for the last time; the others still come in.
    Finished = 2,
    /// Alone on the road, no end.
    Trial = 3,
}

/// Ticks from the start to the first light, and between two.
const FIRST_LIGHT: u32 = 90;
const LIGHT: u32 = 55;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Racer {
    pub car: Car,
    pub progress: Progress,
    pub clock: Clock,
    pub mind: Mind,
    pub skill: Skill,
    /// 0 new .. 1 done.
    pub wear: f32,
    /// Place in the race, 0 is first; after the finish it stays.
    pub place: u8,
    /// Has run all its laps.
    pub done: bool,
    /// All wheels are beyond the edge.
    pub wide: bool,
}

impl Racer {
    const EMPTY: Self = Self {
        car: Car::DEFAULT,
        progress: Progress {
            lap: 0,
            best: 0,
            s: 0.0,
            wrong: 0,
        },
        clock: Clock {
            lap: 0.0,
            last: 0.0,
            best: 0.0,
            sectors: [0.0; 3],
            best_sectors: [0.0; 3],
            sector: 0,
            cut: false,
            finish: 0.0,
        },
        mind: Mind {
            beside: 0.0,
            trust: 1.0,
            steer: 0.0,
            stuck: 0,
        },
        skill: Skill {
            pace: 0.97,
            nerve: 0.5,
        },
        wear: 0.0,
        place: 0,
        done: false,
        wide: false,
    };
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct World {
    pub tick: u32,
    pub seed: u32,
    pub track: u8,
    pub phase: Phase,
    /// Ticks since this phase began.
    pub since: u32,
    /// Ticks that the five lights stay on before they go out.
    pub hold: u32,
    /// Since the lights went out, s.
    pub time: f32,
    pub laps: u8,
    pub count: u8,
    /// Which car the player drives.
    pub own: u8,
    pub help: u8,
    pub autopilot: bool,
    pub wet: f32,
    pub racers: [Racer; CARS],
    /// Cars by place.
    pub order: [u8; CARS],
    /// What the player's hands did last tick, for the wheel in the cockpit and the display.
    pub hands: Control,
    /// The buttons of the last tick: gears change once per press.
    pub held: u16,
}

/// The same numbers from the same seed.
fn dice(seed: u32, salt: u32) -> f32 {
    let mut x = seed ^ salt.wrapping_mul(0x9e37_79b9);
    x = (x ^ x >> 16).wrapping_mul(0x21f0_aaad);
    x = (x ^ x >> 15).wrapping_mul(0x735a_2d97);
    (x ^ x >> 15) as f32 / u32::MAX as f32
}

impl World {
    /// Everybody on the grid.
    fn grid(&mut self, track: &Track, place: u8, level: f32) {
        let count = usize::from(self.count);
        let place = usize::from(place).min(count - 1);
        self.own = 0;
        for slot in 0..count {
            // Car 0 is the player's; the others fill the places from the front.
            let i = match slot.cmp(&place) {
                core::cmp::Ordering::Less => slot + 1,
                core::cmp::Ordering::Equal => 0,
                core::cmp::Ordering::Greater => slot,
            };
            let (first, side) = track.facts.pole;
            let side = if slot % 2 == 0 { side } else { -side };
            let s = track.road.length() - first - 8.0 * slot as f32;
            let car = Car::place(&FORMULA, &track.road, s, side * 2.9);
            // The front of the grid is the faster one, more or less.
            let luck = dice(self.seed, i as u32) - 0.5;
            let pace = 0.90 + 0.085 * level - 0.0011 * slot as f32 + 0.006 * luck;
            self.racers[i] = Racer {
                car,
                progress: Progress::begin(&car, &track.road, 0.0),
                skill: Skill {
                    pace,
                    nerve: (0.35 + 0.4 * level + 0.3 * luck).clamp(0.0, 1.0),
                },
                place: slot as u8,
                ..Racer::EMPTY
            };
            self.order[slot] = i as u8;
        }
        self.phase = Phase::Lights;
        (self.since, self.time) = (0, 0.0);
        self.hold = 40 + (dice(self.seed, 99) * 110.0) as u32;
    }

    /// Alone, rolling towards the start line.
    fn trial(&mut self, track: &Track) {
        (self.count, self.own, self.phase) = (1, 0, Phase::Trial);
        (self.since, self.time) = (0, 0.0);
        let mut car = Car::place(&FORMULA, &track.road, track.road.length() - 160.0, 0.0);
        car.vel = car.forward() * 55.0;
        car.gear = 4;
        for w in &mut car.wheels {
            w.spin = 55.0 / FORMULA.wheel_radius;
        }
        self.racers[0] = Racer {
            car,
            progress: Progress::begin(&car, &track.road, 0.0),
            ..Racer::EMPTY
        };
        self.order[0] = 0;
    }

    pub fn command(&mut self, tracks: &[Track], command: Command) {
        let track = &tracks[usize::from(self.track)];
        match command {
            Command::Help(bits) => {
                self.help = bits;
                self.racers[0].car.manual = bits & help::GEARS == 0;
            }
            Command::Wet(wet) => self.wet = wet,
            Command::Race {
                laps,
                place,
                rivals,
                level,
            } => {
                self.laps = laps;
                self.count = 1 + rivals.min(CARS as u8 - 1);
                self.grid(track, place, level);
            }
            Command::Trial => self.trial(track),
            Command::Autopilot(on) => self.autopilot = on,
            Command::Recover => self.recover(track, usize::from(self.own)),
        }
    }

    /// Onto the road where it left it, standing.
    fn recover(&mut self, track: &Track, i: usize) {
        let racer = &mut self.racers[i];
        let (left, right) = track.road.edges(usize::from(racer.car.seg), 0.5);
        let d = racer.car.d.clamp(1.5 - left.width, right.width - 1.5);
        let old = racer.car;
        racer.car = Car {
            store: old.store,
            aero: old.aero,
            power: old.power,
            manual: old.manual,
            help: old.help,
            ..Car::place(&FORMULA, &track.road, old.s, d)
        };
        racer.mind = Racer::EMPTY.mind;
    }

    fn weather(&self, track: &Track) -> Weather {
        Weather {
            wet: self.wet,
            thin: track.facts.air,
        }
    }
    /// Of the tyres on this road now, as a share of dry ones.
    fn friction(&self) -> f32 {
        Surface::Asphalt.feel(self.wet).0
    }

    /// What the computer would do in car `i`.
    fn mind(&mut self, track: &Track, i: usize, blind: bool) -> Control {
        let me = self.racers[i];
        let friction = self.friction() * grip(me.wear);
        let others = if blind { 0 } else { usize::from(self.count) };
        let rivals = self.racers[..others]
            .iter()
            .enumerate()
            .filter(|(j, _)| *j != i)
            .map(|(_, o)| Rival {
                ahead: track.road.gap(me.car.s, o.car.s),
                d: o.car.d,
                speed: o.car.speed(),
            });
        // After the finish everybody rolls out.
        let limit = if me.done { 45.0 } else { f32::MAX };
        let mut mind = me.mind;
        let c = drive(
            &me.car,
            &FORMULA,
            &track.road,
            &track.line,
            &me.skill,
            &mut mind,
            rivals,
            friction,
            limit,
        );
        self.racers[i].mind = mind;
        c
    }

    /// The player's hands, and what the car does for them.
    fn hands(&mut self, track: &Track, input: Input) -> Control {
        let i = usize::from(self.own);
        if self.autopilot || self.racers[i].done {
            return self.mind(track, i, false);
        }
        let on = |bit| self.help & bit != 0;
        let fresh = |bit| input.pressed(bit) && self.held & bit == 0;
        let y = f32::from(input.y) / 127.0;
        let mut c = Control {
            steer: f32::from(input.x) / 127.0,
            throttle: y.max(0.0),
            brake: (-y).max(0.0),
            push: input.pressed(button::PUSH),
            open: input.pressed(button::WINGS),
            up: fresh(button::UP),
            down: fresh(button::DOWN),
            reverse: input.pressed(button::REVERSE),
            ..Control::default()
        };
        let (wings, battery) = (on(help::WINGS), on(help::BATTERY));
        let (slowing, steering) = (on(help::SLOWING), on(help::STEERING));
        self.racers[i].car.help = Help {
            traction: on(help::TRACTION),
            brakes: on(help::BRAKES),
            balance: on(help::BALANCE),
        };
        let car = self.racers[i].car;
        if car.speed() < 1.0 && c.brake > 0.0 && c.throttle == 0.0 {
            // Standing, the brake goes on into reverse.
            c.reverse = true;
        } else if car.gear < 0 && c.brake > 0.0 {
            c.reverse = true;
        }
        if c.reverse {
            (c.throttle, c.brake) = (c.brake.max(0.5) * 0.5, c.throttle);
            return c;
        }
        if wings || battery || slowing || steering {
            let ideal = self.mind(track, i, true);
            if wings {
                c.open = ideal.steer.abs() < 0.12 && ideal.open || c.open;
            }
            if battery {
                c.push |= ideal.push && c.throttle > 0.95;
            }
            if slowing && ideal.brake > 0.02 {
                c.throttle = 0.0;
                c.brake = c.brake.max(ideal.brake);
            } else if slowing {
                c.throttle = c.throttle.min(ideal.throttle.max(0.3));
            }
            if steering {
                // Far from the line the hands count more.
                c.steer =
                    (ideal.steer * (1.0 - 0.6 * c.steer.abs()) + 0.8 * c.steer).clamp(-1.0, 1.0);
            }
        }
        c
    }

    fn rules(&mut self, track: &Track, tick_start: f32) {
        let road = &track.road;
        for i in 0..usize::from(self.count) {
            let racer = &mut self.racers[i];
            let car = &mut racer.car;
            // A hard blow breaks something in front.
            if car.hit > 7.0 {
                car.aero = (car.aero - 0.03 * (car.hit - 7.0)).max(0.6);
            }
            // A set lasts about 25 laps; sliding costs more.
            let slip = car
                .wheels
                .iter()
                .map(|w| (w.slip - 0.5).max(0.0))
                .sum::<f32>();
            racer.wear =
                (racer.wear + car.vel.length() * DT * (0.8 + 0.9 * slip) * 7.5e-6).min(1.0);
            let hold = grip(racer.wear);
            car.wheels.iter_mut().for_each(|w| w.grip = hold);

            let (left, right) = road.edges(usize::from(car.seg), 0.5);
            racer.wide = car.d < -left.width - 1.2 || car.d > right.width + 1.2;
            racer.clock.cut |= racer.wide;
            if self.phase == Phase::Lights {
                continue;
            }
            racer.clock.lap += DT;
            let before = racer.progress.s;
            let crossed = racer.progress.step(car, road, 0.0);
            if let Some(x) = crossed.filter(|x| x.lap) {
                let rest = (1.0 - x.share) * DT;
                racer.clock.line(rest, racer.progress.lap > 1);
                let over = racer.progress.lap > i16::from(self.laps);
                if self.phase != Phase::Trial && over && !racer.done {
                    racer.done = true;
                    racer.clock.finish = tick_start + x.share * DT;
                }
            }
            for (k, at) in track.facts.sectors.iter().enumerate() {
                if before < *at && car.s >= *at && car.s - before < 20.0 {
                    if k == 0 {
                        racer.clock.fresh();
                    }
                    racer.clock.split(k as u8 + 1);
                }
            }
        }
        self.places(track);
    }

    fn places(&mut self, track: &Track) {
        let count = usize::from(self.count);
        // Nearly sorted already: insertion, no allocation.
        let ahead = |a: &Racer, b: &Racer| match (a.done, b.done) {
            (true, true) => a.clock.finish < b.clock.finish,
            (true, false) => true,
            (false, true) => false,
            _ => a.progress.distance(&track.road, 0.0) > b.progress.distance(&track.road, 0.0),
        };
        for i in 1..count {
            let mut j = i;
            while j > 0
                && ahead(
                    &self.racers[usize::from(self.order[j])],
                    &self.racers[usize::from(self.order[j - 1])],
                )
            {
                self.order.swap(j, j - 1);
                j -= 1;
            }
        }
        for (place, i) in self.order[..count].iter().enumerate() {
            self.racers[usize::from(*i)].place = place as u8;
        }
    }

    /// Lights that are on, 0..=5; 0 again once they are out.
    pub fn lights(&self) -> u32 {
        if self.phase != Phase::Lights || self.since < FIRST_LIGHT {
            0
        } else {
            (1 + (self.since - FIRST_LIGHT) / LIGHT).min(5)
        }
    }
}

/// Of a tyre: strong at first, then slowly less, then suddenly.
pub fn grip(wear: f32) -> f32 {
    1.0 - 0.055 * wear - 0.16 * racing::maths::smooth(0.7, 1.0, wear)
}

impl Game for World {
    const VERSION: u16 = 801;
    /// Online play comes later: a grid of 20 needs a smaller state on the wire.
    const SEATS: usize = 1;
    const FILL: usize = 0;
    type Level = Vec<Track>;
    type Bots = ();

    fn level() -> Vec<Track> {
        (0..FACTS.len()).map(Track::load).collect()
    }
    /// `options`: the track.
    fn new(seed: u32, options: u32) -> Self {
        Self {
            tick: 0,
            seed,
            track: options.min(FACTS.len() as u32 - 1) as u8,
            phase: Phase::Lights,
            since: 0,
            hold: 60,
            time: 0.0,
            laps: 3,
            count: 1,
            own: 0,
            help: help::USUAL,
            autopilot: false,
            wet: 0.0,
            racers: [Racer::EMPTY; CARS],
            order: core::array::from_fn(|i| i as u8),
            hands: Control::default(),
            held: 0,
        }
    }
    fn join(&mut self, tracks: &Vec<Track>, _: usize) {
        self.count = CARS as u8;
        self.grid(&tracks[usize::from(self.track)], 9, 0.6);
    }
    fn leave(&mut self, _: usize) {}
    fn seated(&self, seat: usize) -> bool {
        seat == 0
    }

    fn step(&mut self, tracks: &Vec<Track>, turn: &Turn<'_, Self>) {
        let track = &tracks[usize::from(self.track)];
        self.tick = turn.tick;
        self.since += 1;
        let input = turn.inputs[0];
        let count = usize::from(self.count);
        if self.phase == Phase::Lights && self.since >= FIRST_LIGHT + 4 * LIGHT + self.hold {
            (self.phase, self.since) = (Phase::Race, 0);
        }
        let start = self.time;
        if self.phase != Phase::Lights {
            self.time += DT;
        }
        let mut controls = [Control::default(); CARS];
        for (i, c) in controls.iter_mut().enumerate().take(count) {
            *c = if i == usize::from(self.own) {
                self.hands(track, input)
            } else {
                self.mind(track, i, false)
            };
            if self.phase == Phase::Lights {
                // Held on the clutch: the engine howls, the car stands.
                c.brake = 1.0;
                (c.push, c.reverse, c.steer) = (false, false, 0.0);
                self.racers[i].mind = Racer::EMPTY.mind;
            } else if self.phase == Phase::Race
                && i != usize::from(self.own)
                && self.since < 8 + (dice(self.seed, 200 + i as u32) * 16.0) as u32
            {
                // Nobody reacts at once.
                (c.throttle, c.brake) = (0.0, 1.0);
            }
        }
        self.held = input.buttons;
        self.hands = controls[usize::from(self.own)];

        let mut cars: [Car; CARS] = core::array::from_fn(|i| self.racers[i].car);
        let standing = cars.map(|c| (c.pos, c.rot));
        drafts(&mut cars[..count]);
        contact::step(
            &mut cars[..count],
            &mut controls[..count],
            |_| &FORMULA,
            &track.road,
            &self.weather(track),
            &[],
        );
        for (i, car) in cars.into_iter().enumerate().take(count) {
            self.racers[i].car = car;
            if self.phase == Phase::Lights {
                let own = &mut self.racers[i].car;
                (own.pos.x, own.pos.z) = (standing[i].0.x, standing[i].0.z);
                own.rot = standing[i].1;
                (own.vel.x, own.vel.z, own.spin) = (0.0, 0.0, Vec3::ZERO);
                own.wheels.iter_mut().for_each(|w| w.spin = 0.0);
            }
        }
        self.rules(track, start);
        if self.phase == Phase::Race && self.racers[usize::from(self.own)].done {
            (self.phase, self.since) = (Phase::Finished, 0);
        }
    }
    fn predict(&mut self, _: &Vec<Track>, _: usize, _: Input, _: u32) {}

    /// Only to compare server and browser: the game is not played online yet.
    fn write(&self, _: Option<&Self>, w: &mut Writer<'_>) {
        w.u32(self.tick);
        w.f32(self.time);
        for r in &self.racers[..usize::from(self.count)] {
            w.vec3(r.car.pos);
            w.vec3(r.car.vel);
            w.f32(r.car.store);
            w.f32(r.wear);
            w.f32(r.clock.last);
        }
    }
    fn read(_: Option<&Self>, _: &mut Reader<'_>) -> Option<Self> {
        None
    }

    fn pos(&self, _: usize) -> Vec3 {
        self.racers[usize::from(self.own)].car.pos
    }
    /// Full speed, straight ahead: for tests, the page drives by `Autopilot`.
    fn drive(&self, _: &Vec<Track>, (): &mut (), _: usize, _: u32) -> Input {
        let turn = (self.tick / 200 % 3) as i8 - 1;
        Input {
            x: turn * 20,
            y: if self.tick % 700 < 500 { 100 } else { -60 },
            ..Input::default()
        }
    }
    fn bot_name(_: usize) -> &'static str {
        "Computer"
    }

    fn cues(old: &Self, new: &Self, _: Who, out: &mut Cues) {
        let mut push = |kind, seat: usize, strength| {
            let car = &new.racers[seat].car;
            out.push(Cue {
                kind,
                seat: seat as u32,
                pos: car.pos,
                dir: car.vel,
                strength,
            });
        };
        let own = usize::from(new.own);
        if new.lights() > old.lights() {
            push(cue::LIGHT, own, new.lights() as f32);
        }
        match (old.phase, new.phase) {
            (Phase::Lights, Phase::Race) => push(cue::GO, own, 0.0),
            (Phase::Race, Phase::Finished) => {
                push(cue::FINISH, own, f32::from(new.racers[own].place) + 1.0);
            }
            _ => {}
        }
        let (a, b) = (&old.racers[own], &new.racers[own]);
        if b.clock.last != a.clock.last && b.clock.last > 0.0 {
            push(cue::LAP, own, b.clock.last);
        }
        if b.clock.sector > a.clock.sector {
            push(cue::SECTOR, own, f32::from(b.clock.sector));
        }
        if b.clock.cut && !a.clock.cut {
            push(cue::CUT, own, 0.0);
        }
        if a.car.gear != b.car.gear {
            push(cue::SHIFT, own, f32::from(b.car.gear));
        }
        for i in 0..usize::from(new.count) {
            let hit = new.racers[i].car.hit;
            if hit > 1.0 && old.racers[i].car.hit < 0.5 * hit {
                push(cue::HIT, i, hit);
            }
        }
    }
}

const _: () = assert!(World::SEATS <= MAX_SEATS);

#[cfg(test)]
mod tests {
    use super::*;

    fn run(world: &mut World, tracks: &Vec<Track>, ticks: u32, input: Input) {
        for _ in 0..ticks {
            let mut inputs = [Input::default(); MAX_SEATS];
            inputs[0] = input;
            world.step(tracks, &Turn::new(world.tick + 1, &inputs));
        }
    }
    fn race(tracks: &[Track], laps: u8, place: u8, rivals: u8) -> World {
        let mut world = World::new(5, 0);
        let level = 0.8;
        world.command(
            tracks,
            Command::Race {
                laps,
                place,
                rivals,
                level,
            },
        );
        world
    }

    #[test]
    fn nobody_moves_before_the_lights_are_out() {
        let tracks = World::level();
        let mut world = race(&tracks, 1, 4, 19);
        let before = world.racers.map(|r| r.car.pos);
        let full = Input {
            y: 127,
            ..Input::default()
        };
        let mut seen = 0;
        while world.phase == Phase::Lights {
            seen = seen.max(world.lights());
            for (r, p) in world.racers.iter().zip(before) {
                assert!(r.car.pos.distance(p) < 0.1);
            }
            run(&mut world, &tracks, 1, full);
        }
        assert_eq!(seen, 5);
        run(&mut world, &tracks, 240, full);
        assert!(world.racers[0].car.speed() > 35.0);
    }

    #[test]
    fn a_race_is_run_to_its_end_and_the_places_are_those_of_the_times() {
        let tracks = World::level();
        let mut world = race(&tracks, 2, 19, 19);
        world.autopilot = true;
        run(&mut world, &tracks, 60 * 200, Input::default());
        assert_eq!(world.phase, Phase::Finished);
        let done = world.racers.iter().filter(|r| r.done).count();
        assert_eq!(done, CARS);
        for pair in world.order.windows(2) {
            let [a, b] = [pair[0], pair[1]].map(|i| world.racers[usize::from(i)].clock.finish);
            assert!(a <= b && a > 130.0, "{a} {b}");
        }
        let best = world
            .racers
            .iter()
            .map(|r| r.clock.best)
            .fold(f32::MAX, |a, b| if b > 0.0 { a.min(b) } else { a });
        assert!((66.0..80.0).contains(&best), "{best}");
        for r in &world.racers {
            let sum: f32 = r.clock.best_sectors.iter().sum();
            assert!(r.clock.best == 0.0 || sum <= r.clock.best + 0.01);
        }
    }

    #[test]
    fn a_trial_times_whole_laps_only() {
        let tracks = World::level();
        let mut world = World::new(1, 0);
        world.command(&tracks, Command::Trial);
        world.autopilot = true;
        run(&mut world, &tracks, 60 * 10, Input::default());
        assert_eq!(world.racers[0].clock.last, 0.0);
        run(&mut world, &tracks, 60 * 90, Input::default());
        let clock = world.racers[0].clock;
        assert!((66.0..80.0).contains(&clock.last), "{clock:?}");
        assert_eq!(clock.last, clock.best);
    }

    #[test]
    fn help_drives_a_beginner_round() {
        // Full throttle and no steering: brakes and steering help do the rest.
        let tracks = World::level();
        let mut world = World::new(1, 0);
        world.command(&tracks, Command::Trial);
        world.command(&tracks, Command::Help(255));
        let full = Input {
            y: 127,
            ..Input::default()
        };
        run(&mut world, &tracks, 60 * 100, full);
        let clock = world.racers[0].clock;
        assert!(
            (66.0..90.0).contains(&clock.last) && !clock.cut,
            "{clock:?}"
        );
    }

    #[test]
    fn the_same_inputs_give_the_same_race() {
        let tracks = World::level();
        let play = || {
            let mut world = race(&tracks, 3, 9, 19);
            for tick in 0..60 * 40 {
                let input = World::drive(&world, &tracks, &mut (), 0, 1);
                run(&mut world, &tracks, 1, input);
                assert_eq!(world.tick, tick + 1);
            }
            world
        };
        assert_eq!(play(), play());
        assert!(size_of::<World>() < 12_000, "{}", size_of::<World>());
    }

    #[test]
    fn who_is_stuck_gets_back_onto_the_road() {
        let tracks = World::level();
        let mut world = World::new(1, 0);
        world.command(&tracks, Command::Trial);
        let into_the_wall = Input {
            x: 127,
            y: 127,
            ..Input::default()
        };
        run(&mut world, &tracks, 600, into_the_wall);
        world.command(&tracks, Command::Recover);
        let car = world.racers[0].car;
        assert!(car.d.abs() < 5.0 && car.speed() == 0.0 && car.up().y > 0.9);
    }
}
