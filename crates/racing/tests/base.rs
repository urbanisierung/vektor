//! Whole cars on made-up roads: what a game relies on.

use racing::car::ALL_HELP;
use racing::contact::{self, Block};
use racing::driver::{Mind, Rival, Skill, drive};
use racing::glam::{Vec2, Vec3};
use racing::laps::Progress;
use racing::line::Line;
use racing::{Car, Control, Edge, FORMULA, Node, ROAD, Ribbon, Sheet, Surface, Weather};

const DRY: Weather = Weather {
    wet: 0.0,
    thin: 1.0,
};

fn edge() -> Edge {
    Edge {
        width: 6.0,
        camber: 0.0,
        kerb: 0.0,
        verge: 0.0,
        apron: 4.0,
        wall: 14.0,
        near: Surface::Grass,
        far: Surface::Grass,
    }
}
fn road(at: impl Fn(f32) -> Vec3, count: usize, closed: bool) -> Ribbon {
    let nodes = (0..count).map(|i| Node {
        pos: at(i as f32),
        left: edge(),
        right: edge(),
    });
    Ribbon::new(nodes.collect(), closed)
}
/// Two bends of 80 m and two straights of 400 m.
fn oval() -> Ribbon {
    let bend = core::f32::consts::PI * 80.0;
    let length = 2.0 * (400.0 + bend);
    let n = (length / 4.0) as usize;
    road(
        move |i| {
            let s = i * length / n as f32;
            let half = s >= length / 2.0;
            let s = s % (length / 2.0);
            let p = if s < 400.0 {
                Vec2::new(80.0, 200.0 - s)
            } else {
                let turn = (s - 400.0) / 80.0;
                Vec2::new(80.0 * turn.cos(), -200.0 - 80.0 * turn.sin())
            };
            let p = if half { -p } else { p };
            Vec3::new(p.x, 0.0, p.y)
        },
        n,
        true,
    )
}
fn straight(height: impl Fn(f32) -> f32) -> Ribbon {
    road(|i| Vec3::new(0.0, height(i * 4.0), -i * 4.0), 200, false)
}
fn one(car: &mut Car, sheet: &'static Sheet, road: &Ribbon, control: Control, blocks: &[Block]) {
    contact::step(
        core::slice::from_mut(car),
        &mut [control],
        |_| sheet,
        road,
        &DRY,
        blocks,
    );
}
const FULL: Control = Control {
    steer: 0.0,
    throttle: 1.0,
    brake: 0.0,
    handbrake: false,
    push: false,
    open: false,
    up: false,
    down: false,
    reverse: false,
};

#[test]
fn over_a_steep_crest_it_flies_and_lands_on_its_wheels() {
    // Up 15 % to 200 m, then down 15 %.
    let road = straight(|z| 30.0 - 0.15 * (z - 200.0).abs());
    let mut car = Car::place(&ROAD, &road, 20.0, 0.0);
    car.vel = car.forward() * 38.0;
    car.gear = 3;
    for w in &mut car.wheels {
        w.spin = 38.0 / ROAD.wheel_radius;
    }
    let (mut air, mut last) = (0, car.s);
    for _ in 0..60 * 8 {
        one(&mut car, &ROAD, &road, FULL, &[]);
        air += u32::from(car.wheels.iter().all(|w| !w.grounded));
        assert!(car.s > last && car.s < last + 2.0, "{} {last}", car.s);
        last = car.s;
    }
    assert!(air > 12, "{air} ticks in the air");
    assert!(car.wheels.iter().all(|w| w.grounded) && car.up().y > 0.95);
}

#[test]
fn a_moving_block_pushes_a_car_away() {
    let road = straight(|_| 0.0);
    let mut car = Car::place(&ROAD, &road, 100.0, 0.0);
    let start = car.pos;
    for i in 0..120 {
        // A tram that crosses from the left with 8 m/s: its place follows from the tick alone.
        let block = Block {
            pos: start + Vec3::new(-12.0 + 8.0 * i as f32 / 60.0, 1.0, 0.0),
            vel: Vec3::new(8.0, 0.0, 0.0),
            ahead: Vec2::new(1.0, 0.0),
            half: Vec3::new(1.3, 1.5, 6.0),
        };
        one(&mut car, &ROAD, &road, Control::default(), &[block]);
    }
    assert!(car.pos.x > 2.0, "{}", car.pos);
}

#[test]
fn laps_count_forwards_and_a_way_back_takes_them_away() {
    let road = oval();
    let mut car = Car::place(&ROAD, &road, road.length() - 5.0, 0.0);
    let mut p = Progress::begin(&car, &road, 0.0);
    let mut laps = 0;
    let mut go = |by: f32, steps: u32, p: &mut Progress| {
        for _ in 0..steps {
            car.s = road.wrap(car.s + by);
            laps += u32::from(p.step(&car, &road, 0.0).is_some_and(|x| x.lap));
        }
        laps
    };
    assert_eq!(go(1.0, 10, &mut p), 1);
    // Back over the line and forth again: nothing won.
    go(-1.0, 20, &mut p);
    assert_eq!(go(1.0, 20, &mut p), 1);
    assert_eq!(go(1.0, road.length() as u32, &mut p), 2);
}

/// Two computer drivers of each kind, ten seconds.
fn play(sheet: &'static Sheet) -> Vec<Car> {
    let road = oval();
    let line = Line::new(&road, sheet, sheet.half.x);
    let mut cars: Vec<Car> = (0..4)
        .map(|i| {
            Car::place(
                sheet,
                &road,
                60.0 - 12.0 * i as f32,
                2.0 - 4.0 * (i % 2) as f32,
            )
        })
        .collect();
    let mut minds = [Mind {
        beside: 0.0,
        trust: 1.0,
        steer: 0.0,
        stuck: 0,
    }; 4];
    for _ in 0..60 * 20 {
        let mut controls = [Control::default(); 4];
        for i in 0..4 {
            let me = cars[i];
            let rivals = cars.iter().enumerate().filter(|(j, _)| *j != i);
            let rivals = rivals.map(|(_, o)| Rival {
                ahead: road.gap(me.s, o.s),
                d: o.d,
                speed: o.speed(),
            });
            let skill = Skill {
                pace: 0.9 + 0.02 * i as f32,
                nerve: 0.5,
            };
            let limit = f32::MAX;
            controls[i] = drive(
                &me,
                sheet,
                &road,
                &line,
                &skill,
                &mut minds[i],
                rivals,
                1.0,
                limit,
            );
        }
        contact::step(&mut cars, &mut controls, |_| sheet, &road, &DRY, &[]);
    }
    cars
}

#[test]
fn both_kinds_of_car_race_and_a_replay_ends_the_same() {
    for sheet in [&FORMULA, &ROAD] {
        let cars = play(sheet);
        for car in &cars {
            assert!(
                car.speed() > 20.0 && car.d.abs() < 7.0,
                "{} {}",
                car.speed(),
                car.d
            );
        }
        assert_eq!(cars, play(sheet));
    }
}

#[test]
fn a_slide_by_the_handbrake_can_be_caught() {
    let road = road(|i| Vec3::new(0.0, 0.0, -i * 4.0), 300, false);
    let mut car = Car::place(&ROAD, &road, 20.0, 0.0);
    car.help = ALL_HELP;
    car.vel = car.forward() * 25.0;
    car.gear = 3;
    for w in &mut car.wheels {
        w.spin = 25.0 / ROAD.wheel_radius;
    }
    let mut most: f32 = 0.0;
    for i in 0..180 {
        let control = Control {
            steer: if i < 30 { 0.7 } else { 0.0 },
            throttle: 0.3,
            handbrake: i < 24,
            ..Control::default()
        };
        one(&mut car, &ROAD, &road, control, &[]);
        most = most.max(car.slide().abs());
    }
    assert!((0.12..1.2).contains(&most), "{most}");
    assert!(car.slide().abs() < 0.06 && car.speed() > 8.0);
}
