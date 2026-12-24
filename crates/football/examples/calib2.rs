use football::rules::Phase;
use football::{World, count};
use netplay::{Game, Input, MAX_SEATS, Turn};
fn main() {
    let mut m = std::collections::BTreeMap::<String, [u32; 2]>::new();
    for seed in 1..=8u32 {
        let setup = World::level();
        let mut w = World::new(seed, 3);
        w.join(&setup, 0);
        let mut key: Option<(String, usize)> = None;
        let mut last = [0, 0];
        let mut set = 0u32;
        for tick in 1.. {
            let ph = w.phase;
            w.step(&setup, &Turn::new(tick, &[Input::default(); MAX_SEATS]));
            if w.phase == Phase::FullTime {
                break;
            }
            if ph != Phase::Play && w.phase == Phase::Play {
                set = tick;
            }
            let i = w.last as usize;
            let t = i / 11;
            let c = [w.counts[0][count::PASSES], w.counts[1][count::PASSES]];
            if let Some((k, from)) = &key {
                if *from != i {
                    if i / 11 == from / 11 {
                        m.get_mut(k).unwrap()[1] += 1;
                    }
                    key = None;
                }
            }
            if c != last {
                last = c;
                let d = w.minds.teams[t].dbg;
                w.minds.teams[t].dbg = [0.0; 4];
                let x = w.ball.pos.x * w.attacks(t);
                let k = if tick < set + 60 {
                    "restart".to_string()
                } else if d[0] > 0.0 {
                    format!(
                        "chosen {}{} sure {:.1} press {}",
                        "",
                        ["feet","into","loft","loftinto"][d[1] as usize], (d[0]*4.0).floor()/4.0, format!("far {:2}", (d[2]/6.0) as i32 * 6)
                    )
                } else {
                    format!(
                        "other {:?} keeper {} own third {} high {}",
                        w.players[i].act,
                        i % 11 == 0,
                        x < -17.0,
                        w.ball.pos.y > 1.25
                    )
                };
                m.entry(k.clone()).or_default()[0] += 1;
                key = Some((k, i));
                continue;
            }
            if let Some((k, from)) = &key {
                if *from != i {
                    if i / 11 == from / 11 {
                        m.get_mut(k).unwrap()[1] += 1;
                    }
                    key = None;
                }
            }
        }
    }
    for (k, v) in m {
        println!(
            "{k}: {} arrive {:.0}%",
            v[0],
            v[1] as f32 * 100.0 / v[0] as f32
        );
    }
}
