//! Whole laps against published numbers. Run this module's tests with `--nocapture` to see ours. Sources: read as
//! summaries of a web search, not on the pages themselves; "from memory" means that.

use super::*;

/// The best lap alone on a circuit at the highest level; `change` sets the car before every tick.
fn lap(track: u32, change: impl Fn(&mut Racer)) -> f32 {
    let tracks = World::level();
    let mut w = World::new(3, track);
    w.command(
        &tracks,
        Command::Race {
            laps: 4,
            place: 0,
            rivals: 0,
            level: 1.0,
        },
    );
    w.command(&tracks, Command::Autopilot(true));
    while w.racers[0].progress.lap < 4 && w.time < 900.0 {
        change(&mut w.racers[0]);
        w.step(
            &tracks,
            &Turn::new(w.tick + 1, &[Input::default(); MAX_SEATS]),
        );
    }
    // The first lap begins standing on cold tyres.
    w.racers[0].clock.best
}

#[test]
fn ten_kilos_of_fuel_cost_some_tenths_of_a_second() {
    let with = |kg: f32| {
        lap(0, |r| {
            (r.car.more.fuel, r.worn, r.flat) = (kg, [0.0; 4], [0.0; 4]);
        })
    };
    let (light, heavy) = (with(5.0), with(65.0));
    let each = (heavy - light) / 6.0;
    println!("{light:.2} s with 5 kg, {heavy:.2} with 65: {each:.2} s for every 10 kg");
    // The rule of thumb for a lap of middle length is 0.3; this one is short.
    assert!((0.15..0.40).contains(&each), "{each}");
}

#[test]
fn a_worn_set_is_slower_and_at_its_end_much_slower() {
    let with = |worn: f32| lap(0, |r| (r.worn, r.flat) = ([worn; 4], [0.0; 4]));
    let [new, half, done] = [0.0, 0.5, 1.0].map(with);
    println!("{new:.2} s on a new set, {half:.2} half worn, {done:.2} done");
    // "0.05 to 0.1 s a lap, two seconds and more when it falls off the cliff" (from memory).
    assert!((0.3..2.0).contains(&(half - new)) && (2.0..8.0).contains(&(done - new)));
}

#[test]
fn a_cold_set_needs_about_a_lap() {
    let tracks = World::level();
    let mut w = World::new(3, 0);
    w.command(&tracks, Command::Trial);
    w.command(&tracks, Command::Autopilot(true));
    w.racers[0].skill.pace = 1.09;
    let r = &mut w.racers[0];
    (r.skin, r.heat) = ([pit::BLANKET; 4], [pit::BLANKET; 4]);
    let ideal = r.compound.ideal();
    let mut warm = 0.0;
    while warm == 0.0 && w.time < 300.0 {
        w.step(
            &tracks,
            &Turn::new(w.tick + 1, &[Input::default(); MAX_SEATS]),
        );
        let r = &w.racers[0];
        let mean = (0..4).map(|k| 0.125 * (r.skin[k] + r.heat[k])).sum::<f32>();
        if mean > ideal - 15.0 {
            warm = w.time;
        }
    }
    println!("from 70 degrees to its window in {warm:.0} s");
    // One or two laps to warm a set are usual (from memory).
    assert!((30.0..150.0).contains(&warm), "{warm}");
}

/// The fastest lap of a weekend on these circuits, s, and its year: 2026 where found, else earlier and from memory. The
/// cars of 2026 were 1.5 to 4 s slower than those of 2025.
const POLES: [(f32, u32); track::FACTS.len()] = [
    (66.113, 2026),
    (84.892, 2025),
    (81.786, 2026),
    (86.983, 2025),
    (104.840, 2026),
    (69.511, 2025),
    (70.899, 2025),
    (68.662, 2025),
    (89.841, 2025),
    (92.510, 2025),
    (69.954, 2025),
    (92.312, 2024),
    (75.586, 2025),
    (78.518, 2026),
    (90.076, 2017),
];

#[test]
fn the_best_computer_laps_within_some_per_cent_of_real_poles() {
    for (i, (pole, year)) in POLES.into_iter().enumerate() {
        let ours = lap(i as u32, |r| {
            (r.car.more.fuel, r.worn, r.flat) = (5.0, [0.0; 4], [0.0; 4]);
        });
        let off = ours / pole - 1.0;
        println!(
            "{i:2}: {ours:7.2} s, {pole:7.2} in {year}: {:+.1} %",
            100.0 * off
        );
        // The circuits are drawn after open maps, kerbs and widths partly guessed.
        assert!(off.abs() < 0.12, "{i}: {ours} {pole}");
    }
}

/// The braking zones of a computer's third lap, alone: where, from and to what speed, m/s, over how many metres.
fn zones(track: u32, level: f32, fuel: f32) -> Vec<[f32; 4]> {
    let tracks = World::level();
    let mut w = World::new(3, track);
    let alone = Command::Race {
        laps: 4,
        place: 0,
        rivals: 0,
        level,
    };
    w.command(&tracks, alone);
    w.command(&tracks, Command::Autopilot(true));
    let (mut zones, mut last) = (Vec::new(), None::<[f32; 4]>);
    while w.racers[0].progress.lap < 4 && w.time < 900.0 {
        w.racers[0].car.more.fuel = fuel;
        w.step(
            &tracks,
            &Turn::new(w.tick + 1, &[Input::default(); MAX_SEATS]),
        );
        let car = &w.racers[0].car;
        let (v, foot) = (car.speed(), car.more.pressure);
        match &mut last {
            Some(z) if foot > 0.02 => (z[2], z[3]) = (v, z[3] + v * DT),
            Some(z) => {
                zones.push(*z);
                last = None;
            }
            None if foot > 0.02 && w.racers[0].progress.lap == 3 => last = Some([car.s, v, v, 0.0]),
            None => {}
        }
    }
    zones
}

#[test]
fn a_driver_brakes_for_a_bend_over_a_real_distance() {
    // A maker of brakes gives for these circuits: from and to, km/h, and m. Said of races, so with fuel for half of one.
    for (track, near, from, to, way) in [
        (0, 360.0, 312.0, 139.0, 102.0),
        (8, 371.0, 328.0, 80.0, 131.0),
        (3, 5057.0, 304.0, 96.0, 105.0),
    ] {
        let g = |from: f32, to: f32, way: f32| (from * from - to * to) / (2.0 * way) / 9.81;
        let real = g(from / 3.6, to / 3.6, way);
        let ours = zones(track, 0.9, 60.0)
            .into_iter()
            .find(|z| (z[0] - near).abs() < 60.0 && z[1] > 70.0)
            .expect("it brakes there");
        let mean = g(ours[1], ours[2], ours[3]);
        let [v, u] = [ours[1], ours[2]].map(|v| 3.6 * v);
        println!(
            "circuit {track}: {v:.0} to {u:.0} km/h in {:.0} m, mean {mean:.2} g; real {from:.0} to {to:.0} in {way:.0}, {real:.2} g",
            ours[3]
        );
        // Their speeds differ a little: the mean compares them, and the way is as much shorter as the mean is higher.
        assert!((real / mean - 1.0).abs() < 0.15, "{track}: {mean} {real}");
    }
}

/// A trial with the computer at the wheel, 10 s after its start: fast, straight on, warm.
fn running(change: impl Fn(&Tracks, &mut World)) -> (Tracks, World) {
    let tracks = World::level();
    let mut w = World::new(3, 2);
    w.command(&tracks, Command::Strict(1.0));
    change(&tracks, &mut w);
    w.command(&tracks, Command::Trial);
    w.command(&tracks, Command::Autopilot(true));
    go(&tracks, &mut w, 600, 127);
    (tracks, w)
}
/// Ticks with the foot down and still hands.
fn go(tracks: &Tracks, w: &mut World, ticks: u32, y: i8) {
    let input = Input {
        y,
        ..Input::default()
    };
    for _ in 0..ticks {
        w.step(tracks, &Turn::new(w.tick + 1, &[input; MAX_SEATS]));
    }
}

#[test]
fn a_puncture_slows_it_and_the_computer_comes_in() {
    use super::command::prop;
    let tracks = World::level();
    let mut w = World::new(3, 0);
    let race = Command::Race {
        laps: 8,
        place: 0,
        rivals: 0,
        level: 0.7,
    };
    w.command(&tracks, race);
    w.command(&tracks, Command::Autopilot(true));
    go(&tracks, &mut w, 60 * 40, 0);
    let hole = Command::Prop {
        kind: prop::PUNCTURE,
        value: 2.0,
    };
    w.command(&tracks, hole);
    let mut top = 0.0_f32;
    while w.racers[0].stops == 0 && w.time < 400.0 {
        go(&tracks, &mut w, 1, 0);
        // It has to brake first.
        if w.racers[0].stops == 0 && w.time > 50.0 {
            top = top.max(w.racers[0].car.speed());
        }
    }
    println!(
        "limps at {:.0} km/h at most and stops after {:.0} s",
        3.6 * top,
        w.time
    );
    assert!(w.racers[0].stops == 1 && !w.racers[0].out && top < 50.0);
    go(&tracks, &mut w, 60 * 30, 0);
    assert!(w.racers[0].car.wheels.iter().all(|wheel| wheel.air == 1.0));
}

#[test]
fn a_bent_arm_pulls_and_a_torn_floor_presses_less() {
    use super::command::prop;
    let aside = |bent: f32| {
        let (tracks, mut w) = running(|_, _| {});
        w.command(&tracks, Command::Autopilot(false));
        w.command(&tracks, Command::Help(0b1111));
        let value = bent;
        w.command(
            &tracks,
            Command::Prop {
                kind: prop::BENT,
                value,
            },
        );
        let nose = w.racers[0].car.forward();
        go(&tracks, &mut w, 60, 60);
        let now = w.racers[0].car.forward();
        nose.cross(now).y
    };
    let [left, none, right] = [-0.5, 0.0, 0.5].map(aside);
    println!("turned by {left:.3}, {none:.3}, {right:.3} rad within a second");
    assert!((left - none) * (right - none) < 0.0 && (right - left).abs() > 0.02);
    let under = |left: f32| {
        lap(3, |r| {
            (r.under, r.worn, r.flat) = (left, [0.0; 4], [0.0; 4]);
        })
    };
    let (whole, torn) = (under(1.0), under(0.7));
    println!("{whole:.2} s with a whole floor, {torn:.2} with 70 % of it");
    assert!(torn > whole + 0.3);
}

#[test]
fn a_wheel_that_stands_gets_a_flat_spot() {
    let spots = |help: u16| {
        let (tracks, mut w) = running(|_, _| {});
        w.command(&tracks, Command::Autopilot(false));
        w.command(&tracks, Command::Help(help));
        go(&tracks, &mut w, 90, -127);
        w.racers[0].flat.iter().copied().fold(0.0, f32::max)
    };
    let (without, with) = (spots(0), spots(help::BRAKES));
    println!("flat by {without:.2} without help, {with:.2} with brakes that do not lock");
    assert!(without > 0.1 && with < 0.03, "{without} {with}");
}

#[test]
fn every_setting_of_the_garage_does_something_to_the_car() {
    // Top speed on the long straight and the best lap.
    let drive = |track: u32, front: f32, garage: Garage| {
        let tracks = World::level();
        let mut w = World::new(3, track);
        (w.wing, w.garage) = (front, garage);
        let race = Command::Race {
            laps: 3,
            place: 0,
            rivals: 0,
            level: 0.9,
        };
        w.command(&tracks, race);
        w.command(&tracks, Command::Autopilot(true));
        let mut top = 0.0_f32;
        while w.racers[0].progress.lap < 3 && w.time < 400.0 {
            go(&tracks, &mut w, 1, 0);
            top = top.max(3.6 * w.racers[0].car.speed());
        }
        (w.racers[0].clock.best, top)
    };
    let base = Garage::default();
    let all = [
        ("middle", 0.0, base),
        ("wings -1", -1.0, Garage { rear: -1.0, ..base }),
        ("wings 1", 1.0, Garage { rear: 1.0, ..base }),
        (
            "height -1",
            0.0,
            Garage {
                height: -1.0,
                ..base
            },
        ),
        (
            "height 1",
            0.0,
            Garage {
                height: 1.0,
                ..base
            },
        ),
        (
            "springs -1",
            0.0,
            Garage {
                springs: -1.0,
                ..base
            },
        ),
        (
            "springs 1",
            0.0,
            Garage {
                springs: 1.0,
                ..base
            },
        ),
        (
            "brakes -1",
            0.0,
            Garage {
                brakes: -1.0,
                ..base
            },
        ),
        (
            "brakes 1",
            0.0,
            Garage {
                brakes: 1.0,
                ..base
            },
        ),
        (
            "entry -1",
            0.0,
            Garage {
                entry: -1.0,
                ..base
            },
        ),
        ("entry 1", 0.0, Garage { entry: 1.0, ..base }),
        ("exit -1", 0.0, Garage { exit: -1.0, ..base }),
        ("exit 1", 0.0, Garage { exit: 1.0, ..base }),
        ("fuel 1", 0.0, Garage { fuel: 1.0, ..base }),
    ];
    for track in [2, 10] {
        let runs = all.map(|(name, front, garage)| (name, drive(track, front, garage)));
        for (name, (best, top)) in runs {
            println!("{track:2} {name:10} {best:.2} s, top {top:.0} km/h");
        }
        let [middle, few, much] = [runs[0].1, runs[1].1, runs[2].1];
        assert!(few.1 > middle.1 && middle.1 > much.1, "drag");
        for (name, (best, _)) in &runs[1..] {
            assert!(best.to_bits() != middle.0.to_bits(), "{name} does nothing");
            // None of them is a trap, and none a free second.
            assert!(
                (best / middle.0 - 1.0).abs() < 0.03,
                "{name}: {best} {}",
                middle.0
            );
        }
    }
}

#[test]
fn who_lies_on_the_roof_goes_on_or_is_out() {
    use racing::glam::Quat;
    for computer in [false, true] {
        let tracks = World::level();
        let mut w = World::new(3, 0);
        let race = Command::Race {
            laps: 3,
            place: 0,
            rivals: 1,
            level: 0.5,
        };
        w.command(&tracks, race);
        go(&tracks, &mut w, 60 * 12, 0);
        let i = usize::from(computer);
        let car = &mut w.racers[i].car;
        car.pos.y += 1.5;
        car.rot *= Quat::from_rotation_z(3.0);
        go(&tracks, &mut w, 60 * 12, 0);
        let r = &w.racers[i];
        assert_eq!(r.out, computer);
        assert!(computer || r.car.up().y > 0.9);
    }
}
