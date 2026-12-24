//! The wind where the aircraft is: more with height, gusts that drift along, the lee of towers, warm air rising.

use crate::city::{City, WATER};
use crate::command::Weather;
use crate::maths::{pow, sin, smooth};
use netplay::glam::Vec3;

/// Three waves that never line up, -1..1.
fn rough(at: Vec3, time: f32, seed: f32) -> f32 {
    let p = at.x * 0.021 + at.y * 0.034 - at.z * 0.017 + seed;
    let q = at.z * 0.043 - at.x * 0.011 + seed * 1.7;
    0.5 * sin(p + time * 0.31) + 0.3 * sin(q - time * 0.53) + 0.2 * sin((p + q) * 1.9 + time * 0.97)
}

/// Metres per second. `seconds` since the flight began.
pub fn wind(weather: &Weather, city: &City, pos: Vec3, seconds: f32) -> Vec3 {
    let height = (pos.y - city.ground(pos.x, pos.z)).max(1.0);
    let base = weather.wind * pow((height / 300.0).min(2.5), 0.22);
    let speed = base.length();
    let mut lee = 0.0_f32;
    if speed > 1.0 {
        for far in [40.0, 90.0, 160.0] {
            let up = pos - base / speed * far;
            let over = city.roof(up.x, up.z).unwrap_or(0.0) - pos.y;
            lee = lee.max(smooth(0.0, 40.0, over) * (1.0 - far / 240.0));
        }
    }
    // An hour repeats: the waves must not lose their digits after a long flight.
    let time = seconds % 3600.0;
    let drift = pos - base * (time % 600.0);
    let gust = weather.gusts * (0.8 + speed * 0.12) + lee * speed * 0.25;
    let mut out = base * (1.0 - 0.6 * lee);
    if gust > 0.0 {
        out += Vec3::new(
            rough(drift, time, 0.0),
            0.6 * rough(drift, time, 11.0),
            rough(drift, time, 23.0),
        ) * gust;
    }
    if weather.thermals > 0.0 && city.cover_at(pos.x, pos.z) != WATER {
        let cell = sin(pos.x * 0.0071 + 1.0) * sin(pos.z * 0.0083);
        let rise = smooth(40.0, 250.0, height) * (1.0 - smooth(900.0, 1500.0, height));
        out.y += weather.thermals * rise * (1.8 * cell + 0.3);
    }
    out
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
}
