//! Balance, measured: `cargo run --release -p wayleave --example econ [years] [map] [careless|average|clever] [tax]` plays free play on
//! three maps with three mayors, who build by the same commands as a player, and prints a line for every other year.
#[allow(dead_code)]
mod mayor;
use mayor::{Mayor, Skill};
use wayleave::{DAY, MONTH};

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let years: u32 = args.first().and_then(|a| a.parse().ok()).unwrap_or(20);
    let only: Option<u32> = args.get(1).and_then(|a| a.parse().ok()).filter(|m| *m > 0);
    let skills = [Skill::Careless, Skill::Average, Skill::Clever];
    let one = args.get(2).cloned();
    let tax: Option<f32> = args.get(3).and_then(|a| a.parse().ok());
    let games: Vec<_> = [1_u32, 10, 12]
        .into_iter()
        .filter(|m| only.is_none_or(|o| o == *m))
        .chain(only.filter(|o| ![1, 10, 12].contains(o)))
        .flat_map(|m| skills.map(|s| (m, s)))
        .filter(|(_, s)| {
            one.as_ref()
                .is_none_or(|o| format!("{s:?}").to_lowercase() == *o)
        })
        .collect();
    let next = std::sync::atomic::AtomicUsize::new(0);
    std::thread::scope(|scope| {
        for _ in 0..4 {
            scope.spawn(|| {
                while let Some(&(map, skill)) =
                    games.get(next.fetch_add(1, std::sync::atomic::Ordering::Relaxed))
                {
                    println!("{}", game(map, skill, years, tax));
                }
            });
        }
    });
}

fn game(map: u32, skill: Skill, years: u32, tax: Option<f32>) -> String {
    let mut mayor = Mayor::found(map, skill);
    mayor.fixed = tax;
    let mut out = format!(
        "map {map}, {skill:?}\n year people   jobs   money income expense happy air idle% crime value school dark houses/flats/shops/offices/industry wishes, levels\n"
    );
    let (mut worst, mut steps, mut took) = ((0.0_f64, 0), 0_u32, 0.0_f64);
    let mut people = [0; 2];
    // The least money of the first ten minutes at speed 2.
    let mut least = f32::MAX;
    for month in 0..years * 12 {
        for tick in 0..MONTH {
            let start = std::time::Instant::now();
            mayor.city.step();
            let t = start.elapsed().as_secs_f64() * 1000.0;
            if t > worst.0 {
                worst = (t, mayor.city.state.tick % DAY);
            }
            (took, steps) = (took + t, steps + 1);
            if tick % (mayor.every() * DAY) == 0 {
                mayor.work();
            }
        }
        let e = &mayor.city.state.economy;
        if month < 60 {
            least = least.min(e.money);
        }
        // 25 minutes and three hours at speed 2.
        for (k, at) in [150, 1080].into_iter().enumerate() {
            if month == at {
                people[k] = e.people;
            }
        }
        if month % 24 == 23 || month == 2 || month == 6 {
            let levels = (1..=5).map(|l| {
                mayor
                    .city
                    .state
                    .buildings
                    .each()
                    .filter(|(_, b)| b.item == 0 && b.level == l)
                    .count()
            });
            let levels: Vec<usize> = levels.collect();
            println!(
                "{map:2} {skill:?} {:5.1} {:6} {:6} {:7.0} {:6.0} {:6.0} {:5.0} {:4.0} {:5.1} {:5.1} {:5.0} {:5.0} {:5} {:.1?} {levels:?} loans {} fill {:.1?}",
                f64::from(month + 1) / 12.0,
                e.people,
                e.jobs,
                e.money,
                e.income,
                e.expenses,
                e.happy,
                e.air,
                100.0 * e.idle,
                e.crime,
                e.value,
                e.schooled,
                e.dark,
                &e.wish[1..],
                e.loans.len(),
                e.fill
            );
        }
    }
    let state = &mayor.city.state;
    let mut why = std::collections::BTreeMap::<String, f32>::new();
    let homes = state.buildings.each().filter(|(_, b)| b.people > 0);
    for (_, b) in homes {
        let m = wayleave::needs::mind(&mayor.city.view(), b);
        for (reason, points) in &m.list[..m.count] {
            *why.entry(format!("{reason:?}")).or_default() +=
                points * f32::from(b.people) / state.economy.people.max(1) as f32;
        }
    }
    let why: Vec<String> = why.iter().map(|(k, v)| format!("{k} {v:.0}")).collect();
    out += &format!("moods: {}\n", why.join(", "));
    out += &format!(
        "least money in the first five years {least:.0}; people after 12.5 years {}, after 90 years {}; a tick {:.3} ms, worst {:.2?}; saved {} kB\n",
        people[0],
        people[1],
        took / f64::from(steps),
        worst,
        mayor.city.save().len() / 1000
    );
    out
}
