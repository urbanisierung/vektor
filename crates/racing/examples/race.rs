//! Many computer drivers at once: `cargo run --release -p racing --example race -- <road.bin> [cars] [laps]`.

use racing::car::Control;
use racing::driver::{Mind, Rival, Skill, drive};
use racing::laps::{Progress, drafts};
use racing::line::Line;
use racing::{Car, DT, FORMULA, Ribbon, Weather, contact};

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let number = |i: usize, or: usize| args.get(i).map_or(or, |a| a.parse().expect("a number"));
    let road = Ribbon::read(&std::fs::read(&args[1]).expect("a road")).expect("a road file");
    let (count, laps) = (number(2, 20), number(3, 3) as i16);
    let sheet = &FORMULA;
    let line = Line::new(&road, sheet, sheet.half.x + 0.1);
    let mut cars: Vec<Car> = (0..count)
        .map(|i| {
            Car::place(
                sheet,
                &road,
                road.length() - 12.0 - 8.0 * i as f32,
                if i % 2 == 0 { -2.6 } else { 2.6 },
            )
        })
        .collect();
    let mut progress: Vec<Progress> = cars
        .iter()
        .map(|c| Progress::begin(c, &road, 0.0))
        .collect();
    let mut minds = vec![Mind::default(); count];
    let mut done = vec![None; count];
    // The fastest at the back, so that there is something to see.
    let skill = |i: usize| Skill {
        pace: 0.95 + 0.04 * i as f32 / count as f32,
        nerve: 0.5,
    };
    let weather = Weather {
        wet: 0.0,
        thin: 1.0,
    };
    let (mut hits, mut hard, mut off, mut slow, mut passes) = (0, 0, 0, 0, 0);
    let mut order: Vec<usize> = (0..count).collect();
    let clock = std::time::Instant::now();
    let mut tick = 0_u32;
    while done.iter().any(Option::is_none) && tick < 60 * 90 * (laps as u32 + 1) {
        let mut controls: Vec<Control> = (0..count)
            .map(|i| {
                let me = cars[i];
                let rivals = cars
                    .iter()
                    .enumerate()
                    .filter(|(j, _)| *j != i)
                    .map(|(_, o)| Rival {
                        ahead: road.gap(me.s, o.s),
                        d: o.d,
                        speed: o.speed(),
                    });
                drive(
                    &me,
                    sheet,
                    &road,
                    &line,
                    &skill(i),
                    &mut minds[i],
                    rivals,
                    1.0,
                    f32::MAX,
                )
            })
            .collect();
        drafts(&mut cars);
        contact::step(&mut cars, &mut controls, |_| sheet, &road, &weather, &[]);
        for (i, car) in cars.iter().enumerate() {
            hits += u32::from(car.hit > 0.3);
            hard += u32::from(car.hit > 4.0);
            let (l, r) = road.edges(usize::from(car.seg), 0.5);
            off += u32::from(car.d < -l.width - 1.5 || car.d > r.width + 1.5);
            slow += u32::from(tick > 600 && car.speed() < 8.0);
            if progress[i].step(car, &road, 0.0).is_some_and(|x| x.lap) && progress[i].lap > laps {
                done[i].get_or_insert(tick as f32 * DT);
            }
        }
        let mut now = order.clone();
        now.sort_by(|a, b| {
            let far = |i: &usize| progress[*i].distance(&road, 0.0);
            far(b).total_cmp(&far(a))
        });
        if tick > 1200 {
            passes += now.iter().zip(&order).filter(|(a, b)| a != b).count() / 2;
        }
        order = now;
        tick += 1;
    }
    let spent = clock.elapsed().as_secs_f64();
    println!(
        "{:.0} s driven, {:.0} us a tick",
        tick as f32 * DT,
        spent * 1e6 / f64::from(tick)
    );
    println!(
        "{passes} passes after 20 s; {hits} touches, {hard} hard ones; {off} car ticks off the road, {slow} nearly standing"
    );
    for i in &order {
        let time = done[*i].map_or("not in".into(), |t| format!("{t:.1} s"));
        print!("{} {time}; ", i + 1);
    }
    println!();
    for (i, car) in cars.iter().enumerate().filter(|(i, _)| done[*i].is_none()) {
        println!(
            "{} stands at {:.0} m, d {:.1}, {:.1} m/s, up {:.2}, slide {:.2}, gear {}, height {:.2}, {:?} {:?}",
            i + 1,
            car.s,
            car.d,
            car.speed(),
            car.up().y,
            car.slide(),
            car.gear,
            car.pos.y - road.at(car.s, car.d).0.y,
            minds[i],
            car.wheels[2].surface,
        );
    }
}
