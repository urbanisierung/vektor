//! Whole matches of bots: `bots [mode] [runners] [matches] [skill or 9 for mixed]`. Prints who hunted how
//! long and how often a bot was stuck (stayed within 1 m for 2 s although it plays).

use netplay::{Game, Input, MAX_SEATS, Turn, Writer};
use tag::{Mode, Phase, Tag, bot::Bots, level::courtyard, movement::Move};

fn main() {
    let args: Vec<u32> = std::env::args()
        .skip(1)
        .map(|a| a.parse().unwrap())
        .collect();
    let arg = |i: usize, or| args.get(i).copied().unwrap_or(or);
    let (mode, seats, matches, skill) = (arg(0, 0), arg(1, 4) as usize, arg(2, 10), arg(3, 1));
    let skill = |seat: usize| if skill > 2 { seat as u32 % 3 } else { skill };
    let level = courtyard();
    let mut score = [0u32; 3];
    let mut wins = [0u32; 3];
    let mut seen = [0u32; 3];
    let mut moves = [0u32; 6];
    let mut cues = [0u32; 10];
    let (mut stuck, mut windows, mut length, mut spent, mut ticks) = (0, 0, 0, 0.0, 0u32);
    let (mut slowest, mut plaza) = (0.0f64, 0u32);
    let mut why = Why::default();
    let mut lengths = Vec::new();
    for m in 0..matches {
        why.history.clear();
        let begin = length;
        let mut game = Tag::new(m * 7919 + 1, mode);
        (0..seats).for_each(|s| game.join(&level, s));
        let mut bots = Bots::default();
        let mut then = game;
        let mut far = [0.0f32; MAX_SEATS];
        for t in 1.. {
            let mut inputs = [Input::default(); MAX_SEATS];
            let old = game;
            let clock = std::time::Instant::now();
            for (s, input) in inputs.iter_mut().enumerate().take(seats) {
                *input = game.drive(&level, &mut bots, s, skill(s));
            }
            game.step(&level, &Turn::new(t, &inputs));
            why.look(&old, &game, seats);
            let took = clock.elapsed().as_secs_f64();
            (spent, slowest, ticks) = (spent + took, slowest.max(took), ticks + 1);
            let mut out = netplay::Cues::default();
            Tag::cues(&old, &game, netplay::Who::All, &mut out);
            out.as_slice()
                .iter()
                .for_each(|c| cues[c.kind as usize] += 1);
            if game.phase == Phase::Playing {
                length += 1;
                for r in &game.runners[..seats] {
                    moves[r.state as usize] += 1;
                    plaza += u32::from(r.state == Move::Ground && r.pos.y < 0.3);
                }
                for (s, far) in far.iter_mut().enumerate().take(seats) {
                    *far = far.max(game.runners[s].pos.distance(then.runners[s].pos));
                }
                if t % 120 == 0 {
                    if then.phase == Phase::Playing {
                        for (s, far) in far.iter().enumerate().take(seats) {
                            windows += 1;
                            if *far < 1.0 {
                                stuck += 1;
                                if stuck < 12 {
                                    let r = &game.runners[s];
                                    println!(
                                        "stuck: match {m} tick {t} seat {s} hunts {} at {:.1} {:?} last input {:?}",
                                        game.hunters >> s & 1,
                                        r.pos,
                                        r.state,
                                        inputs[s]
                                    );
                                }
                            }
                        }
                    }
                    then = game;
                    far = Default::default();
                }
            }
            if game.phase == Phase::Results {
                break;
            }
        }
        // Over before the clock: only one is left free.
        lengths.push((length - begin, length - begin < tag::ROUND_TICKS));
        for s in 0..seats {
            let k = skill(s) as usize;
            seen[k] += 1;
            score[k] += u32::from(game.scores[s]);
            wins[k] += u32::from(game.winners >> s & 1);
        }
        let mut buf = [0; 1200];
        let mut w = Writer::new(&mut buf);
        game.write(None, &mut w);
        if m == 0 {
            println!("state {} bytes", w.finish().unwrap());
        }
    }
    let name = if mode == Mode::HotPotato as u32 {
        "as It"
    } else {
        "free"
    };
    println!(
        "{matches} matches, {:.0} s each",
        f64::from(length) / f64::from(matches) / 60.0
    );
    for k in (0..3).filter(|k| seen[*k] > 0) {
        println!(
            "skill {k}: {:.1} s {name}, wins {} of {}",
            f64::from(score[k]) / f64::from(seen[k]) / 60.0,
            wins[k],
            seen[k]
        );
    }
    lengths.sort_unstable();
    println!(
        "median {:.0} s (quartiles {:.0}..{:.0}), all caught {:.0} %",
        f64::from(lengths[lengths.len() / 2].0) / 60.0,
        f64::from(lengths[lengths.len() / 4].0) / 60.0,
        f64::from(lengths[lengths.len() * 3 / 4].0) / 60.0,
        100.0 * lengths.iter().filter(|l| l.1).count() as f64 / lengths.len() as f64
    );
    why.print(mode, f64::from(length) / 60.0);
    println!(
        "stuck {:.2} %",
        100.0 * f64::from(stuck) / f64::from(windows.max(1))
    );
    println!(
        "moves (ground air slide left right mantle) {moves:?}, on the plaza {:.0} %",
        100.0 * f64::from(plaza) / f64::from(moves.iter().sum::<u32>())
    );
    println!("cues {cues:?}");
    println!(
        "step with bots {:.1} us, slowest {:.0} us",
        spent / f64::from(ticks) * 1e6,
        slowest * 1e6
    );
}

/// Why runners are caught: what they did in the last two seconds.
#[derive(Default)]
struct Why {
    history: std::collections::VecDeque<Tag>,
    tags: u32,
    plaza: u32,
    /// Sums over the tagged.
    way: f32,
    near: f32,
    /// Tagged: stood (under 3 m in the last 2 s), in a lunge, from behind their own view, in the air.
    stood: u32,
    lunged: u32,
    unseen: u32,
    air: u32,
    spots: std::collections::BTreeMap<(i32, i32, i32), u32>,
    times: [u32; 6],
    gap: [f32; 3],
    toward: [u32; 3],
    slow: [u32; 3],
}

impl Why {
    fn look(&mut self, old: &Tag, game: &Tag, seats: usize) {
        if game.phase != Phase::Playing || old.phase != Phase::Playing {
            return;
        }
        self.history.push_back(*old);
        if self.history.len() > 120 {
            self.history.pop_front();
        }
        for s in 0..seats {
            let joined = game.hunters >> s & 1 != 0 && old.hunters >> s & 1 == 0;
            let tagged = game.mode == Mode::HotPotato && joined;
            if !joined && !tagged {
                continue;
            }
            let at = game.runners[s].pos;
            let elapsed = (tag::ROUND_TICKS - game.ticks_left) / 1800;
            self.times[elapsed.min(5) as usize] += 1;
            let by = game.tagged_by[s];
            if by == 255 {
                self.plaza += 1;
                continue;
            }
            self.tags += 1;
            let way: f32 = self
                .history
                .iter()
                .zip(self.history.iter().skip(1))
                .map(|(a, b)| a.runners[s].pos.distance(b.runners[s].pos))
                .sum();
            self.way += way;
            for (i, back) in [(0usize, 120usize), (1, 60), (2, 30)] {
                let past = &self.history[self.history.len().saturating_sub(back)];
                let (r, h) = (&past.runners[s], &past.runners[usize::from(by)]);
                let d = h.pos - r.pos;
                self.gap[i] += d.length();
                self.toward[i] += u32::from(r.vel.dot(d.normalize_or_zero()) > 2.0);
                self.slow[i] += u32::from(r.vel.length() < 4.0);
            }
            self.stood += u32::from(way < 7.0);
            let near = (0..seats)
                .filter(|h| old.hunters >> h & 1 != 0)
                .filter(|h| old.runners[*h].pos.distance(at) < 10.0)
                .count();
            self.near += near as f32;
            let h = &old.runners[usize::from(by)];
            self.lunged += u32::from(game.runners[usize::from(by)].lunging());
            let r = &old.runners[s];
            let look = netplay::glam::Quat::from_rotation_y(
                Input {
                    yaw: r.yaw,
                    ..Input::default()
                }
                .yaw_f(),
            ) * netplay::glam::Vec3::NEG_Z;
            self.unseen += u32::from(look.dot(h.pos - r.pos) < 0.0);
            self.air += u32::from(!matches!(r.state, Move::Ground | Move::Slide));
            let key = (
                at.x.round() as i32 / 3,
                at.y.round() as i32,
                at.z.round() as i32 / 3,
            );
            *self.spots.entry(key).or_default() += 1;
        }
    }

    fn print(&self, mode: u32, secs: f64) {
        let n = self.tags.max(1) as f32;
        println!(
            "caught: {} tagged, {} by the plaza; per 30 s of the clock {:?}",
            self.tags, self.plaza, self.times
        );
        println!(
            "tagged: way in the last 2 s {:.1} m, stood {:.0} %, lunge {:.0} %, from behind {:.0} %, air {:.0} %, hunters within 10 m {:.1}",
            self.way / n,
            100.0 * self.stood as f32 / n,
            100.0 * self.lunged as f32 / n,
            100.0 * self.unseen as f32 / n,
            100.0 * self.air as f32 / n,
            self.near / n
        );
        println!(
            "2 / 1 / 0.5 s before: gap {:?} m, running at the hunter {:?} %, slow {:?} %",
            self.gap.map(|g| (g / n * 10.0).round() / 10.0),
            self.toward.map(|g| (100.0 * g as f32 / n).round()),
            self.slow.map(|g| (100.0 * g as f32 / n).round())
        );
        let mut spots: Vec<_> = self.spots.iter().collect();
        spots.sort_by_key(|s| std::cmp::Reverse(*s.1));
        println!("spots (x/3, y, z/3) {:?}", &spots[..spots.len().min(8)]);
        if mode == 0 {
            println!(
                "It changes every {:.1} s",
                secs / f64::from(self.tags.max(1))
            );
        }
    }
}
