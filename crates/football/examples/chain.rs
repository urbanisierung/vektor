use football::rules::Phase;
use football::{World, count};
use netplay::{Game, Input, MAX_SEATS, Turn};
fn main() {
    let mut lens = [0u32; 8];
    let mut maxx = [0u32; 8];
    let mut how = std::collections::BTreeMap::<String, u32>::new();
    let mut hold = (0u32, 0u32);
    let mut third = 0u32;
    let mut all = 0u32;
    let mut press = (0.0f32, 0u32);
    for seed in 1..=8u32 {
        let setup = World::level();
        let mut w = World::new(seed, 3);
        w.join(&setup, 0);
        let mut team = 9;
        let mut n = 0;
        let mut best = -60f32;
        let mut lasto = None;
        let mut lastp = 0;
        let mut o_since = 0;
        for tick in 1.. {
            let before = (w.phase, w.last, w.counts, w.referee.why);
            w.step(&setup, &Turn::new(tick, &[Input::default(); MAX_SEATS]));
            if w.phase == Phase::FullTime {
                break;
            }
            if w.phase == Phase::Play {
                all += 1;
                if w.ball.pos.x.abs() > 27.5 {
                    third += 1;
                }
            }
            if let Some(o) = w.owner {
                press.0 += w.players[o as usize].pressed;
                press.1 += 1;
            }
            if w.owner != lasto {
                if lasto.is_some() {
                    hold.0 += tick - o_since;
                    hold.1 += 1;
                }
                lasto = w.owner;
                o_since = tick;
            }
            let t = usize::from(w.last) / 11;
            if t != team || (w.phase != Phase::Play && before.0 == Phase::Play) {
                if team < 2 && n > 0 {
                    lens[n.min(7) as usize] += 1;
                    maxx[(((best + 52.5) / 15.0) as usize).min(7)] += 1;
                    let why = if w.phase != Phase::Play {
                        format!("{:?}", w.phase)
                    } else {
                        let l = &w.players[before.1 as usize];
                        let r = &w.players[w.last as usize];
                        format!(
                            "{}{:?}",
                            if w.kicked < 2 || w.counts[team][count::PASSES] > lastp {
                                ""
                            } else {
                                ""
                            },
                            (
                                if l.since < 100
                                    && matches!(
                                        l.act,
                                        football::body::Act::Pass
                                            | football::body::Act::Loft
                                            | football::body::Act::Head
                                            | football::body::Act::Shoot
                                    )
                                {
                                    l.act
                                } else {
                                    football::body::Act::Move
                                },
                                r.act
                            )
                        )
                    };
                    *how.entry(why).or_default() += 1;
                }
                team = t;
                n = 0;
                best = -60.0;
            }
            if w.phase == Phase::Play {
                let c = w.counts[t][count::PASSES];
                if c != lastp {
                    n += 1;
                    lastp = c;
                }
                best = best.max(w.ball.pos.x * w.attacks(t));
            }
        }
    }
    println!(
        "chain lengths {lens:?}\nfurthest (15 m) {maxx:?}\nhold {:.2}s  third {:.2} pressed {:.2}",
        hold.0 as f32 / hold.1 as f32 / 60.0,
        third as f32 / all as f32,
        press.0 / press.1 as f32
    );
    let mut v: Vec<_> = how.into_iter().collect();
    v.sort_by_key(|a| std::cmp::Reverse(a.1));
    println!("{:?}", &v[..v.len().min(16)]);
}
