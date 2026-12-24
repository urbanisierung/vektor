//! The maps, made by code. `make` is the same for the same number, everywhere.
use crate::land::{Land, area};
use crate::maths::{V2, noise, rough, sin, smooth, v2};

pub struct Map {
    pub land: Land,
    /// Where the road from outside ends: the border, and the first place inside.
    pub entry: [V2; 2],
}

/// Metres to the middle of the river; it flows from north to south.
fn river(x: f32, z: f32) -> f32 {
    let bend = 420.0 * sin(z * 0.0011 + 0.6) + 160.0 * sin(z * 0.0031 + 2.0);
    let mouth = smooth(1800.0, 3400.0, z);
    let half = 52.0 + 16.0 * sin(z * 0.004) + 900.0 * mouth * mouth;
    (x - bend - 500.0).abs() - half
}

pub fn make(number: u32) -> Map {
    let seed = number.wrapping_mul(77);
    let height = |x: f32, z: f32| {
        let bank = river(x, z);
        let hills = rough(x / 1500.0, z / 1500.0, seed);
        let away = smooth(100.0, 1900.0, bank);
        let h = 1.6
            + 10.0 * smooth(0.0, 500.0, bank) * rough(x / 700.0, z / 700.0, seed + 9)
            + 150.0 * away * smooth(0.42, 0.95, hills);
        let sea = smooth(3000.0, 3700.0, z);
        (h * smooth(-24.0, 30.0, bank) - 7.0 * smooth(12.0, -40.0, bank)) * (1.0 - sea) - 8.0 * sea
    };
    let cover = |x: f32, z: f32, h: f32| {
        let trees = rough(x / 420.0, z / 420.0, seed + 31);
        if h < 0.0 {
            area::WATER
        } else if h < 1.3 {
            if noise(x / 160.0, z / 160.0, seed + 5) > 0.55 {
                area::SAND
            } else {
                area::MARSH
            }
        } else if trees + smooth(20.0, 120.0, h) * 0.18 > 0.58 {
            area::WOOD
        } else {
            area::GRASS
        }
    };
    Map {
        land: Land::new(height, cover),
        entry: [v2(-2040.0, -260.0), v2(-1500.0, -200.0)],
    }
}
