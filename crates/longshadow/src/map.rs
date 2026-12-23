//! Where things are: the valley as a table. x east, z south, metres.

use netplay::glam::Vec2;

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
    place("The Burn", 620.0, 380.0, 74.0, 34.0),
    place("Saltreach", 150.0, 770.0, 38.0, 30.0),
];

pub const NEEDLE_HEIGHT: f32 = 140.0;
pub const LAKE: Vec2 = Vec2::new(-600.0, 110.0);
/// Half axes of the shore.
pub const LAKE_SIZE: Vec2 = Vec2::new(190.0, 140.0);
pub const LAKE_LEVEL: f32 = 28.0;
pub const SEA_LEVEL: f32 = 0.0;
/// The coast runs along this z.
pub const COAST: f32 = 850.0;

/// From the tarn on the Stair past the Needle into the lake, then on to the sea.
pub const RIVER: [Vec2; 13] = [
    Vec2::new(300.0, -600.0),
    Vec2::new(170.0, -470.0),
    Vec2::new(60.0, -380.0),
    Vec2::new(-90.0, -300.0),
    Vec2::new(-210.0, -170.0),
    Vec2::new(-300.0, -30.0),
    Vec2::new(-430.0, 60.0),
    Vec2::new(-560.0, 230.0),
    Vec2::new(-640.0, 400.0),
    Vec2::new(-560.0, 560.0),
    Vec2::new(-390.0, 640.0),
    Vec2::new(-250.0, 760.0),
    Vec2::new(-190.0, 900.0),
];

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

/// Distance from p to the segment, and how far along it that is (0..1).
pub fn along(p: Vec2, a: Vec2, b: Vec2) -> (f32, f32) {
    let ab = b - a;
    let t = ((p - a).dot(ab) / ab.length_squared()).clamp(0.0, 1.0);
    (p.distance(a + ab * t), t)
}
