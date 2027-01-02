//! Flights through the real city, from the files that the page loads.

use hudson::body::Body;
use hudson::city::{City, Floor, RUNWAY, WATER};
use hudson::command::Command;
use hudson::place::{Place, STARTS};
use hudson::tasks::{State, TASKS, What};
use hudson::traffic::{self, COUNT, Dodge};
use hudson::{HERON, KITE, WASP, World, button};
use netplay::glam::Vec3;
use netplay::{Game, Input, MAX_SEATS, Turn};
use std::process::Command as Run;

fn file(place: Place, path: &str) -> Vec<u8> {
    let packages = concat!(env!("CARGO_MANIFEST_DIR"), "/../../packages/");
    let data = match place {
        Place::NewYork => "newyork/data/",
        Place::Karlsruhe => "cities/data/karlsruhe/",
        Place::Allgaeu => "cities/data/allgaeu/",
        Place::Dolomites => "cities/data/dolomites/",
        Place::Venice => "cities/data/venice/",
        Place::MontBlanc => "cities/data/montblanc/",
        Place::CostaBrava => "cities/data/costabrava/",
        Place::Barcelona => "cities/data/barcelona/",
        Place::Como => "cities/data/como/",
        Place::CinqueTerre => "cities/data/cinqueterre/",
        Place::Latium => "cities/data/latium/",
        Place::Jungfrau => "cities/data/jungfrau/",
        Place::Matterhorn => "cities/data/matterhorn/",
        Place::Riviera => "cities/data/riviera/",
        Place::Loreley => "cities/data/loreley/",
        Place::Cologne => "cities/data/cologne/",
        Place::Amsterdam => "cities/data/amsterdam/",
        Place::IleDeFrance => "cities/data/iledefrance/",
        Place::Etretat => "cities/data/etretat/",
        Place::MontSaintMichel => "cities/data/montsaintmichel/",
    };
    let out = Run::new("gzip")
        .arg("-dc")
        .arg(format!("{packages}{data}{path}"))
        .output();
    out.expect("gzip").stdout
}

struct Flight {
    city: City,
    world: World,
    tick: u32,
    ends: u32,
}
impl Flight {
    /// At a place of New York, heading in degrees clockwise from north.
    fn new(aircraft: u8, real: bool, pos: Vec3, heading: f32) -> Self {
        Self::over(Place::NewYork, aircraft, real, pos, heading)
    }
    fn over(place: Place, aircraft: u8, real: bool, pos: Vec3, heading: f32) -> Self {
        let mut city = City::new();
        let land = file(place, "land.bin");
        city.inbox[..land.len()].copy_from_slice(&land);
        assert!(city.take_land(land.len(), place));
        // The bridges, once `landmarks` has made their boxes.
        let boxes = file(place, "landmarks.bin");
        if !boxes.is_empty() {
            city.inbox[..boxes.len()].copy_from_slice(&boxes);
            assert!(city.take_landmarks(boxes.len()));
        }
        let start = STARTS.iter().position(|s| s.0 == place).unwrap() as u32;
        let options = start | u32::from(aircraft) << 8 | u32::from(real) << 10;
        let mut flight = Self {
            city,
            world: World::new(1, options),
            tick: 0,
            ends: 0,
        };
        flight
            .world
            .command(&flight.city, Command::Put(pos, heading.to_radians()));
        flight.load();
        flight
    }
    /// The tiles around the aircraft, as the page brings them.
    fn load(&mut self) {
        let pos = self.world.plane.pos;
        let (c, r) = City::tile_at(pos.x, pos.z);
        for (i, j) in (-2..=2).flat_map(|i| (-2..=2).map(move |j| (c + i, r + j))) {
            if !self.city.holds(i, j) && (0..40).contains(&i) && (0..40).contains(&j) {
                let bytes = file(self.city.place, &format!("tiles/{i}_{j}.bin"));
                self.city.inbox[..bytes.len()].copy_from_slice(&bytes);
                assert!(self.city.take_tile(i, j, bytes.len()));
            }
        }
    }
    /// Stick as on the page: right, up, lever; buttons.
    fn fly(&mut self, seconds: f32, roll: f32, pitch: f32, throttle: f32, buttons: u16) {
        let mut inputs = [Input::default(); MAX_SEATS];
        inputs[0] = Input {
            x: (roll * 127.0) as i8,
            y: (-pitch * 127.0) as i8,
            pitch: (throttle * 32767.0) as i16,
            buttons,
            yaw: 0,
        };
        for _ in 0..(seconds * 60.0) as u32 {
            self.tick += 1;
            let was = self.world.ended;
            self.world.step(&self.city, &Turn::new(self.tick, &inputs));
            if was == 0 && self.world.ended != 0 {
                self.ends += 1;
                let Body { pos, vel, .. } = self.world.plane;
                let (_, bank, _) = self.world.plane.attitude();
                println!("ends {} at {pos}, {vel}, bank {bank}", self.world.ended);
            }
            if self.tick.is_multiple_of(60) {
                self.load();
            }
        }
    }
}

const EMPIRE: Vec3 = Vec3::new(-1321.0, 200.0, -2048.0);

#[test]
fn easy_flight_goes_around_the_towers_by_itself() {
    let mut worst = 0;
    std::thread::scope(|scope| {
        let runs = [0, 1, 2, 3].map(|part| {
            scope.spawn(move || {
                let mut ends = 0;
                for i in 0..4 {
                    let turn = (part * 4 + i) as f32 * 22.5;
                    let away = Vec3::new(-turn.to_radians().sin(), 0.0, turn.to_radians().cos());
                    let height = [140.0, 200.0, 260.0, 320.0][i];
                    let from = EMPIRE.with_y(height) + away * 2300.0;
                    let mut f = Flight::new(KITE, false, from, turn);
                    f.fly(60.0, 0.0, 0.0, 0.65, 0);
                    if f.ends > 0 {
                        println!(
                            "from {turn} at {height}: {} ends, {}",
                            f.ends, f.world.plane.pos
                        );
                    }
                    ends += f.ends;
                }
                ends
            })
        });
        worst = runs.into_iter().map(|r| r.join().unwrap()).sum::<u32>();
    });
    println!("{worst} ends in 16 minutes");
    assert_eq!(worst, 0);
}

#[test]
fn what_hits_a_tower_is_soon_back_in_the_air() {
    let mut f = Flight::new(KITE, true, EMPIRE + Vec3::new(0.0, 60.0, 1500.0), 0.0);
    while f.world.ended == 0 && f.tick < 60 * 60 {
        // Straight at it.
        let (pitch, bank, heading) = f.world.plane.attitude();
        let to = EMPIRE - f.world.plane.pos;
        let off = hudson::maths::wrap(to.x.atan2(-to.z) - heading);
        let climb = (EMPIRE.y - f.world.plane.pos.y) * 0.004;
        f.fly(
            1.0 / 60.0,
            (off * 2.0 - bank * 1.5).clamp(-0.6, 0.6),
            (climb - pitch).clamp(-0.3, 0.3),
            0.65,
            0,
        );
    }
    assert_eq!(f.world.ended, 3, "{}", f.world.plane.pos);
    let end = f.world.plane.pos;
    f.fly(1.6, 0.0, 0.0, 0.65, 0);
    assert_eq!(f.world.ended, 0);
    assert!((100.0..900.0).contains(&f.world.plane.pos.distance(end)));
    f.world.real = false;
    f.fly(10.0, 0.0, 0.0, 0.65, 0);
    assert_eq!((f.world.ended, f.ends), (0, 1));
}

/// JFK, runway 31L/13R: its ends by the map.
const JFK: [Vec3; 2] = [
    Vec3::new(12_931.0, 0.0, 9_065.0),
    Vec3::new(16_721.0, 0.0, 11_327.0),
];

#[test]
fn a_child_lands_at_jfk_and_starts_again() {
    let way = (JFK[0] - JFK[1]).normalize();
    let heading = way.x.atan2(-way.z).to_degrees();
    let mut f = Flight::new(KITE, false, (JFK[1] - way * 1200.0).with_y(110.0), heading);
    f.fly(3.0, 0.0, 0.0, 0.35, button::FLAPS_DOWN);
    let mut hardest = 0.0_f32;
    for _ in 0..90 * 60 {
        let feel = &f.world.plane.feel;
        hardest = hardest.max(feel.touchdown);
        let (pitch, power, brakes) = if feel.carried {
            (0.0, 0.0, button::BRAKES)
        } else {
            (-0.4, 0.2, 0)
        };
        f.fly(1.0 / 60.0, 0.0, pitch, power, brakes);
    }
    let at = f.world.plane.pos;
    println!(
        "stands at {at}, cover {}, touched with {hardest} m/s",
        f.city.cover_at(at.x, at.z)
    );
    assert_eq!(f.ends, 0, "{at}");
    assert!(f.world.plane.vel.length() < 0.3 && f.world.plane.feel.carried);
    assert!((0.1..2.0).contains(&hardest));
    f.fly(5.0, 0.0, 0.0, 0.0, button::FLAPS_UP);
    let from = f.world.plane.pos;
    let mut run = 0.0;
    for _ in 0..40 * 60 {
        let fast = f.world.plane.air().0 > 29.0;
        f.fly(1.0 / 60.0, 0.0, if fast { 0.5 } else { 0.0 }, 1.0, 0);
        if run == 0.0 && !f.world.plane.feel.carried {
            run = f.world.plane.pos.distance(from);
        }
    }
    println!("off after {run} m, {}", f.world.plane.pos);
    assert!(f.ends == 0 && f.world.plane.pos.y > 40.0);
    assert!((200.0..600.0).contains(&run), "{run}");
}

#[test]
fn the_wasp_stands_on_a_roof() {
    let mut f = Flight::new(WASP, false, Vec3::new(-1300.0, 420.0, -1500.0), 0.0);
    // The largest flat place near by.
    let mut best = (0, Vec3::ZERO);
    for i in 0..80 {
        for j in 0..80 {
            let at = Vec3::new(-1700.0 + i as f32 * 10.0, 0.0, -1900.0 + j as f32 * 10.0);
            let Some(top) = f
                .city
                .roof(at.x, at.z)
                .filter(|t| (30.0..150.0).contains(t))
            else {
                continue;
            };
            let flat = (0..81).filter(|k| {
                let p = at
                    + Vec3::new(
                        (k % 9 - 4) as f32 * 3.0,
                        top + 1.0,
                        (k / 9 - 4) as f32 * 3.0,
                    );
                let (h, kind) = f.city.floor(p, 1.0);
                let clear =
                    (1..5).all(|up| f.city.hit(p + Vec3::Y * up as f32 * 2.0, 2.0).is_none());
                clear && kind == Floor::Roof && (h - top).abs() < 0.1
            });
            best = [best, (flat.count(), at.with_y(top))]
                .into_iter()
                .max_by_key(|b| b.0)
                .unwrap();
        }
    }
    println!("{best:?}");
    f.world
        .command(&f.city, Command::Put(best.1 + Vec3::Y * 30.0, 0.0));
    f.world.plane.vel = Vec3::ZERO;
    f.fly(20.0, 0.0, 0.0, 0.0, 0);
    let at = f.world.plane.pos;
    println!("{at} {:?}", f.world.plane.feel);
    assert!(f.ends == 0 && f.world.plane.feel.on_roof);
    assert!((at.y - best.1.y - 1.3).abs() < 0.3 && at.distance(best.1) < 5.0);
    f.fly(6.0, 0.0, 0.0, 1.0, 0);
    assert!(f.world.plane.pos.y > at.y + 15.0);
}

#[test]
#[ignore = "a timing, for release"]
fn how_long_a_tick_takes() {
    for aircraft in 0..3 {
        let mut f = Flight::new(aircraft, false, EMPIRE + Vec3::new(200.0, 0.0, 900.0), 0.0);
        let inputs = [Input {
            pitch: 21_000,
            ..Input::default()
        }; MAX_SEATS];
        let mut worst = 0.0_f64;
        let all = std::time::Instant::now();
        for tick in 1..1200 {
            let one = std::time::Instant::now();
            f.world.step(&f.city, &Turn::new(tick, &inputs));
            worst = worst.max(one.elapsed().as_secs_f64());
        }
        println!(
            "{aircraft}: {:?} a tick, worst {:.3} ms",
            all.elapsed() / 1200,
            worst * 1e3
        );
    }
}

#[test]
fn runways_and_shores_lie_where_the_map_has_them() {
    let f = Flight::new(KITE, false, (JFK[0] + JFK[1]) * 0.5 + Vec3::Y * 200.0, 0.0);
    let d = (JFK[1] - JFK[0]).normalize();
    let middle = (JFK[0] + JFK[1]) * 0.5;
    let across = Vec3::new(-d.z, 0.0, d.x);
    let mut beside = 0;
    for step in -15..=15 {
        let at = middle + d * step as f32 * 100.0;
        for (off, runway) in [(0.0, true), (18.0, true), (-18.0, true)] {
            let p = at + across * off;
            assert_eq!(f.city.cover_at(p.x, p.z) == RUNWAY, runway, "{p} {off}");
        }
        assert!(f.city.ground(at.x, at.z) >= 1.0);
        let p = at + across * 45.0;
        beside += u32::from(f.city.cover_at(p.x, p.z) == RUNWAY);
    }
    // Taxiways and other runways cross it.
    assert!(beside < 12, "{beside}");
    // The bay beside it, the Hudson, and the shore between a pier and the water.
    let f = Flight::new(KITE, false, Vec3::new(-3900.0, 300.0, -1800.0), 0.0);
    assert_eq!(f.city.cover_at(-4400.0, -1800.0), WATER);
    assert_eq!(f.city.ground(-4400.0, -1800.0), 0.0);
}

#[test]
fn nothing_that_a_player_does_breaks_it() {
    std::thread::scope(|scope| {
        for aircraft in 0..3 {
            scope.spawn(move || {
                let mut f = Flight::new(aircraft, true, EMPIRE + Vec3::new(0.0, 200.0, 900.0), 0.0);
                f.world
                    .command(&f.city, Command::Wind(Vec3::new(14.0, 0.0, 9.0), 1.0, 1.0));
                let mut dice = 7_u32 + u32::from(aircraft);
                let mut roll = || {
                    dice = dice.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                    (dice >> 16) as f32 / 32768.0 - 1.0
                };
                for i in 0..400 {
                    let buttons = (roll() * 4.0 + 4.0) as u16;
                    f.fly(1.5, roll(), roll(), roll().abs(), buttons);
                    let body = &f.world.plane;
                    assert!(
                        body.pos.is_finite() && body.vel.length() < 150.0,
                        "{body:?}"
                    );
                    assert!(body.pos.y > -2.0 && body.spin.is_finite());
                    if i % 40 == 0 {
                        f.world.command(&f.city, Command::Real(i % 80 == 0));
                        let task = i / 40;
                        f.world.command(&f.city, Command::Task(Some(task)));
                    }
                }
                println!("{aircraft}: {} ends in ten minutes of nonsense", f.ends);
            });
        }
    });
}

/// Every task with every aircraft that may do it, by the autopilot. `ONLY=<task>` flies one and tells when it gets where.
#[test]
fn every_task_can_be_done() {
    let list: Vec<(usize, u8)> = (0..TASKS.len())
        .flat_map(|i| (0..3).map(move |a| (i, a)))
        .filter(|(i, a)| TASKS[*i].machines & 1 << a != 0)
        .filter(|(i, _)| std::env::var("ONLY").map_or(true, |id| TASKS[*i].id == id))
        .collect();
    let trace = std::env::var("ONLY").is_ok();
    let next = std::sync::atomic::AtomicUsize::new(0);
    let failed = std::sync::Mutex::new(Vec::new());
    std::thread::scope(|scope| {
        for _ in 0..4 {
            scope.spawn(|| {
                while let Some(&(index, aircraft)) =
                    list.get(next.fetch_add(1, std::sync::atomic::Ordering::Relaxed))
                {
                    let task = &TASKS[index];
                    let place = task.place;
                    let mut f = Flight::over(place, aircraft, false, task.from.0, task.from.1);
                    f.world.command(&f.city, Command::Task(Some(index as u32)));
                    f.world.command(&f.city, Command::Autopilot(true));
                    let mut low = f32::MAX;
                    let mut step = 0;
                    while f.world.run.state == State::Running && f.tick < 60 * 1500 {
                        if task.steps[0].what == What::Look && f.tick.is_multiple_of(60) {
                            f.world.command(&f.city, Command::Picture);
                        }
                        f.fly(0.25, 0.0, 0.0, 0.5, 0);
                        let p = f.world.plane.pos;
                        if trace && f.world.run.step != step {
                            step = f.world.run.step;
                            println!("  {aircraft} step {step} at {:.0} s, {p:.0}", f.world.run.time);
                        }
                        low = low.min(p.with_y(0.0).distance(Vec3::new(-3660.0, 0.0, 1890.0)));
                    }
                    let run = &f.world.run;
                    println!(
                        "{:16} {aircraft} {:?} medal {} {:4.0} s, step {}, marks {:.2?}, {} ends, {low:.0} m from the memorial, at {:.0}",
                        task.id, run.state, run.medal, run.time, run.step, f.world.landing.marks, f.ends, f.world.plane.pos
                    );
                    if run.state != State::Done || f.ends > 0 || (place == Place::NewYork && low < 900.0) {
                        failed.lock().unwrap().push((task.id, aircraft));
                    }
                }
            });
        }
    });
    let failed = failed.into_inner().unwrap();
    assert!(failed.is_empty(), "{failed:?}");
}

/// The bridge run in the winds of the game's skies, from everywhere: whoever flies the line passes the piers.
#[test]
fn the_bridge_run_can_be_flown_in_any_wind() {
    let list: Vec<(u8, usize, f32)> = (0..3)
        .flat_map(|a| (0..16).flat_map(move |turn| [4.0, 8.1].map(|speed| (a, turn, speed))))
        .collect();
    let next = std::sync::atomic::AtomicUsize::new(0);
    let failed = std::sync::Mutex::new(Vec::new());
    std::thread::scope(|scope| {
        for _ in 0..4 {
            scope.spawn(|| {
                while let Some(&(aircraft, turn, speed)) =
                    list.get(next.fetch_add(1, std::sync::atomic::Ordering::Relaxed))
                {
                    let from = TASKS[0].from;
                    let mut f = Flight::new(aircraft, false, from.0, from.1);
                    let way = (turn as f32 * 22.5 + 9.5).to_radians();
                    let wind = Vec3::new(way.sin(), 0.0, -way.cos()) * speed;
                    let gusts = speed * 0.04;
                    f.world
                        .command(&f.city, Command::Wind(wind, gusts, 0.2));
                    f.world.command(&f.city, Command::Task(Some(0)));
                    f.world.command(&f.city, Command::Autopilot(true));
                    let (mut steep, mut eased) = (0.0_f32, 0.0_f32);
                    while f.world.run.state == State::Running && f.tick < 60 * 500 && f.ends == 0 {
                        f.fly(0.25, 0.0, 0.0, 0.5, 0);
                        steep = steep.max(f.world.plane.attitude().1.abs().to_degrees());
                        eased += if f.world.ahead.easing { 0.25 } else { 0.0 };
                    }
                    let run = &f.world.run;
                    println!(
                        "{aircraft} wind {speed} to {}: {:?} {:.0} s, step {}, {:.0}, bank {steep:.0}, helped {eased:.1}",
                        turn as f32 * 22.5 + 9.5, run.state, run.time, run.step, f.world.plane.pos
                    );
                    if run.state != State::Done || f.ends > 0 {
                        failed.lock().unwrap().push((aircraft, turn, speed));
                    }
                }
            });
        }
    });
    let failed = failed.into_inner().unwrap();
    assert!(failed.is_empty(), "{failed:?}");
}

#[test]
fn karlsruhe_has_a_river_lakes_a_runway_and_an_edge() {
    let over =
        |x: f32, z: f32| Flight::over(Place::Karlsruhe, HERON, false, Vec3::new(x, 900.0, z), 0.0);
    // The Rhine lies at 0 from one end of the map to the other.
    for (x, z) in [
        (5021.0, -17_500.0),
        (425.0, -7500.0),
        (-9398.0, 2500.0),
        (-15_830.0, 15_000.0),
    ] {
        let f = over(x, z);
        let water = (-60..60)
            .map(|i| x + i as f32 * 10.0)
            .filter(|x| f.city.cover_at(*x, z) == WATER)
            .collect::<Vec<_>>();
        assert!(water.len() > 10, "{x} {z}: {}", water.len());
        let middle = water[water.len() / 2];
        assert_eq!(f.city.ground(middle, z), 0.0, "{middle} {z}");
    }
    // The pond in the palace gardens lies as high as the gardens.
    let f = over(9134.0, -9612.0);
    let pond = (-10..10)
        .flat_map(|i| (-10..10).map(move |j| (9134.0 + i as f32 * 8.0, -9612.0 + j as f32 * 8.0)))
        .find(|(x, z)| f.city.cover_at(*x, *z) == WATER)
        .expect("a pond");
    assert!(f.city.ground(pond.0, pond.1) > 10.0);
    let f = over(-14_590.0, 16_730.0);
    assert_eq!(f.city.cover_at(-14_590.0, 16_730.0), RUNWAY);
    // Who flies on at the edge of the map comes back.
    let mut f = over(19_900.0, 0.0);
    f.world
        .command(&f.city, Command::Put(Vec3::new(19_900.0, 900.0, 0.0), 1.57));
    f.fly(30.0, 0.0, 0.0, 0.6, 0);
    assert!(
        f.ends == 0 && f.world.plane.pos.x < 19_900.0,
        "{}",
        f.world.plane.pos
    );
}

#[test]
fn the_heron_swims_on_a_lake() {
    let at = Vec3::new(2500.0, 0.0, 2520.0);
    let mut f = Flight::over(Place::Karlsruhe, HERON, false, at.with_y(100.0), 335.0);
    let level = f.city.ground(at.x, at.z);
    assert!(
        level >= 1.0 && f.city.cover_at(at.x, at.z) == WATER,
        "{level}"
    );
    f.world.plane.pos.y = level + 2.0;
    f.world.plane.vel = Vec3::ZERO;
    f.fly(10.0, 0.0, 0.0, 0.0, 0);
    let (at, feel) = (f.world.plane.pos, f.world.plane.feel);
    assert!(f.ends == 0 && feel.on_water, "{at} on {level}, {feel:?}");
    assert!((at.y - level - 1.3).abs() < 0.5, "{at} on {level}");
}

#[test]
fn nobody_flies_into_the_hills() {
    for place in Place::ALL.into_iter().filter(|p| p.inland()) {
        let f = Flight::over(place, KITE, false, Vec3::new(9000.0, 3500.0, -9000.0), 0.0);
        let others = Dodge::new(place);
        for i in 0..COUNT {
            for t in 0..1800 {
                let Some(o) = traffic::at(i, t as f32, &others) else {
                    continue;
                };
                let over = o.pos.y - f.city.ground(o.pos.x, o.pos.z);
                // Down on runway, pad and water only.
                let down = matches!(
                    place,
                    Place::Karlsruhe
                        | Place::Venice
                        | Place::Barcelona
                        | Place::Latium
                        | Place::Riviera
                        | Place::Cologne
                        | Place::Amsterdam
                        | Place::IleDeFrance
                ) && o.pos.y < 210.0;
                let least = if down { 0.0 } else { 150.0 };
                assert!(
                    over > least,
                    "{place:?} {i} at {t}: {over} m over the ground, {}",
                    o.pos
                );
            }
        }
    }
}

#[test]
fn flights_begin_with_room_below_and_ahead() {
    for (place, from, heading) in STARTS {
        let f = Flight::over(place, KITE, false, from, heading);
        let (h, v) = (heading.to_radians(), 55.0);
        for t in 0..20 {
            let at = from + Vec3::new(h.sin(), 0.0, -h.cos()) * (v * t as f32);
            let over = from.y - f.city.ground(at.x, at.z);
            assert!(
                over > 120.0,
                "{place:?} {from}: {over} m over the ground after {t} s"
            );
        }
    }
}
