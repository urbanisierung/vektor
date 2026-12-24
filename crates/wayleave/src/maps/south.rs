//! Mild lands: maps of the scenarios 1, 2, 3, 4, 6 and 8.
use super::{Design, Kind, find, plain};
use crate::maths::{noise, smooth, v2};
use crate::relief::{Way, ashore, blob, crests, join, oval, stir, waves};

/// A slow river in wide meadows, a wooded hill beside the first street, the sea far off.
pub fn first_street() -> Design {
    let river = Way::new(&[
        [1000.0, -4500.0, 46.0],
        [420.0, -3500.0, 50.0],
        [120.0, -2700.0, 54.0],
        [330.0, -1900.0, 50.0],
        [90.0, -1050.0, 56.0],
        [640.0, -330.0, 60.0],
        [960.0, 280.0, 62.0],
        [700.0, 1000.0, 66.0],
        [820.0, 1900.0, 78.0],
        [420.0, 2700.0, 120.0],
        [60.0, 3400.0, 300.0],
        [0.0, 4300.0, 900.0],
    ]);
    let rivers = vec![(river.clone(), 0.9)];
    Design {
        rivers,
        shore: Box::new(move |p| {
            let sea = 3420.0 + 560.0 * waves(p, 1700.0, 4) - p.z;
            join(river.off(stir(p, 420.0, 26.0, 3)), sea, 160.0)
        }),
        rise: Box::new(|p, off| {
            let hills = crests(stir(p, 1500.0, 180.0, 11), 2300.0, 12);
            // Hills stand back from the first streets and from the river.
            let back = smooth(500.0, 2100.0, off);
            let north = smooth(-500.0, -2300.0, p.z);
            let knoll = smooth(640.0, 60.0, blob(p, v2(-1050.0, 820.0), 90.0, 0.7, 13));
            let far = smooth(1700.0, 3600.0, p.x.abs().max(p.z.abs()));
            5.0 + 0.008 * off.min(1600.0)
                + 5.0 * waves(p, 900.0, 14)
                + 74.0 * knoll
                + (90.0 * north + 130.0 * far) * back * hills * smooth(1400.0, 2400.0, p.length())
        }),
        bank: Box::new(|p| 50.0 + 120.0 * noise(p.x / 700.0, p.z / 700.0, 15)),
        rain: 0.55,
        wood: 0.36,
        grove: Box::new(|p| {
            1.1 * smooth(520.0, 160.0, (p - v2(-1050.0, 820.0)).length())
                - 0.9 * smooth(900.0, 300.0, (p - v2(-1200.0, -200.0)).length())
        }),
        finds: vec![
            find(Kind::Meadow, -1100.0, -200.0, 600.0),
            find(Kind::OldWood, -1050.0, 820.0, 420.0),
            find(Kind::View, -1050.0, 820.0, 60.0),
            find(Kind::Ford, 90.0, -1050.0, 80.0),
            find(Kind::Clay, 1500.0, 700.0, 300.0),
        ],
        places: vec![("town", v2(-1200.0, -200.0)), ("hill", v2(-1050.0, 820.0))],
        horizon: [420.0, 340.0, 220.0, 120.0, 60.0, 120.0, 260.0, 380.0],
        snow: 1500.0,
        ..plain("Larkmeadow", 77)
    }
}

/// A river winds through the middle between two flat banks, narrow only twice; hills behind both.
pub fn rush_hour() -> Design {
    let river = Way::new(&[
        [500.0, -4500.0, 70.0],
        [260.0, -3200.0, 70.0],
        [-160.0, -2350.0, 72.0],
        [180.0, -1650.0, 78.0],
        [660.0, -1050.0, 70.0],
        [300.0, -420.0, 44.0],
        [-60.0, 60.0, 62.0],
        [240.0, 660.0, 80.0],
        [420.0, 1250.0, 46.0],
        [-80.0, 1800.0, 78.0],
        [-420.0, 2600.0, 84.0],
        [100.0, 3500.0, 92.0],
        [0.0, 4500.0, 100.0],
    ]);
    let rivers = vec![(river.clone(), 1.3)];
    Design {
        rivers,
        shore: Box::new(move |p| river.off(stir(p, 380.0, 22.0, 21))),
        rise: Box::new(|p, off| {
            let q = stir(p, 1100.0, 260.0, 26);
            let ridge = smooth(1350.0, 2500.0, q.x.abs()).max(smooth(1900.0, 3300.0, q.z.abs()));
            6.0 + 0.01 * off.min(1200.0)
                + 4.0 * waves(p, 700.0, 22)
                + 200.0
                    * ridge
                    * ashore(off, 1000.0)
                    * crests(stir(p, 1300.0, 200.0, 23), 2100.0, 24)
        }),
        bank: Box::new(|p| 26.0 + 60.0 * noise(p.x / 420.0, p.z / 420.0, 25)),
        rain: 0.7,
        wood: 0.42,
        sand: 0.12,
        highway: vec![
            v2(-4096.0, -900.0),
            v2(-3000.0, -760.0),
            v2(-2040.0, -620.0),
            v2(-1300.0, -480.0),
        ],
        railway: vec![
            v2(4096.0, 500.0),
            v2(3000.0, 420.0),
            v2(2040.0, 260.0),
            v2(1300.0, 100.0),
        ],
        finds: vec![
            find(Kind::Ford, 300.0, -420.0, 60.0),
            find(Kind::Ford, 420.0, 1250.0, 60.0),
            find(Kind::Meadow, -650.0, -380.0, 650.0),
            find(Kind::Meadow, 1000.0, 0.0, 620.0),
        ],
        places: vec![
            ("town", v2(-600.0, -380.0)),
            ("east", v2(900.0, -350.0)),
            ("crossing", v2(300.0, -420.0)),
            ("second crossing", v2(420.0, 1250.0)),
        ],
        horizon: [380.0, 460.0, 520.0, 400.0, 300.0, 360.0, 480.0, 420.0],
        snow: 1500.0,
        ..plain("Ferrydown", 202)
    }
}

/// A wooded valley with a dammed lake over the mill; the valley opens to the south.
pub fn mill() -> Design {
    let river = Way::new(&[
        [-900.0, -4500.0, 40.0],
        [-500.0, -3300.0, 40.0],
        [-160.0, -2300.0, 42.0],
        [-220.0, -1500.0, 60.0],
        [-60.0, -560.0, 42.0],
        [260.0, 260.0, 42.0],
        [40.0, 1100.0, 46.0],
        [300.0, 2100.0, 52.0],
        [180.0, 3200.0, 58.0],
        [500.0, 4500.0, 66.0],
    ]);
    let axis = Way::new(&[
        [-700.0, -4500.0, 200.0],
        [-420.0, -2600.0, 260.0],
        [-160.0, -1300.0, 520.0],
        [80.0, 0.0, 760.0],
        [120.0, 1200.0, 980.0],
        [260.0, 2600.0, 1500.0],
        [400.0, 4500.0, 2300.0],
    ]);
    let rivers = vec![(river.clone(), 1.4)];
    Design {
        rivers,
        shore: Box::new(move |p| {
            let lake = oval(
                stir(p, 520.0, 90.0, 37),
                v2(-200.0, -1480.0),
                v2(210.0, 560.0),
                0.12,
                0.25,
                31,
            );
            join(river.off(stir(p, 330.0, 20.0, 32)), lake, 60.0)
        }),
        rise: Box::new(move |p, off| {
            let up = smooth(0.0, 1500.0, axis.off(stir(p, 1000.0, 380.0, 33)));
            5.0 + 0.012 * off.min(900.0)
                + 4.0 * waves(p, 600.0, 34)
                + up * (120.0 + 230.0 * crests(stir(p, 1100.0, 220.0, 35), 1800.0, 36))
        }),
        bank: Box::new(|_| 34.0),
        rain: 0.95,
        wood: 0.6,
        sand: 0.05,
        marsh: 0.3,
        grove: Box::new(|p| {
            0.5 * smooth(500.0, 1500.0, (p.x - 80.0).abs())
                - 0.8 * smooth(1100.0, 400.0, (p - v2(100.0, 700.0)).length())
        }),
        highway: vec![
            v2(-900.0, 4096.0),
            v2(-760.0, 3000.0),
            v2(-640.0, 2040.0),
            v2(-520.0, 1250.0),
        ],
        railway: vec![
            v2(1500.0, 4096.0),
            v2(1050.0, 3000.0),
            v2(860.0, 2040.0),
            v2(660.0, 900.0),
        ],
        finds: vec![
            find(Kind::OldWood, -1500.0, -700.0, 500.0),
            find(Kind::OldWood, 1500.0, -400.0, 500.0),
            find(Kind::Meadow, -450.0, 700.0, 450.0),
            find(Kind::Rock, 700.0, -1500.0, 200.0),
        ],
        places: vec![
            ("town", v2(-450.0, 700.0)),
            ("mill", v2(180.0, -300.0)),
            ("lake", v2(-200.0, -1480.0)),
        ],
        horizon: [900.0, 820.0, 700.0, 420.0, 200.0, 380.0, 680.0, 860.0],
        snow: 1100.0,
        ..plain("Reedmoor", 303)
    }
}

/// A river in a wide flat plain that it takes back every spring, old arms beside it, one safe terrace.
pub fn high_water() -> Design {
    let river = Way::new(&[
        [-4500.0, -1500.0, 70.0],
        [-3000.0, -1100.0, 74.0],
        [-2000.0, -420.0, 78.0],
        [-1100.0, -200.0, 74.0],
        [-460.0, 420.0, 76.0],
        [360.0, 560.0, 80.0],
        [1100.0, 100.0, 78.0],
        [1900.0, 60.0, 84.0],
        [3000.0, 560.0, 90.0],
        [4500.0, 600.0, 100.0],
    ]);
    let arm = Way::new(&[
        [-1350.0, 260.0, 26.0],
        [-900.0, 640.0, 34.0],
        [-300.0, 880.0, 36.0],
        [240.0, 820.0, 26.0],
    ]);
    let old = Way::new(&[
        [700.0, -560.0, 24.0],
        [1180.0, -760.0, 36.0],
        [1650.0, -560.0, 24.0],
    ]);
    let edge = Way::new(&[
        [-4500.0, -2700.0, 0.0],
        [-2200.0, -1500.0, 0.0],
        [-900.0, -1250.0, 0.0],
        [600.0, -1700.0, 0.0],
        [2300.0, -1400.0, 0.0],
        [4500.0, -900.0, 0.0],
    ]);
    let rivers = vec![(river.clone(), 1.6)];
    Design {
        rivers,
        shore: Box::new(move |p| {
            let q = stir(p, 360.0, 24.0, 41);
            river.off(q).min(arm.off(q)).min(old.off(q))
        }),
        rise: Box::new(move |p, off| {
            // North of the edge lies the terrace, 14 m over the plain; far in the south hills begin.
            let terrace = smooth(120.0, -40.0, edge.side(p).signum() * edge.off(p));
            let south = smooth(1700.0, 3300.0, p.z);
            1.7 + 0.0014 * off.min(1400.0)
                + 0.9 * waves(p, 420.0, 42)
                + 13.0 * terrace
                + 19.0 * smooth(520.0, 180.0, blob(p, v2(300.0, -760.0), 60.0, 0.5, 46))
                + 60.0 * terrace * smooth(-1900.0, -3300.0, p.z) * crests(p, 1900.0, 43)
                + 90.0 * south * crests(stir(p, 1200.0, 160.0, 44), 2000.0, 45)
        }),
        bank: Box::new(|_| 46.0),
        rain: 0.3,
        wood: 0.26,
        sand: 0.2,
        marsh: 0.62,
        farms: 0.9,
        highway: vec![
            v2(-900.0, -4096.0),
            v2(-760.0, -3000.0),
            v2(-820.0, -2040.0),
            v2(-900.0, -1000.0),
        ],
        railway: vec![
            v2(4096.0, -1500.0),
            v2(3000.0, -1650.0),
            v2(2040.0, -1720.0),
            v2(1000.0, -1800.0),
        ],
        finds: vec![
            find(Kind::Meadow, 0.0, -1700.0, 500.0),
            find(Kind::View, 300.0, -760.0, 60.0),
            find(Kind::Ford, -1100.0, -200.0, 90.0),
            find(Kind::Clay, 700.0, 1100.0, 400.0),
        ],
        places: vec![
            ("town", v2(-650.0, -650.0)),
            ("low quarter", v2(-420.0, -120.0)),
            ("hill", v2(300.0, -760.0)),
            ("meadow", v2(-300.0, 1300.0)),
        ],
        horizon: [180.0, 220.0, 160.0, 200.0, 380.0, 460.0, 320.0, 200.0],
        snow: 1500.0,
        ..plain("Withy Bend", 404)
    }
}

/// A crescent bay with a long beach between two headlands, a green river through its middle, hills around like the tiers of a theatre.
pub fn visitors() -> Design {
    let river = Way::new(&[
        [2500.0, -4500.0, 40.0],
        [1700.0, -3000.0, 40.0],
        [1500.0, -1900.0, 42.0],
        [820.0, -1000.0, 46.0],
        [420.0, -300.0, 50.0],
        [-300.0, 160.0, 62.0],
        [-900.0, 260.0, 120.0],
    ]);
    let rivers = vec![(river.clone(), 1.2)];
    Design {
        rivers,
        shore: Box::new(move |p| {
            let q = stir(p, 700.0, 60.0, 61);
            let bay = oval(q, v2(-1500.0, 420.0), v2(1000.0, 1450.0), 0.12, 0.25, 62);
            let sea = p.x + 2300.0 + 520.0 * waves(p, 1500.0, 63);
            join(join(bay, sea, 260.0), river.off(q), 60.0)
        }),
        rise: Box::new(|p, off| {
            let tiers = smooth(1250.0, 2700.0, (p - v2(-900.0, 300.0)).length());
            let heads = smooth(560.0, 60.0, blob(p, v2(-1750.0, -1250.0), 160.0, 0.6, 64))
                + smooth(560.0, 60.0, blob(p, v2(-1720.0, 2150.0), 160.0, 0.6, 65));
            4.0 + 0.012 * off.min(1300.0)
                + 4.0 * waves(p, 760.0, 66)
                + 96.0 * heads
                + 230.0
                    * tiers
                    * ashore(off, 1100.0)
                    * crests(stir(p, 1400.0, 260.0, 67), 2300.0, 68)
        }),
        bank: Box::new(|p| {
            let heads = smooth(900.0, 500.0, (p - v2(-1750.0, -1250.0)).length())
                + smooth(900.0, 500.0, (p - v2(-1720.0, 2150.0)).length());
            120.0 + 60.0 * noise(p.x / 500.0, p.z / 500.0, 69) - 150.0 * heads.min(1.0)
        }),
        deep: 16.0,
        rain: 0.75,
        wood: 0.36,
        sand: 0.85,
        marsh: 0.1,
        grove: Box::new(|p| -0.5 * smooth(1500.0, 700.0, (p - v2(200.0, 300.0)).length())),
        highway: vec![
            v2(4096.0, 900.0),
            v2(3000.0, 760.0),
            v2(2040.0, 900.0),
            v2(1100.0, 760.0),
        ],
        railway: vec![
            v2(4096.0, -500.0),
            v2(3000.0, -300.0),
            v2(2040.0, -160.0),
            v2(1200.0, -100.0),
        ],
        finds: vec![
            find(Kind::Beach, -480.0, 900.0, 500.0),
            find(Kind::View, -1750.0, -1250.0, 80.0),
            find(Kind::View, -1720.0, 2040.0, 60.0),
            find(Kind::Meadow, 600.0, 700.0, 600.0),
            find(Kind::Haven, -900.0, -600.0, 200.0),
        ],
        places: vec![
            ("town", v2(100.0, 700.0)),
            ("harbour", v2(-560.0, -500.0)),
            ("games", v2(1000.0, 1300.0)),
        ],
        wind: v2(4.0, -1.0),
        horizon: [520.0, 700.0, 620.0, 560.0, 420.0, 200.0, 80.0, 240.0],
        snow: 1500.0,
        ..plain("Port Linden", 606)
    }
}

/// Land won from the sea: flat as a table, straight canals, a round harbour that cost too much.
pub fn in_the_red() -> Design {
    let line =
        |a: [f32; 2], b: [f32; 2], half: f32| Way::new(&[[a[0], a[1], half], [b[0], b[1], half]]);
    let canals = [
        line([-420.0, -1500.0], [-420.0, 2600.0], 30.0),
        line([1080.0, -1300.0], [1080.0, 4500.0], 26.0),
        line([-1900.0, 420.0], [4500.0, 420.0], 26.0),
        line([-1900.0, 1900.0], [2600.0, 1900.0], 24.0),
        line([-1900.0, 420.0], [-1900.0, 4500.0], 24.0),
    ];
    Design {
        shore: Box::new(move |p| {
            let sea = p.z + 1500.0 + 0.16 * p.x + 170.0 * waves(p, 1500.0, 81);
            let harbour = blob(p, v2(-420.0, -780.0), 270.0, 0.0, 82);
            let gate = Way::new(&[[-420.0, -780.0, 80.0], [-420.0, -1900.0, 90.0]]);
            canals
                .iter()
                .fold(sea.min(harbour).min(gate.off(p)), |off, c| {
                    off.min(c.off(p))
                })
        }),
        rise: Box::new(|p, off| {
            // A dike along the sea, old dunes in the east, hills only on the horizon.
            let sea = p.z + 1500.0 + 0.16 * p.x;
            let dunes = smooth(1300.0, 2100.0, p.x) * smooth(900.0, 300.0, sea);
            let away = smooth(3000.0, 4000.0, p.z);
            2.4 + 0.6 * waves(p, 900.0, 83)
                + 5.0 * smooth(60.0, 0.0, (sea - 190.0).abs())
                + 22.0 * dunes * ashore(off, 200.0) * noise(p.x / 150.0, p.z / 150.0, 84)
                + 30.0 * away * crests(p, 2000.0, 85)
        }),
        bank: Box::new(|p| if p.z < -900.0 { 70.0 } else { 16.0 }),
        deep: 6.0,
        ragged: 0.12,
        rain: 0.0,
        wood: 0.14,
        sand: 0.5,
        marsh: 0.25,
        farms: 1.0,
        highway: vec![
            v2(-4096.0, 1160.0),
            v2(-3000.0, 1160.0),
            v2(-2040.0, 1160.0),
            v2(-1300.0, 1160.0),
        ],
        railway: vec![
            v2(-1200.0, 4096.0),
            v2(-1200.0, 3000.0),
            v2(-1200.0, 2040.0),
            v2(-1000.0, 1300.0),
        ],
        finds: vec![
            find(Kind::Haven, -420.0, -780.0, 270.0),
            find(Kind::Meadow, -1100.0, 1100.0, 600.0),
            find(Kind::Beach, 1600.0, -1650.0, 400.0),
        ],
        places: vec![
            ("town", v2(-1100.0, 1100.0)),
            ("harbour", v2(-420.0, -780.0)),
            ("towers", v2(300.0, 1150.0)),
        ],
        wind: v2(4.0, 3.0),
        horizon: [40.0, 40.0, 60.0, 90.0, 140.0, 120.0, 80.0, 40.0],
        snow: 1500.0,
        ..plain("Nether Pell", 808)
    }
}
