//! Whole matches of the computer against itself, and what happened: `cargo run --release -p football --example matches
//! [matches] [minutes a half] [level home] [level away] [home stronger by, hundredths]`. With `TRACE=1` one line a second of the first match.

use football::rules::Phase;
use football::{World, count};
use netplay::{Game, Input, MAX_SEATS, Turn};

fn play(seed: u32, minutes: u32, levels: [u8; 2], better: f32, trace: bool) -> (World, [u32; 11]) {
    let mut setup = World::level();
    for player in &mut setup.teams[0].squad {
        for skill in &mut player[..football::team::skill::HEIGHT] {
            *skill += better;
        }
    }
    let mut w = World::new(seed, minutes);
    w.levels = levels;
    w.join(&setup, 0);
    let mut ticks = [0_u32; 11];
    for tick in 1.. {
        w.step(&setup, &Turn::new(tick, &[Input::default(); MAX_SEATS]));
        ticks[w.phase as usize] += 1;
        if trace && tick % 60 == 0 {
            let b = w.ball;
            println!(
                "{:5} {:?} owner {:?} last {} ball {:.1} v {:.1} has {} {:?}",
                tick / 60,
                w.phase,
                w.owner,
                w.last,
                b.pos,
                b.vel.length(),
                u8::from(w.minds.teams[1].has),
                w.players[usize::from(w.last)].act,
            );
        }
        if w.phase == Phase::FullTime {
            break;
        }
    }
    (w, ticks)
}

fn main() {
    let args: Vec<i32> = std::env::args()
        .skip(1)
        .filter_map(|a| a.parse().ok())
        .collect();
    let of = |i: usize, or: i32| args.get(i).copied().unwrap_or(or);
    let (matches, minutes, home) = (of(0, 10) as u32, of(1, 6) as u32, of(2, 1) as u8);
    let levels = [home, of(3, i32::from(home)) as u8];
    let better = of(4, 0) as f32 / 100.0;
    let trace = std::env::var("TRACE").is_ok();
    let threads = std::thread::available_parallelism().map_or(1, |n| n.get() as u32);
    let mut all: Vec<(u32, World, [u32; 11])> = std::thread::scope(|s| {
        let parts: Vec<_> = (0..threads)
            .map(|t| {
                s.spawn(move || {
                    (1..=matches)
                        .filter(|seed| seed % threads == t)
                        .map(|seed| {
                            let (w, ticks) = play(
                                seed + 1000
                                    * std::env::var("OFF").map_or(0, |v| v.parse().unwrap()),
                                minutes,
                                levels,
                                better,
                                trace && seed == 1,
                            );
                            (seed, w, ticks)
                        })
                        .collect::<Vec<_>>()
                })
            })
            .collect();
        parts
            .into_iter()
            .flat_map(|p| p.join().expect("a match"))
            .collect()
    });
    all.sort_by_key(|m| m.0);
    let mut sums = [[0_f32; count::ALL]; 2];
    let (mut goals, mut results, mut uneven) = ([0_u32; 2], [0_u32; 3], 0);
    let mut dead = 0.0;
    for (seed, w, ticks) in &all {
        for t in 0..2 {
            goals[t] += u32::from(w.score[t]);
            for (sum, n) in sums[t].iter_mut().zip(w.counts[t]) {
                *sum += f32::from(n) / matches as f32;
            }
        }
        results
            [(1 + usize::from(w.score[1] > w.score[0])) - usize::from(w.score[0] > w.score[1])] +=
            1;
        let [a, b] = w.counts.map(|c| f32::from(c[count::POSSESSION]));
        uneven += u32::from(!(0.35..=0.65).contains(&(a / (a + b))));
        let sum: u32 = ticks.iter().sum();
        dead += (sum - ticks[1]) as f32 / sum as f32 / matches as f32;
        if matches <= 20 || std::env::var("EACH").is_ok() {
            println!("{seed}: {:?} {:?}", w.score, w.counts);
        }
    }
    let n = matches as f32;
    println!(
        "goals {:.2} ({:.2} : {:.2}); home won {:.0} %, draw {:.0} %, away {:.0} %; possession outside 35..65 % in {uneven}; dead {:.0} %",
        (goals[0] + goals[1]) as f32 / n,
        goals[0] as f32 / n,
        goals[1] as f32 / n,
        results[0] as f32 * 100.0 / n,
        results[1] as f32 * 100.0 / n,
        results[2] as f32 * 100.0 / n,
        dead * 100.0,
    );
    let both = |k: usize| sums[0][k] + sums[1][k];
    println!(
        "per team {:.1} shots ({:.1} on target), {:.0} passes ({:.0} % arrive), {:.0} tackles, {:.1} corners, {:.1} saves",
        both(count::SHOTS) / 2.0,
        both(count::ON_TARGET) / 2.0,
        both(count::PASSES) / 2.0,
        both(count::COMPLETED) * 100.0 / both(count::PASSES),
        both(count::TACKLES) / 2.0,
        both(count::CORNERS) / 2.0,
        both(count::SAVES) / 2.0,
    );
    println!(
        "per match {:.1} fouls, {:.1} offsides, {:.2} yellow, {:.2} red",
        both(count::FOULS),
        both(count::OFFSIDES),
        both(count::YELLOWS),
        both(count::REDS),
    );
}
