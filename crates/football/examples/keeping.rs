//! 5,000 shots at a keeper who is alone, per skill: `cargo run --release -p football --example keeping [level 0..2]`.
//! Shots from a grid of places at targets all over the goal, and penalties.

use football::keeper::range::{Shot, penalty, shot};

const DISTANCES: [f32; 8] = [6.0, 8.0, 11.0, 13.5, 16.0, 20.0, 25.0, 30.0];
const ACROSS: [f32; 5] = [-12.0, -6.0, 0.0, 6.0, 12.0];
const SIDEWAYS: [f32; 5] = [-3.2, -1.8, 0.0, 1.8, 3.2];
const UP: [f32; 5] = [0.25, 0.7, 1.2, 1.7, 2.15];
const SPEEDS: [f32; 5] = [16.0, 20.0, 24.0, 28.0, 32.0];

fn main() {
    let level = std::env::args().nth(1).and_then(|a| a.parse().ok());
    let level = level.unwrap_or(1);
    for keeping in [0.4, 0.6, 0.85] {
        println!("KEEPING {keeping}");
        let mut all: Vec<Shot> = Vec::new();
        for d in DISTANCES {
            let mut at = Vec::new();
            for across in ACROSS {
                for side in SIDEWAYS {
                    for up in UP {
                        for speed in SPEEDS {
                            let seed = (all.len() + at.len()) as u32 + 1;
                            let from = (d, across);
                            at.push(shot(seed, keeping, level, from, (side, up), speed));
                        }
                    }
                }
            }
            let goals = at.iter().filter(|s| s.goal).count();
            let saved = at.iter().filter(|s| s.saved.is_some()).count();
            let held = at.iter().filter(|s| s.held).count();
            let share = |n: usize| n as f32 * 100.0 / at.len() as f32;
            println!(
                "  {d:4.1} m: {:4.1} % goals, {:4.1} % saved, {:4.1} % held",
                share(goals),
                share(saved),
                share(held)
            );
            all.append(&mut at);
        }
        let saves: Vec<f32> = all.iter().filter_map(|s| s.saved).collect();
        let mean = saves.iter().sum::<f32>() / saves.len() as f32;
        let goals = all.iter().filter(|s| s.goal).count();
        println!(
            "  {} shots, {:.1} % goals, mean save {mean:.2} m from where he stood",
            all.len(),
            goals as f32 * 100.0 / all.len() as f32
        );
        let pens: Vec<Shot> = (1..=600_u32)
            .map(|seed| {
                let z = [-3.0, -2.2, -1.2, 1.2, 2.2, 3.0][seed as usize % 6];
                let up = [0.3, 0.9, 1.6][seed as usize / 6 % 3];
                penalty(seed, keeping, level, (z, up), 0.6)
            })
            .collect();
        let saved = pens.iter().filter(|s| s.saved.is_some()).count();
        let goals = pens.iter().filter(|s| s.goal).count();
        println!(
            "  penalties: {:.1} % saved, {:.1} % goals",
            saved as f32 / 6.0,
            goals as f32 / 6.0
        );
    }
}
