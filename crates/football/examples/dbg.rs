use football::World;
use football::rules::Phase;
use netplay::{Game, Input, MAX_SEATS, Turn};
fn main() {
    let mut b = [[0f32; 3]; 10];
    let mut kinds = [[0f32; 3]; 8];
    let mut ends = std::collections::BTreeMap::<String, u32>::new();
    let mut dist = [[0f32; 2]; 8];
    let mut shown = 0;
    for seed in 1..=4u32 {
        let setup = World::level();
        let mut w = World::new(seed, 3);
        w.join(&setup, 0);
        let mut pend: Option<([f32; 4], usize, u8, netplay::glam::Vec3, u32)> = None;
        let mut last = w.last;
        let mut kicked = 0;
        for tick in 1.. {
            let ph = w.phase;
            w.step(&setup, &Turn::new(tick, &[Input::default(); MAX_SEATS]));
            if w.phase == Phase::FullTime {
                break;
            }
            let i = usize::from(w.last);
            let t = &w.minds.teams[i / 11];
            // new kick?
            if w.kicked == 0 && ph == Phase::Play && t.dbg[0] > 0.0 && usize::from(t.from) == i {
                pend = Some((t.dbg, i, t.mate, t.to, tick));
                let k = i / 11;
                w.minds.teams[k].dbg = [0.0; 4];
                last = w.last;
                kicked = tick;
                continue;
            }
            if let Some((d, from, mate, to, at)) = pend {
                let _ = kicked;
                if w.last != last || w.phase != Phase::Play {
                    let ok = w.phase == Phase::Play && i / 11 == from / 11;
                    let k = ((d[0] * 10.0) as usize).min(9);
                    b[k][0] += 1.0;
                    b[k][1] += d[0];
                    b[k][2] += ok as u32 as f32;
                    let kk = d[1] as usize + 4 * (d[3] as usize);
                    kinds[kk][0] += 1.0;
                    kinds[kk][1] += d[0];
                    kinds[kk][2] += ok as u32 as f32;
                    let di = ((d[2] / 6.0) as usize).min(7);
                    dist[di][0] += 1.0;
                    dist[di][1] += ok as u32 as f32;
                    let why = if w.phase != Phase::Play {
                        format!("{:?}", w.phase)
                    } else if ok {
                        if i == usize::from(mate) {
                            "mate".into()
                        } else {
                            "other mate".into()
                        }
                    } else {
                        format!("rival {:?}", w.players[i].act)
                    };
                    *ends.entry(why.clone()).or_default() += 1;
                    if !ok && shown < 25 && d[0] > 0.7 {
                        shown += 1;
                        println!(
                            "{seed} {:.0}s {from}->{mate} kind {} sure {:.2} far {:.0} first {} : {why} by {i} after {:.2}s ball {:.1} target {:.1}",
                            at as f32 / 60.0,
                            d[1],
                            d[0],
                            d[2],
                            d[3],
                            (tick - at) as f32 / 60.0,
                            w.ball.pos,
                            to
                        );
                    }
                    pend = None;
                }
            }
        }
    }
    for r in b {
        if r[0] > 0.0 {
            println!(
                "n {:.0} said {:.2} was {:.2}",
                r[0],
                r[1] / r[0],
                r[2] / r[0]
            );
        }
    }
    for (k, r) in kinds.iter().enumerate() {
        if r[0] > 0.0 {
            println!(
                "kind {k} n {:.0} said {:.2} was {:.2}",
                r[0],
                r[1] / r[0],
                r[2] / r[0]
            );
        }
    }
    for (k, r) in dist.iter().enumerate() {
        if r[0] > 0.0 {
            println!("dist {} n {:.0} was {:.2}", k * 6, r[0], r[1] / r[0]);
        }
    }
    println!("{ends:?}");
}
