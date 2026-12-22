//! The world: cars, level, contact events. One `step` is one 60 Hz tick.

use crate::{MAX_CARS, car::Car, input::Input, level::Level, vehicle};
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

    pub fn spawn(&mut self, slot: usize) {
        let (pos, yaw) = self.level.spawn(slot);
        self.cars[slot] = Car::at(pos, yaw);
    }

    pub fn despawn(&mut self, slot: usize) {
        self.cars[slot] = Car::default();
    }

    /// Advances one tick. Clears the previous tick's events.
    pub fn step(&mut self, inputs: &[Input; MAX_CARS]) {
        self.event_len = 0;
        self.tick = self.tick.wrapping_add(1);
        let mut controls = [vehicle::Controls::default(); MAX_CARS];
        for ((car, input), ctl) in self.cars.iter_mut().zip(inputs).zip(&mut controls) {
            if car.active {
                *ctl = vehicle::begin(car, *input, &self.level);
            }
        }
        for _ in 0..vehicle::SUBSTEPS {
            for (car, ctl) in self.cars.iter_mut().zip(&mut controls) {
                if car.active {
                    vehicle::substep(car, ctl, &self.level);
                }
            }
            for car in self.cars.iter_mut().filter(|c| c.active) {
                vehicle::integrate(car, &self.level);
            }
        }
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

    #[test]
    fn cars_stay_finite_and_inside() {
        for car in drive(3600).cars {
            assert!(car.pos.is_finite() && car.rot.is_finite());
            assert!(car.pos.x.abs() < crate::level::HALF_X);
            assert!(car.pos.z.abs() < crate::level::HALF_Z);
        }
    }
}
