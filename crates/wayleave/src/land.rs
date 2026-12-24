//! The land: heights every 8 m, what covers it every 4 m.
use crate::WORLD;

pub const SIDE: usize = 1025;
pub const SPACING: f32 = 8.0;
pub const COVER_SIDE: usize = 2049;
pub const COVER_SPACING: f32 = 4.0;

/// `Area` of packages/newyork, as the engine paints it.
pub mod area {
    pub const TOWN: u8 = 0;
    pub const WATER: u8 = 1;
    pub const GRASS: u8 = 2;
    pub const WOOD: u8 = 3;
    pub const SAND: u8 = 4;
    pub const PAVED: u8 = 6;
    pub const MARSH: u8 = 8;
    pub const ROCK: u8 = 11;
    pub const PARKING: u8 = 14;
}

pub struct Land {
    /// Rows along x. Below 0 under water.
    pub heights: Vec<f32>,
    pub cover: Vec<u8>,
    /// Rises when one of the two changes.
    pub version: u32,
}

impl Land {
    pub fn new(height: impl Fn(f32, f32) -> f32, cover: impl Fn(f32, f32, f32) -> u8) -> Self {
        let place = |i: usize, spacing: f32| i as f32 * spacing - WORLD;
        let heights = (0..SIDE * SIDE)
            .map(|i| height(place(i % SIDE, SPACING), place(i / SIDE, SPACING)))
            .collect();
        let mut land = Self {
            heights,
            cover: Vec::new(),
            version: 1,
        };
        land.cover = (0..COVER_SIDE * COVER_SIDE)
            .map(|i| {
                let (x, z) = (
                    place(i % COVER_SIDE, COVER_SPACING),
                    place(i / COVER_SIDE, COVER_SPACING),
                );
                cover(x, z, land.height(x, z))
            })
            .collect();
        land
    }
    pub fn height(&self, x: f32, z: f32) -> f32 {
        let at = |v: f32| ((v + WORLD) / SPACING).clamp(0.0, (SIDE - 1) as f32 - 0.001);
        let (u, v) = (at(x), at(z));
        let (i, j) = (u as usize, v as usize);
        let (u, v) = (u - i as f32, v - j as f32);
        let h = |i: usize, j: usize| self.heights[j * SIDE + i];
        let (a, b, c, d) = (h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1));
        // As the engine draws it: two triangles, split from the first corner to the last.
        if u > v {
            a + (b - a) * u + (d - b) * v
        } else {
            a + (d - c) * u + (c - a) * v
        }
    }
    pub fn cover_at(&self, x: f32, z: f32) -> u8 {
        let at = |v: f32| (((v + WORLD) / COVER_SPACING + 0.5) as usize).min(COVER_SIDE - 1);
        self.cover[at(z) * COVER_SIDE + at(x)]
    }
    pub fn wet(&self, x: f32, z: f32) -> bool {
        self.cover_at(x, z) == area::WATER
    }
}
