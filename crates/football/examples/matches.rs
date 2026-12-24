//! Whole matches of the computer against itself, and what happened: `cargo run --release -p football --example matches
//! [matches] [minutes a half] [level 0..2]`. With `TRACE=1` one line a second of the first match.

use football::rules::Phase;
use football::{World, count};
use netplay::{Game, Input, MAX_SEATS, Turn};

fn main() {
    let args: Vec<u32> = std::env::args()
        .skip(1)
        .filter_map(|a| a.parse().ok())
        .collect();
    let of = |i: usize, or: u32| args.get(i).copied().unwrap_or(or);
    let (matches, minutes, level) = (of(0, 10), of(1, 6), of(2, 1));
    let trace = std::env::var("TRACE").is_ok();
    let mut sums = [0_f32; count::ALL];
    let mut goals = 0;
    for seed in 1..=matches {
        let setup = World::level();
        let mut w = World::new(seed, minutes | level << 6);
        w.join(&setup, 0);
        let mut ticks = [0_u32; 11];
        for tick in 1.. {
            w.step(&setup, &Turn::new(tick, &[Input::default(); MAX_SEATS]));
            ticks[w.phase as usize] += 1;
            if trace && seed == 1 && tick % 60 == 0 {
                let b = w.ball;
                let near = w.nearest(0, b.pos);
                println!(
                    "{:5} {:?} owner {:?} last {} ball {:.1} v {:.1} nearest {near} {:?} {:.1}",
                    tick / 60,
                    w.phase,
                    w.owner,
                    w.last,
                    b.pos,
                    b.vel.length(),
                    w.players[near].act,
                    (w.players[near].pos - b.pos).length()
                );
            }
            if w.phase == Phase::FullTime {
                break;
            }
        }
        goals += u32::from(w.score[0] + w.score[1]);
        for c in w.counts {
            for (sum, n) in sums.iter_mut().zip(c) {
                *sum += f32::from(n) / (2 * matches) as f32;
            }
        }
        println!(
            "{seed}: {:?} {:?} ticks per phase {ticks:?}",
            w.score, w.counts
        );
    }
    println!(
        "per match {:.2} goals; per team {:.1} shots, {:.0} passes, {:.0} tackles, {:.0} s on the ball",
        goals as f32 / matches as f32,
        sums[count::SHOTS],
        sums[count::PASSES],
        sums[count::TACKLES],
        sums[count::POSSESSION] / 60.0
    );
}
