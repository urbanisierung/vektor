//! The single-seater in detail against published numbers, and whether it can be lost and caught. `-- --nocapture` prints
//! ours. Sources: read as summaries of a web search, not on the pages themselves; "from memory" means that.

use racing::car::{ALL_HELP, Help, SUBSTEPS};
use racing::contact;
use racing::glam::Vec3;
use racing::{Car, Control, DT, Edge, FORMULA, Node, Ribbon, Surface, Weather};

const G: f32 = 9.81;
const AIR: Weather = Weather {
    wet: 0.0,
    thin: 1.0,
};
const NO_HELP: Help = Help {
    traction: false,
    brakes: false,
    balance: false,
    rack: false,
};
const FULL: Control = Control {
    steer: 0.0,
    throttle: 1.0,
    brake: 0.0,
    handbrake: false,
    push: true,
    open: false,
    up: false,
    down: false,
    reverse: false,
};
const IDLE: Control = Control {
    throttle: 0.0,
    push: false,
    ..FULL
};

/// Flat asphalt, 1200 m wide and 6 km long.
fn plain() -> Ribbon {
    let edge = Edge {
        width: 600.0,
        wall: 620.0,
        apron: 610.0,
        near: Surface::Asphalt,
        far: Surface::Asphalt,
        ..Edge::default()
    };
    let nodes = (0..1500).map(|i| Node {
        pos: Vec3::new(0.0, 0.0, -4.0 * i as f32),
        left: edge,
        right: edge,
    });
    Ribbon::new(nodes.collect(), false)
}
fn rolling(road: &Ribbon, kmh: f32, help: Help) -> Car {
    let mut car = Car::place(&FORMULA, road, 1500.0, 0.0);
    car.help = help;
    car.vel = car.forward() * (kmh / 3.6);
    let spin = kmh / 3.6 / FORMULA.wheel_radius;
    car.gear = (1..=8)
        .find(|g| spin * FORMULA.gears[g - 1] * racing::car::RPM < 10_800.0)
        .unwrap_or(8) as i8;
    car.more.crank = spin * FORMULA.gears[car.gear as usize - 1];
    for w in &mut car.wheels {
        // A medium tyre in its window on a road that is swept and no more.
        w.grip = 0.97;
        w.spin = spin;
    }
    car
}
fn step(car: &mut Car, road: &Ribbon, control: Control) {
    contact::step(
        core::slice::from_mut(car),
        &mut [control],
        |_| &FORMULA,
        road,
        &AIR,
        &[],
    );
}
/// How it turns, rad/s, positive right.
fn turning(car: &Car) -> f32 {
    -car.spin.dot(car.up())
}
/// Pedals that keep a speed.
fn keep(car: &Car, kmh: f32, c: Control) -> Control {
    let less = kmh / 3.6 - car.speed();
    Control {
        throttle: (0.35 + 0.6 * less).clamp(0.0, 1.0),
        brake: (-0.1 * less - 0.1).clamp(0.0, 1.0),
        push: false,
        ..c
    }
}

/// The most that it holds across at a speed, in g: the wheel is turned in slowly, until nothing more comes.
fn across(road: &Ribbon, kmh: f32) -> f32 {
    let mut car = rolling(road, kmh, ALL_HELP);
    let (mut best, mut mean) = (0.0_f32, 0.0_f32);
    for i in 0..60 * 4 {
        let c = Control {
            steer: (i as f32 / 200.0).min(1.0),
            ..IDLE
        };
        let c = keep(&car, kmh, c);
        let (before, right) = (car.vel, car.right());
        step(&mut car, road, c);
        mean += ((car.vel - before).dot(right) / DT / G - mean) * 0.08;
        if (car.speed() * 3.6 - kmh).abs() < 0.06 * kmh {
            best = best.max(mean);
        }
    }
    best
}
/// Metres, seconds and the most g over 0.1 s between two speeds.
fn brake(road: &Ribbon, from: f32, to: f32, help: Help, foot: f32) -> (f32, f32, f32) {
    let mut car = rolling(road, from, help);
    let (start, mut time, mut most, mut mean) = (car.s, 0.0, 0.0_f32, 0.0);
    while car.speed() * 3.6 > to.max(0.5) {
        let before = car.speed();
        step(
            &mut car,
            road,
            Control {
                brake: foot,
                ..IDLE
            },
        );
        mean += ((before - car.speed()) / DT / G - mean) * 0.16;
        most = most.max(mean);
        time += DT;
    }
    (car.s - start, time, most)
}

#[test]
fn it_goes_and_stops_like_a_real_one() {
    let road = plain();
    let mut car = Car::place(&FORMULA, &road, 20.0, 0.0);
    let (mut time, mut at) = (0.0, [0.0; 3]);
    while car.speed() * 3.6 < 300.0 && time < 30.0 {
        let c = Control {
            open: car.speed() > 40.0,
            ..FULL
        };
        step(&mut car, &road, c);
        time += DT;
        for (at, kmh) in at.iter_mut().zip([100.0, 200.0, 300.0]) {
            if *at == 0.0 && car.speed() * 3.6 >= kmh {
                *at = time;
            }
        }
    }
    println!("0 to 100, 200, 300 km/h in {at:.2?} s");
    for (from, to, m) in [
        (312.0, 139.0, 102.0),
        (328.0, 80.0, 131.0),
        (304.0, 96.0, 105.0),
        (314.0, 204.0, 72.0),
        (300.0, 0.0, 0.0),
        (200.0, 0.0, 65.0),
        (100.0, 0.0, 17.0),
    ] {
        let (way, time, most) = brake(&road, from, to, ALL_HELP, 1.0);
        println!("{from:.0} to {to:.0}: {way:.0} m ({m:.0}), {time:.2} s, {most:.1} g");
    }
    for open in [false, true] {
        for push in [false, true] {
            let mut car = rolling(&road, 290.0, ALL_HELP);
            for _ in 0..60 * 30 {
                car.store = 4e6;
                car.more.fuel = 20.0;
                step(&mut car, &road, Control { open, push, ..FULL });
            }
            println!(
                "top, open {open}, push {push}: {:.0} km/h",
                car.speed() * 3.6
            );
        }
    }
}

#[test]
fn it_holds_in_bends_like_a_real_one() {
    let road = plain();
    for kmh in [70.0, 100.0, 150.0, 200.0, 250.0, 290.0] {
        let car = {
            let mut car = rolling(&road, kmh, ALL_HELP);
            for _ in 0..40 {
                let c = keep(&car, kmh, IDLE);
                step(&mut car, &road, c);
            }
            car
        };
        let load: f32 = car.wheels.iter().map(|w| w.load).sum::<f32>();
        let weight = car.mass(&FORMULA) * G;
        println!(
            "{kmh:.0} km/h: {:.2} g across, downforce {:.0} N = {:.2} weights, front {:.3}, ride {:.3?}",
            across(&road, kmh),
            load - weight,
            load / weight - 1.0,
            (car.wheels[0].load + car.wheels[1].load - weight * 0.4588) / (load - weight),
            car.more.ride,
        );
    }
    let _ = SUBSTEPS;
}

/// A driver who steers by hand: towards a turning of `want` rad/s, and against a slide as fast as hands can.
fn hands(car: &Car, want: f32) -> f32 {
    let v = car.speed().max(8.0);
    let arc = want * FORMULA.wheelbase() / v;
    (arc + 1.0 * car.slide() + 0.12 * (want - turning(car))) / FORMULA.max_steer
}

/// Largest slide, and how it is at the end, of a car that gets `c` for some ticks and then hands that catch it.
fn lose(
    road: &Ribbon,
    kmh: f32,
    help: Help,
    c: impl Fn(u32, &Car) -> Control,
    caught: u32,
) -> (f32, f32) {
    let mut car = rolling(road, kmh, help);
    let mut most = 0.0_f32;
    for i in 0..60 * 6 {
        let control = if i < caught {
            c(i, &car)
        } else {
            Control {
                steer: hands(&car, 0.0).clamp(-1.0, 1.0),
                throttle: 0.15,
                ..IDLE
            }
        };
        step(&mut car, road, control);
        if car.speed() < 5.0 && most > 1.0 {
            break;
        }
        most = most.max(car.slide().abs());
    }
    (most, car.slide().abs())
}

#[test]
fn it_can_be_lost_and_caught() {
    let road = plain();
    let out = |foot: f32| {
        move |i: u32, car: &Car| Control {
            steer: hands(car, 1.0).clamp(-1.0, 1.0).min(i as f32 / 20.0),
            throttle: if i < 60 { 0.2 } else { foot },
            push: false,
            ..FULL
        }
    };
    for foot in [0.3, 0.5, 0.7, 1.0] {
        println!(
            "foot {foot} out of a slow bend: {:.2?}",
            lose(&road, 80.0, NO_HELP, out(foot), 400)
        );
    }
    println!(
        "with help {:.2?}",
        lose(&road, 80.0, ALL_HELP, out(1.0), 400)
    );
    for after in [66, 70, 74, 78, 82, 86, 90, 100] {
        println!(
            "caught {after}: {:.2?}",
            lose(&road, 80.0, NO_HELP, out(1.0), after)
        );
    }
    for (name, foot, brake) in [
        ("lifts", 0.0, 0.0),
        ("stays", 0.6, 0.0),
        ("brakes", 0.0, 0.25),
    ] {
        let mut car = rolling(&road, 230.0, NO_HELP);
        let mut seen = (0.0_f32, 0.0_f32);
        for i in 0..150 {
            // The wheel stays where it is.
            let c = Control {
                steer: (i as f32 / 60.0).min(0.9) * 0.24,
                throttle: if i < 90 { 0.6 } else { foot },
                brake: if i < 90 { 0.0 } else { brake },
                ..IDLE
            };
            step(&mut car, &road, c);
            if i == 89 {
                seen.0 = turning(&car) * car.speed() / G;
                println!(
                    "before: {:.2} g, slide {:.3}, slips {:.2} {:.2}",
                    seen.0,
                    car.slide(),
                    car.wheels[0].across,
                    car.wheels[2].across
                );
            }
            if i >= 90 {
                seen.1 = seen.1.max(car.slide().abs());
            }
        }
        println!(
            "fast bend, {name}: slide {:.3}, turning {:.2} at {:.0} km/h",
            seen.1,
            turning(&car),
            car.speed() * 3.6
        );
    }
    for front in [0.52, 0.55, 0.575, 0.60, 0.63, 0.66] {
        let mut first = [0; 4];
        let mut car = rolling(&road, 160.0, NO_HELP);
        car.more.setup.front = front;
        for i in 1..120 {
            let c = Control {
                steer: 0.10,
                brake: (i as f32 / 70.0).min(1.0),
                ..IDLE
            };
            step(&mut car, &road, c);
            for (f, w) in first.iter_mut().zip(&car.wheels) {
                if *f == 0 && w.along < -4.0 {
                    *f = i;
                }
            }
        }
        println!("front {front}: locks at ticks {first:?}");
    }
}
