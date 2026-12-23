//! Hudson: a light aircraft over the real New York. One player, no server.
//! Plan and rules: docs/plan/hudson/README.md.

pub mod city;
pub mod draw;
pub mod maths;
pub mod plane;

use city::City;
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

/// Kinds of `Cue`.
pub mod cue {
    pub const ENDED: u32 = 1;
    pub const BACK: u32 = 2;
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct World {
    pub tick: u32,
    pub start: u32,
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

    fn fly(&mut self, city: &City, input: Input) {
        if self.ended != 0 {
            self.since += 1;
            if self.since >= REST {
                self.ended = 0;
                self.since = 0;
                self.flaps = 0.0;
                self.plane = Self::put(self.start);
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
    const VERSION: u16 = 501;
    const SEATS: usize = 1;
    const FILL: usize = 0;
    type Level = City;
    type Bots = ();

    fn level() -> City {
        City::new()
    }
    fn new(_seed: u32, options: u32) -> Self {
        let start = options % STARTS.len() as u32;
        Self {
            tick: 0,
            start,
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
        let known = world.start < STARTS.len() as u32 && world.ended <= 1 + Touch::Building as u8;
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
