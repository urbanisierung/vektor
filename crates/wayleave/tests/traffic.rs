//! Traffic, buses and trams, on towns made for one question each.
use std::time::Instant;
use wayleave::buildings::Building;
use wayleave::fleet::{Call, Job};
use wayleave::lots::Zone;
use wayleave::maths::{V2, v2};
use wayleave::traffic::{FLOWS, SLICES};
use wayleave::transit::Wanted;
use wayleave::{City, Command, MONTH};

fn street(kind: u8, a: V2, b: V2) -> Command {
    Command::Road {
        kind,
        curve: [a, a.lerp(b, 0.5), b],
    }
}
fn build(city: &mut City, kind: u8, a: V2, b: V2) {
    city.state.economy.money = 1e9;
    city.act(&street(kind, a, b))
        .unwrap_or_else(|f| panic!("{a:?} to {b:?}: {f:?}"));
}
/// Puts people or jobs at the road nearest to a place, without asking for room.
fn settle(city: &mut City, zone: Zone, at: V2, people: u16, jobs: u16) {
    let (road, _, _) = city.state.roads.pick(at, 60.0).expect("a road");
    city.state.buildings.add(Building {
        at,
        y: 0.0,
        back: v2(0.0, 1.0),
        wide: 2,
        deep: 2,
        item: 0,
        zone: zone as u8,
        level: 1,
        floors: 3,
        seed: 1,
        road,
        built: 1.0,
        // Without homes they neither come nor go.
        homes: 0,
        people,
        jobs,
        workers: 0,
        folk: wayleave::buildings::Folk::default(),
        mood: 55,
        fire: 0,
    });
}
fn run(city: &mut City, months: u32) {
    (0..months * MONTH).for_each(|_| city.step());
}
/// A quarter of homes in the west and one of work in the east, with roads between them at these places.
fn two_quarters(people: u16, links: &[f32]) -> City {
    let mut city = City::new(10);
    let at = |x: f32, z: f32| v2(x, z) + CENTRE;
    for side in [-1.0, 1.0] {
        for i in 0..5 {
            let x = side * (300.0 + 100.0 * i as f32);
            build(&mut city, 1, at(x, -200.0), at(x, 200.0));
        }
        for j in 0..5 {
            let z = -200.0 + 100.0 * j as f32;
            build(&mut city, 1, at(side * 300.0, z), at(side * 700.0, z));
        }
    }
    for &z in links {
        build(&mut city, 0, at(-300.0, z), at(300.0, z));
    }
    // The world outside takes part only where a road is connected to it.
    city.state.roads.open(at(-700.0, -200.0));
    for i in 0..4 {
        for j in 0..4 {
            let (x, z) = (350.0 + 100.0 * i as f32, -190.0 + 100.0 * j as f32);
            settle(&mut city, Zone::Houses, at(-x, z), people / 16, 0);
            settle(&mut city, Zone::Offices, at(x, z), 0, people / 32);
        }
    }
    city
}
const CENTRE: V2 = v2(-300.0, 0.0);
fn link(city: &City, z: f32) -> f32 {
    let (id, _, _) = city.state.roads.pick(v2(0.0, z) + CENTRE, 5.0).unwrap();
    (0..4)
        .map(|f| {
            city.state.traffic.volume(2 * id as usize, f)
                + city.state.traffic.volume(2 * id as usize + 1, f)
        })
        .sum()
}
fn load(city: &City, z: f32) -> f32 {
    let (id, _, _) = city.state.roads.pick(v2(0.0, z) + CENTRE, 5.0).unwrap();
    city.state.roads.segments[id as usize]
        .as_ref()
        .unwrap()
        .load
}

#[test]
fn whoever_drives_into_a_crossing_leaves_it() {
    let mut city = two_quarters(4000, &[0.0]);
    run(&mut city, 3);
    let roads = &city.state.roads;
    let mut sums = vec![[0.0_f32; 2]; roads.nodes.len()];
    for (id, s) in roads.each() {
        for (arc, from, to) in [(2 * id, s.a, s.b), (2 * id + 1, s.b, s.a)] {
            for flow in 0..FLOWS - 2 {
                let v = city.state.traffic.volume(arc as usize, flow);
                sums[from as usize][0] += v;
                sums[to as usize][1] += v;
            }
        }
    }
    let all: f32 = sums.iter().map(|s| s[0]).sum();
    assert!(all > 5000.0, "{all}");
    for [out, into] in sums {
        assert!(
            (out - into).abs() < 0.02 * out + 5.0,
            "{into} in, {out} out"
        );
    }
}

#[test]
fn everybody_who_works_gets_there_over_the_only_road() {
    let mut city = two_quarters(4000, &[0.0]);
    run(&mut city, 3);
    let [minutes, riders, cars] = city.state.traffic.habits();
    assert!(minutes > 1.0 && minutes < 40.0, "{minutes} minutes");
    assert!(riders == 0.0 && cars > 30.0, "{riders} ride, {cars} drive");
    // 1,900 or so work over there; some walk, some share a car, and all come back.
    let cars = link(&city, 0.0);
    assert!((1500.0..9000.0).contains(&cars), "{cars} cars");
}

#[test]
fn a_second_road_halves_the_jam_on_the_first() {
    let mut one = two_quarters(9000, &[0.0]);
    let mut two = two_quarters(9000, &[-100.0, 100.0]);
    run(&mut one, 6);
    run(&mut two, 6);
    let (a, b, c) = (link(&one, 0.0), link(&two, -100.0), link(&two, 100.0));
    println!(
        "{a} against {b} and {c}; load {} against {}",
        load(&one, 0.0),
        load(&two, -100.0)
    );
    assert!(load(&one, 0.0) > 1.2);
    // Some who walked or stayed near home drive now that they can, yet nobody loses half the time any more.
    assert!(b < 0.75 * a && c < 0.75 * a, "{a} against {b} and {c}");
    let lost = |load: f32| wayleave::traffic::Traffic::slower(load) - 1.0;
    assert!(lost(load(&two, -100.0)) < 0.5 * lost(load(&one, 0.0)));
}

#[test]
fn a_new_road_beside_a_full_one_takes_its_share_within_a_month() {
    let mut city = two_quarters(9000, &[0.0]);
    run(&mut city, 4);
    let before = link(&city, 0.0);
    let at = |x: f32| v2(x, 100.0) + CENTRE;
    build(&mut city, 0, at(-300.0), at(300.0));
    run(&mut city, 1);
    let after = link(&city, 0.0);
    assert!(after < 0.75 * before, "{before}, then {after}");
}

#[test]
fn a_bus_line_takes_cars_off_its_street_and_costs_and_earns() {
    let mut city = two_quarters(9000, &[0.0]);
    run(&mut city, 4);
    let before = link(&city, 0.0);
    let stops = [-650.0, -450.0, -320.0, 320.0, 450.0, 650.0].map(|x| v2(x, 0.0) + CENTRE);
    let line = |vehicles| {
        Command::Line(Wanted {
            line: None,
            kind: 0,
            vehicles,
            fare: 1.0,
            stops: stops.to_vec(),
        })
    };
    city.act(&line(16)).unwrap();
    run(&mut city, 4);
    let after = link(&city, 0.0);
    let l = city.state.transit.lines[0].as_ref().unwrap();
    println!(
        "{before} cars, then {after}; {} ride, {} full, {} s, {:?}",
        l.riders(),
        l.full,
        l.headway(),
        city.state.traffic.habits()
    );
    assert!(after < 0.85 * before, "{before}, then {after}");
    assert!(l.riders() > 500.0);
    let [fares, upkeep] = city.state.transit.month();
    assert!(fares > 0.0 && upkeep > 0.0);
    // Without it everybody drives again.
    city.act(&Command::Line(Wanted {
        line: Some(0),
        kind: 0,
        vehicles: 0,
        fare: 0.0,
        stops: vec![],
    }))
    .unwrap();
    run(&mut city, 3);
    assert!(link(&city, 0.0) > 0.93 * before);
}

#[test]
fn few_buses_for_thousands_are_full() {
    let full = |vehicles| {
        let mut city = two_quarters(30000, &[0.0]);
        let stops = [-650.0, -450.0, 450.0, 650.0].map(|x| v2(x, 0.0) + CENTRE);
        let line = Command::Line(Wanted {
            line: None,
            kind: 0,
            vehicles,
            fare: 0.0,
            stops: stops.to_vec(),
        });
        city.act(&line).unwrap();
        run(&mut city, 4);
        city.state.transit.lines[0].as_ref().unwrap().full
    };
    let (few, many) = (full(3), full(30));
    println!("{few} against {many}");
    assert!(few > 0.25 && many < 0.7 * few, "{few} against {many}");
}

#[test]
fn a_city_with_buses_goes_on_from_a_save_as_if_nothing_had_been() {
    let mut one = two_quarters(5000, &[0.0]);
    let stops = [-650.0, -450.0, 450.0, 650.0].map(|x| v2(x, 0.0) + CENTRE);
    one.act(&Command::Line(Wanted {
        line: None,
        kind: 0,
        vehicles: 5,
        fare: 1.0,
        stops: stops.to_vec(),
    }))
    .unwrap();
    (0..5000).for_each(|_| one.step());
    let mut two = City::load(&one.save()).expect("it was just saved");
    assert_eq!(one.hash(), two.hash());
    run(&mut one, 3);
    run(&mut two, 3);
    assert_eq!(one.hash(), two.hash());
}

#[test]
fn a_clicked_road_tells_who_drives_there() {
    let mut city = two_quarters(5000, &[0.0]);
    run(&mut city, 3);
    let (id, _, _) = city.state.roads.pick(CENTRE, 5.0).unwrap();
    let mut out = Vec::new();
    city.state.traffic.who(&city.state.roads, id, &mut out);
    assert!(out.len() >= 5 * 8, "{}", out.len());
    for trip in out.chunks(5) {
        let f = |i: usize| f32::from_bits(trip[i]) - CENTRE.x;
        // Out in the morning along it, or from the other side: always across the middle.
        assert!(f(1) * f(3) <= 0.0, "{} to {}", f(1), f(3));
    }
    out.clear();
    city.state.traffic.words(&city.state.roads, &mut out);
    assert_eq!(
        out.len(),
        city.state.roads.each().count() * (9 + 2 * SLICES)
    );
}

/// Places and headings of all vehicles by number.
fn vehicles(city: &City) -> std::collections::BTreeMap<u32, [f32; 4]> {
    let mut out = Vec::new();
    let s = &city.state;
    s.fleet.words(&s.roads, &city.land, &s.transit, &mut out);
    let f = |w: &[u32], i: usize| f32::from_bits(w[i]);
    out.chunks(8)
        .map(|w| (w[0], [f(w, 2), f(w, 4), f(w, 5), f(w, 6)]))
        .collect()
}
#[test]
fn trams_and_buses_glide_round_corners_and_stand_at_stops() {
    let mut city = two_quarters(4000, &[]);
    let avenues = city.state.roads.segments.iter_mut().flatten();
    avenues.for_each(|s| s.kind = wayleave::roads::BOULEVARD);
    build(
        &mut city,
        0,
        v2(-300.0, 0.0) + CENTRE,
        v2(300.0, 0.0) + CENTRE,
    );
    for (kind, z) in [(0, 0.0), (1, 100.0)] {
        let stops = [(-690.0, z), (-500.0, z), (-310.0, z), (-300.0, -150.0)];
        let line = Command::Line(Wanted {
            line: None,
            kind,
            vehicles: 4,
            fare: 1.0,
            stops: stops.iter().map(|&(x, z)| v2(x, z) + CENTRE).collect(),
        });
        city.act(&line).unwrap();
    }
    city.step();
    let mut before = vehicles(&city);
    assert_eq!(before.len(), 4 + 4 * 4);
    let mut stood = 0;
    for tick in 0..60 * 120 {
        city.step();
        let now = vehicles(&city);
        for (id, a) in &now {
            let b = &before[id];
            let moved = v2(a[0] - b[0], a[1] - b[1]).length();
            assert!(moved < 0.6, "{id:x} jumps {moved} m at {tick}");
            let turned = (v2(a[2].cos(), a[2].sin()) - v2(b[2].cos(), b[2].sin())).length();
            assert!(turned < 0.35, "{id:x} spins {turned} at {tick}");
            stood += u32::from(a[3] < 0.01);
        }
        before = now;
    }
    assert!(stood > 1000);
}

#[test]
fn a_fire_engine_comes_and_goes_home_and_needs_longer_through_a_jam() {
    let arrive = |people: u16| {
        let mut city = two_quarters(people, &[0.0]);
        run(&mut city, 3);
        let s = &mut city.state;
        let ids: Vec<u32> = s.buildings.each().map(|b| b.0).collect();
        // From one end to the other.
        let call = Call {
            job: Job::Fire,
            from: ids[0],
            to: ids[1],
            work: 2.0,
            tour: 0,
        };
        let there = s.fleet.call(&s.roads, &s.buildings, &s.traffic, call);
        assert!(there);
        let ticks = (0..60 * 600)
            .find(|_| {
                city.step();
                let done = city.state.fleet.take();
                done.iter().any(|d| d.job == Job::Fire && d.to == ids[1])
            })
            .expect("it arrives");
        assert!((0..60 * 600).any(|_| {
            city.step();
            city.state.fleet.out(ids[0]) == 0
        }));
        ticks as f32 / 60.0
    };
    let (quiet, jam) = (arrive(500), arrive(14000));
    println!("{quiet} s, {jam} s in the jam");
    assert!(
        (25.0..150.0).contains(&quiet) && jam > 1.05 * quiet,
        "{quiet} s, {jam} s"
    );
}

#[test]
fn a_road_torn_up_under_vehicles_leaves_nobody_in_the_air() {
    let mut city = two_quarters(4000, &[0.0, 100.0]);
    let stops = [-650.0, -310.0, 310.0, 650.0].map(|x| v2(x, 0.0) + CENTRE);
    let line = Wanted {
        line: None,
        kind: 0,
        vehicles: 8,
        fare: 1.0,
        stops: stops.to_vec(),
    };
    city.act(&Command::Line(line)).unwrap();
    run(&mut city, 1);
    city.act(&Command::Remove { at: CENTRE }).unwrap();
    run(&mut city, 1);
    // The other road is long way round, but it is one.
    assert_eq!(vehicles(&city).len(), 8);
    city.act(&Command::Remove {
        at: v2(0.0, 100.0) + CENTRE,
    })
    .unwrap();
    run(&mut city, 1);
    assert_eq!(vehicles(&city).len(), 0);
}

/// `cargo test --release -p wayleave --test traffic -- --ignored --nocapture`
#[test]
#[ignore = "measures"]
fn a_city_of_a_hundred_thousand_stays_fast() {
    let mut city = City::new(10);
    city.state.economy.money = 1e9;
    let n = 34;
    let at = |i: i32| -1700.0 + 100.0 * i as f32;
    let started = Instant::now();
    let mut faults = std::collections::BTreeMap::new();
    for i in 0..n {
        let kind = u8::from(i % 5 == 0);
        for j in 0..n - 1 {
            for (a, b) in [
                (v2(at(i), at(j)), v2(at(i), at(j + 1))),
                (v2(at(j), at(i)), v2(at(j + 1), at(i))),
            ] {
                if let Err(fault) = city.act(&street(kind, a, b)) {
                    *faults.entry(fault as u8).or_insert(0) += 1;
                }
            }
        }
    }
    println!("faults {faults:?}");
    let roads = city.state.roads.each().count();
    println!("{roads} roads in {:?}", started.elapsed());
    let first = city.state.roads.nodes.iter().flatten().next().unwrap().at;
    city.state.roads.open(first);
    for i in 0..n - 1 {
        for j in 0..n - 1 {
            let p = v2(at(i) + 50.0, at(j) + 20.0);
            if city.state.roads.pick(p, 60.0).is_some() {
                let work = (i / 6 + j / 6) % 2 == 0;
                settle(&mut city, Zone::Flats, p, 95, 0);
                settle(
                    &mut city,
                    if work { Zone::Offices } else { Zone::Shops },
                    p,
                    0,
                    45,
                );
            }
        }
    }
    for k in 0..20 {
        let z = at(5 * (k % 7));
        let stops = (0..12)
            .map(|i| v2(at(3 * i) - 40.0, z))
            .filter(|p| city.state.roads.pick(*p, 20.0).is_some());
        let line = Command::Line(Wanted {
            line: None,
            kind: 0,
            vehicles: 12,
            fare: 1.0,
            stops: stops.collect(),
        });
        let started = Instant::now();
        let done = city.act(&line);
        if k < 3 {
            println!("line {done:?} in {:?}", started.elapsed());
        }
    }
    let (mut worst, mut slow) = (0.0_f64, 0);
    let started = Instant::now();
    let ticks = 2 * MONTH;
    for _ in 0..ticks {
        let one = Instant::now();
        let s = &mut city.state;
        s.traffic.step(&mut s.roads, &s.buildings, &mut s.transit);
        s.fleet
            .step(&s.roads, &s.buildings, &s.traffic, &mut s.transit);
        let ms = one.elapsed().as_secs_f64() * 1e3;
        worst = worst.max(ms);
        slow += u32::from(ms > 1.5);
    }
    println!(
        "{} people, mean {:.3} ms, worst {worst:.2} ms, {slow} over 1.5; {:?}; saved {} KB",
        city.state
            .buildings
            .each()
            .map(|b| u32::from(b.1.people))
            .sum::<u32>(),
        started.elapsed().as_secs_f64() * 1e3 / f64::from(ticks),
        city.state.traffic.habits(),
        city.save().len() / 1024
    );
}

fn item(name: &str) -> u8 {
    use wayleave::buildings::CATALOG;
    CATALOG.iter().position(|i| i.name == name).unwrap() as u8 + 1
}

#[test]
fn nobody_drives_the_wrong_way_down_a_one_way_street() {
    for turn in 0..2 {
        one_way(turn);
    }
}
fn one_way(turn: usize) {
    let mut city = City::new(10);
    let at = |x: f32, z: f32| v2(x, z) + CENTRE;
    // A ring, one side of it one-way: east to west.
    build(&mut city, 6, at(200.0, 0.0), at(-200.0, 0.0));
    build(&mut city, 0, at(-200.0, 0.0), at(-200.0, 200.0));
    build(&mut city, 0, at(-200.0, 200.0), at(200.0, 200.0));
    build(&mut city, 0, at(200.0, 200.0), at(200.0, 0.0));
    settle(&mut city, Zone::Shops, at(-100.0, 15.0), 0, 5);
    settle(&mut city, Zone::Shops, at(100.0, 15.0), 0, 5);
    let ids: Vec<u32> = city.state.buildings.each().map(|b| b.0).collect();
    let s = &mut city.state;
    let call = Call {
        job: Job::Police,
        from: ids[turn],
        to: ids[1 - turn],
        work: 1.0,
        tour: 0,
    };
    assert!(s.fleet.call(&s.roads, &s.buildings, &s.traffic, call));
    let first = |city: &City| vehicles(city).values().next().map(|a| v2(a[0], a[1]));
    let mut before = first(&city).unwrap().x;
    for _ in 0..12_000 {
        city.step();
        let Some(p) = first(&city) else {
            return;
        };
        if (p.z - CENTRE.z).abs() < 6.0 && (p.x - CENTRE.x).abs() < 180.0 {
            assert!(p.x <= before + 0.01, "{} after {before}", p.x);
        }
        before = p.x;
    }
    panic!("it never came home");
}

#[test]
fn a_fire_calls_an_engine_from_the_nearest_house() {
    let mut city = two_quarters(500, &[0.0]);
    settle(&mut city, Zone::None, v2(-310.0, 15.0) + CENTRE, 0, 16);
    settle(&mut city, Zone::None, v2(610.0, 15.0) + CENTRE, 0, 16);
    let mut near = None;
    for (id, slot) in city.state.buildings.list.iter_mut().enumerate() {
        let Some(b) = slot.as_mut().filter(|b| b.zone() == Zone::None) else {
            continue;
        };
        b.item = item("fire-house");
        near = near.or(Some(id as u32));
    }
    let burns = city.state.buildings.list.iter_mut().flatten();
    burns
        .filter(|b| b.item == 0)
        .take(1)
        .for_each(|b| b.fire = 1);
    let s = &mut city.state;
    s.fleet.day(&s.roads, &s.buildings, &s.traffic);
    s.fleet.day(&s.roads, &s.buildings, &s.traffic);
    let engines = |s: &wayleave::city::State| {
        let all = s.buildings.each();
        all.map(|(id, _)| s.fleet.out(id)).sum::<usize>()
    };
    // One engine, though two days have passed.
    assert_eq!((s.fleet.out(near.unwrap()), engines(s)), (1, 1));
}

#[test]
fn a_bus_on_a_bridge_drives_on_its_deck_and_a_tram_needs_rails() {
    let mut city = two_quarters(500, &[0.0]);
    let stops = [-650.0, -450.0, 450.0, 650.0].map(|x| v2(x, 0.0) + CENTRE);
    let line = |kind| {
        Command::Line(Wanted {
            line: None,
            kind,
            vehicles: 12,
            fare: 1.0,
            stops: stops.to_vec(),
        })
    };
    assert!(city.act(&line(1)).is_err());
    city.act(&line(0)).unwrap();
    let (id, _, _) = city.state.roads.pick(CENTRE, 5.0).unwrap();
    let road = city.state.roads.segments[id as usize].as_mut().unwrap();
    road.form = wayleave::roads::form::BRIDGE;
    road.y = [road.y[0], road.y[1] + 30.0, road.y[2]];
    let mut high = 0.0_f32;
    let mut out = Vec::new();
    for _ in 0..60 {
        run(&mut city, 1);
        wayleave::draw::query(&city, 7, 0, &mut out);
        for v in out.chunks(8) {
            let [x, y, z] = [2, 3, 4].map(|i| f32::from_bits(v[i]));
            high = high.max(y - city.land.height(x, z));
        }
    }
    assert!((8.0..20.0).contains(&high), "{high}");
}
