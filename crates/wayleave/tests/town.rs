//! A first town, played by commands.
use wayleave::lots::Zone;
use wayleave::maths::{V2, v2};
use wayleave::{City, Command, Fault};

fn road(kind: u8, a: V2, b: V2) -> Command {
    Command::Road {
        kind,
        curve: [a, a.lerp(b, 0.5), b],
    }
}
/// A main street from the end of the highway with six streets across, all zoned.
fn town() -> City {
    let mut city = City::new(1);
    let start = v2(-1500.0, -200.0);
    city.act(&road(1, start, v2(-900.0, -200.0))).unwrap();
    for i in 0..6 {
        let x = -1440.0 + 100.0 * i as f32;
        city.act(&road(0, v2(x, -420.0), v2(x, 20.0))).unwrap();
    }
    for (zone, x) in [
        (Zone::Houses, -1400.0),
        (Zone::Shops, -1180.0),
        (Zone::Industry, -960.0),
    ] {
        city.act(&Command::Zone {
            zone,
            radius: 170.0,
            places: vec![v2(x, -200.0)],
        })
        .unwrap();
    }
    city.state.economy.money += 20_000.0;
    for (item, x) in [(0, -1470.0), (1, -1000.0)] {
        let at = v2(x, 0.0);
        city.act(&Command::Place { item, at }).unwrap();
    }
    city
}
fn run(city: &mut City, steps: u32) {
    (0..steps).for_each(|_| city.step());
}

#[test]
fn crossing_roads_meet() {
    let city = town();
    let roads = &city.state.roads;
    // The highway, seven parts of the main street, six streets in two halves.
    assert_eq!(roads.each().count(), 1 + 7 + 12);
    assert!(roads.each().all(|(_, s)| s.connected));
}

#[test]
fn a_town_grows_and_earns() {
    let mut city = town();
    run(&mut city, 60 * 400);
    let e = &city.state.economy;
    assert!(e.people > 150, "{} people", e.people);
    assert!(e.jobs > 60, "{} jobs", e.jobs);
    // Half a year, because a month has its moods: 1 income, 2 expenses.
    let half = &e.past[e.past.len() - 6..];
    let sum = |k: usize| half.iter().map(|m| m[k]).sum::<f32>();
    assert!(sum(1) > sum(2), "{} in, {} out", sum(1), sum(2));
}

#[test]
fn buildings_stand_on_their_own_ground() {
    let mut city = town();
    run(&mut city, 60 * 120);
    let all: Vec<_> = city.state.buildings.each().collect();
    for (i, a) in &all {
        for (j, b) in &all {
            assert!(i == j || !a.covers(b.at, 0.0), "{i} and {j}");
        }
        assert!(!city.land.wet(a.at.x, a.at.z));
    }
}

#[test]
fn the_same_commands_give_the_same_city_and_a_saved_one_goes_on() {
    let (mut one, mut two) = (town(), town());
    run(&mut one, 3000);
    run(&mut two, 1500);
    let mut two = City::load(&two.save()).expect("it was just saved");
    run(&mut two, 1500);
    assert_eq!(one.hash(), two.hash());
}

#[test]
fn what_cannot_be_done_says_why_and_costs_nothing() {
    let mut city = City::new(1);
    let money = city.state.economy.money;
    let faults = [
        (road(0, v2(0.0, 0.0), v2(4.0, 0.0)), Fault::Short),
        (road(0, v2(0.0, 0.0), v2(5000.0, 0.0)), Fault::Outside),
        (
            Command::Remove {
                at: v2(100.0, 100.0),
            },
            Fault::Nothing,
        ),
        (
            Command::Place {
                item: 0,
                at: v2(-600.0, 800.0),
            },
            Fault::NoRoad,
        ),
    ];
    for (command, fault) in faults {
        assert_eq!(city.act(&command), Err(fault));
    }
    assert_eq!(city.state.economy.money, money);
}

#[test]
fn a_road_taken_away_frees_its_plots() {
    let mut city = town();
    run(&mut city, 60 * 60);
    let before = city.state.buildings.each().count();
    city.act(&Command::Remove {
        at: v2(-1440.0, -100.0),
    })
    .unwrap();
    assert!(city.state.buildings.each().count() <= before);
    city.act(&road(0, v2(-1440.0, -200.0), v2(-1440.0, 20.0)))
        .unwrap();
    assert!(city.state.roads.each().all(|(_, s)| s.connected));
}

#[test]
fn what_is_placed_stands_level() {
    let mut city = City::new(15);
    city.state.story.rich = true;
    let mut placed = 0;
    // Streets on whatever slope the fjord offers.
    for i in 0..12 {
        for k in 0..12 {
            let a = v2(-1800.0 + 300.0 * i as f32, -1800.0 + 300.0 * k as f32);
            let b = a + v2(160.0, 0.0);
            let curve = [a, a.lerp(b, 0.5), b];
            if city.act(&Command::Road { kind: 0, curve }).is_err() {
                continue;
            }
            let at = a.lerp(b, 0.5) + v2(0.0, 25.0);
            placed += usize::from(city.act(&Command::Place { item: 14, at }).is_ok());
        }
    }
    assert!(placed > 5, "{placed}");
    for (_, b) in city.state.buildings.each() {
        for (u, w) in [(0.0, 0.0), (0.45, 0.4), (-0.45, 0.4), (0.45, -0.3)] {
            let p = b.at
                + b.back.right() * (u * f32::from(b.wide) * 8.0)
                + b.back * (w * f32::from(b.deep) * 8.0);
            let off = city.land.height(p.x, p.z) - b.y;
            assert!(off.abs() < 1.2, "{off} at {u} {w}");
        }
    }
}
