use football::World;
use football::rules::Phase;
use netplay::{Game, Input, MAX_SEATS, Turn};
// how possessions end, by zone
fn main() {
    let setup = World::level();
    let hs: Vec<_> = (0..8u32).map(|s| { let setup = setup.clone(); std::thread::spawn(move || {
        let mut m = std::collections::BTreeMap::<(i32, String), u32>::new();
        let mut w = World::new(s, 3);
        w.join(&setup, 0);
        let (mut team, mut how, mut x, mut owned) = (9usize, String::new(), 0.0f32, 0u32);
        for tick in 1.. {
            w.step(&setup, &Turn::new(tick, &[Input::default(); MAX_SEATS]));
            if w.phase == Phase::FullTime { break; }
            let zone = |x: f32| ((x + 52.5) / 17.5) as i32;
            if w.phase != Phase::Play {
                if team < 2 { *m.entry((zone(x), format!("{:?} {}", w.phase, how))).or_default() += 1; team = 9; }
                continue;
            }
            let i = w.last as usize;
            if w.kicked <= 1 && w.owner.is_none() {
                x = w.ball.pos.x * w.attacks(i / 11); let d = &mut w.minds.teams[i / 11];
                how = if d.dbg[0] > 0.0 { format!("pass {}", ["feet", "into", "loft", "loftinto"][d.dbg[1] as usize]) } else { format!("{:?}", w.players[i].act) };
                d.dbg = [0.0; 4];
            }
            if let Some(o) = w.owner {
                let t = o as usize / 11;
                if t != team {
                    if team < 2 { *m.entry((zone(x), format!("lost {how}"))).or_default() += 1; }
                    team = t;
                    owned = 0;
                }
                owned += 1;
                if owned > 0 { how = "carry".into(); }
                x = w.ball.pos.x * w.attacks(t);
            }
        }
        m
    }) }).collect();
    let mut m = std::collections::BTreeMap::<(i32, String), u32>::new();
    for h in hs { for (k, v) in h.join().unwrap() { *m.entry(k).or_default() += v; } }
    for ((z, h), n) in m { if n > 4 { println!("{z} {h}: {n}"); } }
}
