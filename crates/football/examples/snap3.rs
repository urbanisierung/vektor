use football::World;
use football::rules::Phase;
use netplay::{Game, Input, MAX_SEATS, Turn};
fn main() {
    let a: Vec<u32> = std::env::args()
        .skip(1)
        .map(|a| a.parse().unwrap())
        .collect();
    let setup = World::level();
    let mut w = World::new(a[0], 6);
    w.join(&setup, 0);
    let mut shown = 0;
    let mut next = 0;
    for tick in 1.. {
        w.step(&setup, &Turn::new(tick, &[Input::default(); MAX_SEATS]));
        if w.phase == Phase::FullTime || shown >= a[1] {
            break;
        }
        let Some(o) = w.owner else { continue };
        let s = w.attacks(o as usize / 11);
        if w.phase != Phase::Play || w.ball.pos.x * s < -30.0 || w.ball.pos.x * s > 10.0 || tick < next {
            continue;
        }
        next = tick + a[2];
        shown += 1;
        let mut g = vec![vec!['.'; 60]; 23];
        for i in 0..22 {
            let p = &w.players[i];
            if p.gone {
                continue;
            }
            let own = i / 11 == o as usize / 11;
            let c = char::from(if own { b'A' } else { b'a' } + (i % 11) as u8);
            let x = ((p.pos.x * s + 52.5) / 1.75) as i32;
            let z = ((p.pos.z * s + 34.0) / 3.1) as i32;
            if (0..60).contains(&x) && (0..23).contains(&z) {
                g[z as usize][x as usize] = c;
            }
        }
        let q = &w.players[o as usize];
        println!(
            "t {tick} owner {} ball {:.0},{:.0} pressed {:.2} had {} v {:.1} choice {:?}",
            char::from(b'A' + o % 11),
            w.ball.pos.x * s,
            w.ball.pos.z * s,
            q.pressed,
            w.minds.men[o as usize].had,
            q.vel.length(),
            w.minds.men[o as usize].choice
        );
        for r in g {
            let l = r.iter().collect::<String>();
            if l.chars().any(|c| c != '.') {
                println!("{l}");
            }
        }
    }
}
