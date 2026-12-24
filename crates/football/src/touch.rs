//! Everything between a player and the ball: dribbling, trapping, passing, shooting, tackling, the keeper's hands. Owner: `match`.

use crate::ball::{Ball, RADIUS, ground_speed};
use crate::body::{Act, Make, Meet, Part, Player, timing};
use crate::maths::{along, cos, sin, sqrt};
use crate::team::{SKILLS, skill};
use netplay::DT;
use netplay::glam::Vec3;

/// How far a foot reaches on the ground, metres from the body's middle.
pub const REACH: f32 = 0.85;

/// Random numbers of a match, part of its state.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Dice(pub u32);
impl Dice {
    /// -1..1.
    pub fn roll(&mut self) -> f32 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 17;
        self.0 ^= self.0 << 5;
        (self.0 >> 8) as f32 / 8_388_608.0 - 1.0
    }
}

fn foot(player: &Player, ball: Vec3, skills: &[f32; SKILLS]) -> Part {
    let side = player.aside(ball - player.pos);
    // The better foot unless the ball lies far on the other side.
    if side > if skills[skill::LEFT] > 0.5 { -0.4 } else { 0.4 } {
        Part::LeftFoot
    } else {
        Part::RightFoot
    }
}

fn flat(v: Vec3) -> Vec3 {
    v.with_y(0.0)
}

/// Begins what the player wants to do, if the ball or an opponent is where it has to be.
pub fn begin(p: &mut Player, make: Make, ball: &Ball, skills: &[f32; SKILLS], dice: &mut Dice) {
    if !p.free() {
        return;
    }
    let keeper = p.act == Act::Hold;
    let meet = |act: Act| {
        let tick = timing(act).0;
        let then = ball.ahead(u32::from(tick)).pos;
        Meet {
            part: foot(p, then, skills),
            tick,
            at: then,
            ..Meet::default()
        }
    };
    let near = |far: f32| flat(ball.pos - p.pos).length() < far && ball.pos.y < 2.3;
    match make {
        Make::Nothing => {}
        Make::Pass { to, lofted } if keeper || near(1.5) => {
            let act = match (keeper, lofted, ball.pos.y > 1.2) {
                (true, ..) => Act::Throw,
                (_, _, true) => Act::Head,
                (_, true, _) => Act::Loft,
                _ => Act::Pass,
            };
            let mut m = meet(act);
            if keeper {
                m.part = Part::RightHand;
                m.at = p.pos + along(p.yaw) * 0.5 + Vec3::Y * 1.2;
            } else if act == Act::Head {
                m.part = Part::Head;
            }
            let way = flat(to - m.at);
            let far = way.length().max(1.0);
            let skilled = skills[if lofted {
                skill::CROSSING
            } else {
                skill::PASSING
            }];
            let off = dice.roll() * 0.11 * (1.15 - skilled);
            let way = turned(way / far, off);
            if lofted || keeper {
                let (vel, spin) = loft(way, far);
                (m.vel, m.spin) = (vel, spin);
            } else {
                m.vel = way * ground_speed(far, 5.5).min(26.0);
            }
            p.begin(act, m);
        }
        Make::Shoot { at, power, curl } if near(1.5) && !keeper => {
            let act = match ball.pos.y {
                y if y > 1.2 => Act::Head,
                y if y > 0.45 => Act::Volley,
                _ => Act::Shoot,
            };
            let mut m = meet(act);
            if act == Act::Head {
                m.part = Part::Head;
            }
            let strong = if act == Act::Head { 0.6 } else { 1.0 };
            let speed = (17.0 + 15.0 * power * (0.75 + 0.25 * skills[skill::POWER])) * strong;
            let wild = (1.2 - skills[skill::FINISHING]) * (0.05 + 0.06 * power * power);
            let way = at - m.at;
            let far = way.length();
            let time = far / speed * 1.06;
            let up = (way.y + 4.9 * time * time) / time;
            let side = turned(
                flat(way).normalize_or_zero(),
                dice.roll() * wild - curl * 0.12,
            );
            m.vel = side * speed + Vec3::Y * (up + dice.roll() * wild * speed * 0.8).max(0.0);
            m.spin = Vec3::Y * (curl * 45.0);
            p.begin(act, m);
        }
        Make::Tackle | Make::Slide => {
            let act = if make == Make::Slide {
                Act::Slide
            } else {
                Act::Tackle
            };
            let m = meet(act);
            if act == Act::Slide {
                p.vel += along(p.yaw) * 1.5;
            }
            p.begin(act, m);
        }
        _ => {}
    }
}

/// A ball through the air that comes down after `far` metres.
fn loft(way: Vec3, far: f32) -> (Vec3, Vec3) {
    let angle: f32 = if far < 20.0 { 0.62 } else { 0.5 };
    let speed = sqrt(9.81 * far / sin(2.0 * angle)) * (1.0 + 0.0042 * far);
    let vel = way * (cos(angle) * speed) + Vec3::Y * (sin(angle) * speed);
    // Backspin keeps it up.
    (vel, Vec3::Y.cross(way) * -20.0)
}

pub fn turned(v: Vec3, by: f32) -> Vec3 {
    let (s, c) = (sin(by), cos(by));
    Vec3::new(c * v.x + s * v.z, v.y, c * v.z - s * v.x)
}

/// What a touch was, for possession, cues and the referee.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Touch {
    /// Dribbled or trapped.
    Carried,
    Kicked(f32),
    Caught,
    Won,
}

/// One body into another in this tick, for the referee: `World::clash`.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Clash {
    /// Who came into whom.
    pub by: u8,
    pub on: u8,
    /// What `by` did: a tackle, a slide, or `Act::Move` for a shoulder.
    pub act: Act,
    /// `by` had met the ball before.
    pub ball_first: bool,
    /// How fast they met, m/s.
    pub speed: f32,
    /// 1 from behind, -1 face to face.
    pub behind: f32,
    /// `on` was brought down.
    pub fell: bool,
    pub at: Vec3,
}

/// Lets the player meet the ball in this tick. `go`: where they want to run, on the ground.
pub fn meet(
    p: &mut Player,
    go: Vec3,
    ball: &mut Ball,
    skills: &[f32; SKILLS],
    dice: &mut Dice,
) -> Option<Touch> {
    let to = flat(ball.pos - p.pos);
    let far = to.length();
    match p.act {
        Act::Hold => {
            ball.pos = p.pos + along(p.yaw) * 0.32 + Vec3::Y * 1.15;
            ball.vel = p.vel;
            ball.spin = Vec3::ZERO;
            return None;
        }
        Act::Throw | Act::ThrowIn if p.since < p.meet.tick => {
            let up = if p.act == Act::ThrowIn { 2.1 } else { 1.3 };
            ball.pos = p.pos + along(p.yaw) * 0.2 + Vec3::Y * up;
            ball.vel = Vec3::ZERO;
            return None;
        }
        Act::Pass
        | Act::Shoot
        | Act::Loft
        | Act::Volley
        | Act::Head
        | Act::Throw
        | Act::ThrowIn
            if p.since == p.meet.tick =>
        {
            let reach = if matches!(p.act, Act::Throw | Act::ThrowIn) {
                9.0
            } else {
                1.35
            };
            if far > reach {
                return None;
            }
            ball.vel = p.meet.vel;
            ball.spin = p.meet.spin;
            p.rest = 20;
            return Some(Touch::Kicked(ball.vel.length()));
        }
        Act::Dive | Act::Catch if p.since <= 40 => {
            // Arms' length around where the dive has brought the body.
            let hands = p.pos + Vec3::Y * 1.0;
            if (ball.pos - hands).length() < 1.15 {
                let hard = ball.vel.length();
                if dice.roll() * 9.0 + hard < 20.0 + 9.0 * skills[skill::KEEPING] {
                    p.begin(Act::Hold, Meet::default());
                    return Some(Touch::Caught);
                }
                ball.vel = Vec3::new(
                    -ball.vel.x * 0.25,
                    3.0,
                    ball.vel.z * 0.6 + dice.roll() * 7.0,
                );
                p.rest = 60;
                return Some(Touch::Kicked(hard));
            }
            return None;
        }
        Act::Tackle | Act::Slide if p.since >= 3 && p.since <= 22 => {
            let reach = if p.act == Act::Slide { 1.25 } else { 1.0 };
            if far < reach && ball.pos.y < 0.5 {
                let out = turned(along(p.yaw), dice.roll() * 0.6);
                ball.vel = out * if p.act == Act::Slide { 7.5 } else { 3.0 };
                p.rest = 8;
                return Some(Touch::Won);
            }
            return None;
        }
        Act::Move | Act::Trap => {}
        _ => return None,
    }
    if p.rest > 0 || far > REACH || ball.pos.y > 1.1 {
        return None;
    }
    let against = (ball.vel - p.vel).length();
    if against > 9.0 || ball.pos.y > RADIUS + 0.25 {
        // Kill it: better players keep it closer.
        let slip = (1.1 - skills[skill::CONTROL]) * against * 0.22;
        ball.vel = p.vel * 0.9 + turned(along(p.yaw), dice.roll() * 1.2) * (0.6 + slip);
        ball.spin *= 0.2;
        ball.vel.y = 0.0;
        let part = if ball.pos.y > 0.8 {
            Part::Chest
        } else {
            foot(p, ball.pos, skills)
        };
        let at = ball.pos;
        p.begin(
            Act::Trap,
            Meet {
                part,
                tick: 0,
                at,
                ..Meet::default()
            },
        );
        p.rest = 10;
        return Some(Touch::Carried);
    }
    // Dribbling: one touch every stride, just so far that it is caught up with at the next one.
    let speed = p.vel.length();
    let stride = (0.52 - 0.022 * speed).max(0.3);
    let way = if go.length_squared() > 0.01 {
        go.normalize()
    } else {
        along(p.yaw)
    };
    let pace = (p.vel + p.push * 0.2).dot(way).max(0.0);
    let push = if go.length_squared() > 0.01 {
        pace + 1.3 + 0.12 * speed
    } else {
        0.0
    };
    // Aim at where the foot will be, so that the ball does not drift away to one side.
    let lead = p.pos + way * (0.5 + pace * stride);
    let aim = flat(lead - ball.pos).normalize_or_zero();
    ball.vel = (aim * 0.35 + way * 0.65).normalize_or_zero() * push;
    p.rest = (stride / DT * 0.6) as u8;
    Some(Touch::Carried)
}
