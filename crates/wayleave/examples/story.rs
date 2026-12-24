//! The town of a scenario from above, as the player finds it: `cargo run --release -p wayleave --example story <number> out.ppm`.
use wayleave::City;
use wayleave::land::area;
use wayleave::maths::v2;
use wayleave::roads::{KINDS, nearest};

fn main() {
    let mut args = std::env::args().skip(1);
    let number: u8 = args.next().and_then(|a| a.parse().ok()).unwrap_or(1);
    let out = args.next().unwrap_or_else(|| "town.ppm".into());
    let start = std::time::Instant::now();
    let city = City::begin(number, 1);
    let took = start.elapsed().as_millis();
    let e = &city.state.economy;
    println!(
        "{number}: {took} ms, {} people, {} jobs, {} roads, {} buildings",
        e.people,
        e.jobs,
        city.state.roads.each().count(),
        city.state.buildings.each().count()
    );
    println!(
        "    idle {:.0}, happy {:.0}, air {:.0}, commute {:.0}, clean {:.0}, dark {}, dry {}, cold {}, {:.0} in, {:.0} out, {} failed",
        100.0 * e.idle,
        e.happy,
        e.air,
        e.commute,
        e.clean,
        e.dark,
        e.dry,
        e.cold,
        e.count(
            &city.state.buildings,
            &city.state.roads,
            &city.state.policies
        )
        .income
        .iter()
        .sum::<f32>(),
        e.count(
            &city.state.buildings,
            &city.state.roads,
            &city.state.policies
        )
        .expenses
        .iter()
        .sum::<f32>(),
        city.state.story.tally[7]
    );
    const SIDE: usize = 800;
    let step = 2.0 * wayleave::PLAY / SIDE as f32;
    let mut file = format!("P6 {SIDE} {SIDE} 255\n").into_bytes();
    let places = city.state.story.scenario().places;
    for j in 0..SIDE {
        for i in 0..SIDE {
            let p = v2(i as f32, j as f32) * step - v2(wayleave::PLAY, wayleave::PLAY);
            let h = city.land.height(p.x, p.z);
            let mut colour: [f32; 3] = match city.land.cover_at(p.x, p.z) {
                area::WATER => [60.0, 100.0, 150.0],
                area::WOOD => [90.0, 125.0, 80.0],
                _ => [165.0, 190.0, 130.0],
            };
            let light = 1.0 + 0.05 * (h - city.land.height(p.x - 8.0, p.z - 8.0));
            colour = colour.map(|c| (c * light.clamp(0.5, 1.4)).min(255.0));
            if let Some(id) = city.state.buildings.at(p) {
                let b = city.state.buildings.list[id as usize].as_ref().unwrap();
                colour = [
                    [255.0, 0.0, 255.0],
                    [60.0, 200.0, 60.0],
                    [20.0, 130.0, 40.0],
                    [60.0, 110.0, 255.0],
                    [130.0, 60.0, 220.0],
                    [230.0, 180.0, 30.0],
                ][if b.item > 0 { 0 } else { b.zone as usize }];
            }
            let road = city.state.roads.pick(p, 14.0).filter(|r| {
                let s = city.state.roads.segments[r.0 as usize].as_ref().unwrap();
                nearest(&s.curve, p).1 < KINDS[s.kind as usize].width / 2.0 + 1.0
            });
            if let Some((id, _, _)) = road {
                let s = city.state.roads.segments[id as usize].as_ref().unwrap();
                colour = if s.connected {
                    [40.0 + 90.0 * f32::from(s.kind == 2), 40.0, 40.0]
                } else {
                    [255.0, 0.0, 0.0]
                };
            }
            if places
                .iter()
                .any(|a| ((a.at - p).length() - a.radius).abs() < 4.0)
            {
                colour = [255.0, 255.0, 255.0];
            }
            file.extend(colour.map(|c| c as u8));
        }
    }
    std::fs::write(&out, file).expect("the picture can be written");
}
