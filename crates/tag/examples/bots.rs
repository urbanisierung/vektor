//! Whole matches of bots: `bots [mode] [runners] [matches] [skill or 9 for mixed]`. Prints who hunted how
//! long and how often a bot was stuck (stayed within 1 m for 2 s although it plays).

use netplay::{Game, Input, MAX_SEATS, Turn, Writer};
use tag::{Mode, Phase, Tag, bot::Bots, level::courtyard, movement::Move};

fn main() {
    let args: Vec<u32> = std::env::args()
        .skip(1)
        .map(|a| a.parse().unwrap())
        .collect();
    let arg = |i: usize, or| args.get(i).copied().unwrap_or(or);
    let (mode, seats, matches, skill) = (arg(0, 0), arg(1, 4) as usize, arg(2, 10), arg(3, 1));
    let skill = |seat: usize| if skill > 2 { seat as u32 % 3 } else { skill };
    let level = courtyard();
    let mut score = [0u32; 3];
    let mut wins = [0u32; 3];
    let mut seen = [0u32; 3];
    let mut moves = [0u32; 6];
    let mut cues = [0u32; 10];
    let (mut stuck, mut windows, mut length, mut spent, mut ticks) = (0, 0, 0, 0.0, 0u32);
    let (mut slowest, mut plaza) = (0.0f64, 0u32);
    for m in 0..matches {
        let mut game = Tag::new(m * 7919 + 1, mode);
        (0..seats).for_each(|s| game.join(&level, s));
        let mut bots = Bots::default();
        let mut then = game;
        let mut far = [0.0f32; MAX_SEATS];
        for t in 1.. {
            let mut inputs = [Input::default(); MAX_SEATS];
            let old = game;
            let clock = std::time::Instant::now();
            for (s, input) in inputs.iter_mut().enumerate().take(seats) {
                *input = game.drive(&level, &mut bots, s, skill(s));
            }
            game.step(&level, &Turn::new(t, &inputs));
            let took = clock.elapsed().as_secs_f64();
            (spent, slowest, ticks) = (spent + took, slowest.max(took), ticks + 1);
            let mut out = netplay::Cues::default();
            Tag::cues(&old, &game, netplay::Who::All, &mut out);
            out.as_slice()
                .iter()
                .for_each(|c| cues[c.kind as usize] += 1);
            if game.phase == Phase::Playing {
                length += 1;
                for r in &game.runners[..seats] {
                    moves[r.state as usize] += 1;
                    plaza += u32::from(r.state == Move::Ground && r.pos.y < 0.3);
                }
                for (s, far) in far.iter_mut().enumerate().take(seats) {
                    *far = far.max(game.runners[s].pos.distance(then.runners[s].pos));
                }
                if t % 120 == 0 {
                    if then.phase == Phase::Playing {
                        for (s, far) in far.iter().enumerate().take(seats) {
                            windows += 1;
                            if *far < 1.0 {
                                stuck += 1;
                                if stuck < 12 {
                                    let r = &game.runners[s];
                                    println!(
                                        "stuck: match {m} tick {t} seat {s} hunts {} at {:.1} {:?} last input {:?}",
                                        game.hunters >> s & 1,
                                        r.pos,
                                        r.state,
                                        inputs[s]
                                    );
                                }
                            }
                        }
                    }
                    then = game;
                    far = Default::default();
                }
            }
            if game.phase == Phase::Results {
                break;
            }
        }
        for s in 0..seats {
            let k = skill(s) as usize;
            seen[k] += 1;
            score[k] += u32::from(game.scores[s]);
            wins[k] += u32::from(game.winners >> s & 1);
        }
        let mut buf = [0; 1200];
        let mut w = Writer::new(&mut buf);
        game.write(None, &mut w);
        if m == 0 {
            println!("state {} bytes", w.finish().unwrap());
        }
    }
    let name = if mode == Mode::HotPotato as u32 {
        "as It"
    } else {
        "free"
    };
    println!(
        "{matches} matches, {:.0} s each",
        f64::from(length) / f64::from(matches) / 60.0
    );
    for k in (0..3).filter(|k| seen[*k] > 0) {
        println!(
            "skill {k}: {:.1} s {name}, wins {} of {}",
            f64::from(score[k]) / f64::from(seen[k]) / 60.0,
            wins[k],
            seen[k]
        );
    }
    println!(
        "stuck {:.2} %",
        100.0 * f64::from(stuck) / f64::from(windows.max(1))
    );
    println!(
        "moves (ground air slide left right mantle) {moves:?}, on the plaza {:.0} %",
        100.0 * f64::from(plaza) / f64::from(moves.iter().sum::<u32>())
    );
    println!("cues {cues:?}");
    println!(
        "step with bots {:.1} us, slowest {:.0} us",
        spent / f64::from(ticks) * 1e6,
        slowest * 1e6
    );
}
