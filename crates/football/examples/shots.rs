use football::World;
use football::body::Act;
use football::rules::Phase;
use netplay::{Game, Input, MAX_SEATS, Turn};
// what becomes of shots, by distance
fn main() {
    let setup = World::level();
    let hs: Vec<_> = (0..12u32).map(|s| { let setup = setup.clone(); std::thread::spawn(move || {
        let mut m = std::collections::BTreeMap::<(String, i32), [u32; 6]>::new();
        let mut w = World::new(s, 3);
        w.join(&setup, 0);
        let mut on: Option<((String, i32), usize, [u16; 2], u32)> = None;
        for tick in 1.. {
            let was = w.counts;
            w.step(&setup, &Turn::new(tick, &[Input::default(); MAX_SEATS]));
            if w.phase == Phase::FullTime { break; }
            use football::count;
            for t in 0..2 {
                if w.counts[t][count::SHOTS] != was[t][count::SHOTS] {
                    let i = w.last as usize;
                    let d = football::brain::sight::goal_of(&w, t) - w.ball.pos.with_y(0.0);
                    let how = if w.players[i].act == Act::Head { "head" } else if w.phase != Phase::Play { "set" } else { "foot" };
                    on = Some(((how.into(), (d.length() / 5.0) as i32 * 5), t, w.score.map(|s| s as u16), tick));
                    m.entry(on.clone().unwrap().0).or_default()[0] += 1;
                }
            }
            if let Some((k, t, score, at)) = &on {
                let r = m.get_mut(k).unwrap();
                let l = w.last as usize;
                if w.score[*t] as u16 > score[*t] { r[1] += 1; on = None; }
                else if w.phase != Phase::Play && tick > at + 5 { r[4] += 1; on = None; }
                else if l / 11 != *t { if l == w.keeper(1 - t) { r[2] += 1 } else { r[3] += 1 }; on = None; }
                else if tick > at + 150 { r[5] += 1; on = None; }
            }
        }
        m
    }) }).collect();
    let mut m = std::collections::BTreeMap::<(String, i32), [u32; 6]>::new();
    for h in hs { for (k, v) in h.join().unwrap() { let r = m.entry(k).or_default(); for i in 0..6 { r[i] += v[i]; } } }
    println!("n goal keeper blocked off other");
    for (k, v) in m { println!("{} {:2}: {:?}", k.0, k.1, v); }
}
