//! The land: every map can be begun on, and earth that is moved is counted.
use wayleave::land::{SPACING, area, place};
use wayleave::maths::{V2, v2};
use wayleave::{City, Command, Fault, How, PLAY, maps};

/// Square metres of dry, gentle land that can be reached from a place without a bridge or a steep step, within `reach`.
fn meadow(land: &wayleave::land::Land, from: V2, reach: f32) -> f32 {
    const STEP: f32 = 16.0;
    let side = (2.0 * PLAY / STEP) as i32;
    let of = |p: V2| (((p.x + PLAY) / STEP) as i32, ((p.z + PLAY) / STEP) as i32);
    let at = |(i, j): (i32, i32)| v2(i as f32 * STEP - PLAY, j as f32 * STEP - PLAY);
    let good = |c: (i32, i32)| {
        let p = at(c);
        c.0 >= 0
            && c.1 >= 0
            && c.0 < side
            && c.1 < side
            && (p - from).length() < reach
            && !land.wet(p.x, p.z)
            && land.slope(p.x, p.z) < 0.12
    };
    let mut seen = vec![false; (side * side) as usize];
    let mut open = vec![of(from)];
    let mut found = 0.0;
    while let Some(c) = open.pop() {
        if !good(c) || std::mem::replace(&mut seen[(c.1 * side + c.0) as usize], true) {
            continue;
        }
        found += STEP * STEP;
        open.extend([
            (c.0 - 1, c.1),
            (c.0 + 1, c.1),
            (c.0, c.1 - 1),
            (c.0, c.1 + 1),
        ]);
    }
    found
}

#[test]
fn every_map_has_room_at_the_end_of_its_highway() {
    let mut poor = Vec::new();
    let mut wrong = Vec::new();
    for number in 1..=maps::COUNT {
        let city = City::new(number);
        let end = maps::make(number).entry[1];
        let room = meadow(&city.land, end, 1500.0) / 1e6;
        println!("{number}: {room:.2} km2");
        if room < 1.5 {
            poor.push((number, room));
        }
        let (_, road) = city.state.roads.each().next().expect("a highway");
        assert!(road.connected, "map {number}");
        for f in &city.place.finds {
            let wet = city.land.wet(f.at.x, f.at.z);
            if wet != matches!(f.kind, maps::Kind::Haven | maps::Kind::Ford) {
                wrong.push(format!("map {number}: {f:?}"));
            }
        }
        // Highway and railway stay out of the water and rise gently.
        for way in [&city.place.highway, &city.place.railway] {
            for w in way.windows(2) {
                for k in 0..=20 {
                    let p = w[0].lerp(w[1], k as f32 / 20.0);
                    if city.land.wet(p.x, p.z) {
                        wrong.push(format!("map {number}: water on the way at {p:?}"));
                    }
                }
            }
        }
    }
    assert!(poor.is_empty() && wrong.is_empty(), "{poor:?} {wrong:#?}");
}

#[test]
fn a_map_is_the_same_every_time_and_wet_where_it_is_low() {
    let (one, two) = (maps::make(11).land, maps::make(11).land);
    assert!(one.heights == two.heights && one.cover == two.cover);
    for (i, &h) in one.heights.iter().enumerate() {
        let p = place(i);
        assert_eq!(h < 0.0, one.wet(p.x, p.z), "{p:?}, {h} m");
    }
}

fn shape(how: How, radius: f32, metres: f32, stroke: &[V2]) -> Command {
    Command::Shape {
        how,
        radius,
        metres,
        stroke: stroke.to_vec(),
    }
}

#[test]
fn shaping_moves_as_much_earth_as_it_says() {
    let mut city = City::new(1);
    let before = city.land.heights.clone();
    let money = city.state.economy.money;
    let strokes = [
        shape(
            How::Raise,
            60.0,
            6.0,
            &[v2(-700.0, -300.0), v2(-600.0, -200.0)],
        ),
        shape(How::Lower, 40.0, 3.0, &[v2(-650.0, -250.0)]),
        shape(
            How::Level,
            30.0,
            0.0,
            &[v2(-400.0, 100.0), v2(-250.0, 160.0)],
        ),
        shape(
            How::Slope,
            20.0,
            0.0,
            &[v2(-700.0, -300.0), v2(-500.0, -500.0)],
        ),
    ];
    let mut moved = 0.0;
    for s in &strokes {
        let wayleave::city::Deed::Shape(change) = city.plan(s).unwrap() else {
            panic!()
        };
        moved += f64::from(change.fill) - f64::from(change.cut);
        assert!(change.fill + change.cut > 100.0);
        city.act(s).unwrap();
    }
    let sum: f64 = city
        .land
        .heights
        .iter()
        .zip(&before)
        .map(|(a, b)| f64::from(a - b))
        .sum::<f64>()
        * f64::from(SPACING * SPACING);
    assert!(
        (sum - moved).abs() < 1.0 + moved.abs() * 1e-3,
        "{sum} m3, said {moved}"
    );
    assert!(city.state.economy.money < money);
    let level = city.land.height(-400.0, 100.0);
    assert!((city.land.height(-250.0, 160.0) - level).abs() < 0.05);
}

#[test]
fn a_hole_fills_with_water_and_a_heap_in_the_river_is_land() {
    let mut city = City::new(1);
    let dry = v2(-600.0, -300.0);
    assert!(!city.land.wet(dry.x, dry.z));
    let was = city.land.cover_at(dry.x, dry.z);
    let dig = shape(How::Lower, 50.0, 20.0, &[dry]);
    let wayleave::city::Deed::Shape(change) = city.plan(&dig).unwrap() else {
        panic!()
    };
    let first = city.hash();
    let version = city.land.version;
    city.land.apply(&change);
    assert!(city.land.wet(dry.x, dry.z));
    let (low, high) = city.land.since(version).unwrap();
    assert!(low.x < dry.x - 40.0 && high.z > dry.z + 40.0 && high.x - low.x < 140.0);
    city.land.revert(&change);
    assert_eq!(city.land.cover_at(dry.x, dry.z), was);
    assert_eq!(city.hash(), first);
    let ford = v2(90.0, -1050.0);
    assert!(city.land.wet(ford.x, ford.z));
    for _ in 0..2 {
        city.act(&shape(How::Raise, 80.0, 12.0, &[ford])).unwrap();
    }
    assert_eq!(city.land.cover_at(ford.x, ford.z), area::GRASS);
}

#[test]
fn shaped_land_is_saved() {
    let mut city = City::new(4);
    city.state.economy.money = 1e9;
    for k in 0..12 {
        let x = -300.0 + 40.0 * k as f32;
        city.act(&shape(
            How::Raise,
            50.0,
            3.0,
            &[v2(x, -500.0), v2(x, 500.0)],
        ))
        .unwrap();
    }
    let bytes = city.save();
    assert!(bytes.len() < 60_000, "{} bytes", bytes.len());
    let again = City::load(&bytes).expect("it was just saved");
    assert!(city.land.heights == again.land.heights && city.land.cover == again.land.cover);
    assert_eq!(city.hash(), again.hash());
}

#[test]
fn land_under_roads_and_houses_stays() {
    let mut city = City::new(1);
    let p = v2(-1700.0, -230.0);
    let near = city.state.roads.pick(p, 40.0).expect("the highway");
    let on = wayleave::roads::at(
        &city.state.roads.segments[near.0 as usize]
            .as_ref()
            .unwrap()
            .curve,
        near.1,
    );
    let high = city.land.height(on.x, on.z);
    city.act(&shape(How::Raise, 90.0, 8.0, &[on])).unwrap();
    assert!((city.land.height(on.x, on.z) - high).abs() < 0.02);
    assert_eq!(
        city.act(&shape(How::Raise, 20.0, 8.0, &[v2(3000.0, 0.0)])),
        Err(Fault::Outside)
    );
}

#[test]
fn a_dike_keeps_dry_what_lies_behind_it() {
    let mut city = City::new(4);
    let dry = city.land.flood(0.0);
    let high = city.land.flood(3.4);
    let count = |f: &wayleave::land::Flood| f.wet.iter().filter(|w| **w).count();
    let (before, after) = (count(&dry), count(&high));
    assert!(
        after > before + 20_000,
        "{before} and {after} heights under water"
    );
    // A ring around a low place.
    let at = v2(-100.0, 1500.0);
    assert!(
        high.depth(&city.land, at) > 0.0,
        "{} m",
        city.land.height(at.x, at.z)
    );
    let ring: Vec<V2> = (0..=24)
        .map(|k| {
            let turn = k as f32 / 24.0 * 2.0 * wayleave::maths::PI;
            at + v2(wayleave::maths::cos(turn), wayleave::maths::sin(turn)) * 200.0
        })
        .collect();
    city.act(&shape(How::Raise, 40.0, 5.0, &ring)).unwrap();
    assert_eq!(city.land.flood(3.4).depth(&city.land, at), 0.0);
}

#[test]
fn a_bed_for_a_road_lies_as_high_as_asked_with_banks() {
    let mut city = City::new(3);
    let (a, b) = (v2(-1500.0, -300.0), v2(-1200.0, -100.0));
    let (ya, yb) = (city.land.height(a.x, a.z), city.land.height(b.x, b.z));
    let change = city.land.grade(&[(a, ya), (b, yb)], 6.0, |_| false);
    city.land.apply(&change);
    let across = (b - a).unit().right();
    for k in 0..=10 {
        let t = k as f32 / 10.0;
        for side in [-5.0, 0.0, 5.0] {
            let p = a.lerp(b, t) + across * side;
            let bed = ya + (yb - ya) * t;
            let off = (city.land.height(p.x, p.z) - bed).abs();
            assert!(off < 0.4, "{off} m at {t}, {side}");
        }
    }
}
#[test]
fn rivers_flow_along_their_beds_and_the_sea_stands_still() {
    let mut rivers = 0;
    for n in 1..=maps::COUNT {
        let map = maps::make(n);
        let (mut wet, mut moved) = (0, 0);
        for k in 0..128 * 128 {
            let at = |k: usize| (k as f32 - 63.5) * 64.0;
            let p = v2(at(k % 128), at(k / 128));
            let v = map.place.flow(p);
            assert!(v.length() < 4.0, "map {n}: {v:?} at {p:?}");
            if v.length() > 0.3 && map.land.wet(p.x, p.z) {
                wet += 1;
                // Ten seconds further it is still in the water.
                let next = p + v * 10.0;
                moved += u32::from(map.land.wet(next.x, next.z));
            }
        }
        if wet > 0 {
            rivers += 1;
            assert!(moved * 10 > wet * 8, "map {n}: {moved} of {wet}");
        }
    }
    assert!(rivers >= 9, "{rivers} maps with a river");
}
#[test]
fn noise_in_rows_is_the_same_noise() {
    let mut weave = wayleave::maths::Weave::new(47.0, 9, -4096.0, 8.0, 1025);
    for j in [0, 3, 511, 1024] {
        let z = j as f32 * 8.0 - 4096.0;
        weave.row(z);
        for i in 0..1025 {
            let one = wayleave::maths::noise((i as f32 * 8.0 - 4096.0) / 47.0, z / 47.0, 9);
            assert!((one - weave.at(i)).abs() < 1e-4, "{i} {j}");
        }
    }
}
#[test]
fn a_city_ends_at_the_water_with_a_quay() {
    use wayleave::land::{COVER_SIDE, Land, SIDE};
    // A beach: 1 in 30, the water begins at x = 0.
    let heights = (0..SIDE * SIDE)
        .map(|k| ((k % SIDE) as f32 * 8.0 - 4096.0) / -30.0)
        .collect();
    let mut land = Land::new(heights, vec![0; COVER_SIDE * COVER_SIDE]);
    let (a, b) = (v2(-34.0, -40.0), v2(-34.0, 40.0));
    let half = 16.0;
    let mut change = land.grade(&[(a, 2.0), (b, 2.0)], half, |_| false);
    land.quay(&mut change, a, b, half, |_| false);
    land.apply(&change);
    assert!((land.height(-34.0, 0.0) - 2.0).abs() < 0.05);
    assert!(land.height(-8.0, 0.0) >= 1.2, "land up to the edge");
    assert!(land.height(8.0, 0.0) < 0.0, "water stays water");
    assert!(
        (land.height(-8.0, 300.0) - 8.0 / 30.0).abs() < 0.01,
        "a beach where no city is"
    );
}

#[test]
fn another_city_makes_every_chunk_new() {
    use wayleave::{City, Command};
    let mut city = City::new(1);
    let before = city.versions;
    city.act(&Command::Begin {
        scenario: 0,
        map: 1,
        rich: false,
    })
    .unwrap();
    assert!(before.iter().zip(&city.versions).all(|(a, b)| a != b));
}
