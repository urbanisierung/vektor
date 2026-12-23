//! Where things are: the valley as a table. x east, z south, metres.

use netplay::glam::{Vec2, Vec3, Vec3Swizzles};

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Place {
    pub name: &'static str,
    pub x: f32,
    pub z: f32,
    /// Of the level ground there, metres above the sea.
    pub y: f32,
    /// Level up to this distance, and blended into the land over as much again.
    pub flat: f32,
}

const fn place(name: &'static str, x: f32, z: f32, y: f32, flat: f32) -> Place {
    Place {
        name,
        x,
        z,
        y,
        flat,
    }
}

/// `PLACE` in packages/longshadow-wasm has the same order. The first one is where the game starts.
pub const PLACES: [Place; 8] = [
    place("Haverley", -420.0, 420.0, 44.0, 70.0),
    place("The Needle", 0.0, 46.0, 96.0, 60.0),
    place("The Glasswater", -400.0, 150.0, 31.0, 24.0),
    place("Corrie Wood", -560.0, -480.0, 86.0, 30.0),
    place("The Stair", 60.0, -690.0, 236.0, 36.0),
    place("Sallow", 430.0, -115.0, 68.0, 52.0),
    place("The Burn", 620.0, 380.0, 90.0, 34.0),
    place("Saltreach", 150.0, 770.0, 38.0, 30.0),
];

pub const NEEDLE_HEIGHT: f32 = 140.0;
pub const LAKE: Vec2 = Vec2::new(-600.0, 110.0);
/// Half axes of the shore.
pub const LAKE_SIZE: Vec2 = Vec2::new(190.0, 140.0);
pub const LAKE_LEVEL: f32 = 28.0;
/// The mountain lake that drives the slide over Sallow.
pub const TARN: Vec2 = Vec2::new(410.0, -560.0);
pub const TARN_SIZE: Vec2 = Vec2::new(66.0, 46.0);
pub const TARN_LEVEL: f32 = 214.0;
pub const SEA_LEVEL: f32 = 0.0;
/// The coast runs along this z.
pub const COAST: f32 = 850.0;

/// A stream from its spring to its end.
pub struct Stream {
    /// x, z and the level of the water; it falls where the way is steep.
    pub knots: &'static [(f32, f32, f32)],
    /// Half its width.
    pub half: f32,
    pub depth: f32,
    /// How far it swings, metres.
    pub bends: f32,
    /// A dry one is only a canyon.
    pub wet: bool,
}

pub const STREAMS: [Stream; 5] = [
    // The river: from the tarn past the Stair and the Needle into the lake, round Haverley, to the sea.
    Stream {
        knots: &[
            (352.0, -560.0, 214.0),
            (300.0, -540.0, 211.0),
            (235.0, -505.0, 180.0),
            (165.0, -455.0, 138.0),
            (60.0, -390.0, 111.0),
            (-90.0, -300.0, 92.0),
            (-210.0, -170.0, 72.0),
            (-300.0, -30.0, 47.0),
            (-385.0, 60.0, 32.0),
            (-450.0, 90.0, 28.0),
            (-560.0, 170.0, 28.0),
            (-570.0, 245.0, 28.0),
            (-545.0, 330.0, 26.0),
            (-522.0, 430.0, 22.5),
            (-540.0, 540.0, 17.0),
            (-410.0, 650.0, 11.0),
            (-280.0, 750.0, 5.0),
            (-215.0, 860.0, 0.3),
            (-190.0, 970.0, -0.6),
        ],
        half: 4.2,
        depth: 1.5,
        bends: 62.0,
        wet: true,
    },
    // The brook: down the slope east of Sallow and through the meadows. A gorge at first.
    Stream {
        knots: &[
            (690.0, -290.0, 128.0),
            (640.0, -220.0, 96.0),
            (590.0, -130.0, 68.0),
            (545.0, -20.0, 53.0),
            (440.0, 90.0, 45.0),
            (300.0, 220.0, 35.0),
            (190.0, 400.0, 25.0),
            (90.0, 580.0, 14.0),
            (20.0, 740.0, 4.0),
            (-20.0, 860.0, 0.2),
            (-30.0, 970.0, -0.6),
        ],
        half: 1.7,
        depth: 0.6,
        bends: 62.0,
        wet: true,
    },
    // The Runnel: from the hanging slope through Sallow, under its bridge, into the brook. It stands still.
    Stream {
        knots: &[
            (384.0, -205.0, 70.0),
            (383.0, -160.0, 65.2),
            (388.5, -103.8, 63.6),
            (402.0, -78.0, 63.0),
            (440.0, -58.0, 61.0),
            (480.0, -52.0, 57.0),
            (527.0, -10.0, 52.2),
        ],
        half: 1.5,
        depth: 0.5,
        bends: 9.0,
        wet: true,
    },
    // The dry canyon of the Burn.
    Stream {
        knots: &[
            (800.0, 230.0, 94.0),
            (745.0, 350.0, 80.0),
            (705.0, 470.0, 64.0),
            (610.0, 590.0, 45.0),
            (525.0, 710.0, 23.0),
            (470.0, 830.0, 3.0),
            (460.0, 900.0, -0.8),
        ],
        half: 5.0,
        depth: 0.4,
        bends: 62.0,
        wet: false,
    },
    // The way into the Burn from the north: a straight canyon with a view of Sallow.
    Stream {
        knots: &[
            (608.0, 340.0, 89.0),
            (572.0, 250.0, 78.0),
            (534.0, 150.0, 64.0),
            (500.0, 60.0, 52.0),
        ],
        half: 11.0,
        depth: 0.4,
        bends: 12.0,
        wet: false,
    },
];

/// A shaft that goes straight down.
pub struct Pit {
    pub x: f32,
    pub z: f32,
    pub reach: f32,
    /// Of its floor, and of the ground round it.
    pub y: f32,
    pub top: f32,
}
/// The cistern of the Burn. Its walls are solids that hide the steps of the ground.
pub const PITS: [Pit; 1] = [Pit {
    x: 632.0,
    z: 401.0,
    reach: 10.5,
    y: 72.0,
    top: 90.0,
}];

/// Shallow places: x, z, reach. The river can be crossed on foot only here; the brook anywhere.
pub const FORDS: [(f32, f32, f32); 2] = [(20.0, -380.0, 14.0), (-468.0, 600.0, 14.0)];

/// Ways between the places, as indices of `PLACES`.
pub const ROADS: [(usize, usize); 9] = [
    (0, 1),
    (0, 2),
    (2, 3),
    (3, 4),
    (1, 4),
    (1, 5),
    (5, 6),
    (6, 7),
    (7, 0),
];

/// Smaller ways: from a place to x, z.
pub const TRAILS: [(usize, f32, f32); 6] = [
    // The tarn, the wreck, the beach, the lighthouse, the hanging slope, the far shore of the lake.
    (4, 330.0, -590.0),
    (7, 300.0, 890.0),
    (0, -420.0, 830.0),
    (7, 215.0, 815.0),
    (5, 470.0, -235.0),
    (3, -800.0, 0.0),
];

/// Trees in rows.
pub struct Orchard {
    pub at: Vec2,
    pub half: Vec2,
    /// Radians.
    pub turn: f32,
    pub dead: bool,
}

const fn orchard(x: f32, z: f32, half: (f32, f32), turn: f32, dead: bool) -> Orchard {
    Orchard {
        at: Vec2::new(x, z),
        half: Vec2::new(half.0, half.1),
        turn,
        dead,
    }
}

pub const ORCHARDS: [Orchard; 6] = [
    orchard(-318.0, 452.0, (30.0, 38.0), 0.25, false),
    orchard(-432.0, 540.0, (40.0, 28.0), -0.12, false),
    orchard(-345.0, 338.0, (26.0, 24.0), 0.5, false),
    orchard(430.0, 500.0, (34.0, 40.0), 0.3, true),
    orchard(405.0, 330.0, (26.0, 40.0), -0.35, true),
    orchard(600.0, 408.0, (12.0, 12.0), 0.6, true),
];

/// x and z of the four heliographs, by `flags::HELIOGRAPHS` + index: each sees the next, and the last one the
/// lighthouse. Hills by Haverley and over the lake, the edge of the tarn over the slide, the downs of Saltreach.
pub const HELIOGRAPHS: [(f32, f32); 4] = [
    (-276.0, 276.0),
    (-352.0, -132.0),
    (368.0, -508.0),
    (244.0, 752.0),
];
pub const LIGHTHOUSE: (f32, f32) = (215.0, 815.0);

/// x and z of the lost minutes, by `flags::MINUTES` + index: about level, dry, in sight of a path.
pub const MINUTES: [(f32, f32); 24] = [
    // Haverley
    (-181.0, 412.0),
    (-303.0, 591.0),
    (-298.0, 317.0),
    // The Needle
    (-189.0, -62.0),
    (156.0, -119.0),
    (-143.0, 111.0),
    // The Glasswater
    (-415.0, 51.0),
    (-334.0, 2.0),
    (-464.0, 281.0),
    // Corrie Wood
    (-423.0, -345.0),
    (-567.0, -379.0),
    (-584.0, -518.0),
    // The Stair
    (-2.0, -540.0),
    (154.0, -556.0),
    (-139.0, -597.0),
    // Sallow
    (592.0, -38.0),
    (280.0, -187.0),
    (469.0, 116.0),
    // The Burn
    (604.0, 224.0),
    (632.0, 386.0),
    (547.0, 157.0),
    // Saltreach
    (110.0, 884.0),
    (322.0, 859.0),
    (163.0, 590.0),
];

/// Whether the works hold p: the strip of the Needle's shadow at the held hour, and the slope that hangs over
/// Sallow. No sun counts there.
pub fn quarter(p: Vec3) -> bool {
    let (off, _) = along(p.xz(), Vec2::ZERO, SHADOW_END);
    p.x > 60.0 && off < shadow_width(p.x) || crate::land::shape::slide(p.x, p.z) > 0.0
}

/// Where the Needle's shadow ends at the held hour.
pub const SHADOW_END: Vec2 = Vec2::new(620.0, -166.0);

/// Half of it, so far east. It widens: the cold has spread.
pub fn shadow_width(x: f32) -> f32 {
    (30.0 + 0.05 * x) * crate::maths::ramp(5.0, 100.0, x)
}

/// Distance from p to the segment, and how far along it that is (0..1).
pub fn along(p: Vec2, a: Vec2, b: Vec2) -> (f32, f32) {
    let ab = b - a;
    let t = ((p - a).dot(ab) / ab.length_squared()).clamp(0.0, 1.0);
    (p.distance(a + ab * t), t)
}
