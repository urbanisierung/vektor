//! Cost of `World::step` with a full grid. `cargo run --release -p sim --example bench`

use sim::{MAX_CARS, input::Input, level::Level, world::World};
use std::{hint::black_box, time::Instant};

fn main() {
    let mut world = World::new(Level::deck9());
    let mut inputs = [Input::default(); MAX_CARS];
    for (slot, input) in inputs.iter_mut().enumerate() {
        world.spawn(slot);
        input.throttle = 200;
        input.steer = (slot as i8 - 4) * 20;
    }
    let warm_up = 600;
    let ticks = 60_000;
    for _ in 0..warm_up {
        world.step(black_box(&inputs));
    }
    let start = Instant::now();
    for _ in 0..ticks {
        world.step(black_box(&inputs));
    }
    let us = start.elapsed().as_secs_f64() * 1e6 / f64::from(ticks);
    black_box(&world.cars);
    println!("World::step, {MAX_CARS} cars: {us:.2} us");
}
