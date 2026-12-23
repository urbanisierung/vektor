//! Hudson: three small aircraft over the real New York. One player, no server.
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
/// Ticks between two places that are remembered, and how many are.
const REMEMBER: u32 = 60;
const PLACES: usize = 8;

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
    /// 0 flying, else 1 + `Touch`.
    pub ended: u8,
    /// Ticks since it ended.
    pub since: u32,
}

/// Where flights begin: place, heading in degrees clockwise from north, speed.
const STARTS: [(Vec3, f32, f32); 3] = [
    // Over the Upper Bay, the Statue of Liberty ahead on the left, Lower Manhattan behind it.
    (Vec3::new(-6000.0, 320.0, 8800.0), 12.0, 55.0),
    // Down the Hudson, abeam the George Washington Bridge.
    (Vec3::new(400.0, 400.0, -13_500.0), 208.0, 55.0),
    // Over the East River, towards the Brooklyn Bridge.
    (Vec3::new(-1500.0, 300.0, 6500.0), 335.0, 55.0),
];

impl World {
    fn cruise(aircraft: u8) -> f32 {
        if aircraft == WASP { 35.0 } else { 55.0 }
    }
    fn put(start: u32, aircraft: u8) -> Body {
        let (pos, heading, _) = STARTS[start as usize % STARTS.len()];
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
        self.places += 1;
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
                let speed = Self::cruise(self.aircraft);
                self.place(city, Body::flying(pos, -heading, speed), -heading);
            }
            Command::Machine(aircraft) => {
                if aircraft != self.aircraft {
                    let (.., heading) = self.plane.attitude();
                    let mut pos = self.plane.pos;
                    pos.y = pos.y.max(city.floor(pos, 5.0).0 + 40.0);
                    self.aircraft = aircraft;
                    self.place(
                        city,
                        Body::flying(pos, -heading, Self::cruise(aircraft)),
                        -heading,
                    );
                }
            }
            // With milestone F4.
            Command::Task(_) | Command::Autopilot(_) | Command::Picture => {}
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
        let wish = Self::stick(input, self.flaps);
        let seconds = self.tick as f32 * DT;
        let body = &mut self.plane;
        let wind = air::wind(&self.weather, city, body.pos, seconds);
        // Slowly enough that the edge of a lee is no blow.
        body.wind += (wind - body.wind) * 0.04;
        let (stick, easing) = if self.real {
            // What is held for long is trimmed away.
            if self.aircraft != WASP && !body.feel.carried && body.feel.stall < 0.75 {
                body.trim = (body.trim + wish.pitch * 0.3 * DT).clamp(-0.5, 0.5);
            }
            (wish, false)
        } else {
            assist::easy(city, body, self.aircraft, wish)
        };
        self.stick = stick;
        let touch = body.step(city, self.aircraft, stick, seconds);
        self.ahead = Ahead {
            seconds: assist::ahead(city, body),
            easing,
        };
        if self.tick.is_multiple_of(REMEMBER) {
            let (.., heading) = body.attitude();
            self.past.copy_within(..PLACES - 1, 1);
            self.past[0] = (body.pos, -heading);
        }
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
    const VERSION: u16 = 502;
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
            past: [(plane.pos, -STARTS[start as usize].1.to_radians()); PLACES],
            others: Dodge::default(),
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
    }
    /// `Feel`, the rudders and `Ahead` are not sent: the next tick makes them anew.
    fn read(_: Option<&Self>, r: &mut Reader<'_>) -> Option<Self> {
        let world = Self {
            tick: r.u32()?,
            start: r.u32()?,
            places: r.u32()?,
            aircraft: r.u8()?,
            real: r.u8()? != 0,
            weather: Weather {
                wind: r.vec3()?,
                gusts: r.f32()?,
                thermals: r.f32()?,
                hour: r.f32()?,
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
            others: Dodge::read(r)?,
            flaps: r.f32()?,
            ended: r.u8()?,
            since: r.u32()?,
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
        assert_eq!(world.weather.wind, Vec3::new(3.0, 0.0, 4.0));
        assert_eq!((world.weather.gusts, world.weather.thermals), (0.5, 1.0));
        assert_eq!((world.real, world.aircraft), (false, HERON));
        assert_eq!(world.plane.pos, Vec3::new(100.0, 200.0, 300.0));
        assert_eq!(Command::from_raw(0, [f32::NAN; 4]), None);
        assert_eq!(Command::from_raw(99, [0.0; 4]), None);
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
        world.real = false;
        for _ in 0..REST + 300 {
            step(&mut world, Input::default());
        }
        assert_eq!(world.ended, 0);
        assert!(world.plane.pos.y > 80.0, "{}", world.plane.pos);
        assert!(world.plane.pos.distance(end) < 1500.0);
    }
}
