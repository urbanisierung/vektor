//! Whole races.

use greenwave::command::Command;
use greenwave::course::{CITIES, Course};
use greenwave::{CARS, CHARGE, Phase, World, button};
use netplay::{Game, Input, MAX_SEATS, Turn};

fn race(course: &Course, seed: u32, level: f32) -> World {
    let mut w = World::new(seed, 0);
    w.command(course, Command::Race { rivals: 5, level });
    w
}
fn step(w: &mut World, course: &Course, input: Input) {
    let mut inputs = [Input::default(); MAX_SEATS];
    inputs[0] = input;
    let tick = w.tick + 1;
    w.step(course, &Turn::new(tick, &inputs));
}

#[test]
fn six_computers_finish_and_none_stands_for_long() {
    for city in 0..CITIES {
        finish(city);
    }
}
fn finish(city: usize) {
    let course = Course::of(city);
    for (seed, level) in [(1, 0.0), (2, 0.5), (3, 1.0)] {
        let mut w = race(&course, seed, level);
        w.command(&course, Command::Autopilot(true));
        let mut still = [0; CARS];
        while w.racers.iter().any(|r| !r.done) {
            assert!(w.tick < 60 * 290, "city {city}: race {seed} takes too long");
            step(&mut w, &course, Input::default());
            for (n, r) in still.iter_mut().zip(&w.racers) {
                *n = if w.race > 120 && !r.done && r.car.speed() < 1.0 {
                    *n + 1
                } else {
                    0
                };
                assert!(
                    *n < 60 * 5,
                    "city {city}, race {seed}: stands at {:.0} m",
                    r.car.s
                );
            }
        }
        let mut order = w.order;
        order.sort_unstable();
        assert_eq!(order, [0, 1, 2, 3, 4, 5]);
        // The fair ones ride the wave; easy ones fall behind it, fast ones run ahead of it.
        let least = if city == 0 || level == 0.5 { 10 } else { 0 };
        assert!(
            w.racers.iter().all(|r| r.greens >= least),
            "city {city}, race {seed}"
        );
    }
}

#[test]
fn the_level_tells_in_the_times() {
    let course = Course::of(0);
    let best = |level| {
        let mut w = race(&course, 5, level);
        w.command(&course, Command::Autopilot(true));
        while w.racers[1..].iter().all(|r| !r.done) {
            step(&mut w, &course, Input::default());
        }
        let time = w.race as f32 / 60.0;
        (time, w.racers[0].car.s)
    };
    let (easy, fair, fast) = (best(0.0), best(0.5), best(1.0));
    assert!(
        easy.0 > fair.0 + 6.0 && fair.0 > fast.0 + 4.0,
        "{easy:?} {fair:?} {fast:?}"
    );
}

#[test]
fn the_same_hands_give_the_same_race() {
    let course = Course::of(0);
    let play = || {
        let mut w = race(&course, 7, 0.6);
        for i in 0..60 * 40 {
            let input = Input {
                x: ((i / 50) % 3) as i8 * 30 - 30,
                y: 110,
                buttons: if i % 400 > 330 { button::BOOST } else { 0 },
                ..Input::default()
            };
            step(&mut w, &course, input);
        }
        w
    };
    assert_eq!(play(), play());
}

#[test]
fn nobody_moves_before_the_start_and_the_lights_wait() {
    let course = Course::of(0);
    let mut w = race(&course, 1, 0.5);
    let grid = w.racers.map(|r| r.car.pos);
    while w.phase == Phase::Countdown {
        step(
            &mut w,
            &course,
            Input {
                y: 127,
                ..Input::default()
            },
        );
        assert!(w.race <= 1);
    }
    for (r, p) in w.racers.iter().zip(grid) {
        assert!(r.car.pos.distance(p) < 0.4);
    }
}

#[test]
fn green_charges_and_red_breaks_the_chain() {
    let course = Course::of(0);
    let j = course.junctions[10];
    let cross = |late: u32| {
        let mut w = race(&course, 1, 0.5);
        w.command(
            &course,
            Command::Race {
                rivals: 0,
                level: 0.0,
            },
        );
        w.race = j.late + late;
        w.command(
            &course,
            Command::Put {
                s: j.s - 20.0,
                speed: 40.0,
            },
        );
        (w.racers[0].car.store, w.racers[0].chain) = (0.0, 3);
        for _ in 0..40 {
            step(
                &mut w,
                &course,
                Input {
                    y: 60,
                    ..Input::default()
                },
            );
        }
        (w.racers[0].car.store, w.racers[0].chain, w.racers[0].greens)
    };
    assert_eq!(cross(60), (CHARGE, 4, 1));
    assert_eq!(cross(60 * 15), (0.0, 0, 0));
}

#[test]
fn whoever_drives_back_or_lies_on_the_roof_is_put_back() {
    let course = Course::of(0);
    let mut w = race(&course, 1, 0.5);
    w.command(
        &course,
        Command::Race {
            rivals: 0,
            level: 0.0,
        },
    );
    w.command(
        &course,
        Command::Put {
            s: 3000.0,
            speed: 0.0,
        },
    );
    let car = &mut w.racers[0].car;
    car.rot *= netplay::glam::Quat::from_rotation_z(core::f32::consts::PI);
    car.pos.y += 1.0;
    for _ in 0..60 * 5 {
        step(&mut w, &course, Input::default());
    }
    assert!(w.racers[0].car.up().y > 0.9);
    // Turned round and at full speed: back within three seconds and a moment.
    let car = &mut w.racers[0].car;
    car.rot = netplay::glam::Quat::from_rotation_y(core::f32::consts::PI) * car.rot;
    let mut wrong = 0;
    for _ in 0..60 * 6 {
        step(
            &mut w,
            &course,
            Input {
                y: 127,
                ..Input::default()
            },
        );
        let car = &w.racers[0].car;
        let ahead = course.road.heading(usize::from(car.seg), 0.5);
        wrong = if car.vel.x * ahead.x + car.vel.z * ahead.y < -1.0 {
            wrong + 1
        } else {
            0
        };
        assert!(wrong < 60 * 4);
    }
}
