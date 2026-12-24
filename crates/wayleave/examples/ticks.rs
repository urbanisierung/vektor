//! What each tick of a day costs in a city of 100,000: `cargo run --release -p wayleave --example ticks [people] [file]`. The city goes
//! into the file, for `node packages/wayleave-wasm/speed.mjs <file>`, which measures the same in Wasm.
use wayleave::lots::Zone;
use wayleave::maths::v2;
use wayleave::scenarios::build;
use wayleave::{City, DAY};

fn main() {
    let people: u32 = std::env::args()
        .nth(1)
        .and_then(|a| a.parse().ok())
        .unwrap_or(100_000);
    let mut city = City::new(10);
    city.state.story.rich = true;
    let at = v2(0.0, 0.0);
    build::quarter(&mut city, at, 0.0, (17, 20), (110.0, 88.0));
    let entry = build::entry(&city);
    build::link(&mut city, 1, entry, at);
    build::zone(&mut city, Zone::Flats, at, 1600.0);
    build::zone(&mut city, Zone::Houses, v2(-1200.0, 0.0), 700.0);
    build::zone(&mut city, Zone::Offices, at, 330.0);
    build::zone(&mut city, Zone::Shops, v2(500.0, 200.0), 250.0);
    build::zone(&mut city, Zone::Industry, v2(1300.0, 600.0), 600.0);
    build::grow(&mut city, people, 0.9, 0.45);
    city.settle();
    println!(
        "{} people, {} buildings, {} roads",
        city.state.economy.people,
        city.state.buildings.each().count(),
        city.state.roads.each().count()
    );
    city.state.speed = 1;
    if let Some(file) = std::env::args().nth(2) {
        std::fs::write(file, city.save()).unwrap();
    }
    let mut cost = vec![(0.0_f64, 0.0_f64); DAY as usize];
    const DAYS: u32 = 20;
    for _ in 0..DAYS * DAY {
        let start = std::time::Instant::now();
        city.step();
        let ms = start.elapsed().as_secs_f64() * 1000.0;
        let c = &mut cost[(city.state.tick % DAY) as usize];
        *c = (c.0 + ms / f64::from(DAYS), c.1.max(ms));
    }
    let mean = cost.iter().map(|c| c.0).sum::<f64>() / f64::from(DAY);
    println!("mean {mean:.3} ms");
    for (i, c) in cost.iter().enumerate().filter(|(_, c)| c.0 > 1.3 * mean) {
        println!("tick {i:2}: {:.2} ms, worst {:.2}", c.0, c.1);
    }
}
