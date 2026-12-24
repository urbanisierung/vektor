//! Rough lands: maps of the scenarios 5, 7, 9 and 10.
use super::{Design, Kind, find, plain};
use crate::maths::{noise, sin, smooth, v2};
use crate::relief::{Way, bearing, blob, crests, join, oval, stir, waves};

/// An island in open water: a high windy back in the west, a sheltered harbour in the east. The highway begins at the ferry.
pub fn last_lump() -> Design {
    Design {
        shore: Box::new(|p| {
            let q = stir(p, 620.0, 90.0, 1);
            let land = -join(
                oval(q, v2(-350.0, -100.0), v2(1500.0, 1180.0), 0.35, 0.45, 2),
                oval(q, v2(560.0, 900.0), v2(860.0, 640.0), -0.3, 0.5, 3),
                300.0,
            );
            let harbour = blob(q, v2(1080.0, 60.0), 330.0, 0.5, 4);
            let isles = blob(q, v2(1750.0, -1250.0), 210.0, 0.9, 5)
                .min(blob(q, v2(-1700.0, 1650.0), 240.0, 0.9, 6))
                .min(blob(q, v2(2300.0, 1500.0), 330.0, 0.9, 7));
            land.min(harbour).max(-isles)
        }),
        rise: Box::new(|p, off| {
            let back = smooth(300.0, -1500.0, p.x + 0.25 * p.z);
            6.0 + 0.02 * off.min(700.0)
                + 4.0 * waves(p, 600.0, 8)
                + back
                    * (46.0 + 130.0 * crests(stir(p, 800.0, 120.0, 9), 1300.0, 10))
                    * smooth(0.0, 420.0, off)
        }),
        bank: Box::new(|p| 20.0 + 90.0 * smooth(-600.0, 500.0, p.x)),
        deep: 26.0,
        rain: 0.7,
        wood: 0.2,
        sand: 0.45,
        marsh: 0.15,
        treeline: 90.0,
        highway: vec![v2(830.0, 330.0), v2(420.0, 420.0)],
        finds: vec![
            find(Kind::Haven, 1000.0, 60.0, 250.0),
            find(Kind::View, -1150.0, -200.0, 80.0),
            find(Kind::Meadow, 420.0, 600.0, 520.0),
            find(Kind::Beach, 700.0, 1450.0, 260.0),
        ],
        places: vec![
            ("town", v2(420.0, 420.0)),
            ("harbour", v2(1000.0, 60.0)),
            ("ridge", v2(-1150.0, -200.0)),
        ],
        wind: v2(9.0, 2.0),
        horizon: [200.0, 60.0, 40.0, 40.0, 60.0, 40.0, 40.0, 160.0],
        snow: 900.0,
        ..plain("Skerrow", 505)
    }
}

/// A basin with mountains all around and one narrow gate for river, highway and wind.
pub fn yellow_air() -> Design {
    let river = Way::new(&[
        [-1000.0, -900.0, 40.0],
        [-420.0, -560.0, 42.0],
        [260.0, -200.0, 46.0],
        [500.0, 500.0, 48.0],
        [980.0, 1080.0, 50.0],
        [1750.0, 1500.0, 52.0],
        [2700.0, 1700.0, 58.0],
        [4500.0, 2300.0, 70.0],
    ]);
    let gate = Way::new(&[
        [600.0, 700.0, 420.0],
        [1700.0, 1400.0, 330.0],
        [2700.0, 1600.0, 420.0],
        [4500.0, 2100.0, 1100.0],
    ]);
    let rivers = vec![(river.clone(), 1.1)];
    Design {
        rivers,
        shore: Box::new(move |p| {
            let tarn = oval(p, v2(-1060.0, -960.0), v2(260.0, 190.0), 0.5, 0.5, 71);
            join(river.off(stir(p, 300.0, 18.0, 72)), tarn, 50.0)
        }),
        rise: Box::new(move |p, off| {
            let q = stir(p, 900.0, 170.0, 73);
            let basin = oval(q, v2(60.0, 60.0), v2(2000.0, 860.0), 0.72, 0.35, 74);
            let ring = smooth(-60.0, 1300.0, basin) * smooth(0.0, 900.0, gate.off(q));
            8.0 + 0.02 * off.min(900.0)
                + 4.0 * waves(p, 640.0, 75)
                + ring * (210.0 + 330.0 * crests(stir(p, 1200.0, 260.0, 76), 2100.0, 77))
        }),
        bank: Box::new(|_| 40.0),
        rain: 1.0,
        wood: 0.44,
        sand: 0.05,
        marsh: 0.2,
        treeline: 300.0,
        farms: 0.3,
        grove: Box::new(|p| 0.4 * smooth(1100.0, 1700.0, p.length()) - 0.3),
        highway: vec![
            v2(4096.0, 1650.0),
            v2(3000.0, 1330.0),
            v2(2040.0, 1180.0),
            v2(1250.0, 620.0),
        ],
        railway: vec![
            v2(4096.0, 2700.0),
            v2(3000.0, 2080.0),
            v2(2040.0, 1830.0),
            v2(900.0, 1420.0),
        ],
        finds: vec![
            find(Kind::Ore, -1500.0, 500.0, 300.0),
            find(Kind::Coal, 300.0, -1500.0, 300.0),
            find(Kind::Meadow, 100.0, 200.0, 700.0),
            find(Kind::Rock, 1900.0, 700.0, 200.0),
        ],
        places: vec![
            ("town", v2(100.0, 250.0)),
            ("smelters", v2(-600.0, -200.0)),
            ("lee", v2(1050.0, 700.0)),
        ],
        wind: v2(0.9, 0.6),
        horizon: [1300.0, 1200.0, 900.0, 700.0, 900.0, 1250.0, 1400.0, 1350.0],
        snow: 1000.0,
        ..plain("Brasswick", 707)
    }
}

/// Bare hills around a deep bay full of skerries; the harbour town has one shelf of flat land.
pub fn white_winter() -> Design {
    Design {
        shore: Box::new(|p| {
            let q = stir(p, 800.0, 110.0, 91);
            let sea = -(p.z - 700.0 - 0.22 * p.x) + 200.0 * waves(p, 1200.0, 92);
            let bay = oval(q, v2(350.0, 640.0), v2(620.0, 1050.0), -0.35, 0.4, 93);
            let arm = Way::new(&[
                [-1500.0, 1500.0, 220.0],
                [-1350.0, 500.0, 120.0],
                [-1600.0, -300.0, 60.0],
            ]);
            let water = join(sea, bay, 200.0).min(arm.off(q));
            // Skerries: small islands that the ice has rounded.
            let near = smooth(-60.0, -260.0, water) * smooth(-1900.0, -900.0, water);
            let isles =
                noise(q.x / 260.0, q.z / 180.0, 94) + 0.2 * noise(q.x / 90.0, q.z / 70.0, 95);
            water.max((isles - 1.06 + 0.13 * near) * 420.0 * near - 20.0 * (1.0 - near))
        }),
        rise: Box::new(|p, off| {
            let q = stir(p, 1000.0, 200.0, 96);
            let shelf = smooth(1500.0, 900.0, (p - v2(700.0, -900.0)).length());
            let up = smooth(150.0, 1500.0, off) * (1.0 - shelf);
            7.0 + 0.014 * off.min(800.0)
                + 4.0 * waves(p, 500.0, 97)
                + up * (70.0 + 380.0 * crests(q, 1900.0, 98))
        }),
        bank: Box::new(|p| 22.0 + 60.0 * noise(p.x / 400.0, p.z / 400.0, 99)),
        deep: 24.0,
        rain: 0.8,
        wood: 0.4,
        sand: 0.08,
        marsh: 0.3,
        farms: 0.12,
        treeline: 130.0,
        highway: vec![
            v2(4096.0, -1500.0),
            v2(3000.0, -1400.0),
            v2(2040.0, -1200.0),
            v2(1250.0, -1000.0),
        ],
        finds: vec![
            find(Kind::Haven, 250.0, 100.0, 250.0),
            find(Kind::Meadow, 700.0, -900.0, 600.0),
            find(Kind::Ore, -600.0, -1500.0, 300.0),
            find(Kind::View, 1700.0, 300.0, 80.0),
        ],
        places: vec![("town", v2(700.0, -850.0)), ("harbour", v2(250.0, 100.0))],
        wind: v2(-2.0, 7.0),
        horizon: [900.0, 800.0, 560.0, 200.0, 120.0, 200.0, 520.0, 820.0],
        snow: 330.0,
        ..plain("Kaldersund", 909)
    }
}

/// A great plain under a great sky, a broad river as its border, and one hill that everybody will want.
pub fn thousand_windows() -> Design {
    let river = Way::new(&[
        [2500.0, -4500.0, 150.0],
        [2050.0, -3000.0, 150.0],
        [1550.0, -1900.0, 160.0],
        [1500.0, -900.0, 170.0],
        [1150.0, 60.0, 180.0],
        [1350.0, 1050.0, 180.0],
        [1900.0, 2000.0, 190.0],
        [1950.0, 3100.0, 200.0],
        [2500.0, 4500.0, 220.0],
    ]);
    let brook = Way::new(&[
        [-4500.0, 1500.0, 30.0],
        [-2600.0, 1100.0, 30.0],
        [-1300.0, 1250.0, 32.0],
        [-300.0, 900.0, 34.0],
        [500.0, 1050.0, 36.0],
        [1250.0, 700.0, 44.0],
    ]);
    let rivers = vec![(brook.clone(), 0.8), (river.clone(), 2.6)];
    Design {
        rivers,
        shore: Box::new(move |p| {
            let q = stir(p, 480.0, 34.0, 101);
            let isle = oval(q, v2(1180.0, 90.0), v2(70.0, 260.0), 0.05, 0.2, 102);
            join(river.off(q), brook.off(q), 50.0).max(-isle)
        }),
        rise: Box::new(|p, off| {
            let at = v2(80.0, -240.0);
            let around = 0.18 * sin(3.0 * bearing(p, at));
            let hill = smooth(430.0, 90.0, (p - at).length() * (1.0 + around));
            let far = smooth(2400.0, 4000.0, p.length());
            6.0 + 0.004 * off.min(2500.0)
                + 4.0 * waves(p, 1100.0, 103)
                + 58.0 * hill
                + 80.0 * far * crests(stir(p, 1500.0, 200.0, 104), 2600.0, 105)
        }),
        bank: Box::new(|p| 40.0 + 120.0 * noise(p.x / 800.0, p.z / 800.0, 106)),
        deep: 12.0,
        rain: 0.4,
        wood: 0.24,
        farms: 1.0,
        highway: vec![
            v2(-4096.0, -900.0),
            v2(-3000.0, -820.0),
            v2(-2040.0, -700.0),
            v2(-1250.0, -560.0),
        ],
        railway: vec![
            v2(-1500.0, -4096.0),
            v2(-1300.0, -3000.0),
            v2(-1100.0, -2040.0),
            v2(-820.0, -1150.0),
        ],
        finds: vec![
            find(Kind::View, 80.0, -240.0, 90.0),
            find(Kind::Meadow, -900.0, -400.0, 900.0),
            find(Kind::Haven, 1480.0, -900.0, 200.0),
            find(Kind::Clay, -1300.0, 1700.0, 400.0),
        ],
        places: vec![
            ("town", v2(-900.0, -400.0)),
            ("hill", v2(80.0, -240.0)),
            ("border", v2(-300.0, 900.0)),
        ],
        horizon: [220.0, 160.0, 240.0, 260.0, 180.0, 140.0, 160.0, 200.0],
        snow: 1500.0,
        ..plain("Concord", 1010)
    }
}
