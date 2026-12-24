//! Writes a picture of the valley, shaded by the sun of an hour. The quickest way to judge a change to the land.
//! From above: `... --example map out.ppm [hour]`. As seen from a point:
//! `... --example map out.ppm hour ex,ey,ez ax,ay,az [degrees]`; y counts from the ground when it starts with +.

use longshadow::{
    Valley,
    land::{Cover, MIN, SIDE, SPACING},
    light::{Hour, Light},
    plants::{self, Kind},
};
use netplay::glam::Vec3;

fn color(valley: &Valley, sun: Vec3, light: &Light, x: f32, z: f32) -> Vec3 {
    let land = &valley.land;
    let y = land.height(x, z);
    let water = land.water(x, z);
    let base = match (water, land.cover(x, z)) {
        (Some(_), _) => [40.0, 90.0, 130.0],
        (_, Cover::Meadow) => [130.0, 150.0, 70.0],
        (_, Cover::Forest) => [70.0, 100.0, 50.0],
        (_, Cover::Rock) => [150.0, 142.0, 130.0],
        (_, Cover::Sand) => [215.0, 200.0, 160.0],
        (_, Cover::Burnt) => [175.0, 105.0, 65.0],
        (_, Cover::Frost) => [170.0, 195.0, 215.0],
        (_, Cover::Path) => [210.0, 180.0, 130.0],
        (_, Cover::Snow) => [240.0, 242.0, 250.0],
        (_, Cover::Chalk) => [230.0, 228.0, 215.0],
        (_, Cover::Shingle) => [165.0, 160.0, 150.0],
        (_, Cover::Scree) => [170.0, 160.0, 145.0],
        (_, Cover::RedRock) => [150.0, 80.0, 50.0],
        (_, Cover::Alp) => [165.0, 155.0, 90.0],
        (_, Cover::Marsh) => [100.0, 125.0, 60.0],
    };
    let p = Vec3::new(x, y + 1.0, z);
    let lit = if light.lit(valley, p, &Default::default()) {
        1.0
    } else {
        0.3
    };
    let normal = if water.is_some() {
        Vec3::Y
    } else {
        land.normal(x, z)
    };
    let shade = 0.22 + 0.12 * normal.y + lit * normal.dot(sun).max(0.0) / sun.y.max(0.5);
    Vec3::from(base) * shade.min(1.2)
}

/// Distance to the first tree on the way, and its colour.
fn tree(valley: &Valley, from: Vec3, dir: Vec3, max: f32) -> Option<(f32, Vec3)> {
    let mut t = 0.0;
    while t < max {
        let p = from + dir * t;
        if p.y - valley.land.height(p.x, p.z) < 25.0 {
            let hit = valley.plants.near(p, 14.0).find_map(|plant| {
                let (_, crown, height) = plants::size(plant.kind);
                let to = plant.pos + Vec3::Y * height * plant.scale - from;
                let along = to.dot(dir);
                let r = crown * plant.scale;
                let gap = r * r - (to - dir * along).length_squared();
                (crown > 0.0 && gap > 0.0 && along > 0.0 && along < max).then(|| {
                    let n = (dir * along - to).normalize();
                    let c = match plant.kind {
                        Kind::Pine => Vec3::new(40.0, 65.0, 40.0),
                        Kind::Boulder => Vec3::new(140.0, 135.0, 125.0),
                        _ => Vec3::new(75.0, 100.0, 40.0),
                    };
                    (along, c * (0.8 + 0.4 * n.y))
                })
            });
            if hit.is_some() {
                return hit;
            }
        }
        t += 12.0;
    }
    None
}

fn point(land: &longshadow::land::Land, text: &str) -> Vec3 {
    let v: Vec<&str> = text.split(',').collect();
    let n = |i: usize| v[i].trim_start_matches('+').parse::<f32>().expect("x,y,z");
    let ground = if v[1].starts_with('+') {
        land.height(n(0), n(2))
    } else {
        0.0
    };
    Vec3::new(n(0), n(1) + ground, n(2))
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let out = args.first().map_or("valley.ppm", |s| s.as_str());
    let hour = args
        .get(1)
        .and_then(|h| h.parse().ok())
        .and_then(Hour::from_u8);
    let light = Light {
        to: hour.unwrap_or_default(),
        ..Light::default()
    };
    let start = std::time::Instant::now();
    let land = longshadow::land::Land::new();
    eprintln!("land {:?}", start.elapsed());
    drop(land);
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
    let state = longshadow::held::HeldState::default();
    let mut all = valley.field.shapes().solids.to_vec();
    all.extend(
        valley
            .held
            .iter()
            .enumerate()
            .filter_map(|(i, h)| state.solid(h, i)),
    );
    let all = netplay::solid::Field::new(all);
    let view = args.len() > 3;
    let (w, h) = if view { (960, 540) } else { (SIDE, SIDE) };
    let pixel = |i: usize, j: usize| -> Vec3 {
        if !view {
            let (x, z) = (MIN + i as f32 * SPACING, MIN + j as f32 * SPACING);
            return color(&valley, sun, &light, x, z);
        }
        let (eye, at) = (point(&valley.land, &args[2]), point(&valley.land, &args[3]));
        let wide: f32 = args.get(4).and_then(|a| a.parse().ok()).unwrap_or(65.0);
        let ahead = (at - eye).normalize();
        let right = ahead.cross(Vec3::Y).normalize();
        let tan = (wide.to_radians() / 2.0).tan();
        let (u, v) = (
            (2.0 * i as f32 / w as f32 - 1.0) * tan,
            (1.0 - 2.0 * j as f32 / h as f32) * tan * h as f32 / w as f32,
        );
        let dir = (ahead + right * u + right.cross(ahead) * v).normalize();
        let sky = Vec3::new(150.0, 180.0, 210.0) + Vec3::splat(40.0) * (1.0 - dir.y.max(0.0) * 2.0);
        let mut far = 2600.0;
        let mut seen = sky;
        if let Some(t) = valley.land.ray(eye, dir, far) {
            let p = eye + dir * t;
            if p.x.abs() < -MIN && p.z.abs() < -MIN {
                seen = color(&valley, sun, &light, p.x, p.z);
                far = t;
            }
        }
        if let Some(hit) = all.shapes().ray(eye, dir, far, |_| false) {
            far = hit.t;
            seen = Vec3::splat(150.0) * (0.5 + 0.5 * hit.normal.dot(sun).max(0.0));
        }
        if let Some((t, c)) = tree(&valley, eye, dir, far) {
            (far, seen) = (t, c);
        }
        seen.lerp(sky, 1.0 - (-far / 2600.0).exp())
    };
    let threads = std::thread::available_parallelism().map_or(1, |n| n.get());
    let mut rows = vec![Vec3::ZERO; w * h];
    std::thread::scope(|s| {
        for (n, part) in rows.chunks_mut(w * h.div_ceil(threads)).enumerate() {
            let pixel = &pixel;
            s.spawn(move || {
                for (k, c) in part.iter_mut().enumerate() {
                    *c = pixel(k % w, k / w + n * h.div_ceil(threads));
                }
            });
        }
    });
    let mut picture = format!("P6 {w} {h} 255\n").into_bytes();
    picture.extend(
        rows.iter()
            .flat_map(|c| c.to_array().map(|v| v.min(255.0) as u8)),
    );
    std::fs::write(out, picture).expect("cannot write the picture");
    println!("{out}");
}
