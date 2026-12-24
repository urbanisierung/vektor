//! A map from above: `cargo run --release -p wayleave --example map <number> out.ppm`. Light from the north west; the frame is the part
//! to build on, red the highway, black the railway, dots what is to be found.
use wayleave::land::{SIDE, area};
use wayleave::maths::v2;
use wayleave::{PLAY, WORLD, maps};

fn main() {
    let mut args = std::env::args().skip(1);
    let number = args.next().and_then(|a| a.parse().ok()).unwrap_or(1);
    let out = args.next().unwrap_or_else(|| "map.ppm".into());
    let start = std::time::Instant::now();
    let map = maps::make(number);
    let took = start.elapsed().as_millis();
    let land = &map.land;
    let mut picture = Vec::with_capacity(SIDE * SIDE * 3);
    for j in 0..SIDE {
        for i in 0..SIDE {
            let p = v2(i as f32 * 8.0 - WORLD, j as f32 * 8.0 - WORLD);
            let h = land.height(p.x, p.z);
            let mut colour = match land.cover_at(p.x, p.z) {
                area::WATER => [40.0, 86.0 + 2.0 * h.max(-30.0), 120.0 + 2.0 * h.max(-30.0)],
                area::WOOD => [52.0, 84.0, 44.0],
                area::SAND => [214.0, 198.0, 150.0],
                area::MARSH => [104.0, 118.0, 74.0],
                area::ROCK => [138.0, 130.0, 122.0],
                area::FARM => [176.0, 168.0, 96.0],
                area::HEATH => [134.0, 126.0, 90.0],
                _ => [124.0, 158.0, 82.0],
            };
            if h > 0.0 {
                let east = land.height(p.x + 8.0, p.z) - land.height(p.x - 8.0, p.z);
                let south = land.height(p.x, p.z + 8.0) - land.height(p.x, p.z - 8.0);
                let light = 1.0 + 0.055 * (east + south);
                colour = colour.map(|c| c * light.clamp(0.35, 1.6));
            }
            let rim = p.x.abs().max(p.z.abs());
            if (rim - PLAY).abs() < 6.0 {
                colour = [255.0; 3];
            }
            for (way, paint) in [
                (&map.place.highway, [230.0, 40.0, 30.0]),
                (&map.place.railway, [10.0; 3]),
            ] {
                for w in way.windows(2) {
                    let d = w[1] - w[0];
                    let t = ((p - w[0]).dot(d) / d.dot(d)).clamp(0.0, 1.0);
                    if (p - w[0] - d * t).length() < 9.0 {
                        colour = paint;
                    }
                }
            }
            let [a, b] = map.entry;
            let t = ((p - a).dot(b - a) / (b - a).dot(b - a)).clamp(0.0, 1.0);
            if (p - a.lerp(b, t)).length() < 12.0 {
                colour = [255.0, 120.0, 30.0];
            }
            if map.place.finds.iter().any(|f| (f.at - p).length() < 18.0) {
                colour = [255.0, 0.0, 255.0];
            }
            picture.extend(colour.map(|c| c as u8));
        }
    }
    let mut file = format!("P6 {SIDE} {SIDE} 255\n").into_bytes();
    file.extend(picture);
    std::fs::write(&out, file).expect("the picture can be written");
    let top = land.heights.iter().copied().fold(0.0, f32::max);
    println!("{number} {}: {took} ms, highest {top:.0} m", map.name);
}
