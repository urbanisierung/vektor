//! The formula game: single-seaters on circuits with the shape of real ones. The car, the road and
//! the drivers are `crates/racing`; here are the rules of a race. Plan: docs/plan/formula/README.md.

pub mod clock;
pub mod command;
pub mod draw;
pub mod garage;
pub mod ground;
pub mod pit;
mod rules;
pub mod sky;
pub mod track;
pub mod tyres;

use clock::Clock;
use command::{Command, help, prop};
use garage::Garage;
use ground::Ground;
use netplay::glam::Vec3;
use netplay::{Cue, Cues, DT, Game, Input, MAX_SEATS, Reader, Turn, Who, Writer};
use racing::car::{Control, Help};
use racing::driver::{Mind, Rival, Skill, drive};
use racing::laps::{Progress, drafts};
use racing::{Car, FORMULA, Surface, Weather, contact};
use sky::{Plan, Sky};
use track::{FACTS, Track, Tracks};
use tyres::Compound;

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
    /// A piece of a front wing comes off.
    pub const BREAK: u32 = 9;
    /// The race is over for this car.
    pub const OUT: u32 = 10;
    pub const WARNING: u32 = 11;
    pub const PENALTY: u32 = 12;
    /// Into the pit lane, onto the box, off it again.
    pub const PIT: u32 = 13;
    pub const BOX: u32 = 14;
    pub const SERVED: u32 = 15;
    /// Of a marshal post.
    pub const YELLOW: u32 = 16;
    pub const GREEN: u32 = 17;
    pub const BLUE: u32 = 18;
    /// Within a second of the car ahead: more electric power on this lap.
    pub const BOOST: u32 = 19;
    /// The player wins or loses a place.
    pub const PLACE: u32 = 20;
    /// Nobody was faster on a lap of this race.
    pub const FASTEST: u32 = 21;
    /// It begins to rain.
    pub const RAIN: u32 = 22;
    /// A tyre loses its air; an arm is bent.
    pub const PUNCTURE: u32 = 23;
    pub const BENT: u32 = 24;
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
    /// Alone on the road for one lap that counts; the times of the others are known at its end.
    Qualify = 4,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Session {
    #[default]
    Race = 0,
    Qualify = 1,
    Trial = 2,
}

/// Where a car is on its way through the pits.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Pit {
    #[default]
    None = 0,
    /// Comes in at the end of this lap.
    Called = 1,
    /// In the lane, on the way to its box.
    In = 2,
    Standing = 3,
    /// Back onto the road.
    Out = 4,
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
    /// Of each tyre; `wear` is their mean.
    pub worn: [f32; 4],
    pub flat: [f32; 4],
    /// Bar; a puncture lets it out.
    pub air: [f32; 4],
    /// Degrees of the tread; `heat` is the core.
    pub skin: [f32; 4],
    /// Crumbs and dust that stick to it, 0..1.
    pub dirt: [f32; 4],
    /// kg.
    pub fuel: f32,
    /// What is left of the floor, and where a bent arm pulls, -1..1.
    pub under: f32,
    pub bent: f32,
    pub compound: Compound,
    /// The set for the next stop.
    pub next: Compound,
    /// Laps on this set.
    pub age: u8,
    /// Degrees of the tyres and of the brake discs, front and rear.
    pub heat: [f32; 4],
    pub discs: [f32; 2],
    pub pit: Pit,
    pub stops: u8,
    /// Seconds that it stands or stood at its box.
    pub stood: f32,
    /// Seconds to add at the finish or to wait at the next stop, and warnings for cutting.
    pub penalty: f32,
    pub warnings: u8,
    /// Blows so far; 1 ends the race.
    pub harm: f32,
    /// Ticks since it last touched something, and beyond the edge of the road without a break.
    pub calm: u16,
    pub beyond: u16,
    /// Ticks of a mistake that are left, and that it stands after its end.
    pub slip: u8,
    pub stands: u16,
    /// Its race is over; `gone`: not on the road at all.
    pub out: bool,
    pub gone: bool,
    /// J of extra energy left on this lap.
    pub boost: f32,
    /// Has to let a faster car by.
    pub blue: bool,
    /// Throttle and brake of the last tick.
    pub pedals: [f32; 2],
    /// Place in the race, 0 is first; after the finish it stays.
    pub place: u8,
    /// Has run all its laps, and how many these were.
    pub done: bool,
    pub run: i16,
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
            side: 0,
            firm: 0,
            guard: 0,
            yields: false,
            calm: false,
        },
        skill: Skill {
            pace: 0.99,
            nerve: 0.5,
        },
        wear: 0.0,
        worn: [0.0; 4],
        flat: [0.0; 4],
        air: [1.5; 4],
        skin: [pit::BLANKET; 4],
        dirt: [0.0; 4],
        fuel: 0.0,
        under: 1.0,
        bent: 0.0,
        compound: Compound::Medium,
        next: Compound::Medium,
        age: 0,
        heat: [pit::BLANKET; 4],
        discs: [350.0; 2],
        pit: Pit::None,
        stops: 0,
        stood: 0.0,
        penalty: 0.0,
        warnings: 0,
        harm: 0.0,
        calm: 999,
        beyond: 0,
        slip: 0,
        stands: 0,
        out: false,
        gone: false,
        boost: 0.0,
        blue: false,
        pedals: [0.0; 2],
        place: 0,
        done: false,
        run: 0,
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
    pub help: u16,
    pub autopilot: bool,
    pub session: Session,
    pub plan: Plan,
    pub sky: Sky,
    /// The lights wait.
    pub hold_on: bool,
    /// The player's front wing, -1 little .. 1 much.
    pub wing: f32,
    pub garage: Garage,
    /// How much damage the player's car takes, 0 kind .. 1 as the others.
    pub strict: f32,
    /// Rubber and crumbs.
    pub ground: Ground,
    /// Marshal posts, a bit each: yellow, twice yellow, green.
    pub yellow: u16,
    pub double: u16,
    pub green: u16,
    /// Yellow flags that a picture wants.
    pub shown: u16,
    /// Quarters of a second that each post still shows green.
    pub clear: [u8; draw::POSTS],
    /// Seconds of a usual lap, and what it wears off a medium set.
    pub lap_time: f32,
    pub wear_of_lap: f32,
    /// Best of the session: lap, sectors, and whose lap it is.
    pub fastest: f32,
    pub fastest_sectors: [f32; 3],
    pub fastest_car: u8,
    /// Strength of every driver: added to the pace, and the nerve. The player's is not used.
    pub drivers: [Skill; CARS],
    pub racers: [Racer; CARS],
    /// Cars by place.
    pub order: [u8; CARS],
    /// Cars as the last qualifying ended.
    pub qualified: [u8; CARS],
    /// What the player's hands did last tick, for the wheel in the cockpit and the display.
    pub hands: Control,
    /// The buttons of the last tick: gears change once per press.
    pub held: u16,
}

const NUMBERS: [u8; CARS] = {
    let mut all = [0; CARS];
    let mut i = 0;
    while i < CARS {
        all[i] = i as u8;
        i += 1;
    }
    all
};
/// A place on the grid that says: as qualified.
pub const QUALIFIED: u8 = 255;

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
        self.own = 0;
        // Car 0 is the player's; the others fill the places from the front.
        let mut order = NUMBERS;
        if place == QUALIFIED {
            // Fewer cars than then: the others move up.
            order = self.qualified;
            order.sort_by_key(|i| usize::from(*i) >= count);
        } else {
            order[..=usize::from(place).min(count - 1)].rotate_left(1);
        }
        self.begin(track, Session::Race);
        for (slot, i) in order.into_iter().enumerate().take(count) {
            let i = usize::from(i);
            let (first, side) = track.facts.pole;
            let side = if slot % 2 == 0 { side } else { -side };
            let s = track.road.length() - first - 8.0 * slot as f32;
            let mut car = Car::place(&FORMULA, &track.road, s, side * 2.9);
            self.prepare(track, i, &mut car);
            let compound = if i == 0 {
                self.racers[0].next
            } else {
                self.first_set(track, i)
            };
            self.racers[i] = Racer {
                car,
                progress: Progress::begin(&car, &track.road, 0.0),
                skill: self.skill(i, level),
                compound,
                next: compound,
                place: slot as u8,
                ..Racer::EMPTY
            };
            self.order[slot] = i as u8;
        }
        self.phase = Phase::Lights;
        (self.since, self.time) = (0, 0.0);
        self.hold = 40 + (dice(self.seed, 99) * 110.0) as u32;
    }

    /// Wings, springs, height and fuel, which nobody can change on the road.
    fn prepare(&self, track: &Track, i: usize, car: &mut Car) {
        let laps = match self.session {
            Session::Race => f32::from(self.laps) + 0.6,
            _ => 3.0,
        };
        let more = &mut car.more;
        more.setup.front = garage::front_brakes(0.0);
        more.fuel = 1.05 * laps * track.fuel_of_lap();
        if i == usize::from(self.own) {
            let g = &self.garage;
            more.fuel *= 1.0 + 0.1 * g.fuel;
            more.setup.wings = [self.wing, g.rear];
            (more.setup.height, more.setup.springs) = (g.height, g.springs);
        }
    }

    /// How the computer drives car `i`, at a level 0..1.
    fn skill(&self, i: usize, level: f32) -> Skill {
        let luck = dice(self.seed, i as u32) - 0.5;
        let own = self.drivers[i];
        // From somebody on their first day (a lap of about 88 s, as `drive.mjs beginner`) to somebody who leaves nothing on the road: 1.12 is the most that the car can do.
        let best = racing::maths::table(
            &[
                (0.0, 0.62),
                (0.25, 0.74),
                (0.5, 0.89),
                (0.75, 1.02),
                (1.0, 1.09),
            ],
            level,
        );
        Skill {
            pace: best + own.pace + 0.012 * luck,
            nerve: (own.nerve + 0.4 * level - 0.1 + 0.2 * luck).clamp(0.0, 1.0),
        }
    }

    /// Everything that is new in a new session.
    fn begin(&mut self, track: &Track, session: Session) {
        self.session = session;
        let laps = if session == Session::Race {
            f32::from(self.laps)
        } else {
            2.0
        };
        if self.sky.plan != Plan::Still {
            // The shower is for the race: a single lap on the wrong tyres could not be saved by a stop.
            let plan = match self.plan {
                Plan::Shower if session == Session::Qualify => Plan::Dry,
                plan => plan,
            };
            self.sky = Sky::new(plan, self.seed, laps * track.line.lap_time() * 1.08);
        }
        self.lap_time = track.line.lap_time() * 1.08;
        // A medium set is good for a bit more than half of a race, or for ten laps.
        self.wear_of_lap = 0.75 / (0.55 * f32::from(self.laps)).max(10.0);
        (self.yellow, self.double, self.green) = (0, 0, 0);
        self.clear = [0; draw::POSTS];
        (self.fastest, self.fastest_sectors) = (0.0, [0.0; 3]);
    }

    /// One lap that counts. The others drive theirs on paper.
    fn qualify(&mut self, track: &Track, level: f32) {
        self.trial(track);
        self.begin(track, Session::Qualify);
        self.phase = Phase::Qualify;
        let friction = self.friction();
        for i in 1..usize::from(self.count) {
            let skill = self.skill(i, level);
            let luck = 0.004 * dice(self.seed, 400 + i as u32);
            // What such a driver's qualifying lap is, and where bends are slow the best and the weakest gain more on the ideal
            // one;
            // measured, see the test `on_paper_a_driver_is_as_fast_as_on_the_road`.
            let share = racing::maths::table(
                &[
                    (0.58, 1.480),
                    (0.657, 1.372),
                    (0.807, 1.184),
                    (0.927, 1.120),
                    (1.031, 1.086),
                    (1.099, 1.077),
                    (1.127, 1.071),
                ],
                skill.pace,
            );
            let slow = (65.0 - track.road.length() / track.line.lap_time()) / 12.0;
            let gain = (0.045 * ((skill.pace - 0.85) / 0.25).clamp(0.0, 1.0))
                .max(0.035 * ((0.8 - skill.pace) / 0.14).clamp(0.0, 1.0));
            let share = share - slow.clamp(0.0, 1.0) * gain;
            let best = track.line.lap_time() * (share + luck)
                / racing::maths::sqrt(racing::maths::sqrt(friction));
            self.racers[i] = Racer {
                gone: true,
                clock: Clock {
                    last: best,
                    best,
                    ..Clock::default()
                },
                next: self.racers[i].next,
                ..Racer::EMPTY
            };
            self.racers[i].car.pos.y = -1000.0;
        }
        self.places(track);
    }

    /// Alone, rolling towards the start line.
    fn trial(&mut self, track: &Track) {
        (self.own, self.phase) = (0, Phase::Trial);
        self.begin(track, Session::Trial);
        (self.since, self.time) = (0, 0.0);
        let mut car = Car::place(&FORMULA, &track.road, track.road.length() - 160.0, 0.0);
        self.prepare(track, 0, &mut car);
        car.vel = car.forward() * 55.0;
        car.gear = 4;
        for w in &mut car.wheels {
            w.spin = 55.0 / FORMULA.wheel_radius;
        }
        car.more.crank = 55.0 / FORMULA.wheel_radius * FORMULA.gears[3];
        let next = self.racers[0].next;
        // As after a lap to warm them.
        let warm = [next.ideal() - 8.0; 4];
        self.racers[0] = Racer {
            car,
            heat: warm,
            skin: warm,
            compound: next,
            next,
            progress: Progress::begin(&car, &track.road, 0.0),
            ..Racer::EMPTY
        };
        // Everybody once, also after a race with its own order.
        self.order = NUMBERS;
    }

    pub fn command(&mut self, tracks: &Tracks, command: Command) {
        let track = &tracks[usize::from(self.track)];
        match command {
            Command::Help(bits) => {
                self.help = bits;
                self.racers[0].car.manual = bits & help::GEARS == 0;
            }
            Command::Wet(wet) => {
                self.sky = Sky::still(wet);
            }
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
            Command::Trial => {
                self.count = 1;
                self.trial(track);
            }
            Command::Qualify { rivals, level } => {
                self.count = 1 + rivals.min(CARS as u8 - 1);
                self.qualify(track, level);
            }
            Command::Sky(plan) => {
                self.plan = plan;
                self.sky = Sky::DRY;
            }
            Command::Setup { compound, wing } => {
                self.racers[usize::from(self.own)].next = compound;
                self.wing = wing;
            }
            Command::Box(compound) => {
                let me = &mut self.racers[usize::from(self.own)];
                me.pit = match (me.pit, compound) {
                    (Pit::None | Pit::Called, Some(_)) => Pit::Called,
                    (Pit::Called, None) => Pit::None,
                    (now, _) => now,
                };
                me.next = compound.unwrap_or(me.next);
            }
            Command::Driver { car, pace, nerve } => {
                if let Some(d) = self.drivers.get_mut(usize::from(car)) {
                    *d = Skill {
                        pace: 0.035 * pace,
                        nerve: 0.5 + 0.25 * nerve,
                    };
                }
            }
            Command::Brakes(v) => self.garage.brakes = v,
            Command::Differential { entry, exit } => {
                (self.garage.entry, self.garage.exit) = (entry, exit);
            }
            Command::Wings { front, rear } => (self.wing, self.garage.rear) = (front, rear),
            Command::Chassis { height, springs } => {
                (self.garage.height, self.garage.springs) = (height, springs);
            }
            Command::Fuel(v) => self.garage.fuel = v,
            Command::Strict(v) => self.strict = v,
            Command::Hold(on) => self.hold_on = on,
            Command::Settle => self.settle(track),
            Command::Prop { kind, value } => self.prop(kind, value),
            Command::Autopilot(on) => self.autopilot = on,
            Command::Recover => self.recover(track, usize::from(self.own)),
        }
    }

    /// The player is in and does not want to wait: the others finish at the pace they had.
    fn settle(&mut self, track: &Track) {
        if self.phase != Phase::Finished {
            return;
        }
        let whole = f32::from(self.laps) * track.road.length();
        for r in &mut self.racers[..usize::from(self.count)] {
            if r.done || r.out || r.gone {
                continue;
            }
            let run = r.progress.distance(&track.road, 0.0).max(100.0);
            r.clock.finish = self.time * (whole / run).max(1.0);
            (r.done, r.run) = (true, i16::from(self.laps));
        }
        self.places(track);
    }

    /// Something to look at, for pictures and tests.
    fn prop(&mut self, kind: u8, value: f32) {
        let own = usize::from(self.own);
        match kind {
            prop::WEAR => {
                for r in &mut self.racers {
                    (r.wear, r.worn) = (value, [value; 4]);
                }
            }
            prop::WING => self.racers[own].car.aero = value,
            prop::YELLOW => self.shown ^= 1 << (value as u16).min(15),
            prop::PENALTY => self.racers[own].penalty = value,
            prop::BLUE => self.racers[own].blue = value > 0.0,
            prop::OUT => self.racers[(value as usize).min(CARS - 1)].out = true,
            prop::FLAT => self.racers[own].flat = [value.clamp(0.0, 1.0); 4],
            prop::PUNCTURE => {
                let k = (value as usize).min(3);
                (self.racers[own].air[k], self.racers[own].car.wheels[k].air) = (0.0, 0.0);
            }
            prop::RUBBER => {
                let v = value.clamp(0.0, 1.0);
                self.ground = Ground {
                    rubber: [v; draw::CELLS],
                    crumbs: [0.6 * v; draw::CELLS],
                };
            }
            prop::UNDER => self.racers[own].under = value.clamp(0.0, 1.0),
            prop::BENT => self.racers[own].bent = value.clamp(-1.0, 1.0),
            _ => {}
        }
    }

    /// Onto the road where it left it, standing.
    pub(crate) fn recover(&mut self, track: &Track, i: usize) {
        let racer = &mut self.racers[i];
        let (left, right) = track.road.edges(usize::from(racer.car.seg), 0.5);
        let d = racer.car.d.clamp(1.5 - left.width, right.width - 1.5);
        let old = racer.car;
        let mut more = racer.car.more;
        (more.crank, more.clutch, more.turbo) = (0.0, 0.0, 0.0);
        racer.car = Car {
            more,
            store: old.store,
            aero: old.aero,
            power: old.power,
            manual: old.manual,
            help: old.help,
            ..Car::place(&FORMULA, &track.road, old.s, d)
        };
        for (w, old) in racer.car.wheels.iter_mut().zip(old.wheels) {
            (w.grip, w.air, w.flat) = (old.grip, old.air, old.flat);
        }
        racer.mind = Racer::EMPTY.mind;
    }

    fn weather(&self, track: &Track) -> Weather {
        Weather {
            wet: self.sky.mean(),
            thin: track.facts.air,
        }
    }
    /// Of the tyres on this road now, as a share of dry ones.
    fn friction(&self) -> f32 {
        Surface::Asphalt.feel(self.sky.mean()).0
    }

    /// What the computer would do in car `i`.
    fn mind(&mut self, track: &Track, i: usize, blind: bool) -> Control {
        let me = self.racers[i];
        // What the tyres hold here, wear, heat and water included.
        let hold = |w: &racing::car::Wheel| w.grip * (0.35 + 0.65 * w.air) * (1.0 - 0.03 * w.flat);
        let hold = me.car.wheels.iter().map(hold).sum::<f32>() / 4.0;
        // On a flat tyre nobody hurries.
        let limp = me.car.wheels.iter().any(|w| w.air < 0.5);
        let friction = self.friction() * hold * if limp { 0.75 } else { 1.0 };
        let others = if blind { 0 } else { usize::from(self.count) };
        let rivals = self.racers[..others]
            .iter()
            .enumerate()
            .filter(|(j, o)| *j != i && !o.gone)
            .map(|(_, o)| Rival {
                ahead: track.road.gap(me.car.s, o.car.s),
                d: o.car.d,
                speed: o.car.speed(),
            });
        // After the finish everybody rolls out.
        let limit = if me.done || limp { 45.0 } else { f32::MAX };
        let mut mind = me.mind;
        let post = 1 << track.post(me.car.s);
        mind.calm = (self.yellow | self.double) & post != 0;
        mind.yields = me.blue || me.done || limp;
        let mut skill = me.skill;
        if me.slip > 0 {
            skill.pace *= 1.09;
        } else if mind.calm {
            skill.pace *= if self.double & post != 0 { 0.85 } else { 0.94 };
        } else if me.blue {
            skill.pace *= 0.95;
        }
        let mut car = me.car;
        car.store = (car.store + me.boost).min(FORMULA.store);
        let c = drive(
            &car,
            &FORMULA,
            &track.road,
            &track.line,
            &skill,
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
        if self.racers[i].out {
            return self.park(track, i);
        }
        if self.in_pits(i) {
            return self.pit_drive(track, i);
        }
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
            rack: on(help::RACK),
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

    /// Lights that are on, 0..=5; 0 again once they are out.
    pub fn lights(&self) -> u32 {
        if self.phase != Phase::Lights || self.since < FIRST_LIGHT {
            0
        } else {
            (1 + (self.since - FIRST_LIGHT) / LIGHT).min(5)
        }
    }
}

impl Game for World {
    const VERSION: u16 = 801;
    /// Online play comes later: a grid of 20 needs a smaller state on the wire.
    const SEATS: usize = 1;
    const FILL: usize = 0;
    type Level = Tracks;
    type Bots = ();

    fn level() -> Tracks {
        Tracks::default()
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
            session: Session::Race,
            plan: Plan::Dry,
            sky: Sky::DRY,
            hold_on: false,
            wing: 0.0,
            garage: Garage::default(),
            strict: 0.0,
            ground: Ground::START,
            yellow: 0,
            double: 0,
            green: 0,
            shown: 0,
            clear: [0; draw::POSTS],
            lap_time: 70.0,
            wear_of_lap: 0.08,
            fastest: 0.0,
            fastest_sectors: [0.0; 3],
            fastest_car: 0,
            drivers: core::array::from_fn(|i| Skill {
                pace: 0.07 * (0.5 - (i.max(1) - 1) as f32 / 18.0),
                nerve: 0.35 + 0.3 * (i * 7 % CARS) as f32 / CARS as f32,
            }),
            racers: [Racer::EMPTY; CARS],
            order: NUMBERS,
            qualified: NUMBERS,
            hands: Control::default(),
            held: 0,
        }
    }
    fn join(&mut self, tracks: &Tracks, _: usize) {
        self.count = CARS as u8;
        self.grid(&tracks[usize::from(self.track)], 9, 0.6);
    }
    fn leave(&mut self, _: usize) {}
    fn seated(&self, seat: usize) -> bool {
        seat == 0
    }

    fn step(&mut self, tracks: &Tracks, turn: &Turn<'_, Self>) {
        let track = &tracks[usize::from(self.track)];
        self.tick = turn.tick;
        self.since += u32::from(!(self.hold_on && self.phase == Phase::Lights));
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
            if self.racers[i].gone {
                continue;
            }
            *c = if i == usize::from(self.own) {
                self.hands(track, input)
            } else if self.racers[i].out {
                self.park(track, i)
            } else if self.in_pits(i) {
                self.pit_drive(track, i)
            } else {
                self.mind(track, i, false)
            };
            if self.phase == Phase::Lights {
                // Held on the clutch: the engine howls, the car stands.
                c.brake = 1.0;
                (c.push, c.reverse, c.steer) = (false, false, 0.0);
                let mut mind = Racer::EMPTY.mind;
                let car = &self.racers[i].car;
                let (seg, t) = track.road.seek(car.s);
                // Off in its own lane.
                mind.beside = car.d - track.line.at(seg, t).0;
                self.racers[i].mind = mind;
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
        for (r, c) in self.racers.iter_mut().zip(&controls) {
            r.pedals = [c.throttle, c.brake];
        }

        // Only the cars that are on the road, one after the other.
        let mut who = [0; CARS];
        let mut active = 0;
        for i in 0..count {
            if !self.racers[i].gone && !self.in_pits(i) {
                who[active] = i;
                active += 1;
            }
        }
        // Those in the pits after them: they keep their distance by themselves and touch nobody.
        let racing = active;
        for i in 0..count {
            if !self.racers[i].gone && self.in_pits(i) {
                who[active] = i;
                active += 1;
            }
        }
        let who = &who[..active];
        who.iter().for_each(|i| self.outfit(track, *i));
        let mut cars = [Car::DEFAULT; CARS];
        let mut feet = [Control::default(); CARS];
        for (k, i) in who.iter().enumerate() {
            (cars[k], feet[k]) = (self.racers[*i].car, controls[*i]);
        }
        let standing = cars.map(|c| (c.pos, c.rot));
        drafts(&mut cars[..active]);
        let weather = self.weather(track);
        let mut go = |from: usize, to: usize| {
            contact::step(
                &mut cars[from..to],
                &mut feet[from..to],
                |_| &FORMULA,
                &track.road,
                &weather,
                &track.pit_wall,
            );
        };
        go(0, racing);
        (racing..active).for_each(|k| go(k, k + 1));
        for (k, i) in who.iter().enumerate() {
            let own = &mut self.racers[*i].car;
            *own = cars[k];
            if self.phase == Phase::Lights {
                (own.pos.x, own.pos.z) = (standing[k].0.x, standing[k].0.z);
                own.rot = standing[k].1;
                (own.vel.x, own.vel.z, own.spin) = (0.0, 0.0, Vec3::ZERO);
                own.wheels.iter_mut().for_each(|w| w.spin = 0.0);
            }
        }
        self.rules(track, start);
        let me = &self.racers[usize::from(self.own)];
        if matches!(self.phase, Phase::Race | Phase::Qualify) && (me.done || me.out) {
            (self.phase, self.since) = (Phase::Finished, 0);
        }
    }
    fn predict(&mut self, _: &Tracks, _: usize, _: Input, _: u32) {}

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
    fn drive(&self, _: &Tracks, (): &mut (), _: usize, _: u32) -> Input {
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
                pos: if matches!(kind, cue::HIT | cue::BREAK) {
                    car.hit_at
                } else {
                    car.pos
                },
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
            (Phase::Race | Phase::Qualify, Phase::Finished) => {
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
        if b.warnings > a.warnings {
            push(cue::WARNING, own, f32::from(b.warnings));
        }
        if b.penalty > a.penalty {
            push(cue::PENALTY, own, b.penalty - a.penalty);
        }
        if b.blue && !a.blue {
            push(cue::BLUE, own, 0.0);
        }
        if b.boost > 0.0 && a.boost == 0.0 {
            push(cue::BOOST, own, 0.0);
        }
        if a.place != b.place && new.phase == Phase::Race {
            push(cue::PLACE, own, f32::from(b.place));
        }
        if new.fastest < old.fastest || new.fastest > 0.0 && old.fastest == 0.0 {
            push(cue::FASTEST, usize::from(new.fastest_car), new.fastest);
        }
        if new.sky.rain(new.time) > 0.05 && old.sky.rain(old.time) <= 0.05 {
            push(cue::RAIN, own, 0.0);
        }
        for post in 0..draw::POSTS {
            let on = |flags: u16| flags >> post & 1 != 0;
            if on(new.yellow | new.double) && !on(old.yellow | old.double) {
                push(cue::YELLOW, own, post as f32);
            }
            if on(new.green) && !on(old.green) {
                push(cue::GREEN, own, post as f32);
            }
        }
        for i in 0..usize::from(new.count) {
            let (a, b) = (&old.racers[i], &new.racers[i]);
            if b.car.hit > 1.0 && a.car.hit < 0.5 * b.car.hit {
                push(cue::HIT, i, b.car.hit);
            }
            if b.car.aero < 0.86 && a.car.aero >= 0.86 {
                push(cue::BREAK, i, 0.0);
            }
            if b.air.iter().zip(a.air).any(|(b, a)| *b < 0.3 && a >= 0.3) {
                push(cue::PUNCTURE, i, 0.0);
            }
            if b.bent != 0.0 && a.bent == 0.0 {
                push(cue::BENT, i, b.bent);
            }
            if b.out && !a.out {
                push(cue::OUT, i, 0.0);
            }
            if a.pit != b.pit {
                match b.pit {
                    Pit::In => push(cue::PIT, i, 0.0),
                    Pit::Standing => push(cue::BOX, i, 0.0),
                    Pit::Out => push(cue::SERVED, i, b.stood),
                    _ => {}
                }
            }
        }
    }
}

const _: () = assert!(World::SEATS <= MAX_SEATS);

#[cfg(test)]
mod facts;
#[cfg(test)]
mod tests;
#[cfg(test)]
mod weekend;
