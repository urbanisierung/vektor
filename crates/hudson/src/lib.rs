//! Hudson: a light aircraft over the real New York. One player, no server.
//! Plan and rules: docs/plan/hudson/README.md.

pub mod boxes;
pub mod city;
pub mod command;
pub mod draw;
pub mod maths;
pub mod plane;
pub mod tasks;
pub mod traffic;

use city::City;
use command::{Command, Weather};
use netplay::glam::Vec3;
use netplay::{Cue, Cues, Game, Input, MAX_SEATS, Reader, Turn, Who, Writer};
use plane::{Plane, Stick, Touch};

/// Bits of `Input::buttons`.
pub mod button {
    pub const BRAKES: u16 = 1;
    /// Extends them while held; `FLAPS_UP` takes them in.
    pub const FLAPS_DOWN: u16 = 2;
    pub const FLAPS_UP: u16 = 4;
}

/// Seconds that the picture rests after a flight has ended, before the aircraft is put back.
const REST: u32 = 150;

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
    pub plane: Plane,
    pub flaps: f32,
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
    fn put(start: u32) -> Plane {
        let (pos, heading, speed) = STARTS[start as usize % STARTS.len()];
        Plane::flying(pos, -heading.to_radians(), speed)
    }

    /// What menus, weather and saves do to the flight.
    pub fn command(&mut self, _: &City, command: Command) {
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
                self.plane = Plane::flying(pos, -heading, 55.0);
                (self.ended, self.since, self.flaps) = (0, 0, 0.0);
                self.places += 1;
            }
            Command::Machine(aircraft) => self.aircraft = aircraft,
            // With milestone F4.
            Command::Task(_) | Command::Autopilot(_) | Command::Picture => {}
        }
    }

    fn fly(&mut self, city: &City, input: Input) {
        if self.ended != 0 {
            self.since += 1;
            if self.since >= REST {
                self.ended = 0;
                self.since = 0;
                self.flaps = 0.0;
                self.plane = Self::put(self.start);
                self.places += 1;
            }
            return;
        }
        let change =
            i8::from(input.pressed(button::FLAPS_DOWN)) - i8::from(input.pressed(button::FLAPS_UP));
        self.flaps = (self.flaps + f32::from(change) * 0.01).clamp(0.0, 1.0);
        let stick = Self::stick(input, self.flaps);
        if let Some(touch) = self.plane.step(city, stick) {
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
        Self {
            tick: 0,
            start,
            places: 0,
            aircraft: ((options >> 8 & 3) as u8).min(WASP),
            real: options >> 10 & 1 != 0,
            weather: Weather {
                hour: 17.0,
                ..Weather::default()
            },
            plane: Self::put(start),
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
        w.vec3(self.plane.pos);
        w.quat(self.plane.rot);
        w.vec3(self.plane.vel);
        w.vec3(self.plane.spin);
        w.f32(self.plane.power);
        w.f32(self.plane.flaps);
        w.f32(self.flaps);
        w.u8(self.ended);
        w.u32(self.since);
    }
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
            plane: Plane {
                pos: r.vec3()?,
                rot: r.quat()?,
                vel: r.vec3()?,
                spin: r.vec3()?,
                power: r.f32()?,
                flaps: r.f32()?,
            },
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
    /// Holds the wings level and the height, and turns gently.
    fn drive(&self, _: &City, (): &mut (), _: usize, _: u32) -> Input {
        let (_, bank, _) = self.plane.attitude();
        let wanted = if self.tick % 1800 < 900 { 0.3 } else { -0.3 };
        let roll = (wanted - bank) * 1.2 + self.plane.spin.z * 0.4;
        let climb = (500.0 - self.plane.pos.y) * 0.01 - self.plane.vel.y * 0.05;
        let mut input = Input {
            x: (roll.clamp(-1.0, 1.0) * 127.0) as i8,
            y: (-(climb.clamp(-0.4, 0.4)) * 127.0) as i8,
            pitch: 22_000,
            ..Input::default()
        };
        if self.tick % 3000 > 2500 {
            input.buttons = button::FLAPS_DOWN;
        }
        input
    }
    fn bot_name(_: usize) -> &'static str {
        "Autopilot"
    }
    fn cues(old: &Self, new: &Self, _: Who, out: &mut Cues) {
        let kind = match (old.ended, new.ended) {
            (0, 1..) => cue::ENDED,
            (1.., 0) => cue::BACK,
            _ => return,
        };
        out.push(Cue {
            kind,
            seat: 0,
            pos: new.plane.pos,
            dir: new.plane.vel,
            strength: f32::from(new.ended),
        });
    }
}

const _: () = assert!(World::SEATS <= MAX_SEATS);

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_autopilot_keeps_flying_and_the_state_survives_the_wire() {
        let city = City::new();
        let mut world = World::new(1, 0);
        for tick in 1..3600 {
            let mut inputs = [Input::default(); MAX_SEATS];
            inputs[0] = world.drive(&city, &mut (), 0, 1);
            world.step(&city, &Turn::new(tick, &inputs));
            assert_eq!(world.ended, 0, "tick {tick}: {:?}", world.plane);
        }
        let mut bytes = [0; 256];
        let mut w = Writer::new(&mut bytes);
        world.write(None, &mut w);
        let n = w.finish().unwrap();
        assert_eq!(World::read(None, &mut Reader(&bytes[..n])), Some(world));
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
        tell(3, [100.0, 200.0, 300.0, 0.0]);
        tell(5, [1.0, 0.0, 0.0, 0.0]);
        assert_eq!(world.weather.wind, Vec3::new(3.0, 0.0, 4.0));
        assert_eq!((world.weather.gusts, world.weather.thermals), (0.5, 1.0));
        assert_eq!((world.real, world.aircraft), (false, HERON));
        assert_eq!(world.plane.pos, Vec3::new(100.0, 200.0, 300.0));
        assert_eq!(Command::from_raw(0, [f32::NAN; 4]), None);
        assert_eq!(Command::from_raw(99, [0.0; 4]), None);
    }

    #[test]
    fn after_a_crash_the_flight_begins_again() {
        let city = City::new();
        let mut world = World::new(1, 1);
        world.plane.pos.y = 0.2;
        let inputs = [Input::default(); MAX_SEATS];
        world.step(&city, &Turn::new(1, &inputs));
        assert_eq!(world.ended, 1 + Touch::Water as u8);
        for tick in 0..REST {
            world.step(&city, &Turn::new(2 + tick, &inputs));
        }
        assert_eq!((world.ended, world.plane), (0, World::put(1)));
    }
}
