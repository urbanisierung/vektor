//! What a person at a pad gets for their buttons.

use football::World;
use football::ball::{Ball, RADIUS};
use football::body::{Act, Make, Player, Stance};
use football::maths::yaw_of;
use football::pad::button::*;
use football::pad::restart;
use football::rules::Phase;
use football::team::Setup;
use netplay::glam::Vec3;
use netplay::{Game, Input, MAX_SEATS, Turn};

struct Match {
    w: World,
    setup: Setup,
    tick: u32,
}
impl Match {
    /// The home team attacks +x. Everybody but `here` is away.
    fn new(options: u32, here: &[(usize, f32, f32)]) -> Self {
        let mut w = World::new(3, 5 | options);
        for (i, p) in w.players.iter_mut().enumerate() {
            let at = here.iter().find(|h| h.0 == i);
            let east = if i < 11 { Vec3::X } else { Vec3::NEG_X };
            *p = Player {
                breath: 1.0,
                shirt: (i % 11) as u8,
                gone: at.is_none(),
                yaw: yaw_of(east),
                pos: at.map_or(Vec3::new(0.0, 0.0, -60.0), |h| Vec3::new(h.1, 0.0, h.2)),
                ..Player::default()
            };
        }
        w.phase = Phase::Play;
        let mut m = Self {
            w,
            setup: World::level(),
            tick: 0,
        };
        m.ball_at(here[0].0);
        m
    }
    fn ball_at(&mut self, who: usize) {
        let p = &self.w.players[who];
        let ahead = if who < 11 { 0.5 } else { -0.5 };
        self.w.ball = Ball::at(p.pos + Vec3::new(ahead, RADIUS, 0.0));
        (self.w.owner, self.w.last, self.w.kicked) = (Some(who as u8), who as u8, 99);
        self.w.pads[0].leads = if who < 11 {
            who as u8
        } else {
            self.w.pads[0].leads
        };
    }
    fn step(&mut self, x: i8, y: i8, buttons: u16) {
        self.tick += 1;
        let mut inputs = [Input::default(); MAX_SEATS];
        inputs[0] = Input {
            x,
            y,
            buttons,
            ..Input::default()
        };
        self.w.step(&self.setup, &Turn::new(self.tick, &inputs));
    }
    fn hold(&mut self, x: i8, y: i8, buttons: u16, ticks: u32) {
        for _ in 0..ticks {
            self.step(x, y, buttons);
        }
    }
    fn until(&mut self, x: i8, y: i8, good: impl Fn(&World) -> bool) -> u32 {
        for t in 0..240 {
            if good(&self.w) {
                return t;
            }
            self.step(x, y, 0);
        }
        panic!("it never came to it");
    }
}
const HOME: u32 = 1 << 8;

#[test]
fn a_tap_passes_to_the_mate_the_stick_points_at_and_leads_on() {
    for (z, y, who) in [(-14.0, 90, 8), (14.0, -90, 10)] {
        let mut m = Match::new(
            HOME,
            &[
                (9, 0.0, 0.0),
                (8, 9.0, -14.0),
                (10, 9.0, 14.0),
                (11, 50.0, 0.0),
                (12, 49.0, 20.0),
            ],
        );
        m.hold(80, y, PASS, 6);
        assert!(m.w.pads[0].power() > 0.05 && m.w.pads[0].charge == PASS);
        assert_eq!(usize::from(m.w.pads[0].target), who, "towards {z}");
        let t = m.until(80, y, |w| w.kicked == 0);
        assert!(t < 25, "{t} ticks to the kick");
        m.step(0, 0, 0);
        assert_eq!(usize::from(m.w.pads[0].leads), who);
        let t = m.until(0, 0, |w| w.owner == Some(who as u8));
        println!("arrives after {t} ticks");
    }
}

#[test]
fn a_kick_pressed_before_the_ball_is_there_is_played_at_once() {
    let mut m = Match::new(
        HOME,
        &[
            (9, 0.0, 0.0),
            (8, 6.0, -14.0),
            (11, 50.0, 0.0),
            (12, 49.0, 20.0),
        ],
    );
    m.w.ball = Ball::at(Vec3::new(9.0, RADIUS, 3.0));
    m.w.ball.vel = Vec3::new(-12.0, 0.0, -4.0);
    (m.w.owner, m.w.last) = (None, 8);
    m.hold(20, 120, PASS, 5);
    m.step(20, 120, 0);
    let mut trapped = false;
    for _ in 0..90 {
        m.step(20, 120, 0);
        trapped |= m.w.owner == Some(9);
        if m.w.last == 9 && m.w.kicked == 0 {
            break;
        }
    }
    assert!(m.w.last == 9 && !trapped);
    assert!(m.w.ball.vel.z < -5.0, "{}", m.w.ball.vel);
}

#[test]
fn a_longer_press_shoots_harder_into_the_corner_of_the_stick() {
    let shoot = |ticks: u32, y: i8, more: u16| {
        let mut m = Match::new(HOME, &[(9, 33.0, 2.0), (11, 51.5, 0.0)]);
        m.w.players[11].fooled = 200;
        m.hold(80, y, SHOOT | more, ticks);
        m.step(80, y, more);
        m.until(80, y, |w| w.kicked == 0);
        let (speed, vel, spin) = (m.w.ball.vel.length(), m.w.ball.vel, m.w.ball.spin);
        assert_eq!(m.w.players[9].act, Act::Shoot);
        (speed, vel.z, spin.y)
    };
    let (soft, hard) = (shoot(6, 100, 0), shoot(40, 100, 0));
    assert!(soft.0 + 6.0 < hard.0, "{soft:?} {hard:?}");
    assert!(shoot(20, 100, 0).1 + 3.0 < shoot(20, -100, 0).1);
    assert!(shoot(20, 100, FINESSE).2.abs() > 30.0);
}

#[test]
fn a_shot_that_is_begun_can_be_a_feint() {
    let mut m = Match::new(HOME, &[(9, 30.0, 0.0), (11, 51.5, 0.0), (13, 32.0, 0.0)]);
    m.hold(60, 0, SHOOT, 8);
    m.hold(60, 0, SHOOT | PASS, 3);
    assert_eq!(m.w.players[9].act, Act::Trick);
    m.hold(60, 0, 0, 30);
    assert_eq!(m.w.counts[0][football::count::SHOTS], 0);
}

#[test]
fn switch_goes_where_the_stick_points() {
    let mut m = Match::new(
        HOME,
        &[
            (20, 20.0, 0.0),
            (5, 0.0, 0.0),
            (2, -5.0, -20.0),
            (4, -5.0, 20.0),
        ],
    );
    m.w.pads[0].leads = 5;
    m.step(0, 100, SWITCH);
    assert_eq!(m.w.pads[0].leads, 2);
    m.step(0, 0, 0);
    m.step(0, -100, SWITCH);
    assert_eq!(m.w.pads[0].leads, 4);
}

#[test]
fn without_the_ball_one_contains_calls_help_and_sends_the_keeper() {
    let here = [
        (20, -28.0, 0.0),
        (5, -34.0, 1.0),
        (2, -30.0, -12.0),
        (0, -52.0, 0.0),
    ];
    let mut m = Match::new(HOME | 2 << 10, &here);
    m.w.pads[0].leads = 5;
    let mut jockeys = false;
    let was = (m.w.players[2].pos - m.w.ball.pos).length();
    for _ in 0..80 {
        m.step(0, 0, PASS | CALL | KEEPER);
        jockeys |= m.w.players[5].stance == Stance::Jockey;
    }
    assert!(jockeys);
    assert!((m.w.players[2].pos - m.w.ball.pos).length() < was - 2.0);
    assert!(m.w.players[0].pos.x > -49.5, "{}", m.w.players[0].pos);
}

#[test]
fn a_mate_runs_when_called() {
    let mut m = Match::new(
        HOME,
        &[
            (9, 0.0, 0.0),
            (8, 5.0, -8.0),
            (11, 50.0, 0.0),
            (12, 49.0, 20.0),
        ],
    );
    m.hold(60, 60, CALL, 2);
    m.hold(10, 0, 0, 90);
    assert!(m.w.players[8].pos.x > 12.0, "{}", m.w.players[8].pos);
}

#[test]
fn standing_with_a_rival_near_one_shields() {
    let mut m = Match::new(HOME, &[(9, 0.0, 0.0), (15, 1.3, 0.0)]);
    m.hold(10, 0, 0, 1);
    m.hold(0, 0, 0, 20);
    assert_eq!(m.w.players[9].stance, Stance::Shield);
    // The body comes between them.
    let to = (m.w.players[15].pos - m.w.players[9].pos).with_y(0.0);
    let ball = (m.w.ball.pos - m.w.players[9].pos).with_y(0.0);
    assert!(m.w.owner != Some(9) || to.dot(ball) < 0.1, "{to} {ball}");
}

#[test]
fn restarts_are_aimed_with_the_stick() {
    let take = |phase: Phase, spot: Vec3, moves: &[(i8, i8, u16, u32)]| {
        let mut m = Match::new(HOME, &[(9, 40.0, 0.0), (8, 44.0, 4.0), (11, 52.0, 0.0)]);
        (m.w.phase, m.w.spot, m.w.taking) = (phase, spot, 0);
        for (x, y, buttons, ticks) in moves {
            for _ in 0..*ticks {
                m.w.pads[0].read(Input {
                    x: *x,
                    y: *y,
                    buttons: *buttons,
                    ..Input::default()
                });
                if let Some(make) = restart(&mut m.w, 0) {
                    return make;
                }
            }
        }
        panic!("nothing played");
    };
    let spot = Vec3::new(41.5, 0.0, 0.0);
    let Make::Shoot { at, .. } = take(
        Phase::Penalty,
        spot,
        &[(0, 127, 0, 30), (0, 0, SHOOT, 15), (0, 0, 0, 1)],
    ) else {
        panic!()
    };
    assert!(at.z < -1.5 && at.z > -3.66 && at.y < 2.44, "{at}");
    let flag = Vec3::new(52.2, 0.0, 33.7);
    let Make::Cross { to, curl } = take(
        Phase::Corner,
        flag,
        &[
            (0, 0, 0, 2),
            (-127, 0, SPRINT, 30),
            (0, 0, LOFT, 20),
            (0, 0, 0, 1),
        ],
    ) else {
        panic!()
    };
    assert!(curl > 0.5 && to.x > 40.0, "{curl} {to}");
    let throw = take(
        Phase::ThrowIn,
        Vec3::new(30.0, 0.0, 34.0),
        &[(0, 0, 0, 2), (0, 0, PASS, 4), (0, 0, 0, 1)],
    );
    assert!(matches!(throw, Make::Pass { .. }));
}

#[test]
fn two_people_lead_two_players() {
    // Together.
    let mut m = Match::new(
        HOME | 1 << 10,
        &[
            (9, 0.0, 0.0),
            (8, 5.0, -8.0),
            (20, 12.0, 0.0),
            (11, 50.0, 0.0),
            (12, 49.0, 20.0),
        ],
    );
    for _ in 0..60 {
        m.w.pads[1].read(Input {
            y: 127,
            ..Input::default()
        });
        m.step(100, 0, 0);
        assert_ne!(m.w.pads[0].leads, m.w.pads[1].leads);
    }
    assert!(
        m.w.pads[1].leads < 11 && m.w.players[8].vel.z < -4.0,
        "{}",
        m.w.players[8].vel
    );
    // Against each other.
    let mut m = Match::new(
        HOME | 2 << 10,
        &[
            (9, 0.0, 0.0),
            (8, 5.0, -8.0),
            (20, 12.0, 0.0),
            (11, 50.0, 0.0),
            (12, 49.0, 20.0),
        ],
    );
    for _ in 0..60 {
        m.w.pads[1].read(Input {
            y: -127,
            ..Input::default()
        });
        m.step(0, 100, 0);
    }
    assert!(m.w.pads[1].leads == 20 && m.w.players[20].vel.z > 4.0);
}

#[test]
fn a_kick_does_not_outlive_a_stoppage() {
    let mut m = Match::new(
        HOME,
        &[
            (9, 0.0, 0.0),
            (8, 9.0, -14.0),
            (11, 50.0, 0.0),
            (12, 49.0, 20.0),
        ],
    );
    m.w.ball.pos.x = 9.0;
    m.w.owner = None;
    m.hold(80, 90, PASS, 5);
    m.step(80, 90, 0);
    m.w.phase = Phase::Goal;
    m.hold(0, 0, 0, 20);
    m.w.phase = Phase::Play;
    m.ball_at(9);
    m.hold(40, 0, 0, 60);
    assert_eq!(m.w.counts[0][football::count::PASSES], 0);
}

#[test]
fn one_press_makes_one_trick_and_a_pass_can_follow() {
    let mut m = Match::new(
        HOME,
        &[
            (9, 0.0, 0.0),
            (8, 14.0, -2.0),
            (11, 50.0, 0.0),
            (12, 49.0, 20.0),
        ],
    );
    m.hold(50, 0, 0, 30);
    m.step(50, 0, TRICK);
    let mut begun = 0;
    for _ in 0..70 {
        m.step(50, 0, 0);
        begun += u32::from(m.w.players[9].act == Act::Trick && m.w.players[9].since == 8);
    }
    assert_eq!(begun, 1);
    m.step(0, 100, TRICK);
    m.hold(100, 0, PASS, 3);
    m.hold(100, 0, 0, 45);
    assert_eq!(m.w.counts[0][football::count::PASSES], 1);
}
