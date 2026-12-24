//! Numbers of how it feels: `cargo run --release -p football --example feel`. Response times, turning, dribbling, the cost of a tick.

use football::World;
use football::ball::{Ball, Grass, RADIUS};
use football::body::{Act, Player, Want};
use football::maths::yaw_of;
use football::pad::button;
use football::rules::Phase;
use football::team::SKILLS;
use netplay::glam::Vec3;
use netplay::{Game, Input, MAX_SEATS, Turn};
use std::time::Instant;

const MS: f32 = 1000.0 / 60.0;

fn runner(speed: f32) -> Player {
    Player {
        vel: Vec3::X * speed,
        yaw: yaw_of(Vec3::X),
        breath: 1.0,
        ..Player::default()
    }
}
fn body() {
    for (name, level) in [("slow", 0.2), ("good", 0.6), ("best", 0.95)] {
        let skills = [level; SKILLS];
        let sprint = Want {
            go: Vec3::X,
            sprint: true,
            ..Want::default()
        };
        let mut p = runner(0.0);
        let (mut ten, mut thirty, mut ticks) = (0.0, 0.0, 0.0);
        while p.pos.x < 30.0 {
            p.step(&sprint, &skills, false, Grass::Dry);
            ticks += 1.0;
            if ten == 0.0 && p.pos.x > 10.0 {
                ten = ticks / 60.0;
            }
            thirty = ticks / 60.0;
        }
        let top = p.vel.length();
        let from = p.pos.x;
        while p.vel.length() > 0.2 {
            p.step(&Want::default(), &skills, false, Grass::Dry);
        }
        let stop = p.pos.x - from;
        let turn = |angle: f32| {
            let mut p = runner(7.0);
            let go = Vec3::new(angle.cos(), 0.0, -angle.sin());
            let mut t = 0.0;
            while p.vel.normalize_or_zero().dot(go) < 0.97 || p.vel.length() < 4.0 {
                p.step(
                    &Want {
                        go,
                        sprint: true,
                        ..Want::default()
                    },
                    &skills,
                    false,
                    Grass::Dry,
                );
                t += MS;
            }
            (t, p.pos.x)
        };
        let ((a, ax), (b, bx)) = (turn(90_f32.to_radians()), turn(178_f32.to_radians()));
        println!(
            "{name}: 10 m {ten:.2} s, 30 m {thirty:.2} s, top {:.1} km/h, stops in {stop:.1} m; from 25 km/h: 90 degrees {a:.0} ms and {ax:.1} m on, 180 degrees {b:.0} ms and {bx:.1} m on",
            top * 3.6
        );
    }
}

/// A person alone with the ball, and what the first press of something does.
fn pad() {
    for (what, x, y, buttons, hold) in [
        ("stick from standing", 127, 0, 0, 200),
        ("turn of 90 degrees at a run", 0, 127, 0, 200),
        ("pass, tapped", 127, 0, button::PASS, 4),
        ("shot, tapped", 127, 0, button::SHOOT, 4),
        ("trick", 127, 0, button::TRICK, 4),
    ] {
        let setup = World::level();
        let mut w = World::new(3, 6 | 1 << 8);
        for (i, p) in w.players.iter_mut().enumerate() {
            let here = matches!(i, 9 | 11 | 8);
            let x = [0.0, 50.0, 18.0][usize::from(i == 11) + 2 * usize::from(i == 8)];
            *p = Player {
                gone: !here,
                shirt: (i % 11) as u8,
                pos: Vec3::X * x,
                ..runner(0.0)
            };
        }
        (w.phase, w.owner, w.last, w.kicked) = (Phase::Play, Some(9), 9, 99);
        w.ball = Ball::at(Vec3::new(0.5, RADIUS, 0.0));
        let mut tick = 0;
        let mut step = |w: &mut World, x: i8, y: i8, buttons: u16| {
            tick += 1;
            let mut inputs = [Input::default(); MAX_SEATS];
            inputs[0] = Input {
                x,
                y,
                buttons,
                ..Input::default()
            };
            w.step(&setup, &Turn::new(tick, &inputs));
        };
        if what != "stick from standing" {
            for _ in 0..90 {
                step(&mut w, 100, 0, 0);
            }
        }
        let was = w.clone();
        let (mut body, mut act, mut ball) = (0, 0, 0);
        for t in 1..=60 {
            step(&mut w, x, y, if t <= hold { buttons } else { 0 });
            let (p, q) = (&w.players[9], &was.players[9]);
            if body == 0 && (p.vel - q.vel).length() > 0.15 || p.act != Act::Move && body == 0 {
                body = t;
            }
            if act == 0 && p.act != Act::Move {
                act = t;
            }
            let way = Vec3::new(f32::from(x), 0.0, -f32::from(y)).normalize();
            let sent = if buttons & (button::PASS | button::SHOOT) != 0 {
                w.kicked == 0
            } else {
                w.ball.vel.normalize_or_zero().dot(way) > 0.8
            };
            if ball == 0 && sent {
                ball = t;
            }
        }
        let ms = |t: i32| {
            if t == 0 {
                "-".to_string()
            } else {
                format!("{:.0} ms", t as f32 * MS)
            }
        };
        println!(
            "{what}: body after {}, act after {}, ball after {}",
            ms(body),
            ms(act),
            ms(ball)
        );
    }
}

fn cost() {
    let setup = World::level();
    let mut w = World::new(1, 6);
    w.join(&setup, 0);
    let mut worst = 0.0_f64;
    let begun = Instant::now();
    let ticks = 40_000;
    for tick in 1..=ticks {
        let one = Instant::now();
        w.step(&setup, &Turn::new(tick, &[Input::default(); MAX_SEATS]));
        worst = worst.max(one.elapsed().as_secs_f64() * 1e6);
    }
    println!(
        "a tick: {:.1} us on average, {worst:.0} us at worst (native)",
        begun.elapsed().as_secs_f64() * 1e6 / f64::from(ticks)
    );
}

fn main() {
    body();
    pad();
    cost();
}
