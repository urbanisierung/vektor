//! Roads: shapes, bridges, crossings, undo, and thousands of them by chance.
use wayleave::junctions::{self, Junction};
use wayleave::lots::{PLOT, Zone};
use wayleave::maths::{Rng, V2, v2};
use wayleave::roads::{self, KINDS, PAVEMENT, STUB, form};
use wayleave::ways::{Hint, straight, wish};
use wayleave::{City, Command, Fault};

fn rich(map: u32) -> City {
    let mut city = City::new(map);
    city.state.economy.money = 8e6;
    city
}
fn road(kind: u8, a: V2, b: V2) -> Command {
    Command::Road {
        kind,
        curve: straight(a, b),
    }
}
fn path(kind: u8, wish: u8, places: &[V2]) -> Command {
    Command::Path {
        kind,
        wish,
        places: places.to_vec(),
    }
}
fn count(city: &City, form: u8) -> usize {
    let all = city.state.roads.each();
    all.filter(|(_, s)| s.form == form).count()
}
/// All that a deed changes, but for the traffic, which has to find its ways anew.
#[allow(clippy::type_complexity)]
fn built(
    city: &City,
) -> (
    Vec<Option<roads::Node>>,
    Vec<Option<roads::Segment>>,
    Vec<u8>,
    Vec<f32>,
    Vec<u8>,
) {
    let r = &city.state.roads;
    let land = &city.land;
    (
        r.nodes.clone(),
        r.segments.clone(),
        city.zones.0.clone(),
        land.heights.clone(),
        land.cover.clone(),
    )
}
/// What must always hold.
fn sound(city: &City) {
    let r = &city.state.roads;
    for (id, s) in r.each() {
        for (node, end, y) in [(s.a, 0, s.y[0]), (s.b, 2, s.y[2])] {
            let n = r.nodes[node as usize].as_ref().expect("a loose end");
            assert_eq!(n.at, s.curve[end], "{id}");
            assert!((n.y - y).abs() < 0.01, "{id}: {} and {y}", n.y);
        }
        assert!(s.length >= STUB * 0.9, "{id}: a stub of {}", s.length);
        for (o, t) in r.each().filter(|(o, _)| *o > id) {
            if (s.a, s.b) == (t.a, t.b) || (s.a, s.b) == (t.b, t.a) {
                let m = roads::at(&s.curve, 0.5);
                let apart = roads::nearest(&t.curve, m).1;
                assert!(
                    apart > 4.0 || s.ground() != t.ground(),
                    "{id} and {o} lie on each other: {s:?} {t:?}"
                );
            }
            if s.ground() && t.ground() && s.what().rail == t.what().rail {
                for (u, v) in roads::meets(&s.curve, &t.curve) {
                    let p = roads::at(&s.curve, u);
                    let near = |c: &[V2; 3]| (c[0] - p).length().min((c[2] - p).length());
                    assert!(
                        near(&s.curve) < 2.0 && near(&t.curve) < 2.0,
                        "{id} and {o} cross without meeting at {p:?} ({u}, {v}): {s:?} {t:?}"
                    );
                }
            }
        }
    }
    for (n, node) in r.nodes.iter().enumerate() {
        if node.is_some() {
            assert!(r.arms(n as u32).count() > 0, "node {n} is left over");
        }
    }
    for strip in &city.strips {
        for p in strip.plots.iter().filter(|p| p.fit) {
            let far = v2(20.0, 20.0);
            for (id, s) in r.near(p.at - far, p.at + far) {
                if s.form == form::TUNNEL {
                    continue;
                }
                let away = roads::nearest(&s.curve, p.at).1;
                let clear = s.half() + PAVEMENT + PLOT * 0.4;
                assert!(away > clear, "a plot {away} beside road {id}");
            }
        }
    }
}

#[test]
fn a_road_over_the_river_is_a_bridge_with_room_below() {
    let mut city = rich(1);
    // Somewhere along the river, from bank to bank.
    let (mut built, mut dear) = (0, 0.0);
    for k in 0..40 {
        let z = -1900.0 + 95.0 * k as f32;
        let wet: Vec<f32> = (-240..240)
            .map(|i| i as f32 * 8.0)
            .filter(|&x| city.land.wet(x, z))
            .collect();
        let (Some(&a), Some(&b)) = (wet.first(), wet.last()) else {
            continue;
        };
        if b - a > 400.0 {
            continue;
        }
        let money = city.state.economy.money;
        let c = path(0, wish::FREE, &[v2(a - 130.0, z), v2(b + 130.0, z)]);
        if city.act(&c).is_ok() {
            built += 1;
            dear = (money - city.state.economy.money) / (b - a + 260.0);
        }
    }
    assert!(built > 3, "{built} bridges");
    assert!(dear > 20.0, "{dear} a metre");
    let mut over = 0;
    for (id, s) in city.state.roads.each() {
        for i in 1..20 {
            let t = i as f32 / 20.0;
            let p = roads::at(&s.curve, t);
            if s.ground() {
                assert!(!city.land.wet(p.x, p.z), "{id} lies in the water");
            } else if city.land.wet(p.x, p.z) && (0.2..0.8).contains(&t) {
                over += 1;
                assert!(s.height(&city.land, t) > 1.0, "{id} is flooded");
            }
        }
    }
    assert!(over > 20);
    sound(&city);
}

#[test]
fn a_highway_passes_over_a_street_and_a_level_can_be_asked_for() {
    let mut city = rich(1);
    let at = v2(-1100.0, -200.0);
    city.act(&road(0, at - v2(0.0, 250.0), at + v2(0.0, 250.0)))
        .unwrap();
    city.act(&path(2, 0, &[at - v2(300.0, 60.0), at + v2(300.0, -60.0)]))
        .unwrap();
    assert_eq!(count(&city, form::BRIDGE), 1);
    city.act(&path(
        0,
        wish::UNDER,
        &[at + v2(-300.0, 120.0), at + v2(300.0, 120.0)],
    ))
    .unwrap();
    assert_eq!(count(&city, form::TUNNEL), 1);
    // The street is still in one piece, and one below the other has room.
    let (_, bridge) = city
        .state
        .roads
        .each()
        .find(|(_, s)| s.form == form::BRIDGE)
        .unwrap();
    let (t, _) = roads::nearest(&bridge.curve, at - v2(0.0, 60.0));
    let y = bridge.height(&city.land, t);
    let p = roads::at(&bridge.curve, t);
    assert!(y - city.land.height(p.x, p.z) > 5.0);
    sound(&city);
}

#[test]
fn a_street_may_cross_where_a_highway_ends() {
    let mut city = rich(1);
    let end = v2(-1500.0, -200.0);
    let street = road(0, end + v2(0.0, -100.0), end + v2(0.0, 100.0));
    assert_eq!(city.act(&street), Ok(()));
    assert_eq!(count(&city, form::BRIDGE), 0);
}

#[test]
fn a_new_road_follows_what_is_there() {
    let mut city = rich(1);
    let a = v2(-1400.0, -200.0);
    city.act(&road(0, a, a + v2(400.0, 0.0))).unwrap();
    let from = a + v2(100.0, 3.0);
    let shape = city.shape_of(&road(0, from, a + v2(108.0, 130.0))).unwrap();
    let [p, _, q] = shape.lines[0][0];
    assert!(
        (p.z + 200.0).abs() < 0.1 && (q.x - p.x).abs() < 0.1,
        "{p:?} {q:?}"
    );
    let long = (q - p).length();
    assert!((long / 8.0 - (long / 8.0).round()).abs() < 0.01, "{long}");
    assert!(
        shape
            .guides
            .iter()
            .any(|g| g.what == Hint::Angle && g.value == 90.0)
    );
    // Whoever wants none of it gets none.
    let free = path(0, wish::FREE, &[from, a + v2(108.0, 130.0)]);
    let [_, _, q] = city.shape_of(&free).unwrap().lines[0][0];
    assert_eq!(q, a + v2(108.0, 130.0));
    // One beside the first keeps whole plots between the two.
    let shape = city
        .shape_of(&road(0, a + v2(50.0, 92.0), a + v2(300.0, 93.0)))
        .unwrap();
    assert!(
        shape.guides.iter().any(|g| g.what == Hint::Beside),
        "{:?}",
        shape.guides
    );
}

#[test]
fn a_hand_draws_few_curves() {
    let mut city = rich(1);
    let mut rng = Rng::new(5);
    let places: Vec<V2> = (0..60)
        .map(|i| {
            let x = i as f32 * 10.0;
            let shake = v2(rng.share() - 0.5, rng.share() - 0.5) * 3.0;
            v2(-1400.0 + x, -200.0 + 60.0 * (x / 95.0).sin()) + shake
        })
        .collect();
    let command = path(0, wish::HAND, &places);
    let curves = city.shape_of(&command).unwrap().lines[0].clone();
    assert!((3..=9).contains(&curves.len()), "{} curves", curves.len());
    for p in &places {
        let away = curves
            .iter()
            .map(|c| roads::nearest(c, *p).1)
            .fold(f32::MAX, f32::min);
        assert!(away < 9.0, "{away}");
    }
    for w in curves.windows(2) {
        let (a, b) = (roads::way(&w[0], 1.0), roads::way(&w[1], 0.0));
        assert!(a.dot(b) > 0.95, "a kink");
    }
    city.act(&command).unwrap();
    sound(&city);
}

#[test]
fn a_grid_is_one_deed() {
    let mut city = rich(1);
    let a = v2(-1500.0, -700.0);
    let command = Command::Grid {
        kind: 0,
        wish: 0,
        from: a,
        to: a + v2(400.0, 300.0),
        turn: 0.1,
        size: v2(95.0, 95.0),
    };
    let before = city.state.roads.each().count();
    let money = city.state.economy.money;
    city.act(&command).unwrap();
    // Five blocks by three: all places but the corners have more than two arms.
    let r = &city.state.roads;
    let nodes = (0..r.nodes.len() as u32).filter(|&n| r.nodes[n as usize].is_some());
    assert_eq!(nodes.filter(|&n| r.arms(n).count() > 2).count(), 6 * 4 - 4);
    sound(&city);
    // Another beside it, along its edge: no street twice.
    let next = Command::Grid {
        kind: 0,
        wish: 0,
        from: a + v2(1.0, 2.0),
        to: a + v2(-10.0, -200.0) + v2(200.0, 0.0),
        turn: 0.1,
        size: v2(95.0, 95.0),
    };
    city.act(&next).unwrap();
    sound(&city);
    city.act(&Command::Undo).unwrap();
    city.act(&Command::Undo).unwrap();
    assert_eq!(city.state.roads.each().count(), before);
    assert_eq!(city.state.economy.money, money);
}

#[test]
fn a_street_becomes_an_avenue_and_the_houses_stay() {
    let mut city = rich(1);
    let a = v2(-1400.0, -200.0);
    city.act(&road(0, a, a + v2(300.0, 0.0))).unwrap();
    let zone = Command::Zone {
        zone: Zone::Houses,
        radius: 60.0,
        places: vec![a + v2(150.0, 0.0)],
    };
    city.act(&zone).unwrap();
    city.act(&road(0, v2(-1500.0, -200.0), a)).unwrap();
    (0..60 * 25).for_each(|_| city.step());
    let houses = city.state.buildings.each().count();
    assert!(houses > 5, "{houses}");
    let up = Command::Upgrade {
        kind: 1,
        at: a + v2(150.0, 2.0),
    };
    city.act(&up).unwrap();
    assert_eq!(city.state.buildings.each().count(), houses);
    for (_, b) in city.state.buildings.each() {
        for i in 0..=40 {
            let p = a + v2(7.5 * i as f32, 0.0);
            assert!(!b.covers(p, KINDS[1].width / 2.0), "a house on the road");
        }
    }
    sound(&city);
    city.act(&Command::Undo).unwrap();
    assert_eq!(city.state.buildings.each().count(), houses);
}

#[test]
fn a_crossing_becomes_a_roundabout() {
    let mut city = rich(1);
    let at = v2(-1200.0, -200.0);
    city.act(&road(0, at - v2(150.0, 0.0), at + v2(150.0, 0.0)))
        .unwrap();
    city.act(&road(0, at - v2(0.0, 150.0), at + v2(0.0, 150.0)))
        .unwrap();
    let r = &city.state.roads;
    let node = r.crossing(at, 10.0).unwrap();
    assert_eq!(junctions::judge(r, node).0, Junction::Equal);
    let circle = Command::Circle { at, radius: 18.0 };
    let first = city.state.roads.each().count();
    city.act(&circle).unwrap();
    sound(&city);
    let r = &city.state.roads;
    let ring: Vec<_> = r.each().filter(|(_, s)| s.ring).collect();
    assert!(ring.len() >= 4);
    for (_, s) in &ring {
        // Against the clock: the middle lies to the left of who drives.
        let ahead = roads::way(&s.curve, 0.5);
        assert!(ahead.cross(at - roads::at(&s.curve, 0.5)) < 0.0);
        // Each goes on in the next.
        assert!(ring.iter().any(|(_, o)| o.a == s.b));
        assert!(r.arms(s.a).count() >= 2);
    }
    city.act(&Command::Undo).unwrap();
    assert_eq!(city.state.roads.each().count(), first);
    sound(&city);
}

#[test]
fn what_cannot_be_drawn_says_why_and_where() {
    let mut city = rich(1);
    let a = v2(-1400.0, -200.0);
    city.act(&road(0, a, a + v2(300.0, 0.0))).unwrap();
    let at = |c: &Command| city.weigh(c).err().unwrap();
    let (fault, p) = at(&path(0, wish::FREE, &[a, a + v2(250.0, 30.0)]));
    assert_eq!(fault, Fault::Sharp);
    assert!((p - a).length() < 2.0);
    let beside = path(0, wish::FREE, &[a + v2(20.0, 8.2), a + v2(280.0, 8.2)]);
    assert!(matches!(at(&beside).0, Fault::Occupied | Fault::Sharp));
    let bent = path(
        0,
        wish::FREE,
        &[
            a + v2(0.0, 200.0),
            a + v2(200.0, 200.0),
            a + v2(10.0, 206.0),
        ],
    );
    assert_eq!(at(&bent).0, Fault::Sharp);
}

/// 2,000 roads and removals by chance, on a land with hills and water.
#[test]
fn a_thousand_hands_leave_a_sound_net_and_all_can_be_taken_back() {
    for map in [1, 11] {
        let mut city = rich(map);
        city.state.economy.money = 8e6;
        let mut rng = Rng::new(map + 77);
        let (mut done, mut taken) = (0, 0);
        let mut faults = [0; 16];
        let centre = city.state.roads.each().next().unwrap().1.curve[2];
        for i in 0..1000_u32 {
            let p = |rng: &mut Rng, r: f32| v2(rng.share() - 0.5, rng.share() - 0.5) * r;
            let a = centre + p(&mut rng, 1100.0);
            let b = a + p(&mut rng, 500.0);
            let kind = [0, 0, 0, 1, 3, 4, 6, 7, 5, 9, 2, 8][rng.below(12)];
            let command = match rng.below(12) {
                0..4 => road(kind, a, b),
                4 | 5 => path(kind, 0, &[a, a.lerp(b, 0.5) + p(&mut rng, 160.0), b]),
                6 => path(kind, wish::FREE, &[a, b]),
                7 => path(kind, [wish::OVER, wish::UNDER][rng.below(2)], &[a, b]),
                8 => Command::Circle {
                    at: a,
                    radius: 16.0 + 10.0 * rng.share(),
                },
                9 => Command::Upgrade { kind, at: a },
                _ => Command::Remove { at: a },
            };
            city.state.economy.money = 8e6;
            // The same way as the preview, and back again.
            let (before, version) = (built(&city), city.state.undo.len());
            match city.act(&command) {
                Ok(()) => {
                    done += 1;
                    if i % 4 == 0 {
                        let undone = city.state.undo.len();
                        city.act(&Command::Undo).unwrap();
                        assert_eq!(city.state.economy.money, 8e6);
                        if version < 30 && undone == version + 1 {
                            assert!(built(&city) == before, "{i}: {command:?}");
                            taken += 1;
                        }
                        city.act(&command).unwrap();
                    }
                    city.state.undo.forget();
                }
                Err(fault) => faults[fault as usize] += 1,
            }
            if i % 100 == 0 {
                sound(&city);
            }
        }
        sound(&city);
        println!("map {map}: {done} done, {taken} taken back, faults {faults:?}");
        assert!(done > 300 && taken > 60, "{done} {taken} {faults:?}");
        assert_eq!(City::load(&city.save()).unwrap().hash(), city.hash());
    }
}
