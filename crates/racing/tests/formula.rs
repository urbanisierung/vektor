//! The single-seater against the numbers that one reads about real ones. `-- --nocapture` prints ours.

use racing::car::{ALL_HELP, Help};
use racing::contact;
use racing::glam::Vec3;
use racing::{Car, Control, DT, Edge, FORMULA, Node, Ribbon, Surface, Weather};

const AIR: Weather = Weather {
    wet: 0.0,
    thin: 1.0,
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
const NO_HELP: Help = Help {
    traction: false,
    brakes: false,
    balance: false,
    rack: false,
};

/// Flat asphalt, 400 m wide.
fn plain() -> Ribbon {
    let edge = Edge {
        width: 200.0,
        wall: 220.0,
        apron: 210.0,
        near: Surface::Asphalt,
        far: Surface::Asphalt,
        ..Edge::default()
    };
    let nodes = (0..800).map(|i| Node {
        pos: Vec3::new(0.0, 0.0, -4.0 * i as f32),
        left: edge,
        right: edge,
    });
    Ribbon::new(nodes.collect(), false)
}
fn rolling(road: &Ribbon, kmh: f32, gear: i8, help: Help) -> Car {
    let mut car = Car::place(&FORMULA, road, 20.0, 0.0);
    car.help = help;
    car.vel = car.forward() * (kmh / 3.6);
    car.gear = gear;
    for w in &mut car.wheels {
        // A medium tyre in its window; 1 would be a soft one on a road full of rubber.
        w.grip = 0.97;
        w.spin = kmh / 3.6 / FORMULA.wheel_radius;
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

#[test]
fn from_0_to_100_in_2_6_s_and_to_200_in_5() {
    let road = plain();
    let mut car = rolling(&road, 0.0, 1, ALL_HELP);
    let (mut tick, mut hundred) = (0.0, 0.0);
    while car.speed() < 200.0 / 3.6 {
        step(&mut car, &road, FULL);
        tick += DT;
        if car.speed() < 100.0 / 3.6 {
            hundred = tick;
        }
    }
    println!("0 to 100 km/h {hundred:.2} s, 0 to 200 km/h {tick:.2} s");
    assert!((2.3..2.75).contains(&hundred), "{hundred}");
    assert!((4.2..5.4).contains(&tick), "{tick}");
}

#[test]
fn from_200_to_0_within_65_m() {
    let road = plain();
    for help in [ALL_HELP, NO_HELP] {
        let mut car = rolling(&road, 200.0, 6, help);
        let (from, mut most) = (car.s, 0.0_f32);
        // Without help the pedal has to be a careful one.
        let foot = if help.brakes { 1.0 } else { 0.62 };
        let brake = Control {
            throttle: 0.0,
            push: false,
            brake: foot,
            ..FULL
        };
        while car.speed() > 0.3 {
            let before = car.speed();
            step(&mut car, &road, brake);
            most = most.max((before - car.speed()) / DT);
        }
        let way = car.s - from;
        println!("200 to 0 km/h in {way:.1} m, up to {:.1} g", most / 9.81);
        assert!(way < if help.brakes { 65.0 } else { 80.0 }, "{way}");
    }
}

#[test]
fn up_to_5_g_in_fast_bends_and_a_top_speed_of_320() {
    let road = plain();
    let mut g = [0.0_f32; 3];
    for (g, kmh) in g.iter_mut().zip([100.0, 180.0, 260.0]) {
        let mut car = rolling(&road, kmh, 3 + (kmh / 60.0) as i8, ALL_HELP);
        for i in 0..60 {
            let control = Control {
                steer: 0.9,
                throttle: 0.5,
                push: false,
                ..FULL
            };
            let (before, right) = (car.vel, car.right());
            step(&mut car, &road, control);
            if i >= 30 {
                *g += (car.vel - before).dot(right) / DT / 9.81 / 30.0;
            }
        }
    }
    println!("{g:.1?} g at 100, 180, 260 km/h");
    assert!(g[0] < 3.0 && (4.6..5.6).contains(&g[2]), "{g:?}");
    // On the straight, engine alone and wings open.
    let mut car = rolling(&road, 250.0, 7, ALL_HELP);
    let open = Control {
        open: true,
        push: false,
        ..FULL
    };
    for _ in 0..60 * 25 {
        step(&mut car, &road, open);
    }
    let top = 3.6 * car.speed();
    println!("top speed {top:.0} km/h");
    assert!((312.0..345.0).contains(&top), "{top}");
}

/// Full throttle out of a slow bend, as beginners do. The largest angle of the slide, and how far it turned.
fn foot_down(help: Help) -> (f32, f32) {
    let road = plain();
    let mut car = rolling(&road, 80.0, 2, help);
    let (mut most, before) = (0.0_f32, car.forward());
    for i in 0..150 {
        let control = Control {
            steer: if i < 90 { 0.8 } else { 0.0 },
            ..FULL
        };
        step(&mut car, &road, control);
        most = most.max(car.slide().abs());
    }
    (most, before.dot(car.forward()))
}

#[test]
fn a_beginner_with_help_keeps_it_and_without_help_one_can_lose_it() {
    let (with, without) = (foot_down(ALL_HELP), foot_down(NO_HELP));
    println!(
        "slides by {:.2} rad with help, {:.2} without",
        with.0, without.0
    );
    assert!(with.0 < 0.2, "{with:?}");
    assert!(without.0 > 0.8, "{without:?}");
}

#[test]
fn gravel_takes_most_of_the_speed_and_lets_a_slow_car_out() {
    let edge = Edge {
        width: 0.4,
        wall: 220.0,
        apron: 210.0,
        near: Surface::Gravel,
        far: Surface::Gravel,
        ..Edge::default()
    };
    let mut nodes = plain().nodes;
    for node in &mut nodes {
        (node.left, node.right) = (edge, edge);
    }
    let bed = Ribbon::new(nodes, false);
    let mut car = rolling(&bed, 280.0, 8, ALL_HELP);
    let from = car.s;
    let idle = Control {
        throttle: 0.0,
        push: false,
        ..FULL
    };
    while car.s < from + 60.0 && car.speed() > 1.0 {
        step(&mut car, &bed, idle);
    }
    println!("after 60 m of gravel {:.0} km/h", car.speed() * 3.6);
    assert!(car.speed() * 3.6 < 140.0 && car.up().y > 0.9);
    let mut car = Car::place(&FORMULA, &bed, 20.0, 0.0);
    car.help = ALL_HELP;
    for _ in 0..60 * 5 {
        step(&mut car, &bed, FULL);
    }
    println!("out of it after 5 s with {:.0} km/h", car.speed() * 3.6);
    assert!(car.speed() * 3.6 > 25.0 && car.s > 35.0);
}
