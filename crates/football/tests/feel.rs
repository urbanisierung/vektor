//! How the ball sticks to the foot, how true the planned contacts are, how fast everything answers.

use football::ball::{Ball, RADIUS};
use football::body::{Act, Make, Part, Player, Stance, Trick, Want};
use football::maths::yaw_of;
use football::rules::Phase;
use football::{PLAYERS, World};
use netplay::glam::Vec3;
use netplay::{Game, Input, MAX_SEATS, Turn};

const EAST: Want = Want {
    go: Vec3::X,
    sprint: false,
    face: Vec3::ZERO,
    stance: Stance::Free,
    make: Make::Nothing,
};

/// One player with the ball, rivals only where a test puts them.
struct Alone {
    world: World,
    setup: football::team::Setup,
}
impl Alone {
    fn new(vel: Vec3) -> Self {
        let mut world = World::new(5, 6);
        for (i, p) in world.players.iter_mut().enumerate() {
            *p = Player {
                breath: 1.0,
                shirt: (i % 11) as u8,
                gone: i != 9,
                ..Player::default()
            };
            p.pos = Vec3::new(0.0, 0.0, 30.0);
        }
        let p = &mut world.players[9];
        (p.pos, p.vel, p.yaw) = (Vec3::ZERO, vel, yaw_of(Vec3::X));
        world.phase = Phase::Play;
        world.ball = Ball::at(Vec3::new(0.5, RADIUS, 0.0));
        world.ball.vel = vel;
        world.owner = Some(9);
        world.last = 9;
        Self {
            world,
            setup: World::level(),
        }
    }
    fn step(&mut self, want: &Want) {
        self.with(&[(9, *want)]);
    }
    fn with(&mut self, some: &[(usize, Want)]) {
        let mut wants = [Want::default(); PLAYERS];
        for (i, want) in some {
            wants[*i] = *want;
        }
        self.world.hears = 0;
        self.world.play_wants(&self.setup, &wants);
    }
    fn me(&self) -> Player {
        self.world.players[9]
    }
    fn gap(&self) -> f32 {
        (self.world.ball.pos - self.me().pos).with_y(0.0).length()
    }
}

#[test]
fn a_dribble_keeps_the_ball_near_at_a_run_and_further_in_a_sprint() {
    for (sprint, most) in [(false, 1.3), (true, 2.4)] {
        let mut a = Alone::new(Vec3::X * 3.0);
        let (mut widest, mut touches, mut was) = (0.0_f32, 0, a.world.ball.vel);
        for _ in 0..360 {
            a.step(&Want { sprint, ..EAST });
            widest = widest.max(a.gap());
            touches += u32::from(a.world.ball.vel.length() > was.length() + 0.3);
            was = a.world.ball.vel;
        }
        println!(
            "sprint {sprint}: {widest:.2} m, {touches} touches, {:.1} m/s",
            a.me().vel.x
        );
        assert!(a.world.owner == Some(9) && widest < most, "{widest}");
        assert!(a.me().vel.x > if sprint { 7.2 } else { 4.8 });
        assert!((6..=20).contains(&touches));
    }
}

#[test]
fn the_ball_follows_a_turn() {
    for (go, within) in [
        (Vec3::NEG_Z, 45),
        (Vec3::NEG_X, 70),
        (Vec3::new(0.7, 0.0, 0.7), 35),
    ] {
        let mut a = Alone::new(Vec3::X * 5.0);
        for _ in 0..60 {
            a.step(&EAST);
        }
        let mut turned = 0;
        for t in 1..=150 {
            a.step(&Want { go, ..EAST });
            assert_eq!(a.world.owner, Some(9), "lost after {t} ticks to {go}");
            let way = a.world.ball.vel.normalize_or_zero();
            if turned == 0 && way.dot(go.normalize()) > 0.8 {
                turned = t;
            }
        }
        println!(
            "to {go}: the ball turns after {turned} ticks, gap {:.2}",
            a.gap()
        );
        assert!((1..=within).contains(&turned), "{turned}");
        assert!(a.me().vel.dot(go.normalize()) > 4.0);
    }
}

#[test]
fn a_pass_leaves_within_a_quarter_of_a_second_and_arrives() {
    let (mut worst, mut late) = (0.0_f32, 0);
    for k in 0..24 {
        let mut a = Alone::new(Vec3::X * 4.0);
        a.world.dice.0 = 77 + k * 13;
        for _ in 0..30 + k {
            a.step(&EAST);
        }
        let angle = (k as f32 / 23.0 - 0.5) * 3.0;
        let to = a.me().pos + Vec3::new(angle.cos(), 0.0, angle.sin()) * 18.0;
        let mut t = 0;
        while a.world.kicked != 0 {
            a.step(&Want {
                make: Make::Pass { to, lofted: false },
                ..EAST
            });
            t += 1;
            assert!(t < 60, "no kick at {angle}");
        }
        late = late.max(t);
        let mut near = f32::MAX;
        for _ in 0..240 {
            a.step(&Want::default());
            near = near.min((a.world.ball.pos - to).with_y(0.0).length());
        }
        worst = worst.max(near);
    }
    println!("latest {late} ticks, furthest from the mate {worst:.2} m");
    assert!(late <= 30 && worst < 2.0);
}

#[test]
fn shots_go_where_they_are_aimed() {
    let mut inside = 0;
    for k in 0..40 {
        let mut a = Alone::new(Vec3::X * 4.0);
        a.world.dice.0 = 991 + k * 7;
        a.world.players[9].pos = Vec3::new(34.0, 0.0, 6.0);
        a.world.ball.pos += Vec3::new(34.0, 0.0, 6.0);
        let at = Vec3::new(52.5, 0.8, if k % 2 == 0 { 2.8 } else { -2.8 });
        let curl = (k % 3) as f32 - 1.0;
        let mut struck = false;
        for _ in 0..150 {
            let make = if struck {
                Make::Nothing
            } else {
                Make::Shoot {
                    at,
                    power: 0.6,
                    curl,
                }
            };
            a.step(&Want {
                make,
                ..Want::default()
            });
            struck |= a.world.kicked == 0;
        }
        let b = a.world.ball.pos;
        inside += u32::from(b.x > 52.5 && b.z.abs() < 3.8 && b.y < 2.5);
    }
    println!("{inside} of 40 from 19 m in an empty goal");
    assert!((28..=40).contains(&inside));
}

#[test]
fn a_fast_ball_is_trapped_and_carried_on() {
    let mut lost = 0;
    for k in 0..30 {
        let mut a = Alone::new(Vec3::ZERO);
        a.world.dice.0 = 31 + k * 17;
        a.world.owner = None;
        a.world.last = 20;
        let high = if k % 3 == 0 { 7.0 } else { 0.0 };
        a.world.ball.pos = Vec3::new(-16.0, RADIUS, 0.3);
        a.world.ball.vel = Vec3::new(13.0, high, 0.0);
        a.world.kicked = 0;
        let mut first = 0;
        for t in 0..200 {
            let to = (a.world.ball.pos + a.world.ball.vel * 0.3 - a.me().pos).with_y(0.0);
            let go = if a.world.owner == Some(9) {
                Vec3::NEG_Z
            } else {
                to.clamp_length_max(1.0)
            };
            a.step(&Want {
                go,
                ..Want::default()
            });
            if a.me().act == Act::Trap && first == 0 {
                first = t;
                assert!(a.me().meets_in().unwrap() >= 2, "no warning");
            }
        }
        if a.world.owner != Some(9) {
            println!(
                "{k}: ball {} v {}, me {} {:?}",
                a.world.ball.pos,
                a.world.ball.vel,
                a.me().pos,
                a.me().act
            );
        }
        lost += u32::from(a.world.owner != Some(9));
    }
    assert!(lost <= 3, "{lost} of 30 lost");
}

#[test]
fn a_tackle_wins_pokes_or_misses() {
    let (mut won, mut poked, mut missed) = (0, 0, 0);
    for k in 0..200 {
        let mut a = Alone::new(Vec3::X * 4.0);
        a.world.dice.0 = 5 + k * 29;
        let q = &mut a.world.players[15];
        (q.gone, q.pos, q.yaw) = (false, Vec3::new(3.2, 0.0, 0.2), yaw_of(Vec3::NEG_X));
        let mut end = 0;
        for t in 0..45 {
            let make = if t > 12 { Make::Tackle } else { Make::Nothing };
            a.with(&[
                (9, EAST),
                (
                    15,
                    Want {
                        make,
                        ..Want::default()
                    },
                ),
            ]);
            let act = a.world.players[15].act;
            if act == Act::Tackle && a.world.last == 15 {
                end = if a.world.owner == Some(15) { 1 } else { 2 };
                break;
            }
        }
        match end {
            1 => won += 1,
            2 => poked += 1,
            _ => missed += 1,
        }
    }
    println!("{won} won, {poked} poked, {missed} missed");
    assert!(won > 30 && poked > 20 && missed > 30);
}

#[test]
fn tricks_move_the_ball_their_way() {
    for (which, to, good) in [
        (Trick::Roll, Vec3::NEG_Z, Vec3::NEG_Z),
        (Trick::Roll, Vec3::Z, Vec3::Z),
        (Trick::DragBack, Vec3::X, Vec3::NEG_X),
        (Trick::Turn, Vec3::NEG_X, Vec3::NEG_X),
        (Trick::Heel, Vec3::X, Vec3::X),
        (Trick::Roulette, Vec3::X, Vec3::X),
        (Trick::StepOver, Vec3::X, Vec3::X),
    ] {
        let mut a = Alone::new(Vec3::X * 2.5);
        let mut done = false;
        let mut way = Vec3::ZERO;
        for _ in 0..120 {
            let make = if done {
                Make::Nothing
            } else {
                Make::Trick { which, to }
            };
            let go = if done { good } else { Vec3::X };
            a.step(&Want {
                go: go * 0.6,
                make,
                ..Want::default()
            });
            if a.me().act == Act::Trick {
                done = true;
                way = a.world.ball.vel;
            }
        }
        assert!(done, "{which:?} never began");
        assert!(way.dot(good) > 0.5, "{which:?} {way}");
        assert_eq!(a.world.owner, Some(9), "{which:?} lost it");
    }
}

/// Whole matches of the computer: whenever a planned contact happens, the ball is there and the foot can be.
#[test]
fn meetings_are_true_to_five_centimetres() {
    let setup = World::level();
    let (mut kicks, mut touches, mut far_off, mut misses) = (0, 0, 0, 0);
    // For how many ticks each one has seen the next contact coming; per kind: contacts, and those that came too suddenly.
    let mut seen = [0_u16; PLAYERS];
    let mut leads = [[0_u32; 2]; 32];
    let mut jumps = 0;
    for seed in 1..=3 {
        let mut w = World::new(seed, 3);
        w.join(&setup, 0);
        for tick in 1..11_000 {
            let before = w.clone();
            w.step(&setup, &Turn::new(tick, &[Input::default(); MAX_SEATS]));
            if before.phase != Phase::Play {
                continue;
            }
            for (i, (p, q)) in before.players.iter().zip(&w.players).enumerate() {
                seen[i] = if p.meets_in().is_some() {
                    seen[i] + 1
                } else {
                    0
                };
                jumps += u32::from(
                    (p.vel - q.vel).length() > 1.0 && q.act != Act::Slide && q.act != Act::Dive,
                );
                let hands = matches!(
                    p.act,
                    Act::Dive | Act::Catch | Act::Punch | Act::ThrowIn | Act::Throw
                );
                // The contact happens in this step, and the picture showed `before`.
                if p.meet.part == Part::None || p.since != p.meet.tick || hands {
                    continue;
                }
                let met = w.last as usize == i && w.ball.vel != before.ball.vel;
                if !met {
                    misses += 1;
                    continue;
                }
                let off = (before.ball.pos - p.meet.at).length();
                let far = (p.pos - p.meet.at).with_y(0.0).length();
                touches += 1;
                leads[p.act as usize][0] += 1;
                leads[p.act as usize][1] += u32::from(seen[i] < 7);
                seen[i] = 0;
                kicks += u32::from(matches!(p.act, Act::Pass | Act::Shoot | Act::Loft));
                assert!(
                    off < 0.05,
                    "{:?} of {i} off by {off} at {tick}: {:?} ball {:?} last {} {}",
                    p.act,
                    p.meet,
                    before.ball,
                    before.last,
                    before.kicked
                );
                let long = matches!(p.act, Act::Tackle | Act::Slide | Act::Head);
                far_off += u32::from(far > 0.95 && !long);
            }
        }
    }
    println!(
        "{touches} contacts, {kicks} kicks, {far_off} further than 95 cm, {misses} came to nothing"
    );
    println!("{jumps} jumps of the speed");
    for (act, [all, late]) in leads.iter().enumerate().filter(|(_, l)| l[0] > 0) {
        println!("act {act}: {all} contacts, {late} with less than 0.12 s of warning");
    }
    let late: u32 = leads.iter().map(|l| l[1]).sum();
    assert!(late * 8 < touches, "{late} of {touches} too sudden");
    assert!(touches > 700 && kicks > 100);
    assert!(far_off * 12 < touches, "{far_off} of {touches}");
}
