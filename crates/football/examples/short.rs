use football::World;
use football::rules::Phase;
use netplay::{Game, Input, MAX_SEATS, Turn};
// follows short sure passes that fail
fn main() {
    let setup = World::level();
    let mut shown = 0;
    for seed in 1..9 {
        let mut w = World::new(seed, 3);
        w.join(&setup, 0);
        let mut hist: Vec<String> = vec![];
        let mut on: Option<(usize, usize, u32)> = None;
        for tick in 1.. {
            w.step(&setup, &Turn::new(tick, &[Input::default(); MAX_SEATS]));
            if w.phase == Phase::FullTime || shown > 7 { break; }
            if w.kicked == 1 || w.kicked == 0 {
                let i = w.last as usize;
                let t = &mut w.minds.teams[i / 11];
                if t.dbg[0] > 0.8 && t.dbg[2] < 12.0 && t.dbg[1] < 1.0 && (t.mate as usize) < 22 {
                    on = Some((i, t.mate as usize, tick));
                    hist = vec![format!("seed {seed} tick {tick} {i} -> {} sure {:.2} far {:.1} to {:.1} speed {:.1}", t.mate, t.dbg[0], t.dbg[2], t.to, w.ball.vel.length())];
                    t.dbg = [0.0; 4];
                }
            }
            if let Some((i, m, at)) = on {
                let p = &w.players[m];
                let r = w.nearest(1 - i / 11, w.ball.pos);
                if (tick - at) % 8 == 0 { hist.push(format!("  {:3} ball {:.1},{:.1} v {:.1} y {:.1} | mate off {:.1} v {:.1} {:?} meets {:?} chaser {} | rival off {:.1} {:?} own {:?} {:?}", tick - at, w.ball.pos.x, w.ball.pos.z, w.ball.vel.length(), w.ball.pos.y, (p.pos - w.ball.pos).length(), p.vel.length(), p.act, p.meets_in(), w.minds.teams[i / 11].chaser, (w.players[r].pos - w.ball.pos).length(), w.players[r].act, w.owner, w.phase)); }
                let l = w.last as usize;
                if l != i {
                    if l / 11 != i / 11 { for h in &hist { println!("{h}"); } println!("  lost to {l} {:?}", w.players[l].act); shown += 1; }
                    on = None;
                } else if tick - at > 150 { for h in &hist { println!("{h}"); } println!("  nobody"); shown += 1; on = None; }
            }
        }
    }
}
