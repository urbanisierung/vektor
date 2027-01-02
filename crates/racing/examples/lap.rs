//! Lets one computer driver go round: `cargo run --release -p racing --example lap -- <road.bin> [formula|road] [pace]`.
//! `TRACE=30` prints every 30 ticks how it goes.

use racing::car::{Control, SUBSTEPS};
use racing::driver::{Mind, Skill, drive};
use racing::laps::Progress;
use racing::line::Line;
use racing::{Car, DT, FORMULA, ROAD, Ribbon, Weather, contact};

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let road = Ribbon::read(&std::fs::read(&args[1]).expect("a road")).expect("a road file");
    let sheet = if args.get(2).is_some_and(|a| a == "road") {
        &ROAD
    } else {
        &FORMULA
    };
    let pace = args.get(3).map_or(1.0, |p| p.parse().expect("a number"));
    let trace = std::env::var("TRACE")
        .ok()
        .and_then(|t| t.parse::<u32>().ok());
    let clock = std::time::Instant::now();
    let line = Line::new(&road, sheet, sheet.half.x + 0.1);
    println!(
        "ideal line in {:.0} ms: {:.2} s a lap, {:.0} to {:.0} km/h",
        clock.elapsed().as_secs_f32() * 1000.0,
        line.lap_time(),
        3.6 * line.speed.iter().fold(f32::MAX, |a, b| a.min(*b)),
        3.6 * line.speed.iter().fold(0.0_f32, |a, b| a.max(*b)),
    );
    let mut cars = [Car::place(sheet, &road, road.length() - 60.0, 0.0)];
    let mut progress = Progress::begin(&cars[0], &road, 0.0);
    let mut mind = Mind::default();
    let skill = Skill { pace, nerve: 0.5 };
    let weather = Weather {
        wet: 0.0,
        thin: 1.0,
    };
    let (mut started, mut top, mut slow, mut off, mut hits) = (0.0, 0.0_f32, 999.0_f32, 0, 0);
    let (mut energy, mut fuel) = ([0.0_f32; 2], cars[0].more.fuel);
    let (mut rubbed, mut braked) = ([0.0_f32; 4], [0.0_f32; 4]);
    let clock = std::time::Instant::now();
    let ticks = 60 * 400;
    for tick in 0..ticks {
        let c = drive(
            &cars[0],
            sheet,
            &road,
            &line,
            &skill,
            &mut mind,
            std::iter::empty(),
            1.0,
            f32::MAX,
        );
        let mut c: [Control; 1] = [c];
        contact::step(&mut cars, &mut c, |_| sheet, &road, &weather, &[]);
        let car = &cars[0];
        for (sum, w) in energy.iter_mut().zip([car.flow, -car.flow]) {
            *sum += w.max(0.0) * DT / 1e6;
        }
        for (k, w) in car.wheels.iter().enumerate() {
            rubbed[k] += w.work / 1e3;
            braked[k] += w.braked / 1e3;
        }
        let v = car.speed() * 3.6;
        (top, slow) = (top.max(v), slow.min(v));
        let (l, r) = road.edges(usize::from(car.seg), 0.5);
        off += u32::from(car.d < -l.width - 1.0 || car.d > r.width + 1.0);
        hits += u32::from(car.hit > 0.5);
        if trace.is_some_and(|t| tick % t == 0) {
            let (seg, t) = road.seek(car.s);
            let (d, want, _) = line.at(seg, t);
            println!(
                "{:6.1} s {:6.0} m  {:4.0} km/h (line {:4.0})  d {:5.1} ({:5.1})  gear {} rpm {:5.0} steer {:5.2} th {:.2} br {:.2} slide {:5.2} turns {:5.2} across {:.1?} along {:.1?} load {:.0?} store {:.1}",
                tick as f32 * DT,
                car.s,
                v,
                want * 3.6,
                car.d,
                d,
                car.gear,
                car.rpm,
                car.steer,
                c[0].throttle,
                c[0].brake,
                car.slide(),
                -car.spin.dot(car.up()),
                car.wheels.map(|w| w.across),
                car.wheels.map(|w| w.along),
                car.wheels.map(|w| w.load),
                car.store / 1e6,
            );
        }
        if let Some(x) = progress.step(car, &road, 0.0) {
            let now = (tick as f32 + x.share) * DT;
            println!(
                "lap {}: {:.3} s, {slow:.0} to {top:.0} km/h, {off} ticks off the road, {hits} hits, battery {:.1} MJ out {:.1} in, fuel {:.2} kg",
                progress.lap - 1,
                now - started,
                energy[0],
                energy[1],
                fuel - car.more.fuel
            );
            let mean = |sum: [f32; 4]| sum.map(|s| s / (now - started));
            println!(
                "  each tyre rubs {:.1?} kW, its disc takes {:.1?} kW",
                mean(rubbed),
                mean(braked)
            );
            (rubbed, braked) = ([0.0; 4], [0.0; 4]);
            (energy, fuel) = ([0.0; 2], car.more.fuel);
            (started, top, slow, off, hits) = (now, 0.0, 999.0, 0, 0);
        }
    }
    let each = clock.elapsed().as_secs_f64() * 1e6 / f64::from(ticks);
    println!("{each:.1} us a tick for one car, {SUBSTEPS} substeps");
}
