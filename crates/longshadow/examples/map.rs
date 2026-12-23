//! Writes the valley as seen from above, shaded by the sun of an hour: `... --example map out.ppm [hour]`.
//! One pixel per sample. The quickest way to judge a change to the land.

use longshadow::{
    Valley,
    land::{Cover, MIN, SIDE, SPACING},
    light::{Hour, Light},
};

fn main() {
    let mut args = std::env::args().skip(1);
    let out = args.next().unwrap_or("valley.ppm".into());
    let hour = args
        .next()
        .and_then(|h| h.parse().ok())
        .and_then(Hour::from_u8);
    let light = Light {
        to: hour.unwrap_or_default(),
        ..Light::default()
    };
    let start = std::time::Instant::now();
    let valley = Valley::new();
    eprintln!(
        "{:?}, {} solids, {} plants, {} held",
        start.elapsed(),
        valley.field.shapes().solids.len(),
        valley.plants.list.len(),
        valley.held.len()
    );
    let sun = light.sun();
    let mut picture = format!("P6 {SIDE} {SIDE} 255\n").into_bytes();
    for j in 0..SIDE {
        for i in 0..SIDE {
            let (x, z) = (MIN + i as f32 * SPACING, MIN + j as f32 * SPACING);
            let land = &valley.land;
            let y = land.height(x, z);
            let p = longshadow::hero::Hero::at(land, x, z).pos;
            let base: [f32; 3] = match (land.water(x, z), land.cover(x, z)) {
                (Some(_), _) => [40.0, 90.0, 130.0],
                (_, Cover::Meadow) => [130.0, 150.0, 70.0],
                (_, Cover::Forest) => [60.0, 95.0, 45.0],
                (_, Cover::Rock) => [140.0, 132.0, 120.0],
                (_, Cover::Sand) => [215.0, 200.0, 160.0],
                (_, Cover::Burnt) => [175.0, 105.0, 65.0],
                (_, Cover::Frost) => [170.0, 195.0, 215.0],
                (_, Cover::Path) => [200.0, 175.0, 130.0],
                (_, Cover::Snow) => [240.0, 242.0, 250.0],
            };
            let _ = y;
            let lit = if light.lit(&valley, p + netplay::glam::Vec3::Y, &Default::default()) {
                1.0
            } else {
                0.4
            };
            let shade =
                lit * (0.35 + 0.75 * land.normal(x, z).dot(sun).max(0.0) / sun.y.max(0.3)).min(1.2);
            picture.extend(base.map(|c| (c * shade).min(255.0) as u8));
        }
    }
    std::fs::write(&out, picture).expect("cannot write the picture");
    println!("{out}");
}
