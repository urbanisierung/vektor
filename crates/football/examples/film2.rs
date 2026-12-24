use football::World;
use football::rules::Phase;
use netplay::{Game, Input, MAX_SEATS, Turn};
// film seed from step n: owner's team A..K attacks to the right; * is the ball
fn main() {
    let a: Vec<u32> = std::env::args().skip(1).map(|a| a.parse().unwrap()).collect();
    let setup = World::level();
    let mut w = World::new(a[0], 6);
    w.join(&setup, 0);
    let mut shown = 0;
    for tick in 1.. {
        w.step(&setup, &Turn::new(tick, &[Input::default(); MAX_SEATS]));
        if w.phase != Phase::Play || tick < a[1] * 60 || tick % a[2] != 0 { continue; }
        let t = usize::from(w.minds.teams[1].has);
        if w.ball.pos.x * w.attacks(t) < 32.0 || w.owner.is_none() { continue; }
        shown += 1;
        if shown > a[3] { break; }
        let t = usize::from(w.minds.teams[1].has);
        let s = w.attacks(t);
        let mut g = vec![vec!['.'; 72]; 17];
        let mut put = |x: f32, z: f32, c: char| {
            let (x, z) = (((x * s + 53.0) / 1.5) as usize, ((z * s + 34.0) / 4.1) as usize);
            if x < 72 && z < 17 { g[z][x] = c; }
        };
        for i in 0..22 {
            let p = &w.players[i];
            let own = i / 11 == t;
            let run = w.minds.men[i].task == football::brain::Task::Run;
            let c = char::from(if own { b'A' } else { b'a' } + (i % 11) as u8);
            if !p.gone { put(p.pos.x, p.pos.z, if run && own { '>' } else { c }); }
        }
        if w.owner.is_none() { put(w.ball.pos.x, w.ball.pos.z, '*'); }
        println!("{:.1} team {t} owner {:?} {:?}", tick as f32 / 60.0, w.owner.map(|o| char::from(b'A' + o % 11)), w.owner.map(|o| w.minds.men[o as usize].choice).map(|c| (c.make, c.sures.map(|v| (v * 100.0) as i32), c.tops.map(|v| (v * 1000.0) as i32))));
        for r in g { println!("{}", r.iter().collect::<String>().trim_end_matches('.')); }
    }
}
