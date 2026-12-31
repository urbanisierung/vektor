//! The wind where the aircraft is: more with height, gusts that drift along, the lee of towers and hills, lift along slopes, warm air
//! rising in columns, and the rough air in and below clouds.

use crate::city::{City, WATER};
use crate::command::Weather;
use crate::maths::{exp, floor, pow, sin, smooth};
use netplay::glam::Vec3;

/// Three waves that never line up, -1..1.
fn rough(at: Vec3, time: f32, seed: f32) -> f32 {
    let p = at.x * 0.021 + at.y * 0.034 - at.z * 0.017 + seed;
    let q = at.z * 0.043 - at.x * 0.011 + seed * 1.7;
    0.5 * sin(p + time * 0.31) + 0.3 * sin(q - time * 0.53) + 0.2 * sin((p + q) * 1.9 + time * 0.97)
}

/// What the air does at a place.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Air {
    /// Metres per second.
    pub wind: Vec3,
    /// Small quick eddies, shares: how strong they are here, and which way they lift a wing just now, -1..1.
    pub chop: f32,
    pub twist: f32,
}

/// Metres between two columns of warm air, about; radius of one.
const APART: f32 = 1100.0;
const COLUMN: f32 = 190.0;

/// A number of its own for each square of the land, 0..1.
fn chance(i: i32, j: i32, seed: u32) -> f32 {
    let mut n = (i as u32)
        .wrapping_mul(0x9e37_79b1)
        .wrapping_add((j as u32).wrapping_mul(0x85eb_ca77))
        .wrapping_add(seed.wrapping_mul(0xc2b2_ae3d));
    n = (n ^ (n >> 15)).wrapping_mul(0x2c1b_3c6d);
    n = (n ^ (n >> 12)).wrapping_mul(0x297a_2d39);
    ((n ^ (n >> 15)) >> 8) as f32 / 16_777_216.0
}

/// Of the column that begins in a square of the land: its foot, x and z, and its strength; 0 over water, where none rises.
pub fn column(city: &City, i: i32, j: i32) -> (f32, f32, f32) {
    let x = (i as f32 + 0.2 + 0.6 * chance(i, j, 1)) * APART;
    let z = (j as f32 + 0.2 + 0.6 * chance(i, j, 2)) * APART;
    let strong = if city.cover_at(x, z) == WATER {
        0.0
    } else {
        0.45 + 0.55 * chance(i, j, 3)
    };
    (x, z, strong)
}

/// Warm air: up to some 3 m/s in a column, a little down around it. The wind leans the columns over.
fn warm(city: &City, pos: Vec3, base: Vec3, height: f32, top: f32) -> f32 {
    let foot = pos - base * (height / 3.0).min(250.0);
    let (i, j) = (
        floor(foot.x / APART - 0.5) as i32,
        floor(foot.z / APART - 0.5) as i32,
    );
    let mut up = -0.35;
    for (i, j) in [(i, j), (i + 1, j), (i, j + 1), (i + 1, j + 1)] {
        let (x, z, strong) = column(city, i, j);
        let far = (foot.x - x) * (foot.x - x) + (foot.z - z) * (foot.z - z);
        up += 3.2 * strong * exp(-far / (COLUMN * COLUMN));
    }
    up * smooth(40.0, 300.0, height) * (1.0 - smooth(top - 150.0, top + 100.0, pos.y))
}

/// How steeply the land rises along the wind around a place.
fn slope(city: &City, pos: Vec3, along: Vec3) -> f32 {
    let at = |far: f32| city.ground(pos.x + along.x * far, pos.z + along.z * far);
    (at(120.0) - at(-120.0)) / 240.0 * 0.6 + (at(320.0) - at(-320.0)) / 640.0 * 0.4
}

/// `seconds` since the flight began.
pub fn air(weather: &Weather, city: &City, pos: Vec3, seconds: f32) -> Air {
    let height = (pos.y - city.ground(pos.x, pos.z)).max(1.0);
    let base = weather.wind * pow((height / 300.0).min(2.5), 0.22);
    let speed = base.length();
    let over_water = city.cover_at(pos.x, pos.z) == WATER;
    let mut lee = 0.0_f32;
    let (mut hill, mut behind) = (0.0, 0.0);
    if speed > 1.0 {
        let along = base / speed;
        for far in [40.0, 90.0, 160.0] {
            let up = pos - along * far;
            let over = city.roof(up.x, up.z).unwrap_or(0.0) - pos.y;
            lee = lee.max(smooth(0.0, 40.0, over) * (1.0 - far / 240.0));
        }
        // The wind follows the land: up in front of a ridge, down and rough behind it. A little is felt high above.
        let steep = slope(city, pos, along).clamp(-0.7, 0.7);
        let near = exp(-height / 260.0);
        hill = (speed * steep * near).clamp(-4.0, 5.0);
        behind = (-steep - 0.08).max(0.0) * near;
    }
    // An hour repeats: the waves must not lose their digits after a long flight.
    let time = seconds % 3600.0;
    let drift = pos - base * (time % 600.0);
    let gust = weather.gusts * (0.8 + speed * 0.12) + lee * speed * 0.25 + behind * speed * 0.5;
    let mut out = base * (1.0 - 0.6 * lee);
    if gust > 0.0 {
        out += Vec3::new(
            rough(drift, time, 0.0),
            0.6 * rough(drift, time, 11.0),
            rough(drift, time, 23.0),
        ) * gust;
    }
    out.y += hill;
    if weather.thermals > 0.0 {
        let top = if weather.cover > 0.15 {
            weather.base
        } else {
            1500.0 + pos.y - height
        };
        out.y += weather.thermals * warm(city, pos, base, height, top);
    }

    // Eddies of a few metres: over roofs and woods, behind hills, in clouds and right below them.
    let ground = speed * if over_water { 0.004 } else { 0.022 } * exp(-height / 180.0);
    let cloud = if weather.cover > 0.05 {
        let deep = smooth(weather.base - 120.0, weather.base + 80.0, pos.y)
            * (1.0 - smooth(weather.top - 100.0, weather.top + 60.0, pos.y));
        deep * (0.25 + 0.55 * weather.cover)
    } else {
        0.0
    };
    let chop = (weather.gusts * (0.12 + ground * 2.2)
        + ground * 0.5
        + weather.gusts.max(0.15) * cloud
        + (behind * speed * 0.16).min(0.6)
        + lee * speed * 0.03)
        .min(1.0);
    let mut twist = 0.0;
    if chop > 0.01 && speed + weather.gusts > 0.1 {
        let quick = |seed: f32| rough(drift * 3.1, time * 2.3, seed);
        out.y += 1.5 * chop * quick(31.0);
        twist = quick(47.0);
    }
    // No air goes into the ground: close to it only the level wind is left.
    out.y *= smooth(2.0, 50.0, height);
    Air {
        wind: out,
        chop: if speed + weather.gusts > 0.1 {
            chop
        } else {
            0.0
        },
        twist,
    }
}

/// Metres per second of the air alone.
pub fn wind(weather: &Weather, city: &City, pos: Vec3, seconds: f32) -> Vec3 {
    air(weather, city, pos, seconds).wind
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wind_grows_with_height_and_gusts_stay_small() {
        let city = City::new();
        let calm = Weather::default();
        assert_eq!(wind(&calm, &city, Vec3::Y * 100.0, 5.0), Vec3::ZERO);
        let mut w = Weather {
            wind: Vec3::new(10.0, 0.0, 0.0),
            ..calm
        };
        let at = |w: &Weather, y: f32, t: f32| wind(w, &city, Vec3::Y * y, t);
        assert!((at(&w, 300.0, 0.0).x - 10.0).abs() < 0.01);
        assert!((3.0..6.0).contains(&at(&w, 5.0, 0.0).x));
        w.gusts = 1.0;
        for t in 0..2000 {
            let off = at(&w, 300.0, t as f32 * 0.1) - w.wind;
            assert!(off.length() < 4.0, "{off}");
        }
    }

    #[test]
    fn calm_air_is_still_everywhere() {
        let city = City::new();
        let w = Weather {
            base: 600.0,
            top: 1700.0,
            cover: 0.9,
            ..Weather::default()
        };
        for y in [5.0, 300.0, 900.0] {
            assert_eq!(air(&w, &city, Vec3::Y * y, 7.0), Air::default());
        }
    }

    #[test]
    fn it_is_rough_in_a_cloud_and_smooth_above_it() {
        let city = City::new();
        let w = Weather {
            wind: Vec3::new(8.0, 0.0, 0.0),
            gusts: 0.5,
            base: 850.0,
            top: 1500.0,
            cover: 0.88,
            ..Weather::default()
        };
        let chop = |y: f32| air(&w, &city, Vec3::Y * y, 3.0).chop;
        assert!(
            chop(1100.0) > 3.0 * chop(400.0),
            "{} {}",
            chop(1100.0),
            chop(400.0)
        );
        assert!(chop(1900.0) < 0.1);
    }
}
