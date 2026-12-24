//! Maps for free play: 11 to 15.
use super::{Design, Kind, find, plain};
use crate::maths::{noise, sin, smooth, v2};
use crate::relief::{Way, bearing, blob, crests, join, oval, stir, waves};

/// High flat land that a river has cut in two.
pub fn gorge() -> Design {
    let river = Way::new(&[
        [-1300.0, -4500.0, 44.0],
        [-900.0, -3100.0, 44.0],
        [-150.0, -2200.0, 44.0],
        [-420.0, -1300.0, 40.0],
        [260.0, -520.0, 42.0],
        [60.0, 330.0, 38.0],
        [620.0, 1050.0, 44.0],
        [380.0, 1900.0, 48.0],
        [900.0, 3000.0, 60.0],
        [900.0, 4500.0, 90.0],
    ]);
    let rivers = vec![(river.clone(), 2.4)];
    Design {
        rivers,
        shore: Box::new(move |p| river.off(stir(p, 420.0, 40.0, 1))),
        rise: Box::new(|p, off| {
            // Two steps up from the water, as hard and soft rock lie in turns.
            let wide = 1.0 + 0.6 * waves(p, 700.0, 2);
            let up =
                0.42 * smooth(10.0, 95.0, off / wide) + 0.58 * smooth(130.0, 260.0, off / wide);
            let far = smooth(1900.0, 3700.0, p.length());
            let back = smooth(300.0, 900.0, off);
            up * (92.0 + 7.0 * waves(p, 1000.0, 3))
                + 0.012 * off.min(1500.0) * back
                + far * back * 230.0 * crests(stir(p, 1300.0, 200.0, 4), 2200.0, 5)
        }),
        bank: Box::new(|_| 24.0),
        rain: 0.34,
        wood: 0.4,
        sand: 0.3,
        marsh: 0.0,
        grove: Box::new(|p| -0.4 * smooth(1000.0, 400.0, (p - v2(-1300.0, 100.0)).length())),
        highway: vec![
            v2(-4096.0, 300.0),
            v2(-3000.0, 160.0),
            v2(-2040.0, 60.0),
            v2(-1300.0, 100.0),
        ],
        railway: vec![
            v2(4096.0, -300.0),
            v2(3000.0, -260.0),
            v2(2040.0, -160.0),
            v2(1300.0, -60.0),
        ],
        finds: vec![
            find(Kind::Meadow, -1200.0, 200.0, 700.0),
            find(Kind::Meadow, 1300.0, 100.0, 600.0),
            find(Kind::Ford, 60.0, 330.0, 60.0),
            find(Kind::View, 330.0, -100.0, 60.0),
            find(Kind::Rock, -80.0, -1700.0, 300.0),
        ],
        horizon: [700.0, 620.0, 640.0, 560.0, 480.0, 560.0, 700.0, 760.0],
        snow: 1300.0,
        ..plain("Hollow Gorge", 1111)
    }
}

/// Two islands with a strait between them; a neck of land carries the highway to the first.
pub fn islands() -> Design {
    Design {
        shore: Box::new(|p| {
            let q = stir(p, 700.0, 100.0, 21);
            let west = oval(q, v2(-820.0, 80.0), v2(860.0, 1350.0), 0.25, 0.5, 22);
            let east = oval(q, v2(1080.0, -160.0), v2(640.0, 1180.0), -0.3, 0.5, 23);
            let neck = Way::new(&[
                [-4500.0, -900.0, 1300.0],
                [-3300.0, -700.0, 620.0],
                [-2500.0, -520.0, 170.0],
                [-1500.0, -400.0, 200.0],
            ]);
            let small = blob(q, v2(180.0, 1720.0), 190.0, 0.9, 24)
                .min(blob(q, v2(260.0, -1650.0), 150.0, 0.9, 25))
                .min(blob(q, v2(2500.0, 1900.0), 420.0, 0.8, 26));
            -join(west, neck.off(q), 160.0).min(east).min(small)
        }),
        rise: Box::new(|p, off| {
            let hills = smooth(700.0, 120.0, blob(p, v2(-760.0, 860.0), 120.0, 0.6, 27))
                + smooth(800.0, 100.0, blob(p, v2(1250.0, -560.0), 160.0, 0.6, 28))
                + smooth(2700.0, 3600.0, -p.x);
            5.0 + 0.016 * off.min(700.0)
                + 4.0 * waves(p, 560.0, 29)
                + hills
                    * smooth(40.0, 420.0, off)
                    * (40.0 + 150.0 * crests(stir(p, 700.0, 90.0, 30), 1200.0, 31))
        }),
        bank: Box::new(|p| 26.0 + 130.0 * noise(p.x / 620.0, p.z / 620.0, 32)),
        deep: 18.0,
        rain: 0.6,
        wood: 0.36,
        sand: 0.6,
        marsh: 0.2,
        highway: vec![
            v2(-4096.0, -800.0),
            v2(-3000.0, -600.0),
            v2(-2040.0, -460.0),
            v2(-1200.0, -400.0),
        ],
        finds: vec![
            find(Kind::Meadow, -900.0, -300.0, 600.0),
            find(Kind::Ford, 230.0, 100.0, 120.0),
            find(Kind::View, 1250.0, -560.0, 80.0),
            find(Kind::Beach, -1500.0, 60.0, 300.0),
            find(Kind::Haven, 420.0, 200.0, 200.0),
        ],
        wind: v2(5.0, 1.0),
        horizon: [200.0, 80.0, 60.0, 60.0, 60.0, 120.0, 460.0, 420.0],
        snow: 1500.0,
        ..plain("Twin Holm", 1212)
    }
}

/// A river that cannot decide: five arms, islands of reed between them, dunes along the sea.
pub fn delta() -> Design {
    // Two arms that part again and again, and a creek that joins them.
    let stem = Way::new(&[
        [300.0, -4500.0, 110.0],
        [100.0, -3000.0, 110.0],
        [-260.0, -2200.0, 112.0],
        [-60.0, -1400.0, 100.0],
    ]);
    let arms = [
        Way::new(&[
            [-60.0, -1400.0, 64.0],
            [-560.0, -920.0, 58.0],
            [-690.0, -200.0, 50.0],
            [-1230.0, 420.0, 44.0],
            [-1330.0, 1250.0, 62.0],
            [-1850.0, 2050.0, 120.0],
            [-2300.0, 3000.0, 300.0],
        ]),
        Way::new(&[
            [-690.0, -200.0, 34.0],
            [-330.0, 480.0, 38.0],
            [-600.0, 1180.0, 44.0],
            [-420.0, 1950.0, 90.0],
            [-520.0, 2900.0, 250.0],
        ]),
        Way::new(&[
            [-60.0, -1400.0, 74.0],
            [410.0, -860.0, 66.0],
            [330.0, -120.0, 60.0],
            [800.0, 560.0, 58.0],
            [640.0, 1280.0, 66.0],
            [980.0, 2050.0, 110.0],
            [900.0, 2900.0, 280.0],
        ]),
        Way::new(&[
            [800.0, 560.0, 34.0],
            [1350.0, 860.0, 40.0],
            [1480.0, 1560.0, 50.0],
            [2060.0, 2150.0, 100.0],
            [2450.0, 2900.0, 260.0],
        ]),
        Way::new(&[
            [410.0, -860.0, 36.0],
            [1130.0, -690.0, 38.0],
            [1690.0, -60.0, 42.0],
            [2030.0, 700.0, 50.0],
            [2650.0, 1350.0, 80.0],
            [3400.0, 2150.0, 200.0],
        ]),
        Way::new(&[
            [-600.0, 1180.0, 38.0],
            [0.0, 960.0, 38.0],
            [640.0, 1280.0, 38.0],
        ]),
    ];
    let rivers = arms
        .iter()
        .map(|a| (a.clone(), 0.8))
        .chain([(stem.clone(), 1.6)])
        .collect();
    Design {
        rivers,
        shore: Box::new(move |p| {
            let q = stir(p, 460.0, 46.0, 41);
            let sea = 2150.0 - 0.00009 * p.x * p.x + 240.0 * waves(p, 900.0, 42) - p.z;
            let river = arms
                .iter()
                .fold(stem.off(q), |off, a| join(off, a.off(q), 30.0));
            join(river, sea, 90.0)
        }),
        rise: Box::new(|p, off| {
            let sea = 2150.0 - 0.00009 * p.x * p.x - p.z;
            let dunes = smooth(420.0, 200.0, (sea - 260.0).abs());
            let firm = smooth(300.0, -1300.0, p.z) + 0.6 * smooth(1500.0, 2100.0, p.x.abs());
            1.5 + 0.004 * off.min(600.0)
                + 0.9 * waves(p, 380.0, 43)
                + 4.6 * firm
                + 9.0 * dunes * noise(p.x / 140.0, p.z / 140.0, 44)
                + 70.0
                    * smooth(-2100.0, -3700.0, p.z)
                    * crests(stir(p, 1100.0, 150.0, 45), 1900.0, 46)
                    * smooth(200.0, 1100.0, off)
        }),
        bank: Box::new(|p| 55.0 + 90.0 * smooth(300.0, 1700.0, p.z)),
        deep: 7.0,
        rain: 0.2,
        wood: 0.22,
        sand: 0.5,
        marsh: 0.72,
        farms: 0.8,
        highway: vec![
            v2(-4096.0, -1300.0),
            v2(-3000.0, -1200.0),
            v2(-2040.0, -1100.0),
            v2(-1250.0, -1050.0),
        ],
        railway: vec![
            v2(4096.0, -1700.0),
            v2(3000.0, -1600.0),
            v2(2040.0, -1500.0),
            v2(1000.0, -1400.0),
        ],
        finds: vec![
            find(Kind::Meadow, -1200.0, -1000.0, 600.0),
            find(Kind::Meadow, 1300.0, -1200.0, 600.0),
            find(Kind::Beach, 0.0, 2000.0, 900.0),
            find(Kind::Ford, -690.0, -200.0, 60.0),
        ],
        wind: v2(3.0, -4.0),
        horizon: [420.0, 380.0, 240.0, 80.0, 40.0, 80.0, 220.0, 360.0],
        snow: 1500.0,
        ..plain("Fingerwater", 1313)
    }
}

/// An old volcano: a round lake with a cone in it, a floor of good soil, a wall around with one breach.
pub fn crater() -> Design {
    Design {
        shore: Box::new(|p| {
            let q = stir(p, 500.0, 40.0, 61);
            let lake = blob(q, v2(180.0, 0.0), 640.0, 0.35, 62);
            lake.max(-blob(q, v2(330.0, 90.0), 170.0, 0.5, 63))
        }),
        rise: Box::new(|p, off| {
            let far = (p - v2(100.0, 0.0)).length() * (1.0 + 0.16 * waves(p, 1100.0, 64));
            // In the west the wall has fallen.
            let gap = smooth(
                0.62,
                0.22,
                (bearing(p, v2(100.0, 0.0)).abs() - core::f32::consts::PI).abs(),
            );
            let inner = smooth(1500.0, 2150.0, far);
            let outer = smooth(4300.0, 2350.0, far);
            let cone = smooth(200.0, 10.0, blob(p, v2(330.0, 90.0), 30.0, 0.3, 65));
            6.0 + 0.012 * off.min(900.0)
                + 4.0 * waves(p, 520.0, 66)
                + 80.0 * cone
                + inner
                    * (0.25 + 0.75 * outer)
                    * (1.0 - 0.96 * gap)
                    * (250.0 + 170.0 * crests(stir(p, 700.0, 120.0, 67), 1300.0, 68))
        }),
        bank: Box::new(|_| 50.0),
        deep: 30.0,
        rain: 0.85,
        wood: 0.34,
        sand: 0.3,
        marsh: 0.2,
        treeline: 260.0,
        highway: vec![
            v2(-4096.0, 200.0),
            v2(-3000.0, 60.0),
            v2(-2040.0, 0.0),
            v2(-1250.0, 40.0),
        ],
        finds: vec![
            find(Kind::Meadow, -1000.0, 0.0, 500.0),
            find(Kind::View, 330.0, 90.0, 60.0),
            find(Kind::Ore, 1500.0, -900.0, 300.0),
            find(Kind::OldWood, 900.0, 1300.0, 350.0),
        ],
        horizon: [420.0, 380.0, 460.0, 420.0, 360.0, 420.0, 300.0, 400.0],
        snow: 1200.0,
        ..plain("Cauldron Mere", 1414)
    }
}

/// An arm of the sea between walls of rock, with flat land only at its head and on a few shelves.
pub fn fjord() -> Design {
    let arm = Way::new(&[
        [-3400.0, 4600.0, 900.0],
        [-2500.0, 3300.0, 520.0],
        [-1700.0, 2300.0, 360.0],
        [-1250.0, 1300.0, 330.0],
        [-500.0, 500.0, 320.0],
        [240.0, 60.0, 290.0],
        [700.0, -420.0, 200.0],
    ]);
    let side = Way::new(&[
        [-500.0, 500.0, 200.0],
        [-900.0, -200.0, 170.0],
        [-1600.0, -520.0, 100.0],
    ]);
    let river = Way::new(&[
        [700.0, -420.0, 60.0],
        [1150.0, -1000.0, 42.0],
        [1500.0, -1900.0, 40.0],
        [2300.0, -2900.0, 40.0],
        [2700.0, -4500.0, 40.0],
    ]);
    let valley = Way::new(&[
        [700.0, -300.0, 640.0],
        [1200.0, -1000.0, 840.0],
        [1640.0, -1900.0, 520.0],
        [2300.0, -2900.0, 300.0],
        [2700.0, -4500.0, 420.0],
    ]);
    let hanging = Way::new(&[
        [-900.0, -200.0, 200.0],
        [-1600.0, -520.0, 330.0],
        [-2300.0, -760.0, 260.0],
    ]);
    let rivers = vec![(river.clone(), -1.8)];
    Design {
        rivers,
        shore: Box::new(move |p| {
            let q = stir(p, 620.0, 70.0, 81);
            join(join(arm.off(q), side.off(q), 120.0), river.off(q), 60.0)
        }),
        rise: Box::new(move |p, off| {
            let q = stir(p, 900.0, 330.0, 82);
            let low = join(valley.off(q), hanging.off(q), 200.0);
            let shelf = smooth(
                620.0,
                180.0,
                (p - v2(620.0, 880.0)).length() * (1.0 + 0.5 * waves(p, 420.0, 86)),
            );
            let up = smooth(0.0, 560.0, low) * smooth(20.0, 620.0, off) * (1.0 - shelf);
            6.0 + 0.012 * off.min(600.0)
                + 4.0 * waves(p, 480.0, 83)
                + 12.0 * shelf
                + up * (240.0 + 330.0 * crests(stir(p, 900.0, 200.0, 84), 1700.0, 85))
                + 40.0 * sin(p.x * 0.0011) * up
        }),
        bank: Box::new(|_| 22.0),
        deep: 60.0,
        rain: 1.0,
        wood: 0.44,
        sand: 0.15,
        marsh: 0.25,
        farms: 0.25,
        treeline: 250.0,
        highway: vec![
            v2(3300.0, -4096.0),
            v2(2560.0, -3000.0),
            v2(1840.0, -2040.0),
            v2(1420.0, -1000.0),
        ],
        finds: vec![
            find(Kind::Meadow, 1420.0, -800.0, 500.0),
            find(Kind::Haven, 700.0, -380.0, 200.0),
            find(Kind::Meadow, 620.0, 880.0, 260.0),
            find(Kind::Rock, -300.0, 1300.0, 300.0),
            find(Kind::View, -1500.0, 500.0, 80.0),
        ],
        wind: v2(3.0, -5.0),
        horizon: [1200.0, 1100.0, 1000.0, 900.0, 700.0, 500.0, 800.0, 1100.0],
        snow: 640.0,
        ..plain("Skarrow Fjord", 1515)
    }
}
