//! Whole races between computers: `cargo run --release -p formula --example races [races] [laps] [level] [weather 0..3] [place]`.
//! `place`: where car 0 starts (the computer drives it, too); `OWN` is its pace, 0.76..1.12; `TRACE=1` names every hard touch of the first race.
//! `TRACK=0..14`: which circuit; `TRACK=all`: a line for each of them. A level of -1: a line for each of six levels.

use formula::command::Command;
use formula::sky::Plan;
use formula::{CARS, Phase, World};
use netplay::{Game, Input, MAX_SEATS, Turn};

#[derive(Default)]
struct Tally {
    races: f32,
    /// Between cars: begun, hard ones, and with a wall.
    touches: u32,
    hard: u32,
    walls: u32,
    off: u32,
    slow: u32,
    passes: u32,
    lead: u32,
    out: u32,
    stops: u32,
    late: u32,
    penalties: f32,
    best: f32,
    winner: f32,
    spread: f32,
    /// Sum of places won or lost between grid and finish; how often each place on the grid won.
    moved: i32,
    wins: [u32; CARS],
    /// Sets used by the first five.
    sets: [u32; 5],
    own: u32,
}

fn main() {
    let args: Vec<f32> = std::env::args()
        .skip(1)
        .map(|a| a.parse().expect("a number"))
        .collect();
    let get = |i: usize, or: f32| args.get(i).copied().unwrap_or(or);
    let (races, laps, level) = (get(0, 8.0) as u32, get(1, 5.0) as u8, get(2, 0.7));
    let plan = [Plan::Dry, Plan::Shower, Plan::Rain, Plan::Drying][get(3, 0.0) as usize];
    let place = get(4, 9.0) as u8;
    let trace = std::env::var("TRACE").is_ok();
    let circuit = std::env::var("TRACK").unwrap_or_default();
    let every = circuit == "all";
    if every || level < 0.0 {
        let tracks = if every { 0..15 } else { 0..1 };
        let one = circuit.parse().unwrap_or(0);
        for track in tracks.map(|t| if every { t } else { one }) {
            for l in [0.0, 0.3, 0.5, 0.7, 0.9, 1.0] {
                if level < 0.0 || l == 0.7 {
                    let level = if level < 0.0 { l } else { level };
                    short(
                        &many(races, laps, level, plan, place, false, track),
                        track,
                        level,
                    );
                }
            }
        }
        return;
    }
    let clock = std::time::Instant::now();
    let track = circuit.parse().unwrap_or(0);
    let t = many(races, laps, level, plan, place, trace, track);
    let n = t.races;
    let each = |v: u32| v as f32 / n;
    println!(
        "{races} races of {laps} laps, level {level}, {:.0} s to compute. Of one race:",
        clock.elapsed().as_secs_f32()
    );
    println!(
        "touches {:.0}, hard {:.1}, walls {:.1}; car seconds off the road {:.0}, nearly standing {:.0}; retired {:.1}, not in {:.1}",
        each(t.touches),
        each(t.hard),
        each(t.walls),
        each(t.off) / 60.0,
        each(t.slow) / 60.0,
        each(t.out),
        each(t.late)
    );
    println!(
        "passes after 30 s {:.0}, new leaders {:.1}, places moved by a car {:.1}, stops {:.1}, penalties {:.0} s",
        each(t.passes),
        each(t.lead),
        t.moved as f32 / n / CARS as f32,
        each(t.stops),
        t.penalties / n
    );
    println!(
        "best lap {:.2} s, winner {:.1} s, last {:.1} s after it; car 0 ends at place {:.1}",
        t.best,
        t.winner / n,
        t.spread / n,
        each(t.own) + 1.0
    );
    println!("wins by place on the grid {:?}", t.wins);
    println!(
        "sets of the first five (soft medium hard inter rain) {:?}",
        t.sets
    );
}

/// One line for a circuit or a level.
fn short(t: &Tally, track: u32, level: f32) {
    let n = t.races;
    println!(
        "{track:2} {:14} level {level:.1}: best {:6.2}, winner {:6.1} s, spread {:4.1}; touches {:5.1}, hard {:4.1}, walls {:4.1}, off {:5.1} s, out {:.2}, not in {:.1}; passes {:5.1}, moved {:.1}, stops {:.1}",
        formula::track::FACTS[track as usize].name,
        t.best,
        t.winner / n,
        t.spread / n,
        t.touches as f32 / n,
        t.hard as f32 / n,
        t.walls as f32 / n,
        t.off as f32 / 60.0 / n,
        t.out as f32 / n,
        t.late as f32 / n,
        t.passes as f32 / n,
        t.moved as f32 / n / CARS as f32,
        t.stops as f32 / n,
    );
}

fn many(races: u32, laps: u8, level: f32, plan: Plan, place: u8, trace: bool, track: u32) -> Tally {
    let next = std::sync::atomic::AtomicU32::new(0);
    let all = std::sync::Mutex::new(Tally {
        best: f32::MAX,
        ..Tally::default()
    });
    std::thread::scope(|scope| {
        for _ in 0..4 {
            scope.spawn(|| {
                loop {
                    let seed = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
                    if seed >= races {
                        return;
                    }
                    let t = race(seed + 1, laps, level, plan, place, trace, track);
                    let mut a = all.lock().expect("no panic");
                    a.races += 1.0;
                    a.touches += t.touches;
                    a.hard += t.hard;
                    a.walls += t.walls;
                    a.off += t.off;
                    a.slow += t.slow;
                    a.passes += t.passes;
                    a.lead += t.lead;
                    a.out += t.out;
                    a.stops += t.stops;
                    a.late += t.late;
                    a.penalties += t.penalties;
                    a.best = a.best.min(t.best);
                    a.winner += t.winner;
                    a.spread += t.spread;
                    a.moved += t.moved;
                    a.own += t.own;
                    a.wins.iter_mut().zip(t.wins).for_each(|(a, b)| *a += b);
                    a.sets.iter_mut().zip(t.sets).for_each(|(a, b)| *a += b);
                }
            });
        }
    });
    all.into_inner().expect("no panic")
}

fn race(
    seed: u32,
    laps: u8,
    level: f32,
    plan: Plan,
    place: u8,
    trace: bool,
    circuit: u32,
) -> Tally {
    let tracks = World::level();
    let mut w = World::new(seed, circuit);
    w.command(&tracks, Command::Sky(plan));
    let start = Command::Race {
        laps,
        place,
        rivals: std::env::var("RIVALS").map_or(19, |v| v.parse().expect("a number")),
        level,
    };
    w.command(&tracks, start);
    // Car 0 starts on what the computer would take.
    let compound = w.first_set(&tracks[circuit as usize], 0);
    w.command(
        &tracks,
        Command::Setup {
            compound,
            wing: 0.0,
        },
    );
    w.command(&tracks, start);
    w.command(&tracks, Command::Autopilot(true));
    if let Ok(own) = std::env::var("OWN") {
        w.racers[0].skill.pace = own.parse().expect("a number");
    }
    let grid = w.order;
    let mut t = Tally::default();
    let mut quiet = [0_u32; CARS];
    let mut before = w.order;
    let mut sets = [[false; 5]; CARS];
    let inputs = [Input::default(); MAX_SEATS];
    let limit = 60 * (140 * u32::from(laps) + 90);
    while w.tick < limit
        && !w.racers[..usize::from(w.count)]
            .iter()
            .all(|r| r.done || r.out)
    {
        w.step(&tracks, &Turn::new(w.tick + 1, &inputs));
        if w.phase == Phase::Lights {
            continue;
        }
        for i in 0..usize::from(w.count) {
            let r = &w.racers[i];
            sets[i][r.compound as usize] = true;
            if r.out || r.gone {
                continue;
            }
            let car = &r.car;
            quiet[i] += 1;
            if car.hit > 0.3 {
                let other = (0..CARS)
                    .filter(|j| *j != i)
                    .map(|j| (w.racers[j].car.pos.distance(car.pos), j))
                    .fold((99.0, 0), |a, b| if b.0 < a.0 { b } else { a });
                if quiet[i] > 20 {
                    if other.0 < 6.2 {
                        t.touches += 1;
                    } else {
                        t.walls += 1;
                    }
                }
                if car.hit > 4.0 {
                    t.hard += 1;
                    if trace {
                        let o = &w.racers[other.1].car;
                        println!(
                            "{:6.1} s  car {i:2} at {:5.0} m d {:5.1} {:3.0} km/h, hit {:4.1}; car {:2} {:5.1} m ahead, d {:5.1}, {:3.0} km/h",
                            w.time,
                            car.s,
                            car.d,
                            car.speed() * 3.6,
                            car.hit,
                            other.1,
                            tracks[circuit as usize].road.gap(car.s, o.s),
                            o.d,
                            o.speed() * 3.6
                        );
                    }
                }
                quiet[i] = 0;
            }
            t.off += u32::from(r.wide);
            t.slow += u32::from(w.time > 8.0 && car.speed() < 8.0 && !r.done);
        }
        if trace && w.tick.is_multiple_of(60 * 15) {
            let r = &w.racers[1];
            println!(
                "{:6.1} s  rain {:.2} water {:.2} line {:.2} car 1 {:.0} km/h {:?} lap {} wear {:.2} heat {:.0?} discs {:.0?} best {:.2} {:?} stops {} wing {:.2} harm {:.1}",
                w.time,
                w.sky.rain(w.time),
                w.sky.mean(),
                w.sky.line.iter().sum::<f32>() / 64.0,
                r.car.speed() * 3.6,
                r.compound,
                r.progress.lap,
                r.wear,
                r.heat,
                r.discs,
                r.clock.best,
                r.pit,
                r.stops,
                r.car.aero,
                r.harm
            );
        }
        if trace && w.tick.is_multiple_of(60 * 10) {
            let r = &w.racers[0];
            let next = &w.racers[usize::from(w.order[usize::from(r.place.max(1)) - 1])];
            println!(
                "own {:6.1} s place {} at {:4.0} m, {:5.1} m behind car {}, side {}, best {:.2} against {:.2}",
                w.time,
                r.place + 1,
                r.car.s,
                tracks[circuit as usize].road.gap(r.car.s, next.car.s),
                w.order[usize::from(r.place.max(1)) - 1],
                r.mind.side,
                r.clock.last,
                next.clock.last
            );
        }
        if w.time > 30.0 && w.tick.is_multiple_of(20) {
            let place = |order: &[u8; CARS], i: u8| order.iter().position(|o| *o == i);
            let won = |i: &&u8| place(&w.order, **i) < place(&before, **i);
            t.passes += w.order.iter().filter(won).count() as u32;
            t.lead += u32::from(w.order[0] != before[0]);
            before = w.order;
        }
    }
    for (slot, i) in grid.iter().enumerate().take(usize::from(w.count)) {
        let r = &w.racers[usize::from(*i)];
        t.moved += (slot as i32 - i32::from(r.place)).abs();
        t.wins[slot] += u32::from(r.place == 0);
        t.out += u32::from(r.out);
        t.late += u32::from(!r.done && !r.out);
        t.stops += u32::from(r.stops);
        t.penalties += r.penalty;
    }
    for i in &w.order[..5] {
        t.sets
            .iter_mut()
            .zip(sets[usize::from(*i)])
            .for_each(|(a, b)| *a += u32::from(b));
    }
    t.own = u32::from(w.racers[0].place);
    if trace {
        for i in &w.order[..usize::from(w.count)] {
            let r = &w.racers[usize::from(*i)];
            println!(
                "car {i:2} pace {:.3} best {:.2} at {:.1}",
                r.skill.pace, r.clock.best, r.clock.finish
            );
        }
    }
    let first = w.racers[usize::from(w.order[0])].clock.finish;
    let last = w.racers.iter().map(|r| r.clock.finish).fold(0.0, f32::max);
    let best = |b: f32, r: &formula::Racer| {
        if r.clock.best > 0.0 {
            b.min(r.clock.best)
        } else {
            b
        }
    };
    t.best = w.racers.iter().fold(f32::MAX, best);
    (t.winner, t.spread) = (first, last - first);
    t
}
