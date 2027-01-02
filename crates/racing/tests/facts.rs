//! The single-seater in detail against published numbers, and whether it can be lost and caught. `-- --nocapture` prints
//! ours. Sources: read as summaries of a web search, not on the pages themselves; "from memory" means that.

use racing::car::{ALL_HELP, Help};
use racing::contact;
use racing::glam::Vec3;
use racing::laps::{dirty, drafts};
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

/// Seconds from standing to 100, 200 and 300 km/h, wings open as soon as they help.
fn sprint(road: &Ribbon) -> [f32; 3] {
    let mut car = rolling(road, 0.0, ALL_HELP);
    let (mut time, mut at) = (0.0, [0.0; 3]);
    while at[2] == 0.0 && time < 30.0 {
        let open = car.speed() > 40.0;
        step(&mut car, road, Control { open, ..FULL });
        time += DT;
        for (at, kmh) in at.iter_mut().zip([100.0, 200.0, 300.0]) {
            if *at == 0.0 && car.speed() * 3.6 >= kmh {
                *at = time;
            }
        }
    }
    at
}

#[test]
fn it_goes_like_a_real_one() {
    let road = plain();
    let at = sprint(&road);
    println!("0 to 100, 200, 300 km/h in {at:.2?} s");
    // "About 2.6 s, under 5 s, 10.6 s" one reads of the cars before 2026 (from memory). Those of 2026 have 350 kW of
    // electric power instead of 120 and open their wings: 750 kW on 776 kg are 7.3 s to 300. No published time found.
    assert!(
        (2.4..2.8).contains(&at[0]) && (4.0..5.0).contains(&at[1]) && (6.5..10.6).contains(&at[2]),
        "{at:?}"
    );
}

#[test]
fn its_top_speed_depends_on_wings_and_battery() {
    let road = plain();
    let top = |open: bool, push: bool| {
        let mut car = rolling(&road, 290.0, ALL_HELP);
        for _ in 0..60 * 30 {
            (car.store, car.more.fuel) = (4e6, 20.0);
            step(&mut car, &road, Control { open, push, ..FULL });
        }
        3.6 * car.speed()
    };
    let (closed, open, all) = (top(false, false), top(true, false), top(true, true));
    println!("top {closed:.0} km/h closed, {open:.0} open, {all:.0} with the battery");
    // 2026: the battery fades from 290 km/h on and is silent at 345, 340 to 350 on the longest straights.
    assert!(
        (265.0..300.0).contains(&closed)
            && (315.0..340.0).contains(&open)
            && (330.0..350.0).contains(&all)
    );
}

#[test]
fn it_brakes_like_a_real_one() {
    let road = plain();
    let (way, _, most) = brake(&road, 300.0, 100.0, ALL_HELP, 1.0);
    let (_, _, slow) = brake(&road, 100.0, 1.0, ALL_HELP, 1.0);
    println!("from 300 km/h {most:.1} g, {way:.0} m to 100; from 100 km/h {slow:.1} g");
    // Brembo: 4.7 to 6 g at the end of the long straights; slowly about 2 to 3 g, for there is no air to press it down.
    assert!((4.5..6.0).contains(&most) && (1.8..3.0).contains(&slow));
    // And the ways it gives for circuits, km/h and m. Ours are those of a foot that stamps at once and stays at the limit
    // on a straight road: shorter, by 29 to 35 %. What a driver
    // makes of it before a bend is compared in `formula`, `a_driver_brakes_for_a_bend_over_a_real_distance`.
    for (from, to, m) in [
        (312.0, 139.0, 102.0),
        (328.0, 80.0, 131.0),
        (304.0, 96.0, 105.0),
    ] {
        let (way, time, _) = brake(&road, from, to, ALL_HELP, 1.0);
        println!("{from:.0} to {to:.0}: {way:.0} m in {time:.2} s, published {m:.0} m");
        assert!((0.55 * m..1.05 * m).contains(&way), "{way}");
    }
}

#[test]
fn it_holds_more_the_faster_it_goes() {
    let road = plain();
    let g = [100.0, 150.0, 200.0, 250.0, 290.0].map(|kmh| across(&road, kmh));
    println!("{g:.1?} g at 100, 150, 200, 250, 290 km/h");
    // "2 to 3 g in slow bends, 5 to 6 in the fastest" is said of the cars of these years (from memory).
    assert!(
        (2.2..3.0).contains(&g[0]) && (5.0..6.2).contains(&g[3]) && g[4] < 6.5,
        "{g:?}"
    );
    assert!(g.windows(2).all(|w| w[1] > w[0]));
    // Line and drivers reckon with this (`Fine::holds`): it has to stay what the car does.
    let [share, falloff] = FORMULA.fine.expect("a detailed sheet").holds;
    for (g, kmh) in g.iter().zip([100.0_f32, 150.0, 200.0, 250.0, 290.0]) {
        let v = kmh / 3.6;
        let load = 1.0 + 0.5 * 1.2 * FORMULA.lift[0] * v * v / FORMULA.mass / G;
        let knows = 0.97
            * share
            * FORMULA.tyre.mu[1]
            * load
            * (1.0 - falloff * (load - 1.0)).max(FORMULA.tyre.floor);
        assert!((0.90..1.08).contains(&(knows / g)), "{kmh}: {knows} {g}");
    }
}

#[test]
fn the_air_presses_it_down_and_dirty_air_less() {
    let road = plain();
    let load = |kmh: f32, wake: f32| {
        let mut car = rolling(&road, kmh, ALL_HELP);
        let mut mean = 0.0;
        for i in 0..90 {
            car.more.wake = [1.25 * wake, 0.8 * wake];
            let c = keep(&car, kmh, IDLE);
            step(&mut car, &road, c);
            if i >= 30 {
                mean += car.wheels.iter().map(|w| w.load).sum::<f32>() / 60.0;
            }
        }
        mean / car.mass(&FORMULA) / G - 1.0
    };
    let (slow, fast) = (load(150.0, 0.0), load(250.0, 0.0));
    println!("downforce {slow:.2} of its weight at 150 km/h, {fast:.2} at 250");
    // "It could drive on a ceiling from about 150 to 200 km/h on" (from memory); the rules of 2026 took up to 30 %.
    assert!((0.6..1.0).contains(&slow) && (1.8..2.6).contains(&fast));
    // Left behind another car, by the targets of the rules of 2026: 90 % at 20 m, 80 % at 10 m (2025: about 65 and 50).
    let long = 2.0 * FORMULA.half.z;
    for (gap, left) in [(10.0, 0.8), (20.0, 0.9)] {
        let ours = load(250.0, dirty(gap + long)) / fast;
        println!("{gap:.0} m behind another car {ours:.2} of it is left");
        assert!((ours - left).abs() < 0.04, "{gap}: {ours}");
    }
}

/// A driver who steers by hand: towards a turning of `want` rad/s, and against a slide.
fn hands(car: &Car, want: f32) -> f32 {
    let v = car.speed().max(8.0);
    let arc = want * FORMULA.wheelbase() / v;
    ((arc + car.slide() + 0.12 * (want - turning(car))) / FORMULA.max_steer).clamp(-1.0, 1.0)
}

/// Out of a slow bend at 80 km/h with this foot from one second on; after `slides` rad the driver lifts and catches it,
/// 0.15 s late. The largest slide and the one at the end.
fn out_of_a_bend(road: &Ribbon, help: Help, foot: f32, slides: f32) -> (f32, f32) {
    let mut car = rolling(road, 80.0, help);
    let (mut most, mut late) = (0.0_f32, None);
    for i in 0..60 * 6 {
        if late.is_none() && i > 60 && car.slide().abs() > slides {
            late = Some(i + 9);
        }
        let c = if late.is_some_and(|l| i > l) {
            Control {
                steer: hands(&car, 0.0),
                throttle: 0.1,
                ..IDLE
            }
        } else {
            Control {
                steer: hands(&car, 1.0).min(i as f32 / 20.0),
                throttle: if i < 60 { 0.2 } else { foot },
                push: false,
                ..FULL
            }
        };
        step(&mut car, road, c);
        most = most.max(car.slide().abs());
        if car.speed() < 5.0 {
            break;
        }
    }
    (most, car.slide().abs())
}

#[test]
fn too_much_throttle_turns_it_round_and_a_small_slide_can_be_caught() {
    let road = plain();
    let never = f32::MAX;
    let (gentle, _) = out_of_a_bend(&road, NO_HELP, 0.3, never);
    let (stamped, _) = out_of_a_bend(&road, NO_HELP, 1.0, never);
    let (helped, _) = out_of_a_bend(&road, ALL_HELP, 1.0, never);
    println!(
        "slides {gentle:.2} rad with a third of the throttle, {stamped:.2} with all, {helped:.2} with help"
    );
    assert!(gentle < 0.1 && stamped > 1.0 && helped < 0.15);
    let small = out_of_a_bend(&road, NO_HELP, 1.0, 0.10);
    let big = out_of_a_bend(&road, NO_HELP, 1.0, 0.45);
    println!("caught from 0.10 rad on: {small:.2?}; from 0.45 on: {big:.2?}");
    assert!(small.0 < 0.5 && small.1 < 0.05, "{small:?}");
    assert!(big.0 > 1.0, "{big:?}");
}

/// In a fast bend with a still wheel, then these pedals: how far the rear comes round, rad.
fn in_a_fast_bend(road: &Ribbon, help: Help, throttle: f32, brake: f32) -> f32 {
    let mut car = rolling(road, 230.0, help);
    let mut most = 0.0_f32;
    for i in 0..150 {
        let c = Control {
            steer: (i as f32 / 60.0).min(0.9) * 0.24,
            throttle: if i < 90 { 0.6 } else { throttle },
            brake: if i < 90 { 0.0 } else { brake },
            ..IDLE
        };
        step(&mut car, road, c);
        if i >= 90 {
            most = most.max(car.slide().abs());
        }
    }
    most
}

#[test]
fn lifting_in_a_fast_bend_loosens_the_rear_and_trail_braking_turns_it_in() {
    let road = plain();
    let [stays, lifts, brakes] =
        [(0.6, 0.0), (0.0, 0.0), (0.0, 0.2)].map(|(t, b)| in_a_fast_bend(&road, NO_HELP, t, b));
    println!("slides {stays:.2} rad on the throttle, {lifts:.2} off it, {brakes:.2} on the brake");
    assert!(stays < 0.1 && lifts > 2.0 * stays && brakes > lifts);
}

/// Ticks until each wheel stands, when the foot goes down slowly in a wide right bend.
fn locks(road: &Ribbon, front: f32) -> [u32; 4] {
    let mut first = [999; 4];
    let mut car = rolling(road, 160.0, NO_HELP);
    car.more.setup.front = front;
    for i in 1..120 {
        let c = Control {
            steer: 0.10,
            brake: (i as f32 / 70.0).min(1.0),
            ..IDLE
        };
        step(&mut car, road, c);
        for (f, w) in first.iter_mut().zip(&car.wheels) {
            if *f == 999 && w.along < -4.0 {
                *f = i;
            }
        }
    }
    first
}

#[test]
fn too_much_brake_locks_the_wheel_without_load_first() {
    let road = plain();
    // Shares of the torque; the driver's dial is that of the pressure.
    let discs = FORMULA.fine.expect("a detailed sheet").discs;
    let [front, rear] = [0.66, 0.52].map(|share| locks(&road, share - discs));
    println!("ticks until they stand: {front:?} with much in front, {rear:?} with little");
    // Left and right of the front, then of the rear; the right ones are the inner ones.
    assert!(
        front[1] < front[0] && front[1] < front[2] && front[1] <= front[3],
        "{front:?}"
    );
    assert!(rear[3] < rear[1] && rear[2] < rear[0], "{rear:?}");
}

/// The brief: with all aids off no hidden hand remains.
#[test]
fn without_help_the_wheel_goes_where_the_hands_want_and_nothing_else_brakes() {
    let road = plain();
    let mut car = rolling(&road, 200.0, NO_HELP);
    let (mut held, mut braked) = (0.0_f32, 0.0_f32);
    for _ in 0..40 {
        step(
            &mut car,
            &road,
            Control {
                steer: 1.0,
                throttle: 0.5,
                ..IDLE
            },
        );
        held = held.max(car.steer);
        braked += car.wheels.iter().map(|w| w.braked).sum::<f32>();
    }
    assert!((held - FORMULA.max_steer).abs() < 1e-3, "{held}");
    assert_eq!((braked, car.more.excess), (0.0, 0.0));
}

/// Two cars, the second this far behind: what it holds across at 250 km/h in a wake like that, and its speed on a straight.
#[test]
fn half_a_second_behind_costs_in_a_fast_bend_and_gives_on_a_straight() {
    let road = plain();
    let behind = |gap: f32| {
        let mut two = [rolling(&road, 290.0, ALL_HELP); 2];
        two[0].pos += two[0].forward() * gap;
        drafts(&mut two);
        two[1]
    };
    let held = |car: &Car| {
        let mut me = rolling(&road, 250.0, ALL_HELP);
        let (mut best, mut mean) = (0.0_f32, 0.0_f32);
        for i in 0..240 {
            me.more.wake = car.more.wake;
            let steer = (i as f32 / 200.0).min(1.0);
            let c = keep(&me, 250.0, Control { steer, ..IDLE });
            let (before, right) = (me.vel, me.right());
            step(&mut me, &road, c);
            mean += ((me.vel - before).dot(right) / DT / G - mean) * 0.08;
            if (me.speed() * 3.6 - 250.0).abs() < 15.0 {
                best = best.max(mean);
            }
        }
        best
    };
    let goes = |car: &Car| {
        let mut me = rolling(&road, 290.0, ALL_HELP);
        for _ in 0..60 * 8 {
            (me.draft, me.more.wake) = (car.draft, car.more.wake);
            (me.store, me.more.fuel) = (4e6, 20.0);
            step(
                &mut me,
                &road,
                Control {
                    open: true,
                    push: false,
                    ..FULL
                },
            );
        }
        3.6 * me.speed()
    };
    let alone = behind(500.0);
    for (gap, tow) in [(40.0, 7.0..17.0), (20.0, 10.0..26.0)] {
        let car = behind(gap);
        let (lost, won) = (1.0 - held(&car) / held(&alone), goes(&car) - goes(&alone));
        println!(
            "{gap:.0} m behind: {:.1} % less across at 250 km/h, {won:.0} km/h more on a straight",
            100.0 * lost
        );
        // "A tow is worth 10 to 15 km/h", about half a second behind, that is 40 m (from memory); closer by nobody knows, the
        // bounds for 20 m only hold what it does today. The loss in the bend follows from the downforce.
        assert!((0.01..0.12).contains(&lost) && tow.contains(&won));
    }
}

/// A road with this beside it, 5 m from its middle.
fn beside(near: Surface) -> Ribbon {
    let edge = Edge {
        width: 5.0,
        wall: 600.0,
        apron: 300.0,
        near,
        far: near,
        ..Edge::default()
    };
    let nodes = (0..1500).map(|i| Node {
        pos: Vec3::new(0.0, 0.0, -4.0 * i as f32),
        left: edge,
        right: edge,
    });
    Ribbon::new(nodes.collect(), false)
}

#[test]
fn it_slides_sideways_over_grass_and_gravel_and_stays_on_its_wheels() {
    use racing::glam::Quat;
    let mut worst = (1.0_f32, String::new());
    for near in [
        Surface::Grass,
        Surface::Gravel,
        Surface::Kerb,
        Surface::Asphalt,
    ] {
        let road = beside(near);
        for kmh in [60.0, 90.0, 140.0, 200.0, 280.0] {
            for yaw in [0.6, 1.2, 1.57, 2.2, 3.0] {
                for (help, steer, brake) in [
                    (ALL_HELP, 1.0, 0.0),
                    (NO_HELP, -1.0, 1.0),
                    (NO_HELP, 1.0, 0.0),
                ] {
                    let mut car = rolling(&road, kmh, help);
                    // Out to the side at a flat angle.
                    car.vel = Quat::from_rotation_y(-0.25) * car.vel;
                    car.rot *= Quat::from_rotation_y(yaw);
                    let (mut low, mut high) = (1.0_f32, 0.0_f32);
                    for _ in 0..240 {
                        step(
                            &mut car,
                            &road,
                            Control {
                                steer,
                                brake,
                                ..IDLE
                            },
                        );
                        low = low.min(car.up().y);
                        high = high.max(car.pos.y);
                    }
                    if low < worst.0 {
                        worst = (
                            low,
                            format!(
                                "{near:?} {kmh} km/h yaw {yaw} steer {steer} brake {brake}, high {high:.1} m"
                            ),
                        );
                    }
                    if low < 0.8 {
                        println!(
                            "{low:.2} {near:?} {kmh} km/h yaw {yaw} steer {steer} brake {brake}, high {high:.1} m"
                        );
                    }
                }
            }
        }
    }
    println!("leans most: {worst:?}");
    assert!(worst.0 > 0.8, "{worst:?}");
}

#[test]
fn on_its_roof_it_scrapes_along_the_ground_and_stops() {
    use racing::glam::Quat;
    let road = plain();
    for roll in [1.6, 2.4, 3.1] {
        let mut car = rolling(&road, 150.0, NO_HELP);
        car.pos.y += 1.0;
        car.rot *= Quat::from_rotation_z(roll);
        for _ in 0..60 * 20 {
            step(&mut car, &road, IDLE);
            assert!((-0.3..2.5).contains(&car.pos.y), "{roll}: {}", car.pos);
        }
        println!(
            "rolled by {roll}: {:.1} m/s after 20 s, leans {:.2}",
            car.vel.length(),
            car.up().y
        );
        assert!(car.vel.length() < 25.0);
    }
}

#[test]
fn it_lands_without_bouncing_like_a_ball() {
    use racing::glam::Quat;
    let road = plain();
    for (roll, name) in [(0.0, "flat"), (0.25, "on two wheels")] {
        let mut car = rolling(&road, 100.0, ALL_HELP);
        let rest = car.pos.y;
        car.rot *= Quat::from_rotation_z(roll);
        car.pos.y += 0.5 + 0.8 * roll;
        let (mut down, mut up) = (false, 0.0_f32);
        for _ in 0..180 {
            step(&mut car, &road, IDLE);
            down |= car.wheels.iter().any(|w| w.load > 3_000.0);
            if down {
                up = up.max(car.vel.y);
            }
        }
        // It falls half a metre: 3.1 m/s.
        println!(
            "{name}: back up at {up:.2} m/s, at rest {:.3} m from it",
            car.pos.y - rest
        );
        assert!(
            up < 1.0 && (car.pos.y - rest).abs() < 0.02 && car.up().y > 0.99,
            "{name}: {up}"
        );
    }
}

/// Which axle stands first without anti-lock, as the foot comes down within half a second, and at what speed, m/s.
fn first_to_lock(road: &Ribbon, from: f32, front: f32) -> (usize, f32) {
    let mut car = rolling(road, from * 3.6, NO_HELP);
    car.more.setup.front = front;
    for i in 0..600 {
        let brake = (i as f32 / 30.0).min(1.0);
        step(&mut car, road, Control { brake, ..IDLE });
        let v = car.speed();
        let stands = |w: &racing::car::Wheel| w.spin * FORMULA.wheel_radius < 0.5 * v;
        if let Some(k) = car.wheels.iter().position(stands) {
            return (k / 2, v);
        }
    }
    (9, 0.0)
}

#[test]
fn at_the_usual_balance_the_front_locks_first() {
    let road = plain();
    for v in [30.0, 50.0, 80.0] {
        // The garage gives 0.515 to 0.615, 0.565 as usual.
        let ours = [0.565, 0.515, 0.615].map(|front| first_to_lock(&road, v, front));
        println!(
            "from {v} m/s: (axle, at m/s) {ours:.1?} as usual, at the rear end, at the front end"
        );
        assert!(
            ours[0].0 == 0 && ours[1].0 == 1 && ours[2].0 == 0,
            "{ours:?}"
        );
    }
}
