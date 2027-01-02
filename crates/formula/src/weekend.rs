//! Tests of the rules: stops, flags, penalties, damage, tyres for the weather, levels.

use super::command::prop;
use super::*;

fn step(w: &mut World, tracks: &Tracks) {
    w.step(
        tracks,
        &Turn::new(w.tick + 1, &[Input::default(); MAX_SEATS]),
    );
}
fn start(seed: u32, plan: Plan, laps: u8, rivals: u8, level: f32) -> (Tracks, World) {
    let tracks = World::level();
    let mut w = World::new(seed, 0);
    w.command(&tracks, Command::Sky(plan));
    let race = Command::Race {
        laps,
        place: 0,
        rivals,
        level,
    };
    w.command(&tracks, race);
    w.command(&tracks, Command::Autopilot(true));
    (tracks, w)
}
fn set(w: &mut World, tracks: &Tracks, kind: u8, value: f32) {
    w.command(tracks, Command::Prop { kind, value });
}

#[test]
fn a_stop_changes_tyres_and_wing_within_the_limit() {
    let (tracks, mut w) = start(3, Plan::Dry, 3, 0, 0.7);
    set(&mut w, &tracks, prop::WING, 0.7);
    w.command(&tracks, Command::Box(Some(Compound::Hard)));
    let pit = &tracks[0].facts.pit;
    let (mut from, mut to, mut fastest) = (0.0, 0.0, 0.0_f32);
    while w.time < 130.0 {
        let before = w.racers[0].pit;
        step(&mut w, &tracks);
        let r = &w.racers[0];
        if before != r.pit && r.pit == Pit::In {
            from = w.time;
        }
        if before == Pit::Out && r.pit == Pit::None {
            to = w.time;
        }
        let road = &tracks[0].road;
        let inside = road.gap(pit.slow[0], r.car.s) > 0.0 && road.gap(r.car.s, pit.slow[1]) > 0.0;
        if inside && w.in_pits(0) {
            fastest = fastest.max(r.car.speed());
        }
    }
    let r = &w.racers[0];
    assert_eq!((r.stops, r.compound), (1, Compound::Hard));
    assert!(
        r.car.aero == 1.0 && r.wear < 0.2,
        "{} {}",
        r.car.aero,
        r.wear
    );
    // Four seconds of it for the wing.
    assert!((6.0..10.0).contains(&r.stood), "{}", r.stood);
    assert!((18.0..36.0).contains(&(to - from)), "{}", to - from);
    assert!(fastest < pit.limit + 0.6, "{fastest}");
}

#[test]
fn who_is_out_is_shown_yellow_then_taken_away_then_green() {
    let (tracks, mut w) = start(3, Plan::Dry, 5, 6, 0.7);
    while w.time < 30.0 {
        step(&mut w, &tracks);
    }
    let last = usize::from(w.order[6]);
    assert_eq!(w.yellow | w.double, 0);
    w.racers[last].out = true;
    let (mut yellow, mut green) = (false, false);
    while w.time < 75.0 {
        step(&mut w, &tracks);
        let r = &w.racers[last];
        yellow |= !r.gone && w.yellow != 0;
        green |= r.gone && w.green != 0 && w.yellow == 0;
        if r.car.speed() < 0.3 && !r.gone {
            let (left, right) = tracks[0].road.edges(usize::from(r.car.seg), 0.5);
            let beside = r.car.d < -left.width || r.car.d > right.width;
            assert!(beside, "stands on the road: {}", r.car.d);
        }
    }
    assert!(yellow && green && w.racers[last].gone);
    assert_eq!(usize::from(w.order[6]), last);
}

#[test]
fn leaving_the_road_costs_warnings_first_then_seconds() {
    let (tracks, mut w) = start(3, Plan::Dry, 9, 0, 0.7);
    while w.time < 20.0 {
        step(&mut w, &tracks);
    }
    let mut seen = [0; 6];
    for (round, n) in seen.iter_mut().enumerate() {
        // Along the straight, a lane beyond the edge for half a second; the first time it stays inside.
        for tick in 0..100 {
            let road = &tracks[0].road;
            let s = 700.0 + 1.1 * tick as f32;
            let beyond = road.edges(road.seek(s).0, 0.5).1.width + 1.8;
            let d = if round > 0 && tick < 40 { beyond } else { 0.0 };
            let car = &mut w.racers[0].car;
            (car.pos, car.vel) = (road.at(s, d).0, car.forward() * 70.0);
            step(&mut w, &tracks);
        }
        *n = w.racers[0].warnings * 10 + w.racers[0].penalty as u8;
    }
    assert_eq!(seen, [0, 10, 20, 30, 35, 40]);
}

#[test]
fn a_blow_on_the_nose_breaks_the_wing_and_a_hard_one_ends_the_race() {
    let (tracks, mut w) = start(3, Plan::Dry, 3, 3, 0.7);
    while w.time < 12.0 {
        step(&mut w, &tracks);
    }
    let blow = |w: &mut World, hit: f32| {
        let car = &mut w.racers[1].car;
        (car.hit, car.hit_at) = (hit, car.pos + car.forward() * 2.5);
        w.damage(1);
    };
    blow(&mut w, 4.0);
    assert_eq!(w.racers[1].car.aero, 1.0);
    blow(&mut w, 8.0);
    assert!(w.racers[1].car.aero < 0.95 && !w.racers[1].out);
    blow(&mut w, 25.0);
    assert!(w.racers[1].out);
}

#[test]
fn the_player_is_not_out_after_two_hard_blows() {
    let (tracks, mut w) = start(3, Plan::Dry, 3, 3, 0.7);
    w.command(&tracks, Command::Autopilot(false));
    while w.time < 5.0 {
        step(&mut w, &tracks);
    }
    let blow = |w: &mut World| {
        let car = &mut w.racers[0].car;
        (car.hit, car.hit_at) = (25.0, car.pos + car.forward() * 2.5);
        w.damage(0);
    };
    blow(&mut w);
    blow(&mut w);
    assert!(w.racers[0].car.aero < 0.6 && !w.racers[0].out);
    (0..8).for_each(|_| blow(&mut w));
    assert!(w.racers[0].out);
}

#[test]
fn who_is_lapped_sees_blue_and_who_is_close_gets_a_boost() {
    let (tracks, mut w) = start(3, Plan::Dry, 6, 9, 0.7);
    let mut boosts = 0;
    while w.time < 160.0 {
        step(&mut w, &tracks);
        boosts += u32::from(w.racers[..10].iter().any(|r| r.boost > 0.0));
    }
    assert!(boosts > 100);
    let out = w.racers[..10].iter().filter(|r| r.out).count();
    let last = usize::from(w.order[9 - out]);
    assert!(!w.racers[last].blue);
    // Far behind, and the first right behind it.
    let first = usize::from(w.order[0]);
    w.racers[last].progress.lap -= 2;
    let s = w.racers[last].car.s;
    w.racers[first].car.s = tracks[0].road.wrap(s - 30.0);
    w.racers[first].car.vel = w.racers[first].car.forward() * 70.0;
    while w.tick % 15 != 0 {
        w.tick += 1;
    }
    w.rules(&tracks[0], w.time);
    assert!(w.racers[last].blue);
}

#[test]
fn they_start_on_the_tyres_for_the_weather() {
    let kinds = |plan, laps| {
        let (tracks, w) = start(4, plan, laps, 19, 0.7);
        let mut seen = [0; 5];
        for i in 0..CARS {
            seen[w.first_set(&tracks[0], i) as usize] += 1;
        }
        seen
    };
    let dry = kinds(Plan::Dry, 20);
    assert_eq!(dry[3] + dry[4], 0);
    assert!(dry[..3].iter().filter(|n| **n > 0).count() > 1, "{dry:?}");
    let wet = kinds(Plan::Rain, 5);
    assert_eq!(wet[0] + wet[1] + wet[2], 0, "{wet:?}");
}

#[test]
fn a_higher_level_is_faster_and_the_best_is_close_to_what_the_car_can_do() {
    let lap = |pace: f32| {
        let tracks = World::level();
        let mut w = World::new(1, 0);
        w.command(&tracks, Command::Trial);
        w.command(&tracks, Command::Autopilot(true));
        w.racers[0].skill.pace = pace;
        while w.time < 170.0 {
            step(&mut w, &tracks);
        }
        w.racers[0].clock.best
    };
    let w = World::new(1, 0);
    let of = |level| lap(w.skill(3, level).pace);
    let [slow, middle, fast] = [0.0, 0.5, 1.0].map(of);
    assert!(
        slow > middle + 4.0 && middle > fast + 1.0,
        "{slow} {middle} {fast}"
    );
    let strongest = (0..CARS).map(|i| w.skill(i, 1.0).pace).fold(0.0, f32::max);
    let (best, limit) = (lap(strongest), lap(1.12));
    assert!(best < 1.01 * limit, "{best} {limit}");
}

#[test]
fn twenty_cars_share_the_road() {
    let (tracks, mut w) = start(2, Plan::Dry, 3, 19, 0.8);
    let (mut hard, mut calm) = (0, [0_u16; CARS]);
    while w.time < 215.0 {
        step(&mut w, &tracks);
        for (r, calm) in w.racers.iter().zip(&mut calm) {
            hard += u32::from(r.calm < *calm && r.car.hit > 4.0 && !r.gone);
            *calm = r.calm;
        }
    }
    assert!(hard < 10, "{hard} hard touches");
    let out = w.racers.iter().filter(|r| r.out).count();
    assert!(out < 4, "{out} are out");
}

#[test]
fn on_paper_a_driver_is_as_fast_as_on_the_road() {
    let tracks = World::level();
    let (rivals, mut worst) = (19, 0.0_f32);
    for track in [0, 2, 4, 7, 10, 13] {
        for level in [0.0, 0.3, 0.5, 0.7, 0.9, 1.0] {
            let mut w = World::new(3, track);
            w.command(&tracks, Command::Qualify { rivals, level });
            w.command(&tracks, Command::Autopilot(true));
            let (paper, who) = (1..CARS)
                .map(|i| (w.racers[i].clock.best, i))
                .fold((999.0, 0), |a, b| if b.0 < a.0 { b } else { a });
            // The same driver, really at the wheel.
            w.racers[0].skill = w.skill(who, level);
            while w.racers[0].clock.best == 0.0 && w.time < 300.0 {
                step(&mut w, &tracks);
            }
            let road = w.racers[0].clock.best;
            let off = paper / road - 1.0;
            println!("{track:2} at level {level}: {road:.2} s, on paper {paper:.2}");
            worst = worst.max(off.abs());
        }
    }
    assert!(worst < 0.018, "{worst}");
}

#[test]
fn a_shower_waits_for_the_race() {
    let (tracks, mut w) = start(3, Plan::Shower, 5, 5, 0.7);
    let rivals = 5;
    let level = 0.7;
    w.command(&tracks, Command::Qualify { rivals, level });
    assert_eq!((w.sky.plan, w.plan), (Plan::Dry, Plan::Shower));
    let race = Command::Race {
        laps: 5,
        place: 0,
        rivals,
        level,
    };
    w.command(&tracks, race);
    assert_eq!(w.sky.plan, Plan::Shower);
}

#[test]
fn qualifying_after_a_race_lists_everybody_once_and_a_restart_keeps_its_grid() {
    let (tracks, mut w) = start(3, Plan::Dry, 3, 19, 0.7);
    while w.time < 60.0 {
        step(&mut w, &tracks);
    }
    let qualify = Command::Qualify {
        rivals: 19,
        level: 0.7,
    };
    w.command(&tracks, qualify);
    while w.time < 95.0 {
        step(&mut w, &tracks);
    }
    assert!(w.racers[0].done);
    let grid = w.order;
    let mut all = grid;
    all.sort_unstable();
    assert_eq!(all, NUMBERS);
    let again = |rivals| Command::Race {
        laps: 3,
        place: QUALIFIED,
        rivals,
        level: 0.7,
    };
    w.command(&tracks, again(19));
    assert_eq!(w.order, grid);
    while w.time < 60.0 {
        step(&mut w, &tracks);
    }
    assert_ne!(w.order, grid);
    w.command(&tracks, again(19));
    assert_eq!(w.order, grid);
    // With fewer cars the order among them stays.
    w.command(&tracks, again(5));
    let few: Vec<u8> = grid.into_iter().filter(|i| *i < 6).collect();
    assert_eq!(w.order[..6], few);
}

#[test]
fn strong_drivers_fight_without_driving_into_each_other() {
    let (tracks, mut w) = start(6, Plan::Dry, 20, 19, 0.9);
    let (mut hard, mut calm) = (0, [0_u16; CARS]);
    // Seven laps with everybody close together: a third of a race, and more than a third of its touches.
    while w.time < 490.0 {
        step(&mut w, &tracks);
        for (r, calm) in w.racers.iter().zip(&mut calm) {
            hard += u32::from(r.calm < *calm && r.car.hit > 4.0 && !r.gone);
            *calm = r.calm;
        }
    }
    let [first, last] = [w.order[0], w.order[17]].map(|i| {
        w.racers[usize::from(i)]
            .progress
            .distance(&tracks[0].road, 0.0)
    });
    assert!(hard <= 5, "{hard} hard touches");
    assert!(
        first - last < 0.75 * tracks[0].road.length(),
        "{}",
        first - last
    );
}
