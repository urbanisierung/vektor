use football::World;
use football::rules::Phase;
use netplay::{Game, Input, MAX_SEATS, Turn};
fn main() {
    let setup = World::level();
    // zones: by 6 bins of distance to goal line and central/wide
    let mut sum = [[0.0f32; 13]; 12];
    let hs: Vec<_> = (0..8u32).map(|s| { let setup = setup.clone(); std::thread::spawn(move || {
        let mut out = vec![];
        let mut w = World::new(s, 3);
        w.join(&setup, 0);
        let mut last = [0.0f32; 6];
        for tick in 1.. {
            w.step(&setup, &Turn::new(tick, &[Input::default(); MAX_SEATS]));
            if w.phase == Phase::FullTime { break; }
            let Some(o) = w.owner else { continue };
            let o = o as usize;
            let c = w.minds.men[o].choice;
            if w.phase != Phase::Play || c.tops == last || c.tops[2] < -5.0 { continue; }
            last = c.tops;
            let s = w.attacks(o / 11);
            out.push((w.ball.pos.x * s, w.ball.pos.z.abs(), c));
        }
        out
    }) }).collect();
    for h in hs { for (x, z, c) in h.join().unwrap() {
        let b = if x < 0.0 { 0 } else if x < 15.0 { 1 } else if x < 25.0 { 2 } else if x < 33.0 { 3 } else if x < 41.0 { 4 } else { 5 };
        let b = b * 2 + usize::from(z > 12.0);
        sum[b][12] += 1.0;
        for k in 0..6 { sum[b][k] += c.tops[k].max(-0.1); sum[b][6 + k] += c.sures[k]; }
    } }
    println!("zone n | carry shot feet into loft loftinto | sure");
    for (i, r) in sum.iter().enumerate() {
        let n = r[12].max(1.0);
        print!("{} {} {:5} |", ["own", "0-15", "15-25", "25-33", "33-41", "41+"][i / 2], ["mid", "wide"][i % 2], r[12]);
        for k in 0..12 { print!(" {:.3}{}", r[k] / n, if k == 5 { " |" } else { "" }); }
        println!();
    }
}
