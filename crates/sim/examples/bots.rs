//! Plays matches between computer drivers and prints how they went.
//! `cargo run --release -p sim --example bots [skill 0..=2] [cars] [matches] [mode 0..=2]`

use sim::{
    MAX_CARS,
    bot::{Bots, Skill},
    input::Input,
    level::Level,
    mode::{Match, Mode, Phase},
    world::World,
};
use std::time::{Duration, Instant};

fn main() {
    let arg = |n: usize, or: u32| {
        std::env::args()
            .nth(n)
            .and_then(|a| a.parse().ok())
            .unwrap_or(or)
    };
    let skill = Skill::from_u8(arg(1, 1) as u8);
    let cars = (arg(2, 6) as usize).clamp(2, MAX_CARS);
    let mode = Mode::from_u8(arg(4, 0) as u8).unwrap_or_default();
    for seed in 0..arg(3, 8) {
        let mut world = World::new(Level::deck9());
        world.tick = seed * 7919;
        (0..cars).for_each(|s| world.spawn(s));
        let mut game = Match::new(mode);
        let mut bots = Bots::new(&world, skill);
        let (mut think, mut worst) = (Duration::ZERO, Duration::ZERO);
        let (mut ticks, mut still, mut speed, mut resets, mut decks) = (0, 0, 0.0, 0, [0; 4]);
        let mut catches = String::new();
        let mut marked = 0;
        while game.phase != Phase::Results {
            let mut inputs = [Input::default(); MAX_CARS];
            let start = Instant::now();
            for (slot, input) in inputs.iter_mut().enumerate().take(cars) {
                *input = bots.drive(&world, slot, game.goal(&world, slot));
            }
            let took = start.elapsed();
            think += took;
            worst = worst.max(took);
            let before = world.cars;
            world.step(&inputs);
            game.step(&world);
            if game.phase != Phase::Playing {
                continue;
            }
            ticks += 1;
            for (car, old) in world.cars.iter().zip(&before).take(cars) {
                still += u32::from(car.vel.length() < 0.8);
                resets += u32::from(
                    (car.pos - old.pos).length() > 1.0
                        || (car.still == 0 && old.still == 60 && car.vel.length() == 0.0),
                );
                speed += car.vel.length();
                decks[((car.pos.y / 3.4) as usize).min(3)] += 1;
            }
            if game.marked != marked {
                marked = game.marked;
                catches += &format!(" {}", ticks / 60);
            }
        }
        let n = (ticks * cars as u32) as f32;
        println!(
            "{seed}: {:3} s, changes at{catches}; out {}, scores {:?}; {:.1} m/s, still {:.1}%, resets {resets}, decks {:?}, think {:.1} us, worst {:.0}",
            ticks / 60,
            game.out.count_ones(),
            &game.scores[..cars],
            speed / n,
            100.0 * still as f32 / n,
            decks.map(|d| (100.0 * d as f32 / n) as u32),
            think.as_secs_f64() * 1e6 / f64::from(ticks),
            worst.as_secs_f64() * 1e6,
        );
    }
}
