//! Hudson: three small aircraft over the real New York, and over Karlsruhe. One player, no server.
//! Plan and rules: docs/plan/hudson/README.md.

pub mod air;
pub mod assist;
pub mod body;
pub mod boxes;
pub mod city;
pub mod command;
pub mod draw;
pub mod floats;
pub mod maths;
pub mod pilot;
pub mod place;
pub mod surface;
pub mod tasks;
pub mod traffic;
pub mod wasp;
pub mod wing;

use assist::Ahead;
use body::{Body, Feel, Stick, Touch};
use city::City;
use command::{Command, Weather};
use netplay::glam::Vec3;
use netplay::{Cue, Cues, DT, Game, Input, MAX_SEATS, Reader, Turn, Who, Writer};
use place::STARTS;
use tasks::{Landing, Run, State};
use traffic::Dodge;

/// Bits of `Input::buttons`.
pub mod button {
    pub const BRAKES: u16 = 1;
    /// Extends them while held; `FLAPS_UP` takes them in.
    pub const FLAPS_DOWN: u16 = 2;
    pub const FLAPS_UP: u16 = 4;
}

/// Ticks that the picture rests after a flight has ended, before the aircraft is put back.
const REST: u32 = 80;
/// Share of `World::spun` from which the engine pulls.
pub const RUNS: f32 = 0.9;
/// Ticks between two places that are remembered, and how many are.
const REMEMBER: u32 = 60;
const PLACES: usize = 8;

/// Metres from the middle to where a map inland ends for the player.
const EDGE: f32 = 20_200.0;

/// Most others in the air at a time.
pub const TRAFFIC: usize = 24;

/// Kinds of `Cue`. What `strength` means stands in packages/hudson-wasm.
pub mod cue {
    pub const ENDED: u32 = 1;
    pub const BACK: u32 = 2;
    /// Wheels, floats or skids meet the ground or the water.
    pub const TOUCHDOWN: u32 = 3;
    pub const SPLASH: u32 = 4;
    pub const SCRAPE: u32 = 5;
    pub const STEP: u32 = 6;
    pub const TASK_DONE: u32 = 7;
    pub const TASK_FAILED: u32 = 8;
    pub const LANDED: u32 = 9;
    /// At the edge of a map inland: turned round.
    pub const EDGE: u32 = 10;
}

/// Machines, `World::aircraft`.
pub const KITE: u8 = 0;
pub const HERON: u8 = 1;
pub const WASP: u8 = 2;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct World {
    pub tick: u32,
    pub start: u32,
    /// Counts how often the aircraft was put somewhere else.
    pub places: u32,
    /// `KITE`, `HERON` or `WASP`.
    pub aircraft: u8,
    /// The controls are the rudders; else they are wishes.
    pub real: bool,
    pub weather: Weather,
    pub plane: Body,
    pub flaps: f32,
    /// Where the rudders stood.
    pub stick: Stick,
    pub ahead: Ahead,
    /// Where it was in the last seconds, the newest first: place and heading as `Body::flying` takes it.
    pub past: [(Vec3, f32); PLACES],
    pub others: Dodge,
    pub run: Run,
    pub landing: Landing,
    pub autopilot: bool,
    /// Turned round in the last tick.
    pub edge: bool,
    /// The engine is switched on; `spun`: share of its way to turning by itself.
    pub engine: bool,
    pub spun: f32,
    /// The page has taken a picture since the last tick.
    pub picture: bool,
    /// 0 flying, else 1 + `Touch`.
    pub ended: u8,
    /// Ticks since it ended.
    pub since: u32,
}

impl World {
    fn cruise(aircraft: u8) -> f32 {
        if aircraft == WASP { 35.0 } else { 55.0 }
    }
    fn put(start: u32, aircraft: u8) -> Body {
        let (_, pos, heading) = STARTS[start as usize % STARTS.len()];
        Body::flying(pos, -heading.to_radians(), Self::cruise(aircraft))
    }
    /// Flies on from another place; the picture cuts.
    fn place(&mut self, city: &City, body: Body, heading: f32) {
        self.plane = body;
        self.plane.wind = air::wind(&self.weather, city, body.pos, self.tick as f32 * DT);
        // Its speed is that through the air.
        self.plane.vel += self.plane.wind;
        self.past = [(body.pos, heading); PLACES];
        (self.ended, self.since, self.flaps) = (0, 0, 0.0);
        (self.landing, self.picture) = (Landing::default(), false);
        (self.engine, self.spun) = (true, 1.0);
        self.places += 1;
    }

    /// At rest on what carries it at a place; heading clockwise from north.
    pub fn stand(&mut self, city: &City, x: f32, z: f32, heading: f32, engine: bool) {
        let ground = city.ground(x, z);
        let under = city.floor(Vec3::new(x, ground + 2.0, z), 0.0).0;
        // The legs give a little, and the floats sink in.
        let pos = Vec3::new(x, under + 1.29, z);
        self.run = Run::default();
        self.autopilot = false;
        self.place(city, Body::flying(pos, -heading, 0.0), -heading);
        let body = &mut self.plane;
        body.vel = Vec3::ZERO;
        (body.power, body.inflow, body.collective) = (0.0, 0.0, 0.0);
        (self.engine, self.spun) = (engine, f32::from(u8::from(engine)));
    }

    /// Back in the air some seconds before the end, level, and away from what was hit.
    fn back(&mut self, city: &City) {
        let hit = self.plane.pos;
        let (mut pos, _) = self.past[PLACES - 3];
        pos.y = pos.y.max(city.ground(pos.x, pos.z) + 90.0);
        // Out of whatever stands there.
        for _ in 0..40 {
            if city.hit(pos, 15.0).is_none() && city.roof(pos.x, pos.z).is_none_or(|t| t < pos.y) {
                break;
            }
            pos.y += 15.0;
        }
        let mut best = (f32::MIN, 0.0);
        for i in 0..16 {
            let heading = i as f32 * core::f32::consts::TAU / 16.0;
            let way = netplay::glam::Quat::from_rotation_y(heading) * Vec3::NEG_Z;
            let from = (pos - hit).normalize_or_zero();
            let score = city.ray(pos, way, 1200.0) + 300.0 * way.dot(from);
            if score > best.0 {
                best = (score, heading);
            }
        }
        self.place(
            city,
            Body::flying(pos, best.1, Self::cruise(self.aircraft)),
            best.1,
        );
    }

    /// What menus, weather and saves do to the flight.
    pub fn command(&mut self, city: &City, command: Command) {
        match command {
            Command::Wind(wind, gusts, thermals) => {
                self.weather = Weather {
                    wind,
                    gusts,
                    thermals,
                    ..self.weather
                };
            }
            Command::Hour(hour) => self.weather.hour = hour,
            Command::Real(real) => self.real = real,
            Command::Put(pos, heading) => {
                // No short cuts against the clock.
                if self.run.task().is_some_and(|t| t.kind == tasks::Kind::Run) {
                    self.run = Run::default();
                }
                let speed = Self::cruise(self.aircraft);
                self.place(city, Body::flying(pos, -heading, speed), -heading);
            }
            Command::Machine(aircraft) if aircraft != self.aircraft => {
                self.aircraft = aircraft;
                if self
                    .run
                    .task()
                    .is_some_and(|t| t.machines & 1 << aircraft == 0)
                {
                    self.run = Run::default();
                }
                if self.ended != 0 {
                    self.back(city);
                    return;
                }
                let (.., heading) = self.plane.attitude();
                let mut pos = self.plane.pos;
                pos.y = pos.y.max(city.floor(pos, 5.0).0 + 40.0);
                let body = Body::flying(pos, -heading, Self::cruise(aircraft));
                self.place(city, body, -heading);
            }
            Command::Machine(_) => {}
            Command::Task(None) => self.run = Run::default(),
            Command::Task(Some(index)) => {
                let can = |t: &&tasks::Task| t.machines & 1 << self.aircraft != 0;
                if let Some(task) = tasks::find(city.place, index as usize).filter(can) {
                    let (pos, heading) = (task.from.0, -task.from.1.to_radians());
                    let speed = Self::cruise(self.aircraft);
                    self.place(city, Body::flying(pos, heading, speed), heading);
                    self.run = Run::begin(index);
                    self.autopilot = task.kind == tasks::Kind::Tour;
                }
            }
            Command::Autopilot(on) => self.autopilot = on,
            Command::Stand(x, z, heading, engine) => self.stand(city, x, z, heading, engine),
            Command::Engine(on) => {
                if self.aircraft != WASP || self.plane.feel.carried {
                    self.engine = on;
                }
            }
            Command::Flaps(share) => self.flaps = share,
            Command::Settle(speed) => {
                let body = &mut self.plane;
                body.vel = body.rot * Vec3::NEG_Z * speed + body.wind;
                body.flaps = self.flaps;
            }
            Command::Picture => self.picture = true,
            Command::Clouds(base, top, cover) => {
                self.weather = Weather {
                    base,
                    top,
                    cover,
                    ..self.weather
                };
            }
        }
    }

    fn fly(&mut self, city: &City, input: Input) {
        if self.ended != 0 {
            self.since += 1;
            if self.since >= REST {
                self.back(city);
            }
            return;
        }
        let change =
            i8::from(input.pressed(button::FLAPS_DOWN)) - i8::from(input.pressed(button::FLAPS_UP));
        self.flaps = (self.flaps + f32::from(change) * 0.01).clamp(0.0, 1.0);
        // It takes some two seconds to start or to run down.
        self.spun += (f32::from(u8::from(self.engine)) - self.spun) * 0.02;
        let runs = self.engine && self.spun > RUNS;
        let mut wish = Self::stick(input, self.flaps);
        if wish.roll.abs().max(wish.pitch.abs()) > 0.25 {
            self.autopilot = false;
        }
        if self.autopilot {
            let running = self.run.state == State::Running;
            let of = |step: Option<&'static tasks::Step>| step.filter(|_| running);
            wish = pilot::fly(
                city,
                &self.plane,
                self.aircraft,
                of(self.run.target()),
                of(self.run.next()),
            );
            self.flaps = wish.flaps;
        }
        if !runs {
            wish.throttle = 0.0;
        }
        let old = self.plane.pos;
        let seconds = self.tick as f32 * DT;
        let body = &mut self.plane;
        let air = air::air(&self.weather, city, body.pos, seconds);
        // Slowly enough that the edge of a lee is no blow.
        body.wind += (air.wind - body.wind) * 0.04;
        // An eddy lifts one wing more than the other.
        if !body.feel.carried {
            let gives = if self.aircraft == WASP { 0.5 } else { 1.6 };
            body.spin.z += air.chop * air.twist * gives * DT;
        }
        let (stick, easing) = if self.real && !self.autopilot {
            // What is held for long is trimmed away.
            if self.aircraft != WASP && !body.feel.carried && body.feel.stall < 0.75 {
                body.trim = (body.trim + wish.pitch * 0.3 * DT).clamp(-0.5, 0.5);
            }
            (wish, false)
        } else {
            assist::easy(city, body, self.aircraft, wish)
        };
        // A rotor at rest lifts nothing.
        let stick = if self.aircraft == WASP && !runs {
            Stick {
                throttle: 0.0,
                ..stick
            }
        } else {
            stick
        };
        self.stick = stick;
        let touch = body.step(city, self.aircraft, stick, seconds);
        if !body.feel.carried {
            body.feel.shake = body.feel.shake.max((air.chop * 0.45).min(0.4));
        }
        self.ahead = Ahead {
            seconds: assist::ahead(city, body),
            easing,
        };
        // Inland the map ends in the middle of the land: turned round there, with a cut.
        let off = |v: f32| if v.abs() > EDGE { v.signum() } else { 0.0 };
        let (x, z) = (off(self.plane.pos.x), off(self.plane.pos.z));
        self.edge = city.place.inland() && (x != 0.0 || z != 0.0) && touch.is_none();
        if self.edge {
            let pos = self.plane.pos - Vec3::new(x, 0.0, z) * 300.0;
            let heading = maths::atan2(x, z);
            self.place(
                city,
                Body::flying(pos, heading, Self::cruise(self.aircraft)),
                heading,
            );
            return;
        }
        let body = &mut self.plane;
        if self.tick.is_multiple_of(REMEMBER) {
            let (.., heading) = body.attitude();
            self.past.copy_within(..PLACES - 1, 1);
            self.past[0] = (body.pos, -heading);
        }
        let target = self.run.target();
        self.landing.step(city, body, self.aircraft, target);
        let picture = core::mem::take(&mut self.picture);
        let hour = self.weather.hour;
        self.run
            .step(old, body, &self.landing, picture, touch.is_some(), hour);
        if let Some(touch) = touch {
            self.ended = 1 + touch as u8;
            self.since = 0;
        }
    }

    /// What the pilot holds, as `toControls` in packages/hudson-wasm sends it.
    pub fn stick(input: Input, flaps: f32) -> Stick {
        Stick {
            roll: f32::from(input.x) / 127.0,
            // Forward on the stick lowers the nose.
            pitch: -f32::from(input.y) / 127.0,
            // A quarter turn is all the way, to the left as every yaw.
            rudder: (-f32::from(input.yaw as i16) / 16384.0).clamp(-1.0, 1.0),
            throttle: (f32::from(input.pitch) / 32767.0).clamp(0.0, 1.0),
            flaps,
            brakes: input.pressed(button::BRAKES),
        }
    }
}

impl Game for World {
    const VERSION: u16 = 504;
    const SEATS: usize = 1;
    const FILL: usize = 0;
    type Level = City;
    type Bots = ();

    fn level() -> City {
        City::new()
    }
    fn new(_seed: u32, options: u32) -> Self {
        // Bits: 8 start, 2 aircraft, 1 real; `options` in packages/hudson-wasm.
        let start = (options & 255) % STARTS.len() as u32;
        let aircraft = ((options >> 8 & 3) as u8).min(WASP);
        let plane = Self::put(start, aircraft);
        Self {
            tick: 0,
            start,
            places: 0,
            aircraft,
            real: options >> 10 & 1 != 0,
            weather: Weather {
                hour: 17.0,
                ..Weather::default()
            },
            plane,
            stick: Stick::default(),
            ahead: Ahead::default(),
            past: [(plane.pos, -STARTS[start as usize].2.to_radians()); PLACES],
            others: Dodge::new(STARTS[start as usize].0),
            run: Run::default(),
            landing: Landing::default(),
            autopilot: false,
            edge: false,
            engine: true,
            spun: 1.0,
            picture: false,
            flaps: 0.0,
            ended: 0,
            since: 0,
        }
    }
    fn join(&mut self, _: &City, _: usize) {}
    fn leave(&mut self, _: usize) {}
    fn seated(&self, seat: usize) -> bool {
        seat == 0
    }
    fn step(&mut self, city: &City, turn: &Turn<'_, Self>) {
        self.tick = turn.tick;
        self.fly(city, turn.inputs[0]);
        self.others.step(self.tick as f32 * DT, self.plane.pos);
    }
    fn predict(&mut self, _: &City, _: usize, _: Input, _: u32) {}

    fn write(&self, _: Option<&Self>, w: &mut Writer<'_>) {
        w.u32(self.tick);
        w.u32(self.start);
        w.u32(self.places);
        w.u8(self.aircraft);
        w.u8(u8::from(self.real));
        w.vec3(self.weather.wind);
        w.f32(self.weather.gusts);
        w.f32(self.weather.thermals);
        w.f32(self.weather.hour);
        w.f32(self.weather.base);
        w.f32(self.weather.top);
        w.f32(self.weather.cover);
        let Body {
            pos,
            rot,
            vel,
            spin,
            power,
            flaps,
            wind,
            trim,
            level,
            inflow,
            disc,
            collective,
            feel: _,
        } = self.plane;
        w.vec3(pos);
        w.quat(rot);
        w.vec3(vel);
        w.vec3(spin);
        w.vec3(wind);
        for v in [
            power, flaps, trim, level, inflow, disc[0], disc[1], collective,
        ] {
            w.f32(v);
        }
        for (pos, heading) in self.past {
            w.vec3(pos);
            w.f32(heading);
        }
        self.others.write(w);
        w.f32(self.flaps);
        w.u8(self.ended);
        w.u32(self.since);
        w.u8(u8::from(self.engine));
        w.f32(self.spun);
    }
    /// Not sent: `Feel`, the rudders and `Ahead`, which the next tick makes anew, and tasks, as nobody plays online.
    fn read(_: Option<&Self>, r: &mut Reader<'_>) -> Option<Self> {
        let (tick, start) = (r.u32()?, r.u32()?);
        let world = Self {
            tick,
            start,
            places: r.u32()?,
            aircraft: r.u8()?,
            real: r.u8()? != 0,
            weather: Weather {
                wind: r.vec3()?,
                gusts: r.f32()?,
                thermals: r.f32()?,
                hour: r.f32()?,
                base: r.f32()?,
                top: r.f32()?,
                cover: r.f32()?,
            },
            plane: Body {
                pos: r.vec3()?,
                rot: r.quat()?,
                vel: r.vec3()?,
                spin: r.vec3()?,
                wind: r.vec3()?,
                power: r.f32()?,
                flaps: r.f32()?,
                trim: r.f32()?,
                level: r.f32()?,
                inflow: r.f32()?,
                disc: [r.f32()?, r.f32()?],
                collective: r.f32()?,
                feel: Feel::default(),
            },
            stick: Stick::default(),
            ahead: Ahead::default(),
            past: {
                let mut past = [(Vec3::ZERO, 0.0); PLACES];
                for place in &mut past {
                    *place = (r.vec3()?, r.f32()?);
                }
                past
            },
            others: Dodge::read(STARTS.get(start as usize)?.0, r)?,
            run: Run::default(),
            landing: Landing::default(),
            autopilot: false,
            edge: false,
            picture: false,
            flaps: r.f32()?,
            ended: r.u8()?,
            since: r.u32()?,
            engine: r.u8()? != 0,
            spun: r.f32()?,
        };
        let known = world.start < STARTS.len() as u32
            && world.aircraft <= WASP
            && world.ended <= 1 + Touch::Building as u8;
        known.then_some(world)
    }

    fn pos(&self, _: usize) -> Vec3 {
        self.plane.pos
    }
    /// Holds the height and turns gently.
    fn drive(&self, _: &City, (): &mut (), _: usize, _: u32) -> Input {
        let wanted = if self.tick % 1800 < 900 { 0.3 } else { -0.3 };
        let climb = ((500.0 - self.plane.pos.y) * 0.01).clamp(-0.5, 0.5);
        let mut input = Input {
            x: (wanted * 127.0) as i8,
            y: (-climb * 127.0) as i8,
            pitch: 22_000,
            ..Input::default()
        };
        if self.tick % 3000 > 2500 {
            input.buttons = button::FLAPS_DOWN;
        }
        input
    }
    fn cues(old: &Self, new: &Self, _: Who, out: &mut Cues) {
        let mut push = |kind, strength| {
            out.push(Cue {
                kind,
                seat: 0,
                pos: new.plane.pos,
                dir: new.plane.vel,
                strength,
            });
        };
        match (old.ended, new.ended) {
            (0, 1..) => push(cue::ENDED, f32::from(new.ended)),
            (1.., 0) => push(cue::BACK, 0.0),
            _ => {}
        }
        let (a, b) = (&old.run, &new.run);
        if b.step > a.step && a.state == State::Running {
            push(cue::STEP, f32::from(a.step));
        }
        match (a.state, b.state) {
            (State::Running, State::Done) => push(cue::TASK_DONE, f32::from(b.medal)),
            (State::Running, State::Failed) => push(cue::TASK_FAILED, 0.0),
            _ => {}
        }
        if new.edge {
            push(cue::EDGE, 0.0);
        }
        // While it rests after the end nothing changes, and nothing sounds.
        if old.ended != 0 {
            return;
        }
        if new.landing.done {
            push(cue::LANDED, new.landing.mean());
        }
        let feel = &new.plane.feel;
        if feel.touchdown > 0.2 {
            let kind = if feel.on_water {
                cue::SPLASH
            } else {
                cue::TOUCHDOWN
            };
            push(kind, feel.touchdown);
        }
        if feel.scrape && !old.plane.feel.scrape {
            push(cue::SCRAPE, new.plane.vel.length());
        }
    }
    fn bot_name(_: usize) -> &'static str {
        "Autopilot"
    }
}

const _: () = assert!(World::SEATS <= MAX_SEATS);

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_autopilot_keeps_flying_and_the_state_survives_the_wire() {
        let city = City::new();
        for aircraft in [KITE, HERON, WASP] {
            let mut world = World::new(1, u32::from(aircraft) << 8);
            for tick in 1..3600 {
                let mut inputs = [Input::default(); MAX_SEATS];
                inputs[0] = world.drive(&city, &mut (), 0, 1);
                world.step(&city, &Turn::new(tick, &inputs));
                assert_eq!(world.ended, 0, "tick {tick}: {:?}", world.plane);
            }
            let mut bytes = [0; 1024];
            let mut w = Writer::new(&mut bytes);
            world.write(None, &mut w);
            let n = w.finish().unwrap();
            // Not sent: how the last tick felt.
            world.plane.feel = Feel::default();
            world.stick = Stick::default();
            world.ahead = Ahead::default();
            world.landing = Landing::default();
            assert_eq!(World::read(None, &mut Reader(&bytes[..n])), Some(world));
        }
        assert!(size_of::<World>() < 1024, "{}", size_of::<World>());
    }

    #[test]
    fn options_and_commands_arrive() {
        let city = City::new();
        let mut world = World::new(1, 1 | 2 << 8 | 1 << 10);
        assert_eq!((world.start, world.aircraft, world.real), (1, WASP, true));
        let mut tell =
            |kind, v| world.command(&city, Command::from_raw(kind, v).expect("a command"));
        tell(0, [3.0, 4.0, 0.5, 2.0]);
        tell(2, [0.0; 4]);
        tell(5, [1.0, 0.0, 0.0, 0.0]);
        tell(3, [100.0, 200.0, 300.0, 0.0]);
        tell(20, [900.0, 1500.0, 7.0, 0.0]);
        let Weather {
            base, top, cover, ..
        } = world.weather;
        assert_eq!((base, top, cover), (900.0, 1500.0, 1.0));
        assert_eq!(world.weather.wind, Vec3::new(3.0, 0.0, 4.0));
        assert_eq!((world.weather.gusts, world.weather.thermals), (0.5, 1.0));
        assert_eq!((world.real, world.aircraft), (false, HERON));
        assert_eq!(world.plane.pos, Vec3::new(100.0, 200.0, 300.0));
        // Travelling by the map ends a run against the clock.
        world.command(&city, Command::Task(Some(0)));
        assert_eq!(world.run.state, State::Running);
        world.command(&city, Command::Put(Vec3::Y * 200.0, 0.0));
        assert_eq!(world.run.state, State::None);
        assert_eq!(Command::from_raw(0, [f32::NAN; 4]), None);
        assert_eq!(Command::from_raw(99, [0.0; 4]), None);
    }

    #[test]
    fn it_stands_with_a_cold_engine_starts_and_takes_off() {
        // Without a city all is water; the Heron swims there.
        let city = City::new();
        let mut world = World::new(1, u32::from(HERON) << 8);
        world.command(&city, Command::Stand(300.0, -200.0, 1.0, false));
        let mut tick = 0;
        let mut fly = |world: &mut World, seconds: u32, throttle: i16, y: i8| {
            for _ in 0..seconds * 60 {
                tick += 1;
                let mut inputs = [Input::default(); MAX_SEATS];
                inputs[0] = Input {
                    pitch: throttle,
                    y,
                    ..Input::default()
                };
                world.step(&city, &Turn::new(tick, &inputs));
            }
        };
        fly(&mut world, 5, 32_767, 0);
        assert!(world.plane.feel.carried && world.ended == 0);
        assert!(world.plane.vel.length() < 1.0, "{}", world.plane.vel);
        assert_eq!(world.plane.power, 0.0);
        let (.., heading) = world.plane.attitude();
        assert!((heading - 1.0).abs() < 0.1, "{heading}");
        world.command(&city, Command::Engine(true));
        world.command(&city, Command::Flaps(0.3));
        fly(&mut world, 45, 32_767, -60);
        assert!(world.spun > RUNS && world.ended == 0);
        assert!(world.plane.pos.y > 10.0, "{}", world.plane.pos);
        // In the air the Wasp's engine cannot be switched off.
        world.command(&city, Command::Machine(WASP));
        world.command(&city, Command::Engine(false));
        assert!(world.engine);
    }

    #[test]
    fn after_an_end_it_flies_on_from_shortly_before() {
        let city = City::new();
        let mut world = World::new(1, 1);
        let dive = Input {
            y: 127,
            ..Input::default()
        };
        world.real = true;
        let mut tick = 0;
        let mut step = |world: &mut World, input| {
            tick += 1;
            let mut inputs = [Input::default(); MAX_SEATS];
            inputs[0] = input;
            world.step(&city, &Turn::new(tick, &inputs));
        };
        for _ in 0..3600 {
            step(&mut world, dive);
            if world.ended != 0 {
                break;
            }
        }
        assert_eq!(world.ended, 1 + Touch::Water as u8);
        let end = world.plane.pos;
        // While it rests nothing sounds, and another machine begins in the air.
        let mut cues = Cues::default();
        World::cues(&world, &world, Who::All, &mut cues);
        assert!(cues.as_slice().is_empty());
        let mut other = world;
        other.command(&city, Command::Machine(WASP));
        assert!(other.ended == 0 && other.plane.pos.y > 80.0);
        world.real = false;
        for _ in 0..REST + 300 {
            step(&mut world, Input::default());
        }
        assert_eq!(world.ended, 0);
        assert!(world.plane.pos.y > 80.0, "{}", world.plane.pos);
        assert!(world.plane.pos.distance(end) < 1500.0);
    }
}
