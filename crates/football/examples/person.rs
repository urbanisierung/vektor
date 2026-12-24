//! A simple person at a pad with four buttons, through whole matches: `cargo run --release -p football --example person [matches] [level]`.
//! Runs at the goal, passes when pressed, shoots near it, tackles without the ball. Shows that the pad plays, and how the levels feel.

use football::pad::button::*;
use football::rules::Phase;
use football::{World, count};
use netplay::glam::Vec3;
use netplay::{Game, Input, MAX_SEATS, Turn};

fn hands(w: &World, held: &mut (u16, u32)) -> Input {
    let me = usize::from(w.pads[0].leads);
    let p = &w.players[me];
    let side = w.attacks(0);
    let ours = w.owner.is_some_and(|o| o < 11);
    let goal = Vec3::new(52.5 * side, 0.0, 0.0);
    let far = (goal - p.pos).length();
    let mut buttons = 0;
    let way = if ours || w.phase != Phase::Play {
        goal - p.pos
    } else {
        w.ball.pos + w.ball.vel * 0.3 - p.pos
    };
    if held.1 > 0 {
        held.1 -= 1;
        buttons = held.0;
    } else if w.phase != Phase::Play && w.taking == 0 && w.tick.is_multiple_of(40) {
        *held = (PASS, 12);
    } else if ours && w.owner == Some(me as u8) && p.free() && w.tick.is_multiple_of(12) {
        *held = if far < 20.0 {
            (SHOOT, 18)
        } else if p.pressed > 0.55 {
            (
                if w.tick.is_multiple_of(24) {
                    THROUGH
                } else {
                    PASS
                },
                10,
            )
        } else {
            (0, 0)
        };
    } else if !ours && w.phase == Phase::Play {
        let near = (w.ball.pos - p.pos).with_y(0.0).length();
        buttons = if near < 1.4 && w.tick.is_multiple_of(30) {
            SHOOT
        } else if near < 6.0 {
            PASS
        } else {
            0
        };
    }
    let way = way.with_y(0.0).normalize_or_zero() * 127.0;
    let sprint = if p.pressed < 0.4 || !ours { SPRINT } else { 0 };
    Input {
        x: way.x as i8,
        y: -way.z as i8,
        buttons: buttons | sprint,
        ..Input::default()
    }
}

fn main() {
    let arg = |i: usize, or: u32| {
        std::env::args()
            .nth(i)
            .and_then(|a| a.parse().ok())
            .unwrap_or(or)
    };
    let (matches, level) = (arg(1, 10), arg(2, 1));
    let (mut goals, mut counts) = ([0_u32; 2], [[0_u32; count::ALL]; 2]);
    for seed in 1..=matches {
        let setup = World::level();
        let mut w = World::new(seed, 6 | level << 6 | 1 << 8);
        w.join(&setup, 0);
        let mut held = (0, 0);
        for tick in 1..200_000 {
            let mut inputs = [Input::default(); MAX_SEATS];
            inputs[0] = hands(&w, &mut held);
            w.step(&setup, &Turn::new(tick, &inputs));
            if w.phase == Phase::FullTime {
                break;
            }
        }
        for t in 0..2 {
            goals[t] += u32::from(w.score[t]);
            for (sum, n) in counts[t].iter_mut().zip(w.counts[t]) {
                *sum += u32::from(n);
            }
        }
    }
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
            c[count::POSSESSION] / 60.0
        );
    }
}
