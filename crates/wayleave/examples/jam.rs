//! How a scenario's town moves: `cargo run --release -p wayleave --example jam [scenario] [months]`.
use wayleave::{City, MONTH};
fn main() {
    let arg = |i: usize, or: u32| {
        std::env::args()
            .nth(i)
            .and_then(|a| a.parse().ok())
            .unwrap_or(or)
    };
    let mut city = City::begin(arg(1, 2) as u8, 1);
    (0..arg(2, 3) * MONTH).for_each(|_| city.step());
    let s = &city.state;
    let [minutes, riders, cars] = s.traffic.habits();
    println!(
        "{} people, {} jobs, {} roads; {minutes:.1} minutes to work, {riders:.0}% ride, {cars:.0}% drive",
        s.economy.people,
        s.economy.jobs,
        s.roads.each().count()
    );
    let mut all: Vec<_> = s.roads.each().collect();
    all.sort_by(|a, b| b.1.load.total_cmp(&a.1.load));
    for (id, r) in all.iter().take(12) {
        let day: f32 = (0..5)
            .map(|f| {
                s.traffic.volume(2 * *id as usize, f) + s.traffic.volume(2 * *id as usize + 1, f)
            })
            .sum();
        let p = r.curve[1];
        println!(
            "road {id} kind {} at {:.0}, {:.0}: load {:.2}, {day:.0} a day",
            r.kind, p.x, p.z, r.load
        );
    }
    let over = all.iter().filter(|r| r.1.load > 1.0).count();
    println!("{over} roads over 1");
}
