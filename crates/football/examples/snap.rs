use football::World;
use football::rules::Phase;
use netplay::{Game, Input, MAX_SEATS, Turn};
fn main() {
    let a: Vec<u32> = std::env::args()
        .skip(1)
        .map(|a| a.parse().unwrap())
        .collect();
    let (seed, from, step, n) = (a[0], a[1], a[2], a[3]);
    let setup = World::level();
    let mut w = World::new(seed, 6);
    w.join(&setup, 0);
    for tick in 1..from + step * n {
        w.step(&setup, &Turn::new(tick, &[Input::default(); MAX_SEATS]));
        if tick >= from && (tick - from) % step == 0 {
            let mut g = vec![vec!['.'; 71]; 23];
            for x in [18usize * 0, 35, 70] {
                for r in &mut g {
                    r[x] = '|';
                }
            }
            let put = |g: &mut Vec<Vec<char>>, x: f32, z: f32, c: char| {
                let i = ((x + 52.5) / 1.5) as i32;
                let j = ((z + 34.0) / 3.1) as i32;
                if (0..71).contains(&i) && (0..23).contains(&j) {
                    g[j as usize][i as usize] = c;
                }
            };
            for i in 0..22 {
                let p = &w.players[i];
                if p.gone {
                    continue;
                }
                let c = if i < 11 {
                    char::from(b'A' + i as u8)
                } else {
                    char::from(b'a' + (i - 11) as u8)
                };
                put(&mut g, p.pos.x, p.pos.z, c);
            }
            put(&mut g, w.ball.pos.x, w.ball.pos.z, '*');
            println!(
                "t {tick} {:?} owner {:?} has {} act {:?} ball v {:.0}",
                w.phase,
                w.owner,
                if w.minds.teams[0].has {
                    "UPPER ->"
                } else {
                    "lower <-"
                },
                w.players[w.last as usize].act,
                w.ball.vel.length()
            );
            for r in g {
                println!("{}", r.iter().collect::<String>());
            }
            if w.phase == Phase::FullTime {
                break;
            }
        }
    }
}
