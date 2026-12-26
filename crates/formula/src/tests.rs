//! Whole sessions.

use super::*;

fn run(world: &mut World, tracks: &Vec<Track>, ticks: u32, input: Input) {
    for _ in 0..ticks {
        let mut inputs = [Input::default(); MAX_SEATS];
        inputs[0] = input;
        world.step(tracks, &Turn::new(world.tick + 1, &inputs));
    }
}
fn race(tracks: &[Track], laps: u8, place: u8, rivals: u8) -> World {
    let mut world = World::new(5, 0);
    let level = 0.8;
    world.command(
        tracks,
        Command::Race {
            laps,
            place,
            rivals,
            level,
        },
    );
    world
}

#[test]
fn nobody_moves_before_the_lights_are_out() {
    let tracks = World::level();
    let mut world = race(&tracks, 1, 4, 19);
    let before = world.racers.map(|r| r.car.pos);
    let full = Input {
        y: 127,
        ..Input::default()
    };
    let mut seen = 0;
    while world.phase == Phase::Lights {
        seen = seen.max(world.lights());
        for (r, p) in world.racers.iter().zip(before) {
            assert!(r.car.pos.distance(p) < 0.1);
        }
        run(&mut world, &tracks, 1, full);
    }
    assert_eq!(seen, 5);
    run(&mut world, &tracks, 240, full);
    assert!(world.racers[0].car.speed() > 25.0);
}

#[test]
fn a_race_is_run_to_its_end_and_the_places_are_those_of_the_times() {
    let tracks = World::level();
    let mut world = race(&tracks, 2, 19, 19);
    world.autopilot = true;
    run(&mut world, &tracks, 60 * 200, Input::default());
    assert_eq!(world.phase, Phase::Finished);
    let done = world.racers.iter().filter(|r| r.done).count();
    assert_eq!(done, CARS);
    for pair in world.order.windows(2) {
        let [a, b] = [pair[0], pair[1]].map(|i| world.racers[usize::from(i)].clock.finish);
        assert!(a <= b && a > 130.0, "{a} {b}");
    }
    let best = world
        .racers
        .iter()
        .map(|r| r.clock.best)
        .fold(f32::MAX, |a, b| if b > 0.0 { a.min(b) } else { a });
    assert!((66.0..80.0).contains(&best), "{best}");
    for r in &world.racers {
        let sum: f32 = r.clock.best_sectors.iter().sum();
        assert!(r.clock.best == 0.0 || sum <= r.clock.best + 0.01);
    }
}

#[test]
fn a_trial_times_whole_laps_only() {
    let tracks = World::level();
    let mut world = World::new(1, 0);
    world.command(&tracks, Command::Trial);
    world.autopilot = true;
    run(&mut world, &tracks, 60 * 10, Input::default());
    assert_eq!(world.racers[0].clock.last, 0.0);
    run(&mut world, &tracks, 60 * 90, Input::default());
    let clock = world.racers[0].clock;
    assert!((66.0..80.0).contains(&clock.last), "{clock:?}");
    assert_eq!(clock.last, clock.best);
}

#[test]
fn help_drives_a_beginner_round() {
    // Full throttle and no steering: brakes and steering help do the rest.
    let tracks = World::level();
    let mut world = World::new(1, 0);
    world.command(&tracks, Command::Trial);
    world.command(&tracks, Command::Help(255));
    let full = Input {
        y: 127,
        ..Input::default()
    };
    run(&mut world, &tracks, 60 * 100, full);
    let clock = world.racers[0].clock;
    assert!(
        (66.0..90.0).contains(&clock.last) && !clock.cut,
        "{clock:?}"
    );
}

#[test]
fn the_same_inputs_give_the_same_race() {
    let tracks = World::level();
    let play = || {
        let mut world = race(&tracks, 3, 9, 19);
        for tick in 0..60 * 40 {
            let input = World::drive(&world, &tracks, &mut (), 0, 1);
            run(&mut world, &tracks, 1, input);
            assert_eq!(world.tick, tick + 1);
        }
        world
    };
    assert_eq!(play(), play());
    assert!(size_of::<World>() < 12_000, "{}", size_of::<World>());
}

#[test]
fn who_is_stuck_gets_back_onto_the_road() {
    let tracks = World::level();
    let mut world = World::new(1, 0);
    world.command(&tracks, Command::Trial);
    let into_the_wall = Input {
        x: 127,
        y: 127,
        ..Input::default()
    };
    run(&mut world, &tracks, 600, into_the_wall);
    world.command(&tracks, Command::Recover);
    let car = world.racers[0].car;
    assert!(car.d.abs() < 5.0 && car.speed() == 0.0 && car.up().y > 0.9);
}
