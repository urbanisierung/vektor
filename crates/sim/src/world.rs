//! The world: cars, level, contact events. One `step` is one 60 Hz tick.

use crate::{
    MAX_CARS,
    car::{Car, RIDE_HEIGHT},
    contact::Tally,
    input::{BTN_BOOST, BTN_HANDBRAKE, BTN_RESET, Input},
    level::Level,
    vehicle,
};
use glam::Vec3;

pub const MAX_EVENTS: usize = 32;

/// The discriminants are ABI (`EventKind` in packages/sim-wasm).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u32)]
pub enum EventKind {
    /// Car against level.
    #[default]
    Scrape = 0,
    /// Car against car.
    Crash = 1,
    /// Hard suspension landing.
    Land = 2,
}

/// Something worth sparks or a sound. Cosmetic: never feeds back into the sim, never sent.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Event {
    pub kind: EventKind,
    pub car: u32,
    pub pos: Vec3,
    pub normal: Vec3,
    /// Impulse / mass, m/s.
    pub strength: f32,
}

#[derive(Clone, Debug)]
pub struct World {
    pub level: Level,
    pub cars: [Car; MAX_CARS],
    pub tick: u32,
    events: [Event; MAX_EVENTS],
    event_len: usize,
}

impl World {
    pub fn new(level: Level) -> Self {
        Self {
            level,
            cars: [Car::default(); MAX_CARS],
            tick: 0,
            events: [Event::default(); MAX_EVENTS],
            event_len: 0,
        }
    }

    /// On the slot's start position, or the nearest free spot if a car stands there.
    pub fn spawn(&mut self, slot: usize) {
        let (pos, yaw) = self.level.spawn(slot);
        let mut car = Car::at(pos, yaw);
        self.cars[slot] = Car::default();
        if let Some(free) = self
            .level
            .free_spot(pos + Vec3::Y * RIDE_HEIGHT, yaw, &self.cars)
        {
            car.pos = free;
        }
        self.cars[slot] = car;
    }

    /// Safety net: a car that stopped being a number or fell out of the world starts over.
    fn recover(&mut self) {
        for slot in 0..MAX_CARS {
            let c = self.cars[slot];
            let finite = c.pos.is_finite()
                && c.rot.is_finite()
                && c.vel.is_finite()
                && c.ang_vel.is_finite();
            if c.active && (!finite || c.pos.y < -1.0) {
                self.spawn(slot);
            }
        }
    }

    pub fn despawn(&mut self, slot: usize) {
        self.cars[slot] = Car::default();
    }

    /// Advances one tick. Clears the previous tick's events.
    pub fn step(&mut self, inputs: &[Input; MAX_CARS]) {
        self.event_len = 0;
        self.tick = self.tick.wrapping_add(1);
        self.recover();
        let mut controls = [vehicle::Controls::default(); MAX_CARS];
        for (slot, (input, ctl)) in inputs.iter().zip(&mut controls).enumerate() {
            if self.cars[slot].active {
                let mut others = self.cars;
                others[slot].active = false;
                *ctl = vehicle::begin(&mut self.cars[slot], *input, &self.level, &others);
            }
        }
        let mut tally = Tally::new();
        vehicle::substeps(&mut self.cars, &mut controls, &self.level, &mut tally);
        for (slot, ctl) in controls.iter().enumerate() {
            if !self.cars[slot].active {
                continue;
            }
            if let Some(land) = vehicle::end(&mut self.cars[slot], ctl) {
                self.emit(Event {
                    kind: EventKind::Land,
                    car: slot as u32,
                    pos: land.pos,
                    normal: land.normal,
                    strength: land.speed,
                });
            }
        }
        // After the landings, so a pile-up cannot crowd those out.
        for event in tally.events() {
            self.emit(event);
        }
        self.recover();
    }

    pub fn events(&self) -> &[Event] {
        &self.events[..self.event_len]
    }

    /// Drops the event when the tick already holds MAX_EVENTS.
    pub fn emit(&mut self, event: Event) {
        if let Some(slot) = self.events.get_mut(self.event_len) {
            *slot = event;
            self.event_len += 1;
        }
    }
}

/// Scripted pseudo-random inputs for all cars: an integer LCG, each input held 20..60 ticks.
pub(crate) struct Script {
    seed: u32,
    inputs: [Input; MAX_CARS],
    left: [u32; MAX_CARS],
}

impl Script {
    pub(crate) fn new(seed: u32) -> Self {
        Self {
            seed,
            inputs: [Input::default(); MAX_CARS],
            left: [0; MAX_CARS],
        }
    }

    fn rand(&mut self, n: u32) -> u32 {
        self.seed = self
            .seed
            .wrapping_mul(1_664_525)
            .wrapping_add(1_013_904_223);
        (self.seed >> 8) % n
    }

    pub(crate) fn next(&mut self) -> [Input; MAX_CARS] {
        for slot in 0..MAX_CARS {
            if self.left[slot] == 0 {
                self.left[slot] = 20 + self.rand(41);
                let mut buttons = 0;
                for (button, one_in) in [(BTN_HANDBRAKE, 6), (BTN_BOOST, 4), (BTN_RESET, 8)] {
                    if self.rand(one_in) == 0 {
                        buttons |= button;
                    }
                }
                let throttle_heavy = self.rand(4) > 0;
                self.inputs[slot] = Input {
                    steer: (self.rand(255) as i32 - 127) as i8,
                    throttle: if throttle_heavy { 255 } else { 0 },
                    brake: if throttle_heavy || self.rand(2) == 0 {
                        0
                    } else {
                        255
                    },
                    buttons,
                };
            }
            self.left[slot] -= 1;
        }
        self.inputs
    }
}

/// FNV-1a over the snapshot bits of all cars after `ticks` of a scripted eight-car game. The
/// client computes it in Wasm to check it is bit-equal to the server.
pub fn soak_hash(ticks: u32) -> u32 {
    let mut world = World::new(Level::deck9());
    (0..MAX_CARS).for_each(|slot| world.spawn(slot));
    let mut script = Script::new(9);
    for _ in 0..ticks {
        world.step(&script.next());
    }
    let mut hash = 0x811c_9dc5_u32;
    let mut eat = |v: u32| {
        for byte in v.to_le_bytes() {
            hash = (hash ^ u32::from(byte)).wrapping_mul(0x0100_0193);
        }
    };
    for c in &world.cars {
        c.pos
            .to_array()
            .map(f32::to_bits)
            .into_iter()
            .for_each(&mut eat);
        c.rot
            .to_array()
            .map(f32::to_bits)
            .into_iter()
            .for_each(&mut eat);
        c.vel
            .to_array()
            .map(f32::to_bits)
            .into_iter()
            .for_each(&mut eat);
        c.ang_vel
            .to_array()
            .map(f32::to_bits)
            .into_iter()
            .for_each(&mut eat);
        [c.steer, c.rpm, c.boost]
            .map(f32::to_bits)
            .into_iter()
            .for_each(&mut eat);
        eat(c.gear as u32);
        eat(u32::from(c.still));
        for w in &c.wheels {
            eat(w.length.to_bits());
            eat(w.spin_vel.to_bits());
        }
    }
    hash
}

#[cfg(test)]
mod tests {
    use super::*;

    fn drive(ticks: u32) -> World {
        let mut w = World::new(Level::deck9());
        let mut inputs = [Input::default(); MAX_CARS];
        for (slot, input) in inputs.iter_mut().enumerate() {
            w.spawn(slot);
            input.throttle = 200;
            input.steer = (slot as i8 - 4) * 20;
        }
        for _ in 0..ticks {
            w.step(&inputs);
        }
        w
    }

    #[test]
    fn same_inputs_give_the_same_bits() {
        assert_eq!(drive(600).cars, drive(600).cars);
    }

    /// Changes with any tuning or physics change; ws/net checks the same number in Wasm.
    #[test]
    fn soak_hash_is_pinned() {
        assert_eq!(soak_hash(3600), 1_612_846_321);
    }

    #[test]
    fn cars_stay_finite_and_inside() {
        for car in drive(3600).cars {
            assert!(car.pos.is_finite() && car.rot.is_finite());
            assert!(car.pos.x.abs() < crate::level::HALF_X);
            assert!(car.pos.z.abs() < crate::level::HALF_Z);
        }
    }
}
