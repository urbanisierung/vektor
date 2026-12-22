//! Client side of the netcode: owns the predicted world. Foundation stub: offline only.
//! Owner: ws/net adds the input ring, rewind and replay on snapshots, interpolation of the other
//! cars and error smoothing, all behind these methods.

use crate::{
    MAX_CARS,
    car::Car,
    input::Input,
    level::Level,
    mode::Match,
    world::{Event, World},
};

#[derive(Clone, Debug)]
pub struct Client {
    pub world: World,
    pub game: Match,
    /// Our car.
    pub slot: usize,
    pub online: bool,
    prev: [Car; MAX_CARS],
}

impl Client {
    /// Starts offline with one car in slot 0.
    pub fn new() -> Self {
        let mut world = World::new(Level::deck9());
        world.spawn(0);
        Self {
            prev: world.cars,
            world,
            game: Match::default(),
            slot: 0,
            online: false,
        }
    }

    /// One predicted tick.
    pub fn step(&mut self, input: Input) {
        self.prev = self.world.cars;
        let mut inputs = [Input::default(); MAX_CARS];
        inputs[self.slot] = input;
        self.world.step(&inputs);
    }

    /// New contact events of the last `step`. Replayed ticks must not add any.
    pub fn events(&self) -> &[Event] {
        self.world.events()
    }

    /// The car to draw, `alpha` (0..=1) of the way from the previous tick to the current one.
    pub fn view(&self, slot: usize, alpha: f32) -> Car {
        let (a, b) = (&self.prev[slot], &self.world.cars[slot]);
        if !a.active || !b.active {
            return *b;
        }
        let mut car = *b;
        car.pos = a.pos.lerp(b.pos, alpha);
        car.rot = a.rot.slerp(b.rot, alpha);
        car.steer = a.steer + (b.steer - a.steer) * alpha;
        for (w, p) in car.wheels.iter_mut().zip(&a.wheels) {
            w.length = p.length + (w.length - p.length) * alpha;
            w.spin -= w.spin_vel * crate::DT * (1.0 - alpha);
        }
        car
    }

    pub fn receive(&mut self, _packet: &[u8]) {}

    /// Writes the next packet to send into `buf`; 0 when there is none. Call until 0.
    pub fn transmit(&mut self, _buf: &mut [u8]) -> usize {
        0
    }
}

impl Default for Client {
    fn default() -> Self {
        Self::new()
    }
}
