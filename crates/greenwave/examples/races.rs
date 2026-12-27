//! Races of computers alone: `cargo run --release -p greenwave --example races [races] [level] [city, a number of `FILES`]`.

use greenwave::command::Command;
use greenwave::course::Course;
use greenwave::{CARS, World};
use netplay::{Game, Input, MAX_SEATS, Turn};

fn main() {
    let args: Vec<f32> = std::env::args()
        .skip(1)
        .map(|a| a.parse().expect("a number"))
        .collect();
    let (races, level) = (
        args.first().map_or(3, |r| *r as u32),
        args.get(1).copied().unwrap_or(0.5),
    );
    let course = Course::of(args.get(2).map_or(0, |c| *c as usize));
    println!(
        "{:.0} m, {} junctions, ideal {:.0} s",
        course.road.length(),
        course.junctions.len(),
        course.line.time[course.road.nodes.len() - 1]
    );
    for seed in 0..races {
        let mut w = World::new(seed, 0);
        w.command(&course, Command::Race { rivals: 5, level });
        w.command(&course, Command::Autopilot(true));
        let (mut hits, mut hard, mut resets, mut passes) = (0, 0, 0, 0);
        let clock = std::time::Instant::now();
        let mut tick = 0;
        while w.racers.iter().any(|r| !r.done) && tick < 60 * 400 {
            tick += 1;
            let before = w;
            let inputs = [Input::default(); MAX_SEATS];
            w.step(&course, &Turn::new(tick, &inputs));
            for i in 0..CARS {
                let (a, b) = (&before.racers[i], &w.racers[i]);
                hits += u32::from(b.car.hit > 1.0 && a.car.hit <= 1.0);
                hard += u32::from(b.car.hit > 6.0 && a.car.hit <= 6.0);
                if a.car.pos.distance(b.car.pos) > 5.0 {
                    resets += 1;
                    println!("  car {i} put back at {:.0} m", b.car.s);
                }
                passes += u32::from(a.place > b.place);
            }
        }
        let us = clock.elapsed().as_secs_f64() * 1e6 / f64::from(tick);
        println!(
            "race {seed}: {us:.0} us a tick, {hits} touches, {hard} hard, {resets} put back, {passes} passes"
        );
        for i in w.order {
            let r = &w.racers[usize::from(i)];
            println!(
                "  car {i}: {:.1} s, {} of {} green, at {:.0} m",
                r.finish,
                r.greens,
                course.junctions.len(),
                r.car.s
            );
        }
    }
}
