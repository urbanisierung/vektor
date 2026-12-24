//! Everything between a player and the ball: dribbling, trapping, passing, shooting, tackling. The keeper's hands: `keeper.rs`. Owner: `match`.

use crate::ball::{Ball, RADIUS, ground_speed_on, lob, rolling, strike};
use crate::body::{Act, Make, Meet, Part, Player, Stance, Trick, Want, kind, timing};
use crate::maths::{along, cos, sin};
use crate::team::{SKILLS, skill};
use netplay::DT;
use netplay::glam::Vec3;

/// How far a foot reaches on the ground at the moment of contact, metres from the body's middle.
pub const REACH: f32 = 1.05;
/// The ball must be where it was expected, metres.
const TRUE: f32 = 0.35;
/// At most so many ticks ahead a contact is planned: for a kick, for a touch.
const KICK_AHEAD: u16 = 30;
const TOUCH_AHEAD: u16 = 24;
/// A leg needs so many ticks to swing to the ball; shorter only if there is no other way.
const WARNING: u16 = 10;
/// So many ticks before a hard ball comes, running becomes `Act::Trap`.
const TRAP_AHEAD: u16 = 13;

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
pub fn turned(v: Vec3, by: f32) -> Vec3 {
    let (s, c) = (sin(by), cos(by));
    Vec3::new(c * v.x + s * v.z, v.y, c * v.z - s * v.x)
}
/// How high the head gets, metres.
fn leap(skills: &[f32; SKILLS]) -> f32 {
    skills[skill::HEIGHT] + 0.05 + 0.55 * skills[skill::JUMPING]
}

/// The first moment, `first` ticks or more from now, at which foot or head can be at the ball and kick it `way`.
/// `heads`: how high the head gets; `high`: up to where the foot may.
fn when(
    p: &Player,
    ball: &Ball,
    way: Vec3,
    first: u16,
    high: f32,
    heads: f32,
) -> Option<(u16, Vec3)> {
    if flat(ball.pos - p.pos).length() > 2.0 + (ball.vel - p.vel).length() * 0.5 {
        return None;
    }
    let mut b = ball.ahead(u32::from(first));
    for n in first..=KICK_AHEAD {
        let time = f32::from(n) * DT;
        let head = b.pos.y > 1.25;
        if if head {
            b.pos.y < heads
        } else {
            b.pos.y < high
        } {
            let stand = flat(b.pos) - way * if head { 0.2 } else { 0.45 };
            let steps = (stand - p.pos - p.vel * time).length();
            if steps < 0.5 + 6.0 * time * time {
                return Some((n, b.pos));
            }
        }
        b.step();
    }
    None
}

/// Begins what the player wants to do, if the ball or an opponent is where it has to be.
pub fn begin(p: &mut Player, make: Make, ball: &Ball, skills: &[f32; SKILLS], dice: &mut Dice) {
    // Playing it at once, instead of a trap or after a trick, is allowed.
    let quick = p.act == Act::Trap || p.act == Act::Trick && p.since > 9;
    if make == Make::Nothing || !(p.free() || quick) {
        return;
    }
    match make {
        Make::Tackle | Make::Slide => {
            if p.act != Act::Hold {
                challenge(p, make == Make::Slide, ball, skills);
            }
        }
        Make::Trick { which, to } => {
            if p.act != Act::Hold {
                trick(p, which, to, ball, skills);
            }
        }
        Make::Nothing => {}
        _ if p.act == Act::Hold => throw(p, make, skills, dice),
        _ => kick(p, make, ball, skills, dice),
    }
}

/// The keeper gives it out of the hand.
fn throw(p: &mut Player, make: Make, skills: &[f32; SKILLS], dice: &mut Dice) {
    let (Make::Pass { to, .. } | Make::Drive { to, .. } | Make::Cross { to, .. }) = make else {
        return;
    };
    let way = flat(to - p.pos).normalize_or_zero();
    // Out of the right hand, beside the head: where the picture has it.
    let right = Vec3::new(-way.z, 0.0, way.x);
    let at = p.pos + way * 0.5 + right * 0.3 + Vec3::Y * 1.95;
    let to = to.with_y(0.4);
    let mut vel = lob(at, to, 0.42, Vec3::ZERO, crate::ball::Grass::Dry).clamp_length_max(25.0);
    vel = turned(vel, dice.roll() * 0.05 * (1.2 - skills[skill::PASSING]));
    let meet = Meet {
        part: Part::RightHand,
        tick: timing(Act::Throw).0,
        at,
        vel,
        spin: Vec3::ZERO,
    };
    p.begin(Act::Throw, meet);
}

fn kick(p: &mut Player, make: Make, ball: &Ball, skills: &[f32; SKILLS], dice: &mut Dice) {
    let (to, shot) = match make {
        Make::Pass { to, .. } | Make::Drive { to, .. } | Make::Cross { to, .. } => (to, false),
        Make::Shoot { at, .. } | Make::Chip { at } => (at, true),
        _ => return,
    };
    let air = matches!(
        make,
        Make::Pass { lofted: true, .. } | Make::Drive { high: true, .. } | Make::Cross { .. }
    );
    let way = flat(to - ball.pos).normalize_or(along(p.yaw));
    let ahead = way.dot(along(p.yaw));
    let far = flat(to - ball.pos).length();
    // A short ball behind one goes with the heel, without a turn.
    let heel = !shot && !air && ahead < -0.65 && far < 16.0 && p.vel.length() < 6.5;
    let first = match make {
        Make::Shoot { .. } => timing(Act::Shoot).0,
        Make::Drive { .. } | Make::Chip { .. } => timing(Act::Loft).0,
        _ if air => timing(Act::Loft).0,
        _ => timing(Act::Pass).0,
    };
    // With a rival at one's heels the swing is short.
    let first = if p.pressed > 0.55 { first - 4 } else { first };
    let high = if shot { 1.1 } else { 0.8 };
    let reach = if heel { -way } else { way };
    let Some((tick, at)) = when(p, ball, reach, first, high, leap(skills)) else {
        return;
    };
    let grass = ball.grass;
    let way = flat(to - at).normalize_or(way);
    let far = flat(to - at).length().max(1.0);
    let head = at.y > 1.25;
    let act = match (head, shot) {
        (true, _) => Act::Head,
        (_, true) if at.y > 0.42 => Act::Volley,
        (_, true) => Act::Shoot,
        _ if air => Act::Loft,
        _ => Act::Pass,
    };
    // What makes it harder: a rival, a ball that comes fast, twisting the body, tired legs.
    let fast = ((ball.vel - p.vel).length() - 5.0).clamp(0.0, 15.0) / 15.0;
    let twist = if heel {
        0.5
    } else {
        (0.3 - ahead).clamp(0.0, 1.3) * 0.6
    };
    let hard = 1.0
        + 0.7 * p.pressed
        + 0.9 * fast
        + twist
        + 0.5 * (1.0 - p.breath)
        + if at.y > 0.42 { 0.6 } else { 0.0 };
    let mut variant = 0;
    let (vel, spin) = match make {
        Make::Shoot {
            at: goal,
            power,
            curl,
        } => {
            let (skilled, top) = if head {
                (skills[skill::HEADING], 0.55)
            } else {
                (skills[skill::FINISHING], 1.0)
            };
            let speed = (16.0 + (12.5 + 5.0 * skills[skill::POWER]) * power) * top;
            let spin = if head {
                Vec3::ZERO
            } else if curl.abs() > 0.1 {
                variant = kind::PLACED;
                // Tilted, so that it dips too.
                Vec3::Y * (curl * 52.0) + way.cross(Vec3::Y) * -8.0
            } else if power > 0.85 {
                // Struck clean: hardly any spin, and it flutters.
                Vec3::ZERO
            } else {
                way.cross(Vec3::Y) * 12.0
            };
            let wild = (1.15 - skilled) * (0.028 + 0.05 * power * power) * hard;
            let vel = strike(at, goal, speed, spin, grass);
            let vel =
                turned(vel, dice.roll() * wild) + Vec3::Y * (dice.roll() * wild * speed * 0.6);
            (vel, spin)
        }
        Make::Chip { at: goal } => {
            variant = kind::CHIP;
            let wild = (1.2 - skills[skill::FINISHING]) * 0.07 * hard;
            let spin = way.cross(Vec3::Y) * 30.0;
            let vel = lob(at, goal, 0.8, spin, grass);
            (
                turned(vel, dice.roll() * wild) * (1.0 + dice.roll() * wild),
                spin,
            )
        }
        _ => {
            let drive = matches!(make, Make::Drive { .. });
            let bend = if let Make::Cross { curl, .. } = make {
                curl
            } else {
                0.0
            };
            let skilled = if air {
                skills[skill::CROSSING]
            } else {
                skills[skill::PASSING]
            };
            let wild = (1.12 - skilled) * if drive { 0.085 } else { 0.06 } * hard;
            let long = 1.0 + dice.roll() * wild * 0.9;
            let off = dice.roll() * wild;
            if air || head && far > 9.0 {
                variant = if drive { kind::DRIVEN } else { kind::INSIDE };
                let angle = if drive {
                    0.3
                } else if far < 22.0 {
                    0.72
                } else {
                    0.55
                };
                let back = if head { 0.0 } else { 24.0 - 14.0 * bend.abs() };
                let spin = way.cross(Vec3::Y) * back + Vec3::Y * (bend * 45.0);
                // It comes down where a chest or a foot takes it.
                let vel = lob(at, to.with_y(0.5), angle, spin, grass);
                let most = if head { 16.0 } else { 32.0 };
                (turned(vel * long, off).clamp_length_max(most), spin)
            } else {
                variant = if heel {
                    kind::BACK
                } else if drive {
                    kind::DRIVEN
                } else {
                    kind::INSIDE
                };
                let last = if drive {
                    9.5
                } else {
                    (3.2 + 0.16 * far).min(6.5)
                };
                let speed = ground_speed_on(grass, far, last).min(if heel { 13.0 } else { 29.0 });
                let vel = turned(way, off) * (speed * long);
                // Out of the air it goes down to the mate's feet.
                let down = if at.y > 0.3 {
                    -at.y * speed / far.max(4.0)
                } else {
                    0.0
                };
                (vel + Vec3::Y * down, rolling(vel))
            }
        }
    };
    let part = if head {
        Part::Head
    } else {
        foot(p, at, skills)
    };
    if head {
        let ahead = flat(at - p.pos - p.vel * (f32::from(tick) * DT)).length();
        variant = if at.y < 1.45 && ahead > 0.8 {
            kind::DIVING
        } else if at.y > skills[skill::HEIGHT] {
            kind::LEAP
        } else {
            kind::STANDING
        };
    }
    p.begin(
        act,
        Meet {
            part,
            tick,
            at,
            vel,
            spin,
        },
    );
    p.variant = variant;
}

fn challenge(p: &mut Player, slides: bool, ball: &Ball, skills: &[f32; SKILLS]) {
    let act = if slides { Act::Slide } else { Act::Tackle };
    let first = timing(act).0;
    let reach = if slides { 1.35 } else { 0.8 };
    let mut b = ball.ahead(u32::from(first));
    // The leg goes where the ball will be; if it can't get there, it goes there all the same.
    let mut found = (first, b.pos);
    for n in first..first + 9 {
        let body = p.pos + p.vel * (f32::from(n) * DT);
        if flat(b.pos - body).length() < reach + 2.0 * f32::from(n) * DT && b.pos.y < 0.6 {
            found = (n, b.pos);
            break;
        }
        b.step();
    }
    let part = foot(p, found.1, skills);
    if slides {
        let way = flat(found.1 - p.pos).normalize_or(along(p.yaw));
        p.yaw = crate::maths::yaw_of(way);
        p.vel = way * (p.vel.dot(way).max(0.0) + 1.8).min(9.0);
    }
    p.begin(
        act,
        Meet {
            part,
            tick: found.0,
            at: found.1,
            ..Meet::default()
        },
    );
}

/// Tricks without a touch have no `meet`; the others send the ball `to` somewhere.
fn trick(p: &mut Player, which: Trick, to: Vec3, ball: &Ball, skills: &[f32; SKILLS]) {
    let near = flat(ball.pos - p.pos).length() < 1.3 && ball.pos.y < 0.5;
    if !near || p.fooled > 0 {
        return;
    }
    let (f, to) = (along(p.yaw), flat(to).normalize_or(along(p.yaw)));
    let side = if f.z * to.x - f.x * to.z >= 0.0 {
        1.0
    } else {
        -1.0
    };
    let left = Vec3::new(f.z, 0.0, -f.x);
    let pace = p.vel.dot(f).max(0.0);
    let vel = match which {
        Trick::StepOver | Trick::Feint => Vec3::ZERO,
        Trick::DragBack => f * -2.6,
        Trick::Roulette => f * (pace * 0.7 + 1.8),
        Trick::Roll => left * (side * 3.0) + p.vel * 0.7,
        Trick::Flick => f * (pace + 1.6) + Vec3::Y * 3.6,
        Trick::Heel => f * (pace + 3.4),
        Trick::Turn => to * 3.2,
    };
    if vel == Vec3::ZERO {
        p.begin(Act::Trick, Meet::default());
        p.variant = which as u8;
        return;
    }
    let mut b = *ball;
    for n in 0..12_u16 {
        let body = p.pos + p.vel * (f32::from(n) * DT);
        if n >= timing(Act::Trick).0 && flat(b.pos - body).length() < 0.8 && b.pos.y < 0.4 {
            let part = foot(p, b.pos, skills);
            let spin = if which == Trick::Flick {
                Vec3::ZERO
            } else {
                rolling(vel)
            };
            p.begin(
                Act::Trick,
                Meet {
                    part,
                    tick: n,
                    at: b.pos,
                    vel,
                    spin,
                },
            );
            p.variant = which as u8;
            return;
        }
        b.step();
    }
}
/// Whether a trick sends a rival the wrong way. Asked once, in the middle of it.
pub fn fools(
    p: &Player,
    mine: &[f32; SKILLS],
    q: &Player,
    theirs: &[f32; SKILLS],
    dice: &mut Dice,
) -> bool {
    let to = flat(q.pos - p.pos);
    let near = to.length() < 2.8 && to.dot(along(p.yaw)) > -0.2;
    // Who keeps the distance and stays low is not taken in so easily.
    let calm = if q.stance == Stance::Jockey && to.length() > 1.3 {
        0.3
    } else {
        0.0
    };
    let sure = 0.5 + 0.7 * (mine[skill::DRIBBLING] - theirs[skill::TACKLING]) - calm;
    near && (dice.roll() + 1.0) * 0.5 < sure
}

/// What a touch was, for possession, cues and the referee.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Touch {
    /// Dribbled or trapped.
    Carried,
    Kicked(f32),
    Caught,
    /// Tackled: it is theirs now.
    Won,
    /// Tackled: it rolls free.
    Poked,
    /// The leg or the head did not get it.
    Missed,
    /// It hit a body, with this speed.
    Blocked(f32),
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

/// The rival who has the ball.
#[derive(Clone, Copy, Debug)]
pub struct Foe {
    pub pos: Vec3,
    pub yaw: f32,
    pub shields: bool,
    pub dribbling: f32,
    pub strength: f32,
}

/// Plans the next touch of somebody who runs with the ball or gets it, so that the picture sees it coming.
/// `own`: has the ball. `sudden`: a rival has just kicked it, and nobody reacts so fast.
pub fn plan(
    p: &mut Player,
    want: &Want,
    ball: &Ball,
    skills: &[f32; SKILLS],
    foe: Option<&Foe>,
    own: bool,
    sudden: bool,
) {
    if p.rest > 0 || p.fooled > 0 || !matches!(p.act, Act::Move | Act::React) {
        return;
    }
    let to = flat(ball.pos - p.pos);
    let pace = (ball.vel - p.vel).length();
    let mut first = 2;
    if let Some(n) = p.meets_in() {
        // Another wish: the next step takes it there already.
        let rolls = flat(ball.vel).normalize_or_zero();
        let stops = want.go.length_squared() < 0.04;
        let same = if stops {
            ball.vel.length() < 1.0
        } else {
            want.go.normalize().dot(rolls) > 0.93
        };
        let hard = !own && (pace > 5.0 || p.meet.at.y > 0.4);
        if hard && n <= TRAP_AHEAD {
            p.begin(Act::Trap, Meet { tick: n, ..p.meet });
        }
        if !own || n <= 4 || same {
            return;
        }
        first = 3;
    } else {
        if to.length() > 1.0 + pace * f32::from(TOUCH_AHEAD) * DT {
            return;
        }
        if own
            && want.go.length_squared() < 0.04
            && ball.vel.length() < 0.5
            && to.length() < 0.8
            && ball.pos.y < 0.2
            && (want.stance != Stance::Shield || to.dot(p.rival) < 0.0)
        {
            return;
        }
        if sudden && to.length() > 1.2 {
            return;
        }
    }
    if let Some(foe) = foe {
        // Theirs until it is clearly nearer to me: a foot goes in with a tackle.
        let (mine, his) = (to.length(), flat(ball.pos - foe.pos).length());
        if mine > 0.75 || mine > his - 0.2 {
            return;
        }
    }
    let mut b = ball.ahead(first);
    let mut best = (f32::MAX, 0, b.pos, 0.0);
    let last = if p.meets_in().is_some() {
        5
    } else {
        TOUCH_AHEAD
    };
    for n in first as u16..=last {
        let time = f32::from(n) * DT;
        let far = flat(b.pos - p.pos - p.vel * time).length();
        let slack = if n > TRAP_AHEAD {
            0.55 + 1.3 * time
        } else {
            0.75 + 5.0 * time * time
        };
        // Early enough to see it coming counts more than the last centimetres.
        let good = far < best.0 || n >= WARNING && best.1 < WARNING && far < 0.8;
        if b.pos.y < 1.5 && far < slack && good {
            best = (far, n, b.pos, b.vel.y);
        }
        if best.1 >= WARNING.min(last) && (far < 0.5 || far > best.0 + 0.05) {
            break;
        }
        b.step();
    }
    let (_, n, at, _) = best;
    if n == 0 {
        return;
    }
    let part = if at.y > 1.0 {
        Part::Chest
    } else {
        foot(p, at, skills)
    };
    let soft = pace < 5.0 && at.y < 0.4;
    if own || soft || n > TRAP_AHEAD {
        p.meet = Meet {
            part,
            tick: p.since + n - 1,
            at,
            ..Meet::default()
        };
    } else {
        p.begin(
            Act::Trap,
            Meet {
                part,
                tick: n - 1,
                at,
                ..Meet::default()
            },
        );
    }
}

/// Lets the player meet the ball in this tick, if this is the moment.
pub fn meet(
    p: &mut Player,
    want: &Want,
    ball: &mut Ball,
    skills: &[f32; SKILLS],
    dice: &mut Dice,
    foe: Option<&Foe>,
) -> Option<Touch> {
    match p.act {
        Act::Hold => {
            ball.pos = p.pos + along(p.yaw) * 0.32 + Vec3::Y * 1.15;
            ball.vel = p.vel;
            ball.spin = Vec3::ZERO;
            return None;
        }
        Act::Throw | Act::ThrowIn if p.since <= p.meet.tick => {
            let up = if p.act == Act::ThrowIn { 2.1 } else { 1.3 };
            let hold = p.pos + along(p.yaw) * 0.2 + Vec3::Y * up;
            // The arm brings it to where it leaves the hand.
            let share = f32::from(p.since) / f32::from(p.meet.tick);
            ball.pos = hold.lerp(p.meet.at, share * share);
            ball.vel = Vec3::ZERO;
            return None;
        }
        Act::Dive | Act::Catch | Act::Punch if p.since <= 40 => {
            return crate::keeper::hands(p, ball, skills, dice);
        }
        Act::Dive | Act::Catch | Act::Punch => return None,
        _ => {}
    }
    if !p.meets() {
        return None;
    }
    let thrown = matches!(p.act, Act::Throw | Act::ThrowIn);
    let far = flat(ball.pos - p.pos).length();
    let reach = match p.act {
        Act::Slide => 1.75,
        Act::Tackle => 1.2,
        Act::Head => 1.4,
        _ => REACH,
    };
    if !thrown && ((ball.pos - p.meet.at).length() > TRUE || far > reach) {
        if matches!(p.act, Act::Move | Act::Trap) {
            p.meet = Meet::default();
            return None;
        }
        return Some(Touch::Missed);
    }
    match p.act {
        Act::Pass
        | Act::Shoot
        | Act::Loft
        | Act::Volley
        | Act::Head
        | Act::Throw
        | Act::ThrowIn => {
            ball.pos = if thrown { p.meet.at } else { ball.pos };
            (ball.vel, ball.spin) = (p.meet.vel, p.meet.spin);
            p.rest = 14;
            Some(Touch::Kicked(ball.vel.length()))
        }
        Act::Trick => {
            (ball.vel, ball.spin) = (p.meet.vel, p.meet.spin);
            p.rest = 6;
            Some(Touch::Carried)
        }
        Act::Tackle | Act::Slide => Some(tackle(p, ball, skills, dice, foe)),
        _ => {
            carry(p, want, ball, skills, dice);
            Some(Touch::Carried)
        }
    }
}

fn tackle(
    p: &mut Player,
    ball: &mut Ball,
    skills: &[f32; SKILLS],
    dice: &mut Dice,
    foe: Option<&Foe>,
) -> Touch {
    let slides = p.act == Act::Slide;
    let f = along(p.yaw);
    let held = foe.filter(|q| flat(q.pos - ball.pos).length() < 1.6);
    let sure = held.map_or(1.5, |q| {
        let to = flat(p.pos - q.pos).normalize_or_zero();
        let front = to.dot(along(q.yaw));
        let loose = (flat(q.pos - ball.pos).length() - 0.5).clamp(0.0, 0.8);
        0.5 + 0.55 * (skills[skill::TACKLING] - q.dribbling) + 0.16 * front + 0.45 * loose
            - if q.shields && front < 0.3 { 0.3 } else { 0.0 }
    });
    let luck = (dice.roll() + 1.0) * 0.5;
    if luck > sure {
        p.fooled = 12;
        return Touch::Missed;
    }
    let clean = !slides && luck < sure * 0.55;
    let vel = if clean {
        f * 1.6 + p.vel * 0.6
    } else {
        turned(f, dice.roll() * 0.7) * if slides { 8.0 } else { 5.0 }
    };
    (ball.vel, ball.spin) = (vel, rolling(vel));
    p.rest = 5;
    if clean { Touch::Won } else { Touch::Poked }
}

/// One touch of a dribble, or the first one of a ball that came: so hard that the next step meets it.
fn carry(p: &mut Player, want: &Want, ball: &mut Ball, skills: &[f32; SKILLS], dice: &mut Dice) {
    let against = (ball.vel - p.vel).length();
    let first = p.act == Act::Trap;
    let share = want.go.length().min(1.0);
    let goes = share > 0.2;
    let way = if goes {
        want.go / want.go.length()
    } else if want.stance == Stance::Shield {
        (-p.rival).normalize_or(along(p.yaw))
    } else {
        along(p.yaw)
    };
    p.rest = 5;
    if ball.pos.y > 0.55 {
        // From the chest or the thigh it drops ahead, and has to come down first.
        p.rest = 18;
        let slip = (1.15 - skills[skill::CONTROL]) * against * 0.06;
        ball.vel = p.vel * 0.8 + way * 1.1 + turned(way, dice.roll() * 3.0) * slip;
        ball.spin = Vec3::ZERO;
        return;
    }
    let (top, run) = p.top_speed(skills);
    let goal = if goes {
        let full = if want.sprint { top } else { run };
        full * 0.92 * share
    } else {
        0.0
    };
    let now = p.vel.dot(way);
    let turning = now < 0.6 * p.vel.length() - 0.3;
    let mut time = if !goes || turning || first {
        0.34
    } else if want.sprint && now > 5.0 {
        1.05 - 0.35 * skills[skill::DRIBBLING]
    } else {
        0.38
    };
    // The body runs on for a while before it follows a turn: the next touch waits until the ball can go the new way.
    let change = way * goal - p.vel;
    let hard = if change.dot(p.vel) > 0.0 { 5.0 } else { 11.0 };
    let vel = p.vel;
    let travel = move |time: f32| {
        let steps = (change.length() / hard).min(time);
        vel * time + change.normalize_or_zero() * (hard * steps * (time - 0.5 * steps))
    };
    let mut lead = flat(p.pos + travel(time)) + way * 0.45;
    while turning && time < 0.85 && (lead - ball.pos).dot(way) < 0.7 * time {
        time += 0.08;
        lead = flat(p.pos + travel(time)) + way * 0.45;
    }
    let d = flat(lead - ball.pos);
    let far = d.length();
    if far < 0.12 && !goes {
        (ball.vel, ball.spin) = (Vec3::ZERO, Vec3::ZERO);
        p.meet = if first { p.meet } else { Meet::default() };
        return;
    }
    // Better players keep it closer, all the more under pressure or from a hard ball.
    let slip = (1.15 - skills[skill::CONTROL])
        * (0.03 + 0.05 * p.pressed + if first { 0.012 * against } else { 0.0 });
    let mean = far / time;
    let slows = ball.grass.roll() + 0.024 * mean * mean;
    let speed = (mean + 0.5 * slows * time) * (1.0 + dice.roll() * slip);
    let vel = turned(d / far.max(1e-3), dice.roll() * slip * 1.5) * speed;
    ball.pos.y = RADIUS;
    (ball.vel, ball.spin) = (vel, rolling(vel));
    if first {
        // The next touch is planned at once, so that it does not come out of nothing.
        p.begin(Act::Move, Meet::default());
    }
    let n = (time / DT) as u16;
    let at = ball.ahead(u32::from(n)).pos;
    let mut there = *p;
    there.pos += travel(time);
    p.meet = Meet {
        part: foot(&there, at, skills),
        tick: p.since + n - 1,
        at,
        ..Meet::default()
    };
}

/// A ball that hits somebody who does not play it. The speed, if it did.
pub fn block(p: &Player, height: f32, ball: &mut Ball, dice: &mut Dice) -> Option<f32> {
    let plays =
        p.meets_in().is_some() || matches!(p.act, Act::Dive | Act::Catch | Act::Punch | Act::Hold);
    if plays || p.rest > 0 || ball.pos.y > height {
        return None;
    }
    // Lying down one is long and low.
    let lies = matches!(p.act, Act::Slide | Act::Fall);
    if lies && ball.pos.y > 0.5 {
        return None;
    }
    let wide = RADIUS
        + if lies {
            0.45
        } else if ball.pos.y < 0.8 {
            0.15
        } else {
            0.22
        };
    let fly = ball.vel - p.vel;
    let to = flat(p.pos - ball.pos);
    let speed = flat(fly).length();
    if speed < 7.0 || to.dot(fly) <= 0.0 {
        return None;
    }
    let way = flat(fly) / speed;
    let along = to.dot(way);
    let miss = to - way * along;
    if along > speed * DT + 0.1 || miss.length() > wide {
        return None;
    }
    let n = (way * -0.8 - miss / wide * 0.9).normalize_or_zero();
    ball.vel = (fly - n * (1.35 * fly.dot(n))) * 0.55 + p.vel + Vec3::Y * (1.5 + dice.roll() * 1.5);
    ball.spin *= 0.3;
    Some(speed)
}
