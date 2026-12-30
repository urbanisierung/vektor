//! Green Wave: a night race through the streets of a real city, where the traffic lights charge the boost.
//! Car, road and drivers are `crates/racing`; here are the rules. Plan: docs/plan/greenwave/README.md.

pub mod command;
pub mod course;
pub mod draw;
pub mod wave;

use command::Command;
use course::{Course, START};
use netplay::glam::Vec3;
use netplay::{Cue, Cues, DT, Game, Input, MAX_SEATS, Reader, TICK_HZ, Turn, Who, Writer};
use racing::car::Control;
use racing::contact::Block;
use racing::driver::{Mind, Rival, Skill, drive};
use racing::laps::{Progress, drafts};
use racing::tyre::Tyre;
use racing::{Car, ROAD, Sheet, Surface, Weather, contact};
use wave::Light;

/// Cars in a race, the player's is number 0.
pub const CARS: usize = 6;
pub(crate) const SEATS_OF_A_RACE: usize = MAX_SEATS;

/// J that one green light adds, a quarter of the whole.
pub const CHARGE: f32 = 280_000.0;
/// The car: `ROAD` with a boost, and tyres that hold on in a slide.
pub const STREET: Sheet = Sheet {
    // The body is Deck 9's.
    half: Vec3::new(0.93, 0.5, 2.2),
    axle: [1.34, 1.38],
    store: 4.0 * CHARGE,
    push: 190_000.0,
    push_fade: [70.0, 88.0],
    counter: [1.0, 0.04],
    // Enough wing to hold it on the road at 250 km/h, no more.
    lift: [0.9, 0.9],
    tyre: Tyre {
        mu: [1.22, 1.26],
        slide: 0.92,
        ..ROAD.tyre
    },
    ..ROAD
};

/// Bits of `Input::buttons`. The stick: x steers, y drives and brakes.
pub mod button {
    pub const BOOST: u16 = 1;
    pub const HANDBRAKE: u16 = 2;
    pub const RESET: u16 = 4;
}

/// Kinds of `Cue`. What `strength` means stands in packages/greenwave-wasm.
pub mod cue {
    /// 3, 2, 1 of the countdown.
    pub const COUNT: u32 = 1;
    pub const GO: u32 = 2;
    pub const HIT: u32 = 3;
    pub const GREEN: u32 = 4;
    pub const MISSED: u32 = 5;
    pub const FINISH: u32 = 6;
    pub const SHIFT: u32 = 7;
    pub const RESET: u32 = 8;
    pub const LANDED: u32 = 9;
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Phase {
    #[default]
    Countdown = 0,
    Race = 1,
    /// The player is over the line; the others still come in.
    Finished = 2,
}
const COUNTDOWN: u32 = 3 * TICK_HZ;
/// Ticks off the course, on its roof or against the way until it is put back.
const PATIENCE: u16 = 3 * TICK_HZ as u16;
/// Wet asphalt after the rain, 0..1.
const WET: f32 = 0.25;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Racer {
    pub car: Car,
    pub progress: Progress,
    pub mind: Mind,
    pub skill: Skill,
    /// 0 is first; after the finish it stays.
    pub place: u8,
    pub done: bool,
    /// s from the start, 0 while under way.
    pub finish: f32,
    /// Lights in a row on green, and all of them.
    pub chain: u8,
    pub greens: u8,
    /// The next junction.
    pub next: u16,
    /// Ticks in trouble, see `PATIENCE`.
    pub lost: u16,
    /// m/s downwards a tick ago in the air, 0 on the ground.
    pub fall: f32,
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
        mind: Mind {
            beside: 0.0,
            trust: 1.0,
            steer: 0.0,
            stuck: 0,
            side: 0,
            firm: 0,
            guard: 0,
            yields: false,
            calm: false,
        },
        skill: Skill {
            pace: 0.95,
            nerve: 0.5,
        },
        place: 0,
        done: false,
        finish: 0.0,
        chain: 0,
        greens: 0,
        next: 0,
        lost: 0,
        fall: 0.0,
    };
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct World {
    pub tick: u32,
    pub seed: u32,
    pub phase: Phase,
    /// Ticks since the race began, 0 in the countdown. The lights go by it.
    pub race: u32,
    pub since: u32,
    pub count: u8,
    /// How good the others are, 0..1; down to -1 for a lesson.
    pub level: f32,
    /// The computer drives the player's car, too.
    pub autopilot: bool,
    pub racers: [Racer; CARS],
    pub order: [u8; CARS],
    pub held: u16,
}

/// The same numbers from the same seed, 0..1.
fn dice(seed: u32, salt: u32) -> f32 {
    let mut x = seed ^ salt.wrapping_mul(0x9e37_79b9);
    x = (x ^ x >> 16).wrapping_mul(0x21f0_aaad);
    x = (x ^ x >> 15).wrapping_mul(0x735a_2d97);
    (x ^ x >> 15) as f32 / u32::MAX as f32
}

impl World {
    fn grid(&mut self, course: &Course) {
        let count = usize::from(self.count);
        for i in 0..count {
            // The player starts last: overtaking is the fun of it.
            let slot = if i == 0 { count - 1 } else { i - 1 };
            let side = if slot % 2 == 0 { -1.9 } else { 1.9 };
            let mut car = Car::place(&STREET, &course.road, START - 7.0 * slot as f32, side);
            car.store = CHARGE;
            let luck = dice(self.seed, i as u32) - 0.5;
            self.racers[i] = Racer {
                car,
                progress: Progress::begin(&car, &course.road, 0.0),
                skill: Skill {
                    pace: 0.80 + 0.15 * self.level - 0.006 * slot as f32 + 0.02 * luck,
                    nerve: (0.3 + 0.4 * self.level + 0.4 * luck).clamp(0.0, 1.0),
                },
                place: slot as u8,
                next: course.after(car.s) as u16,
                ..Racer::EMPTY
            };
            self.order[slot] = i as u8;
        }
        (self.phase, self.since, self.race) = (Phase::Countdown, 0, 0);
    }

    pub fn command(&mut self, course: &Course, command: Command) {
        match command {
            Command::Race { rivals, level } => {
                self.count = 1 + rivals.min(CARS as u8 - 1);
                self.level = level;
                self.grid(course);
            }
            Command::Autopilot(on) => self.autopilot = on,
            Command::Put { s, speed } => {
                self.recover(course, 0, s);
                let car = &mut self.racers[0].car;
                car.vel = car.forward() * speed;
                car.gear = 4;
                car.wheels
                    .iter_mut()
                    .for_each(|w| w.spin = speed / STREET.wheel_radius);
                self.racers[0].next = course.after(car.s) as u16;
                (self.phase, self.race) = (Phase::Race, self.race.max(1));
            }
        }
    }

    /// Onto the middle of the road at `s`, standing. Its boost is what it was.
    fn recover(&mut self, course: &Course, i: usize, s: f32) {
        let racer = &mut self.racers[i];
        let store = racer.car.store;
        racer.car = Car::place(&STREET, &course.road, s, 0.0);
        racer.car.store = store;
        racer.progress.s = racer.car.s;
        racer.progress.wrong = 0;
        (racer.mind, racer.lost, racer.chain, racer.fall) = (Racer::EMPTY.mind, 0, 0, 0.0);
    }

    fn mind(&mut self, course: &Course, i: usize) -> Control {
        let me = self.racers[i];
        let road = &course.road;
        let mut rivals = [Rival {
            ahead: -1e6,
            d: 0.0,
            speed: 0.0,
        }; CARS + wave::LANES];
        for (j, o) in self.racers[..usize::from(self.count)].iter().enumerate() {
            if j != i {
                rivals[j] = Rival {
                    ahead: road.gap(me.car.s, o.car.s),
                    d: o.car.d,
                    speed: o.car.speed(),
                };
            }
        }
        // Whoever crosses is an obstacle that stands: where it will be when we are there.
        if let Some(j) = course.junctions.get(usize::from(me.next)) {
            let soon = (j.s - me.car.s) / me.car.speed().max(10.0);
            if soon < 3.0 {
                for lane in 0..wave::LANES {
                    let then = self.race + (soon / DT) as u32;
                    let here = wave::traffic(course, usize::from(me.next), lane, then);
                    let Some(v) = here else { continue };
                    let spot = road.locate(v.block.pos, me.car.seg);
                    if spot.d.abs() < 12.0 {
                        rivals[CARS + lane] = Rival {
                            ahead: j.s - me.car.s,
                            d: spot.d,
                            speed: 0.0,
                        };
                    }
                }
            }
        }
        // Those far behind find a little more speed, those far ahead lose some: a race stays one.
        let far = road.gap(self.racers[0].car.s, me.car.s);
        let mut skill = me.skill;
        if i > 0 {
            skill.pace *= 1.0 - (far / 5_000.0).clamp(-0.05, 0.05);
        }
        // How good they are shows most in how far they dare to go on the straights.
        let dare = 47.0 + 30.0 * self.level + 6.0 * (me.skill.nerve - 0.5) - far / 60.0;
        let limit = match i {
            _ if me.done => 18.0,
            0 => f32::MAX,
            // Below 0, for a lesson, somebody who has never driven keeps up, too.
            _ => dare.max(38.0 + 14.0 * self.level.min(0.0)),
        };
        let mut mind = me.mind;
        let mut c = drive(
            &me.car,
            &STREET,
            road,
            &course.line,
            &skill,
            &mut mind,
            rivals.into_iter().filter(|r| r.ahead > -1e5),
            Surface::Asphalt.feel(WET).0,
            limit,
        );
        // Never the last of it, and with a full store at once.
        c.push &= !me.done && me.car.store > 0.6 * CHARGE;
        if me.done && me.car.s > course.finish + 90.0 {
            (c.throttle, c.brake) = (0.0, 1.0);
        }
        self.racers[i].mind = mind;
        c
    }

    fn hands(&mut self, course: &Course, input: Input) -> Control {
        if self.autopilot || self.racers[0].done {
            return self.mind(course, 0);
        }
        let y = f32::from(input.y) / 127.0;
        let car = &self.racers[0].car;
        let mut c = Control {
            steer: f32::from(input.x) / 127.0,
            throttle: y.max(0.0),
            brake: (-y).max(0.0),
            handbrake: input.pressed(button::HANDBRAKE),
            push: input.pressed(button::BOOST) && y >= 0.0,
            ..Control::default()
        };
        if c.push {
            c.throttle = 1.0;
        }
        // Standing, the brake goes on into reverse.
        if c.brake > 0.0 && (car.speed() < 1.0 || car.gear < 0) {
            c.reverse = true;
            (c.throttle, c.brake) = (c.brake * 0.6, 0.0);
        }
        c
    }

    fn rules(&mut self, course: &Course) {
        for i in 0..usize::from(self.count) {
            let racer = &mut self.racers[i];
            let car = &mut racer.car;
            let _ = racer.progress.step(car, &course.road, 0.0);
            let air = car.wheels.iter().all(|w| !w.grounded);
            racer.fall = if air { (-car.vel.y).max(0.01) } else { 0.0 };
            if racer.done {
                continue;
            }
            // The nose counts.
            let nose = car.s + STREET.half.z;
            while let Some(j) = course.junctions.get(usize::from(racer.next)) {
                if nose < j.s {
                    break;
                }
                racer.next += 1;
                if wave::light(j, self.race) == Light::Green {
                    car.store = (car.store + CHARGE).min(STREET.store);
                    racer.chain = racer.chain.saturating_add(1);
                    racer.greens = racer.greens.saturating_add(1);
                } else {
                    racer.chain = 0;
                }
            }
            if nose >= course.finish {
                racer.done = true;
                racer.finish = self.race as f32 * DT;
                continue;
            }
            // On its roof, over the edge, or standing the wrong way round.
            let below = course.road.at(car.s, car.d).0.y - 3.0;
            let bad = car.up().y < 0.3
                || car.pos.y < below
                || racer.progress.wrong > 0
                || (i > 0 || self.autopilot) && car.speed() < 1.0;
            racer.lost = if bad { racer.lost + 1 } else { 0 };
            if racer.lost > PATIENCE {
                let s = car.s;
                self.recover(course, i, s);
            }
        }
        self.places();
    }

    fn places(&mut self) {
        let ahead = |a: &Racer, b: &Racer| match (a.done, b.done) {
            (true, true) => (a.finish, a.place) < (b.finish, b.place),
            (a, b) if a != b => a,
            _ => a.car.s > b.car.s,
        };
        let count = usize::from(self.count);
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

    /// Cross traffic near the cars, for contacts: at most two junctions a car.
    fn blocks(&self, course: &Course, out: &mut [Block; CARS * 2 * wave::LANES]) -> usize {
        let mut count = 0;
        for i in 0..usize::from(self.count) {
            let first = course.after(self.racers[i].car.s - 15.0);
            for j in first..(first + 2).min(course.junctions.len()) {
                if course.junctions[j].s > self.racers[i].car.s + 40.0 {
                    break;
                }
                // Another car is there already.
                if self.racers[..i]
                    .iter()
                    .any(|o| (course.junctions[j].s - o.car.s - 12.5).abs() < 27.5)
                {
                    continue;
                }
                for lane in 0..wave::LANES {
                    if let Some(v) = wave::traffic(course, j, lane, self.race) {
                        out[count] = v.block;
                        count += 1;
                    }
                }
            }
        }
        count
    }
}

impl Game for World {
    const VERSION: u16 = 902;
    /// Rooms come later.
    const SEATS: usize = 1;
    const FILL: usize = 0;
    type Level = Course;
    type Bots = ();

    fn level() -> Course {
        Course::of(0)
    }
    fn new(seed: u32, _: u32) -> Self {
        Self {
            tick: 0,
            seed,
            phase: Phase::Countdown,
            race: 0,
            since: 0,
            count: 1,
            level: 0.5,
            autopilot: false,
            racers: [Racer::EMPTY; CARS],
            order: core::array::from_fn(|i| i as u8),
            held: 0,
        }
    }
    fn join(&mut self, course: &Course, _: usize) {
        self.count = CARS as u8;
        self.grid(course);
    }
    fn leave(&mut self, _: usize) {}
    fn seated(&self, seat: usize) -> bool {
        seat == 0
    }

    fn step(&mut self, course: &Course, turn: &Turn<'_, Self>) {
        self.tick = turn.tick;
        self.since += 1;
        let input = turn.inputs[0];
        let count = usize::from(self.count);
        if self.phase == Phase::Countdown && self.since >= COUNTDOWN {
            (self.phase, self.since) = (Phase::Race, 0);
        }
        let waiting = self.phase == Phase::Countdown;
        if !waiting {
            self.race += 1;
        }
        if !waiting && input.pressed(button::RESET) && self.held & button::RESET == 0 {
            let s = self.racers[0].car.s;
            self.recover(course, 0, s);
        }
        let mut controls = [Control::default(); CARS];
        for (i, c) in controls.iter_mut().enumerate().take(count) {
            *c = if i == 0 {
                self.hands(course, input)
            } else {
                self.mind(course, i)
            };
            let slow = i > 0 && self.race < 6 + (dice(self.seed, 200 + i as u32) * 22.0) as u32;
            if waiting || slow {
                *c = Control {
                    brake: 1.0,
                    throttle: c.throttle * f32::from(u8::from(waiting)),
                    ..Control::default()
                };
                self.racers[i].mind = Racer::EMPTY.mind;
            }
        }
        self.held = input.buttons;

        let mut cars: [Car; CARS] = core::array::from_fn(|i| self.racers[i].car);
        let standing = cars;
        drafts(&mut cars[..count]);
        let mut blocks = [Block::default(); CARS * 2 * wave::LANES];
        let crossing = self.blocks(course, &mut blocks);
        contact::step(
            &mut cars[..count],
            &mut controls[..count],
            |_| &STREET,
            &course.road,
            &Weather {
                wet: WET,
                thin: 1.0,
            },
            &blocks[..crossing],
        );
        for (i, car) in cars.into_iter().enumerate().take(count) {
            let own = &mut self.racers[i].car;
            *own = car;
            if waiting {
                (own.pos.x, own.pos.z) = (standing[i].pos.x, standing[i].pos.z);
                own.rot = standing[i].rot;
                (own.vel.x, own.vel.z, own.spin) = (0.0, 0.0, Vec3::ZERO);
                own.wheels.iter_mut().for_each(|w| w.spin = 0.0);
            }
        }
        if !waiting {
            self.rules(course);
        }
        if self.phase == Phase::Race && self.racers[0].done {
            (self.phase, self.since) = (Phase::Finished, 0);
        }
    }
    fn predict(&mut self, _: &Course, _: usize, _: Input, _: u32) {}

    /// Only to compare server and browser: the game is not played online yet.
    fn write(&self, _: Option<&Self>, w: &mut Writer<'_>) {
        w.u32(self.tick);
        w.u32(self.race);
        for r in &self.racers[..usize::from(self.count)] {
            w.vec3(r.car.pos);
            w.vec3(r.car.vel);
            w.f32(r.car.store);
            w.f32(r.finish);
            w.u32(u32::from(r.greens));
        }
    }
    fn read(_: Option<&Self>, _: &mut Reader<'_>) -> Option<Self> {
        None
    }
    fn pos(&self, _: usize) -> Vec3 {
        self.racers[0].car.pos
    }
    /// For tests; the page drives by `Autopilot`.
    fn drive(&self, _: &Course, (): &mut (), _: usize, _: u32) -> Input {
        Input {
            x: (self.tick / 200 % 3) as i8 * 20 - 20,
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
        if new.phase == Phase::Countdown && new.since / TICK_HZ > old.since / TICK_HZ {
            push(cue::COUNT, 0, 3.0 - (new.since / TICK_HZ) as f32);
        }
        match (old.phase, new.phase) {
            (Phase::Countdown, Phase::Race) => push(cue::GO, 0, 0.0),
            (Phase::Race, Phase::Finished) => {
                push(cue::FINISH, 0, f32::from(new.racers[0].place) + 1.0);
            }
            _ => {}
        }
        let (a, b) = (&old.racers[0], &new.racers[0]);
        if b.greens > a.greens {
            push(cue::GREEN, 0, f32::from(b.chain));
        } else if b.next > a.next && !b.done {
            push(cue::MISSED, 0, 0.0);
        }
        if a.car.gear != b.car.gear {
            push(cue::SHIFT, 0, f32::from(b.car.gear));
        }
        if a.car.pos.distance_squared(b.car.pos) > 25.0 && new.phase == old.phase {
            push(cue::RESET, 0, 0.0);
        }
        if a.fall > 1.0 && b.fall == 0.0 {
            push(cue::LANDED, 0, a.fall);
        }
        for i in 0..usize::from(new.count) {
            let hit = new.racers[i].car.hit;
            if hit > 1.0 && old.racers[i].car.hit < 0.5 * hit {
                push(cue::HIT, i, hit);
            }
        }
    }
}
