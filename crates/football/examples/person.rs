//! A simple person at a pad with four buttons, through whole matches: `cargo run --release -p football --example person [matches] [level]`.
//! Shows that the pad plays, and how the levels feel.

mod hands;

use football::rules::Phase;
use football::{World, count};
use netplay::{Game, Input, MAX_SEATS, Turn};

fn main() {
    let arg = |i: usize, or: u32| {
        std::env::args()
            .nth(i)
            .and_then(|a| a.parse().ok())
            .unwrap_or(or)
    };
    let (matches, level) = (arg(1, 10), arg(2, 1));
    let mut won = [0_u32; 3];
    let (mut goals, mut counts) = ([0_u32; 2], [[0_u32; count::ALL]; 2]);
    for seed in 1..=matches {
        let setup = World::level();
        let mut w = World::new(seed, 6 | level << 6 | 1 << 8);
        w.join(&setup, 0);
        let mut held = (0, 0);
        for tick in 1..200_000 {
            let mut inputs = [Input::default(); MAX_SEATS];
            inputs[0] = hands::hands(&w, &mut held);
            w.step(&setup, &Turn::new(tick, &inputs));
            if w.phase == Phase::FullTime {
                break;
            }
        }
        won[(w.score[1].cmp(&w.score[0]) as i8 + 1) as usize] += 1;
        for t in 0..2 {
            goals[t] += u32::from(w.score[t]);
            for (sum, n) in counts[t].iter_mut().zip(w.counts[t]) {
                *sum += u32::from(n);
            }
        }
    }
    println!("{} won, {} drawn, {} lost", won[0], won[1], won[2]);
    for (t, who) in ["person", "computer"].iter().enumerate() {
        let per = |n: u32| n as f32 / matches as f32;
        let c = counts[t].map(per);
        println!(
            "{who}: {:.1} goals, {:.1} shots, {:.1} on target, {:.0} of {:.0} passes arrive, {:.0} tackles, {:.0} fouls, {:.0} s on the ball",
            per(goals[t]),
            c[count::SHOTS],
            c[count::ON_TARGET],
            c[count::COMPLETED],
            c[count::PASSES],
            c[count::TACKLES],
            c[count::FOULS],
            c[count::POSSESSION] / 10.0
        );
    }
}
