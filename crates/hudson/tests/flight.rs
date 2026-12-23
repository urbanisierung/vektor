//! The aircraft against the numbers of real ones: a Cessna 172M's handbook, with and without floats, a small helicopter.

use hudson::body::{Body, Stick};
use hudson::city::City;
use hudson::{HERON, KITE, WASP, assist, wasp};
use netplay::glam::Vec3;

const KNOT: f32 = 0.5144;

struct Flight {
    city: City,
    body: Body,
    aircraft: u8,
    ticks: u32,
}
impl Flight {
    fn new(aircraft: u8, height: f32, speed: f32) -> Self {
        Self {
            city: City::new(),
            body: Body::flying(Vec3::new(0.0, height, 0.0), 0.0, speed),
            aircraft,
            ticks: 0,
        }
    }
    fn run(&mut self, seconds: f32, mut hand: impl FnMut(&Body) -> Stick) -> &mut Self {
        for _ in 0..(seconds * 60.0) as u32 {
            let stick = hand(&self.body);
            self.tick(stick);
        }
        self
    }
    fn easy(&mut self, seconds: f32, wish: Stick) -> &mut Self {
        for _ in 0..(seconds * 60.0) as u32 {
            let (stick, _) = assist::easy(&self.city, &mut self.body, self.aircraft, wish);
            self.tick(stick);
        }
        self
    }
    fn tick(&mut self, stick: Stick) {
        self.ticks += 1;
        let seconds = self.ticks as f32 / 60.0;
        let end = self.body.step(&self.city, self.aircraft, stick, seconds);
        assert_eq!(end, None, "{seconds} s {:?}", self.body);
    }
}
fn stick(pitch: f32, throttle: f32) -> Stick {
    Stick {
        pitch,
        throttle,
        ..Stick::default()
    }
}
/// A careful pilot: wings level, ball in the middle, this air speed.
fn at_speed(body: &Body, speed: f32, throttle: f32, flaps: f32) -> Stick {
    let (now, _, beta) = body.air();
    let (pitch, bank, _) = body.attitude();
    let nose = (0.05 + (now - speed) * 0.03).clamp(-0.35, 0.35);
    Stick {
        roll: (-bank * 1.5 + body.spin.z * 0.5).clamp(-1.0, 1.0),
        pitch: ((nose - pitch) * 3.0 - body.spin.x * 0.8).clamp(-1.0, 1.0),
        rudder: (beta * 2.0 + body.spin.y * 0.5).clamp(-1.0, 1.0),
        throttle,
        flaps,
        brakes: false,
    }
}
/// Climb (m/s) at a steady air speed. With power it starts low, because the handbook's climb is that at sea level.
fn climb(aircraft: u8, speed: f32, throttle: f32) -> f32 {
    let from = if throttle > 0.0 { 30.0 } else { 700.0 };
    let mut f = Flight::new(aircraft, from, speed);
    let mut lean = 0.0;
    let mut hand = |b: &Body| {
        lean += (b.air().0 - speed) * 0.0002;
        let s = at_speed(b, speed, throttle, 0.0);
        Stick {
            pitch: (s.pitch + 3.0 * lean).clamp(-1.0, 1.0),
            ..s
        }
    };
    f.run(60.0, &mut hand);
    let from = f.body.pos.y;
    f.run(20.0, &mut hand);
    assert!(
        (f.body.air().0 - speed).abs() < 1.5,
        "holds {speed}: {}",
        f.body.air().0
    );
    (f.body.pos.y - from) / 20.0
}
fn near(what: &str, is: f32, should: f32, share: f32) {
    println!("{what}: {is:.2}, should be {should:.2}");
    assert!(
        (is - should).abs() <= should.abs() * share,
        "{what}: {is} for {should}"
    );
}
/// Knots at which `value` is greatest.
fn best(value: impl Fn(f32) -> f32) -> f32 {
    let list = (56..95).step_by(3).map(|k| k as f32);
    list.map(|k| (value(k * KNOT), k))
        .fold((f32::MIN, 0.0), |a, b| if b.0 > a.0 { b } else { a })
        .1
}
/// Speed at which the nose falls although the stick is held back.
fn stalls_at(aircraft: u8, flaps: f32) -> f32 {
    let mut f = Flight::new(aircraft, 1000.0, 36.0);
    f.run(4.0, |b| at_speed(b, 34.0, 0.0, flaps));
    let mut least = f32::MAX;
    let mut back = 0.0_f32;
    f.run(40.0, |b| {
        // A knot a second, as the test pilots do it.
        back += 0.0005;
        let s = at_speed(b, 0.0, 0.0, flaps);
        if b.feel.stall < 1.0 && b.feel.seat[1] > 0.93 {
            least = least.min(b.air().0);
        }
        Stick {
            pitch: back.min(1.0),
            ..s
        }
    });
    least / KNOT
}

#[test]
fn the_kite_has_the_numbers_of_its_handbook() {
    let top = {
        let mut f = Flight::new(KITE, 150.0, 60.0);
        f.easy(90.0, stick(0.0, 1.0));
        println!("{} {:?} {:?}", f.body.pos, f.body.air(), f.body.attitude());
        assert!((f.body.pos.y - 150.0).abs() < 10.0, "holds the height");
        f.body.air().0 / KNOT
    };
    near("fastest level, kt", top, 122.0, 0.05);
    near(
        "best climb at, kt",
        best(|v| climb(KITE, v, 1.0)),
        74.0,
        0.05,
    );
    near("best climb, m/s", climb(KITE, 74.0 * KNOT, 1.0), 3.4, 0.05);
    near(
        "best glide at, kt",
        best(|v| v / -climb(KITE, v, 0.0)),
        65.0,
        0.05,
    );
    near(
        "glide, one to",
        65.0 * KNOT / -climb(KITE, 65.0 * KNOT, 0.0),
        9.0,
        0.1,
    );
    near("stall clean, kt", stalls_at(KITE, 0.0), 50.0, 0.05);
    near("stall with flaps, kt", stalls_at(KITE, 1.0), 46.0, 0.05);
}

#[test]
fn hands_off_it_flies_on() {
    let mut f = Flight::new(KITE, 500.0, 55.0);
    f.run(60.0, |_| stick(0.0, 0.65));
    let (speed, ..) = f.body.air();
    println!("{speed} m/s {:?} {}", f.body.attitude(), f.body.pos);
    assert!((45.0..65.0).contains(&speed), "{speed} m/s");
    assert!((380.0..620.0).contains(&f.body.pos.y), "{}", f.body.pos.y);
    assert!(f.body.attitude().1.abs() < 0.35, "{:?}", f.body.attitude());
}

#[test]
fn it_spins_and_comes_out_with_hands_off() {
    let mut f = Flight::new(KITE, 1500.0, 35.0);
    f.run(3.0, |b| at_speed(b, 30.0, 0.0, 0.0));
    let held = Stick {
        pitch: 1.0,
        rudder: 1.0,
        ..Stick::default()
    };
    let mut turned = 0.0;
    let mut deep = 0.0_f32;
    f.run(3.0, |_| held);
    f.run(6.0, |b| {
        turned -= (b.rot * b.spin).y / 60.0;
        deep += b.air().1 / 360.0;
        held
    });
    println!("spin: {} rad/s, alpha {deep}", turned / 6.0);
    assert!(
        turned / 6.0 > 1.2 && deep > 0.3,
        "it spins: {turned}, {deep}"
    );
    let from = f.body.pos.y;
    let mut calm = 0.0;
    f.run(8.0, |b| {
        if calm == 0.0 && (b.rot * b.spin).y.abs() < 0.3 && b.air().1 < 0.2 {
            calm = from - b.pos.y;
        }
        Stick::default()
    });
    println!("out after {calm} m, {:?}", f.body.attitude());
    assert!(calm > 0.0 && calm < 300.0, "{calm}");
}

#[test]
fn full_power_when_slow_pulls_to_the_left() {
    let mut f = Flight::new(KITE, 500.0, 30.0);
    f.run(3.0, |b| Stick {
        rudder: 0.0,
        roll: 0.0,
        ..at_speed(b, 30.0, 1.0, 0.0)
    });
    let (_, bank, heading) = f.body.attitude();
    println!("left: bank {bank} heading {heading}");
    assert!(bank < -0.03 && heading > 3.2);
}

#[test]
fn the_ground_carries_it_further() {
    let sink = |height: f32| {
        let mut f = Flight::new(KITE, height, 33.0);
        f.run(0.2, |b| at_speed(b, 33.0, 0.0, 0.0));
        let from = f.body.vel.y;
        f.run(1.0, |b| at_speed(b, 33.0, 0.0, 0.0));
        (f.body.vel.y - from, f.body.air().0)
    };
    let (low, high) = (sink(3.5), sink(300.0));
    println!("{low:?} {high:?}");
    assert!(low.0 > high.0 || low.1 > high.1 + 0.2);
}

#[test]
fn easy_flight_does_what_a_child_asks() {
    for aircraft in [KITE, HERON] {
        let mut f = Flight::new(aircraft, 500.0, 55.0);
        f.easy(
            5.0,
            Stick {
                roll: 0.7,
                throttle: 0.65,
                ..Stick::default()
            },
        );
        let (_, bank, _) = f.body.attitude();
        assert!((0.6..0.95).contains(&bank), "bank {bank}");
        assert!((f.body.pos.y - 500.0).abs() < 8.0, "{}", f.body.pos.y);
        assert!(f.body.air().2.abs() < 0.04, "clean: {:?}", f.body.air());
        f.easy(4.0, stick(0.0, 0.65));
        assert!(f.body.attitude().1.abs() < 0.03, "{:?}", f.body.attitude());
        // Everything wrong at once.
        for roll in [1.0, -1.0, 0.0] {
            for throttle in [0.0, 1.0] {
                f.easy(
                    20.0,
                    Stick {
                        pitch: 1.0,
                        roll,
                        throttle,
                        ..Stick::default()
                    },
                );
                assert!(f.body.feel.stall < 0.99, "{:?}", f.body);
            }
        }
        f.easy(
            20.0,
            Stick {
                pitch: 0.0,
                ..Stick::default()
            },
        );
        assert!(
            f.body.vel.y < -1.0 && f.body.vel.y > -6.0,
            "sinks: {}",
            f.body.vel
        );
    }
}

#[test]
fn the_heron_lands_on_the_water_and_starts_again() {
    for wind in [0.0, 7.0] {
        let mut f = Flight::new(HERON, 40.0, 38.0);
        f.body.wind = Vec3::new(0.0, 0.0, wind);
        let mut splash = 0.0_f32;
        for _ in 0..90 {
            f.easy(
                1.0,
                Stick {
                    pitch: -0.15,
                    flaps: 1.0,
                    ..Stick::default()
                },
            );
            splash = splash.max(f.body.feel.touchdown);
            f.body.wind = Vec3::new(0.0, 0.0, wind);
        }
        let speed = f.body.vel.length();
        println!(
            "rests: {speed} m/s, {:?} {:?} wind {wind}",
            f.body.feel.hulls,
            f.body.attitude()
        );
        assert!(
            f.body.feel.on_water && speed < 3.5,
            "{speed} {}",
            f.body.pos
        );
        assert!((0.1..0.45).contains(&f.body.feel.hulls[0].depth));
        let mut planed = 0.0_f32;
        let mut run = None;
        let from = f.body.pos;
        for i in 0..60 {
            f.easy(
                1.0,
                Stick {
                    pitch: if i > 10 { 0.5 } else { 0.0 },
                    throttle: 1.0,
                    flaps: 0.4,
                    ..Stick::default()
                },
            );
            planed = planed.max(f.body.feel.hulls[0].planing);
            if run.is_none() && !f.body.feel.carried {
                run = Some((i, f.body.pos.distance(from)));
            }
        }
        println!(
            "starts after {run:?}, planing {planed}, then {}",
            f.body.pos.y
        );
        assert!(f.body.pos.y > 30.0 && planed > 0.6);
        let (_, run) = run.unwrap();
        assert!((80.0..800.0).contains(&run), "{run} m");
    }
}

#[test]
fn the_wasp_stands_in_the_air_with_hands_off() {
    let mut f = Flight::new(WASP, 200.0, 35.0);
    let rest = stick(0.0, 0.5);
    f.easy(25.0, rest);
    let from = f.body.pos;
    f.easy(20.0, rest);
    println!(
        "hover: {} {:?} power {}",
        f.body.vel,
        f.body.attitude(),
        f.body.power
    );
    assert!(f.body.pos.distance(from) < 2.0, "{from} {}", f.body.pos);
    let hover = f.body.power;
    assert!((0.5..0.85).contains(&hover), "{hover}");
    // Less power is needed at 25 m/s, more at full speed.
    f.easy(25.0, stick(-0.45, 0.5));
    println!("at {} power {}", f.body.air().0, f.body.power);
    assert!(f.body.power < hover * 0.85);
    f.easy(40.0, stick(-1.0, 0.5));
    println!("at {} power {}", f.body.air().0, f.body.power);
    assert!((45.0..56.0).contains(&f.body.air().0));
    assert!((f.body.pos.y - from.y).abs() < 15.0, "{}", f.body.pos.y);
    // Turn, climb, stop.
    f.easy(
        6.0,
        Stick {
            roll: 0.8,
            ..stick(-0.6, 0.8)
        },
    );
    assert!(f.body.attitude().1 > 0.3);
    f.easy(25.0, rest);
    assert!(f.body.vel.length() < 0.5, "{}", f.body.vel);
    f.easy(
        3.0,
        Stick {
            rudder: 1.0,
            ..rest
        },
    );
    assert!((0.6..1.4).contains(&-f.body.spin.y), "{}", f.body.spin);
}

#[test]
fn the_wasp_sinks_into_its_own_wash() {
    let sink = |forward: f32| {
        let mut f = Flight::new(WASP, 900.0, forward);
        f.body.vel.y = -6.0;
        f.body.inflow = 5.0;
        let mut worst = 0.0_f32;
        let lever = |b: &Body| wasp::lever(b, 900.0 * 9.81);
        let keep = lever(&f.body);
        f.run(5.0, |b| {
            worst = worst.min(b.vel.y);
            let (p, k, _) = b.attitude();
            Stick {
                pitch: (-p * 3.0 - b.spin.x).clamp(-1.0, 1.0),
                roll: (-k * 3.0 + b.spin.z).clamp(-1.0, 1.0),
                throttle: keep.max(0.5),
                ..Stick::default()
            }
        });
        worst
    };
    let (still, moving) = (sink(0.0), sink(20.0));
    println!("sinks {still} standing, {moving} moving");
    assert!(still < moving - 1.5);
}
