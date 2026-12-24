//! Keepers: where they stand, when they come out, what they save, whom they give it to. Owner: `brains`.

use crate::World;
use crate::ball::{Ball, RADIUS};
use crate::body::{Act, Make, Meet, Part, Player, Want};
use crate::maths::{sqrt, yaw_of};
use crate::pitch::{GOAL_HALF, GOAL_HEIGHT, HALF_LENGTH, SMALL_DEPTH, SMALL_HALF, SPOT, in_box};
use crate::team::{SKILLS, Setup, plan, skill};
use crate::touch::{Dice, Touch};
use netplay::DT;
use netplay::glam::Vec3;

/// How near the ball has to pass: by the hands, and by the line of the body.
const HANDS: f32 = 0.35;
const BODY: f32 = 0.45;
/// A dive begins at most so many ticks before the ball arrives.
const DIVE_TICKS: u32 = 34;
/// How far sideways one gets without leaving the ground, and how long the push for more takes, seconds.
const SIDE: f32 = 1.0;
const PUSH: f32 = 0.08;
/// Higher than this a ball is hardly reached.
const OVER: f32 = 2.4;
/// What the grass takes from the speed of a dive, m/s^2: `Player::step` brakes it.
const BRAKE: f32 = 3.3;

/// What a keeper has in mind.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Watch {
    /// A ball is on its way to the goal, last touched by `by`.
    shot: bool,
    by: u8,
    /// Ticks since it left the foot, and after how many the keeper reads it.
    seen: u16,
    wait: u16,
    /// How wrong the first reading is, -1..1 across and up.
    off: [f32; 2],
    /// Ticks to hold the ball before giving it away.
    hold: u16,
    /// Has chosen a side for this penalty.
    guessed: bool,
}

fn skills_of<'a>(world: &World, setup: &'a Setup, me: usize) -> &'a [f32; SKILLS] {
    &setup.teams[me / 11].squad[usize::from(world.players[me].shirt)]
}

fn flat(v: Vec3) -> Vec3 {
    v.with_y(0.0)
}

/// On the line that halves the angle of the goal as the ball sees it, further out the further the ball is.
fn place(ball: Vec3, side: f32, positioning: f32) -> Vec3 {
    let line = -HALF_LENGTH * side;
    // Behind the line there is no angle to halve.
    let ball = flat(ball).with_x((ball.x - line) * side);
    let ball = ball.with_x(line + ball.x.max(0.5) * side);
    let near = flat(ball - Vec3::new(line, 0.0, -GOAL_HALF)).length();
    let far = flat(ball - Vec3::new(line, 0.0, GOAL_HALF)).length();
    let middle = Vec3::new(line, 0.0, GOAL_HALF * (2.0 * near / (near + far) - 1.0));
    let to = ball - middle;
    let range = to.length();
    let edge = 3.6 + 2.0 * positioning;
    let out = if range < 18.0 {
        1.0 + (edge - 1.0) * ((range - 7.0) / 11.0).max(0.0)
    } else {
        edge + (14.0 - edge) * ((range - 40.0) / 30.0).clamp(0.0, 1.0)
    };
    middle + to.normalize_or_zero() * out.min(range * 0.6)
}

/// The ball at the moment it gets to the plane `x`, coming towards the end `-side`, and the ticks until then.
fn arrives(world: &World, x: f32, side: f32) -> Option<(u32, Vec3)> {
    (1..=110_u32)
        .map(|tick| (tick, world.flight.at(tick as usize).0))
        .find(|(_, at)| (at.x - x) * side <= 0.0)
}

/// On its way into the goal, or close to it.
fn threatens(world: &World, side: f32) -> bool {
    let line = -HALF_LENGTH * side;
    let ball = &world.ball;
    -ball.vel.x * side > 8.0
        && (ball.pos.x - line) * side > 0.0
        && arrives(world, line, side)
            .is_some_and(|(_, at)| at.z.abs() < GOAL_HALF + 0.8 && at.y < GOAL_HEIGHT + 0.6)
}

/// Seconds that somebody of the other team needs to get to a place.
fn rival_time(world: &World, team: usize, at: Vec3) -> f32 {
    let q = world.nearest(1 - team, at);
    flat(world.players[q].pos - at).length() / 7.5
}

/// A high ball into the goal area that the keeper gets to first: where to meet it, and in how many ticks.
fn cross(
    world: &World,
    me: usize,
    side: f32,
    positioning: f32,
    jumping: f32,
) -> Option<(u32, Vec3)> {
    let ball = &world.ball;
    if world.owner.is_some() || (ball.pos.y < 1.0 && ball.vel.y < 2.0) || threatens(world, side) {
        return None;
    }
    let p = &world.players[me];
    let top = 2.55 + 0.35 * jumping;
    for tick in 1..=100_u32 {
        let (at, vel) = world.flight.at(tick as usize);
        let deep = at.x * side + HALF_LENGTH;
        if vel.y < 0.0
            && at.y < top
            && at.y > 2.0
            && (0.0..SMALL_DEPTH + 2.5).contains(&deep)
            && at.z.abs() < SMALL_HALF
        {
            let mine = (flat(at - p.pos).length() - 0.5).max(0.0) / 5.5;
            // With the hands one is before every head: being there when the ball is does it.
            return (mine < tick as f32 * DT + 0.25 * positioning).then_some((tick, at));
        }
    }
    None
}

/// A loose ball in the own end that the keeper reaches clearly before everybody else.
fn sweep(world: &World, me: usize, side: f32) -> Option<Vec3> {
    let team = me / 11;
    let ball = &world.ball;
    let p = &world.players[me];
    let ours = |i: u8| usize::from(i) / 11 == team;
    let dribbled = world.owner.is_some_and(|q| {
        ours(q) || flat(world.players[usize::from(q)].pos - ball.pos).length() < 1.2
    });
    let coming = -ball.vel.x * side > 2.0;
    if dribbled || (ours(world.last) && !coming) || ball.pos.x * side > -12.0 {
        return None;
    }
    for tick in (5..=150_u32).step_by(5) {
        let at = world.flight.at(tick as usize).0;
        let mine = flat(at - p.pos).length() / 6.5 + 0.15;
        if at.y > 1.5 || mine > tick as f32 * DT {
            continue;
        }
        let deep = at.x * side + HALF_LENGTH;
        let margin = if in_box(at.x, at.z, -side) { 0.1 } else { 0.5 };
        let mate = world.nearest(team, at);
        let first = mine + margin < rival_time(world, team, at)
            && mine < flat(world.players[mate].pos - at).length() / 7.0 + 0.2;
        return (first && (0.0..35.0).contains(&deep) && at.z.abs() < 25.0).then_some(at);
    }
    None
}

/// Whom to give the ball to from the hands, or to clear it to.
fn give(world: &World, setup: &Setup, me: usize) -> Vec3 {
    let team = me / 11;
    let side = world.attacks(team);
    let from = world.players[me].pos;
    let free = |at: Vec3| flat(world.players[world.nearest(1 - team, at)].pos - at).length();
    // Nobody of theirs near the way there; a high ball only has to get past the first metres.
    let open = |to: Vec3, watch: f32| {
        let way = flat(to - from);
        let long = way.length().max(0.1);
        world.mates(world.keeper(1 - team)).all(|(_, q)| {
            let d = flat(q.pos - from);
            let along = d.dot(way) / long;
            along <= 0.0 || along > watch.min(long) || (d - way * (along / long)).length() > 2.0
        })
    };
    let mates = || world.mates(me).filter(|(i, _)| *i != me);
    let behind = world.score[team] < world.score[1 - team];
    let direct = setup.teams[team].plan[plan::DIRECT];
    let rivals_up = world
        .mates(world.keeper(1 - team))
        .filter(|(_, q)| q.pos.x * side < 0.0)
        .count();
    let short = mates()
        .map(|(_, m)| m.pos + m.vel * 0.6)
        .filter(|at| {
            let far = flat(*at - from).length();
            (6.0..32.0).contains(&far) && free(*at) > 5.0 && open(*at, 40.0)
        })
        .max_by(|a, b| free(*a).min(12.0).total_cmp(&free(*b).min(12.0)));
    let worth = |at: Vec3| at.x * side + free(at).min(10.0) * 2.0;
    let long = mates()
        .map(|(_, m)| m.pos + m.vel)
        .filter(|at| flat(*at - from).length() < 62.0 && open(*at, 8.0))
        .max_by(|a, b| worth(*a).total_cmp(&worth(*b)));
    // With many of theirs up the pitch the quick long one is a counter.
    let go_long = rivals_up >= 6 || behind || direct > 0.65;
    let chosen = if go_long {
        long.or(short)
    } else {
        short.or(long)
    };
    chosen.unwrap_or(Vec3::new(
        10.0 * side,
        0.0,
        if from.z < 0.0 { -28.0 } else { 28.0 },
    ))
}

pub fn want(
    world: &World,
    setup: &Setup,
    me: usize,
    side: f32,
    walk: impl Fn(Vec3, bool) -> Want,
) -> Want {
    let p = &world.players[me];
    let team = me / 11;
    let watch = &world.keepers[team];
    let skills = skills_of(world, setup, me);
    let ball = &world.ball;
    let ahead = Vec3::X * side;
    if p.act == Act::Hold {
        let make = Make::Pass {
            to: give(world, setup, me),
            lofted: true,
        };
        return Want {
            face: ahead,
            make: if p.since > watch.hold.max(60) {
                make
            } else {
                Make::Nothing
            },
            ..Want::default()
        };
    }
    let line = -HALF_LENGTH * side;
    let stand = Want {
        face: flat(ball.pos - p.pos),
        ..Want::default()
    };
    if watch.shot {
        // Small steps towards where it seems to go; set until it is read.
        if watch.seen < watch.wait {
            return stand;
        }
        let at = arrives(world, p.pos.x, side);
        return at.map_or(stand, |(_, at)| {
            let mut to = p.pos.with_z(at.z.clamp(-GOAL_HALF, GOAL_HALF));
            // It goes over him here: back to where it comes down.
            if at.y > OVER {
                to.x = line + 0.4 * side;
            }
            walk(to, at.y > OVER)
        });
    }
    let rival = |q: usize| q / 11 != team;
    // Somebody swings a leg: stand still.
    let swung = world.players.iter().enumerate().any(|(q, o)| {
        rival(q)
            && matches!(o.act, Act::Shoot | Act::Volley | Act::Head)
            && o.since < o.meet.tick
            && flat(o.meet.at - Vec3::X * line).length() < 30.0
    });
    if swung {
        return stand;
    }
    let near = flat(ball.pos - p.pos).length();
    let called = world.pads.iter().any(|pad| {
        pad.on && usize::from(pad.team) == team && pad.input.pressed(crate::pad::button::KEEPER)
    });
    // Not easing in as to a place in the formation: there first.
    let run = |to: Vec3| Want {
        // As fast as one can still stop from.
        go: flat(to - p.pos).normalize_or_zero()
            * (sqrt(14.0 * flat(to - p.pos).length()) / 9.0).min(1.0),
        sprint: flat(to - p.pos).length() > 1.5,
        face: flat(ball.pos - p.pos),
        ..Want::default()
    };
    let clear = |mut want: Want| {
        let outside = !in_box(ball.pos.x, ball.pos.z, -side) || !world.hands_allowed(me);
        if outside && near < 1.4 {
            want.make = Make::Pass {
                to: give(world, setup, me),
                lofted: true,
            };
        }
        want
    };
    if let Some((_, at)) = cross(
        world,
        me,
        side,
        skills[skill::POSITIONING],
        skills[skill::JUMPING],
    ) {
        return run(at);
    }
    if let Some(at) = sweep(world, me, side) {
        return clear(run(at));
    }
    let carrier = world.owner.map(usize::from).filter(|&q| rival(q));
    if let Some(q) = carrier {
        let him = world.players[q].pos;
        let goal = Vec3::new(line, 0.0, 0.0);
        let range = flat(ball.pos - goal).length();
        // One on one: nobody of ours between him and the goal.
        let alone = world.mates(me).all(|(i, m)| {
            i == me || (m.pos.x - him.x) * side > 0.5 || flat(m.pos - him).length() > 4.0
        });
        if alone && range < 24.0 {
            let to = flat(goal - ball.pos).normalize_or_zero();
            let at = flat(ball.pos) + to * 2.2;
            // Close enough: big and still.
            if flat(at - p.pos).length() < 0.6 {
                return stand;
            }
            return run(at);
        }
    }
    if called || (carrier.is_none() && near < 6.0 && ball.vel.length() < 8.0) {
        return clear(run(ball.pos));
    }
    let spot = place(ball.pos, side, skills[skill::POSITIONING]);
    let far = flat(spot - p.pos).length();
    let mut want = walk(spot, far > 6.0);
    want.face = flat(ball.pos - p.pos);
    want
}

/// A penalty: a side is chosen just before the kick, or none. `side` looks away from the goal they stand in. True while it is about to be struck.
pub fn penalty(world: &mut World, setup: &Setup, me: usize, side: f32) -> bool {
    let team = me / 11;
    let skills = *skills_of(world, setup, me);
    if let Some(kicker) = penalty_kicker(world, me, side) {
        if !world.keepers[team].guessed && world.players[me].act == Act::Move {
            dive_at_penalty(world, me, kicker, &skills);
            world.keepers[team].guessed = true;
        }
        return true;
    }
    if world.ball.vel.length() > 1.0 {
        world.keepers[team].guessed = false;
    }
    false
}

/// Straight at the body: it is in the way, read or not.
pub fn in_the_way(world: &mut World, me: usize, side: f32) {
    let ball = world.ball;
    let p = world.players[me];
    if p.act != Act::Move || -ball.vel.x * side < 5.0 {
        return;
    }
    if let Some((ticks, then)) = arrives(world, p.pos.x, side)
        && ticks <= 4
        && (then.z - p.pos.z).abs() < BODY
        && then.y < 1.8
    {
        upright(&mut world.players[me], Act::Catch, then, ticks);
    }
}

/// The kicker of a penalty that is about to be struck.
fn penalty_kicker(world: &World, me: usize, side: f32) -> Option<usize> {
    let spot = Vec3::new((SPOT - HALF_LENGTH) * side, RADIUS, 0.0);
    if flat(world.ball.pos - spot).length() > 0.2 || world.ball.vel.length() > 0.5 {
        return None;
    }
    (0..22).find(|&q| {
        let o = &world.players[q];
        q / 11 != me / 11
            && o.act == Act::Shoot
            && o.since < o.meet.tick
            && o.since + 5 >= o.meet.tick
    })
}

/// Chooses a side and throws the body there, or stays.
fn dive_at_penalty(world: &mut World, me: usize, kicker: usize, skills: &[f32; SKILLS]) {
    let team = me / 11;
    let truth = world.players[kicker].meet.vel.z;
    let right = [0.45, 0.52, 0.6][world.level_of(me / 11)];
    let led = world
        .pads
        .iter()
        .find(|pad| pad.on && usize::from(pad.team) == team && pad.input.y.unsigned_abs() > 40);
    let way = if let Some(pad) = led {
        -f32::from(pad.input.y.signum())
    } else if world.dice.roll() > 0.84 {
        0.0
    } else if (world.dice.roll() + 1.0) * 0.5 < right {
        truth.signum()
    } else {
        -truth.signum()
    };
    let height = world.dice.roll() * 0.5 + 0.8;
    let p = &mut world.players[me];
    if way != 0.0 {
        let at = p.pos + Vec3::new(0.0, height, way * 2.6);
        dive(p, at, 24, skills);
    }
}

/// Across from where the body stands to `at`, to be there in `ticks`: as far as legs and arms allow.
fn dive(p: &mut Player, at: Vec3, ticks: u32, skills: &[f32; SKILLS]) {
    let time = ticks.max(1) as f32 * DT;
    let need = at.z - p.pos.z;
    let way = need.signum();
    let fastest = 3.5 + 1.1 * skills[skill::KEEPING];
    // The legs have to push off first, and getting down to a low ball takes its own time.
    let down = if at.y < 0.6 { 0.85 } else { 1.0 };
    let far = fastest * (time - PUSH).max(0.0) * down;
    let gets = SIDE + (need.abs() - SIDE).clamp(0.0, far);
    let arm = 0.5 * skills[skill::HEIGHT];
    let speed = ((gets - arm).max(0.0) / time + 0.5 * BRAKE * time).min(fastest);
    let top = skills[skill::HEIGHT] + 0.55 + 0.35 * skills[skill::JUMPING];
    let at = Vec3::new(at.x, at.y.min(top), p.pos.z + way * need.abs().min(gets));
    p.begin(
        Act::Dive,
        Meet {
            part: Part::BothHands,
            tick: ticks as u16,
            at,
            ..Meet::default()
        },
    );
    // To the keeper's own left or right: they look up the pitch.
    let side = if p.pos.x < 0.0 { 1.0 } else { -1.0 };
    p.variant = u8::from(way * side > 0.0);
    p.vel = Vec3::new((at.x - p.pos.x).clamp(-1.0, 1.0), 0.0, way * speed);
}

/// Stands and takes it, or boxes it away.
fn upright(p: &mut Player, act: Act, at: Vec3, ticks: u32) {
    let part = Part::BothHands;
    let tick = ticks as u16;
    p.begin(
        act,
        Meet {
            part,
            tick,
            at,
            ..Meet::default()
        },
    );
}

/// Ticks from the kick until the keeper knows where it goes.
fn reaction(world: &mut World, me: usize, skills: &[f32; SKILLS]) -> u16 {
    let p = &world.players[me];
    let way = flat(world.ball.pos - p.pos);
    let long = way.length().max(0.1);
    let between = world
        .players
        .iter()
        .enumerate()
        .filter(|(i, q)| {
            let d = flat(q.pos - p.pos);
            let along = d.dot(way) / long;
            *i != me && !q.gone && along > 0.5 && along < long - 1.0 && {
                (d - way * (along / long)).length() < 0.6
            }
        })
        .count()
        .min(3);
    let level = [0.02, 0.0, -0.012][world.level_of(me / 11)];
    // Caught on the move, one has to stop first.
    let moving = p.vel.length() * 0.02;
    let time = crate::brain::sight::k(46) - 0.14 * skills[skill::KEEPING] + 0.02 * world.dice.roll();
    let time = time.clamp(0.16, 0.30) + level + moving + 0.04 * between as f32;
    (time / DT) as u16
}

/// Keepers react by themselves, whoever leads the team.
pub fn save(world: &mut World, setup: &Setup, me: usize) {
    let team = me / 11;
    let side = world.attacks(team);
    let skills = *skills_of(world, setup, me);
    let p = world.players[me];
    let mut watch = world.keepers[team];
    if p.act == Act::Hold && p.since == 0 {
        watch.hold = (120.0 + world.dice.roll() * 60.0) as u16;
    }
    world.keepers[team] = watch;
    let struck = penalty(world, setup, me, side);
    let mut watch = world.keepers[team];
    if !threatens(world, side) {
        watch.shot = false;
    } else if !watch.shot || watch.by != world.last {
        watch.shot = true;
        watch.by = world.last;
        watch.seen = 0;
        watch.wait = reaction(world, me, &skills);
        watch.off = [world.dice.roll(), world.dice.roll()];
    } else {
        watch.seen = watch.seen.saturating_add(1);
    }
    world.keepers[team] = watch;
    if p.act != Act::Move || struck || !world.hands_allowed(me) {
        return;
    }
    if watch.shot {
        stop(world, me, side, &watch, &skills);
    } else {
        claim(world, me, side, &skills);
    }
}

/// A ball on its way to the goal.
fn stop(world: &mut World, me: usize, side: f32, watch: &Watch, skills: &[f32; SKILLS]) {
    let x = world.players[me].pos.x;
    let arrives = arrives(world, x, side);
    let p = &mut world.players[me];
    // The feet do not stop it: only what `hands` measures.
    p.rest = p.rest.max(2);
    let Some((ticks, then)) = arrives else {
        return;
    };
    let across = then.z - p.pos.z;
    // Straight at the body: it is in the way, read or not.
    if ticks <= 4 && across.abs() < BODY && then.y < 1.8 {
        upright(p, Act::Catch, then, ticks);
        return;
    }
    if watch.seen < watch.wait || ticks > DIVE_TICKS {
        return;
    }
    // Still a guess, better the nearer it is.
    let blur = (ticks as f32 * DT).min(0.6) * (1.3 - skills[skill::KEEPING]);
    let seen = then + Vec3::new(0.0, watch.off[1] * 0.5 * blur, watch.off[0] * blur);
    let seen = seen.with_y(seen.y.max(RADIUS));
    // Over his head here; `want` takes him back.
    if seen.y > OVER + 0.3 && (p.pos.x + HALF_LENGTH * side).abs() > 1.2 {
        return;
    }
    if (seen.z - p.pos.z).abs() < 0.65 && seen.y < 2.4 {
        if ticks <= 14 {
            upright(p, Act::Catch, seen, ticks);
        }
    } else {
        dive(p, seen, ticks, skills);
    }
}

/// Everything else that hands can take: crosses, loose balls, the ball at a forward's feet.
fn claim(world: &mut World, me: usize, side: f32, skills: &[f32; SKILLS]) {
    let team = me / 11;
    let ball = world.ball;
    let p = world.players[me];
    let owner = world.owner.map(usize::from);
    if owner.is_some_and(|q| q / 11 == team) {
        return;
    }
    let to = flat(ball.pos - p.pos);
    // Not after the own throw.
    let leaving = ball.vel.dot(to) > 0.0 && ball.vel.length() > 3.0;
    if usize::from(world.last) == me && leaving {
        return;
    }
    if let Some((ticks, at)) = cross(
        world,
        me,
        side,
        skills[skill::POSITIONING],
        skills[skill::JUMPING],
    ) {
        if ticks <= 12 && flat(at - p.pos).length() < 1.3 {
            let close = |q: &&Player| !q.gone && flat(q.pos - at).length() < 2.5;
            let crowd = world.players.iter().filter(close).count() >= 3;
            let act = if crowd { Act::Punch } else { Act::Catch };
            upright(&mut world.players[me], act, at, ticks);
        }
        return;
    }
    if !in_box(p.pos.x, p.pos.z, -side) || !in_box(ball.pos.x, ball.pos.z, -side) {
        return;
    }
    let far = to.length();
    let loose = owner.is_none_or(|q| flat(world.players[q].pos - ball.pos).length() > 0.75);
    if far < 1.0 && ball.pos.y < 2.0 && ball.vel.length() < 14.0 && (loose || far < 0.7) {
        let at = ball.ahead(4).pos;
        upright(&mut world.players[me], Act::Catch, at, 4);
    } else if far < 2.8 && ball.pos.y < 0.8 && loose && rival_time(world, team, ball.pos) < 0.5 {
        // At his feet.
        let at = ball.ahead(10).pos;
        dive(&mut world.players[me], at, 10, skills);
    }
}

/// Nearest distance of two pieces of line, and the place on the first.
fn apart(a: Vec3, b: Vec3, c: Vec3, d: Vec3) -> (f32, Vec3) {
    let (u, v, w) = (b - a, d - c, a - c);
    let (uu, uv, vv) = (u.dot(u), u.dot(v), v.dot(v));
    let (uw, vw) = (u.dot(w), v.dot(w));
    let below = uu * vv - uv * uv;
    let mut s = if below > 1e-9 {
        ((uv * vw - vv * uw) / below).clamp(0.0, 1.0)
    } else {
        0.0
    };
    let t = if vv > 1e-9 {
        ((uv * s + vw) / vv).clamp(0.0, 1.0)
    } else {
        0.0
    };
    if uu > 1e-9 {
        s = ((uv * t - uw) / uu).clamp(0.0, 1.0);
    }
    let on = a + u * s;
    ((on - c - v * t).length(), on)
}

/// Whether the hands of a keeper who dives or catches get the ball in this tick.
pub fn hands(
    p: &mut Player,
    ball: &mut Ball,
    skills: &[f32; SKILLS],
    dice: &mut Dice,
) -> Option<Touch> {
    if p.rest > 2 {
        return None;
    }
    // Where the hands are now on their way to `meet.at`, and after it sinking.
    let arm = 0.5 * skills[skill::HEIGHT];
    let part = (f32::from(p.since) / f32::from(p.meet.tick.max(1))).min(1.0);
    let wide = if p.act == Act::Dive { arm } else { BODY };
    // An arm is not thrown out in no time.
    let wide = wide.min(0.2 + f32::from(p.since) * DT * 5.0);
    let off = p.meet.at - p.pos;
    let mut up = 1.1 + (p.meet.at.y - 1.1) * part;
    if p.act == Act::Dive {
        up = (up - f32::from(p.since.saturating_sub(p.meet.tick)) * 0.03).max(0.2);
    }
    let hand = p.pos
        + Vec3::new(
            off.x.clamp(-0.6, 0.6) * part,
            up,
            (off.z * part).clamp(-wide, wide),
        );
    let low = p.pos + Vec3::Y * 0.3;
    let top = if p.act == Act::Dive {
        low + (hand - low).clamp_length_max(1.25)
    } else {
        p.pos + Vec3::Y * 1.65
    };
    let next = ball.pos + ball.vel * DT;
    let (to_hand, by_hand) = apart(ball.pos, next, hand, hand);
    let (to_body, by_body) = apart(ball.pos, next, low, top);
    let held_by_hands = to_hand <= HANDS;
    if !held_by_hands && to_body > BODY {
        return None;
    }
    // Which goal is behind the keeper.
    let end = if p.pos.x < 0.0 { -1.0 } else { 1.0 };
    let line = HALF_LENGTH * end;
    let mut at = if held_by_hands { by_hand } else { by_body };
    at.x = if (at.x - line) * end > -0.05 {
        line - 0.05 * end
    } else {
        at.x
    };
    let hard = ball.vel.length();
    let stretch = if p.act == Act::Dive {
        (flat(p.vel).length() / 8.0 + (hand.z - p.pos.z).abs() / arm * 0.5).min(1.0)
    } else {
        0.0
    };
    let holds = 17.0 + 9.0 * skills[skill::KEEPING];
    // Straight into the chest counts as hands.
    let chest = !held_by_hands && stretch < 0.25 && at.y > 0.5 && (at.z - p.pos.z).abs() < 0.35;
    let firm = hard < 7.0
        || ((held_by_hands || chest) && hard + 9.0 * stretch + 1.5 * dice.roll() < holds);
    if firm && p.act != Act::Punch {
        // Variant 1: lying there with it.
        let lies = p.act == Act::Dive;
        p.begin(Act::Hold, Meet::default());
        p.variant = u8::from(lies);
        p.yaw = yaw_of(Vec3::X * -end);
        p.vel = Vec3::ZERO;
        if (p.pos.x - line) * end > -0.6 {
            p.pos.x = line - 0.6 * end;
        }
        ball.pos = p.pos + Vec3::new(-0.32 * end, 1.15, 0.0);
        ball.vel = Vec3::ZERO;
        ball.spin = Vec3::ZERO;
        return Some(Touch::Caught);
    }
    // Away from the goal's middle.
    let away = if at.z.abs() > 0.5 {
        at.z.signum()
    } else if at.z >= p.pos.z {
        1.0
    } else {
        -1.0
    };
    let out = -end;
    let deep = (line - at.x) * end;
    ball.pos = at;
    ball.spin = Vec3::ZERO;
    ball.vel = if p.act == Act::Punch {
        Vec3::new(out * 9.0, 6.0, away * (7.0 + 2.0 * dice.roll()))
    } else if at.y > 1.75 && deep < 4.0 {
        // Tipped over the bar.
        let time = (deep / 4.0).max(0.15);
        let rise = (GOAL_HEIGHT + 0.6 - at.y + 4.9 * time * time) / time;
        Vec3::new(-out * 4.0, rise.clamp(3.0, 11.0), away * 2.0)
    } else if stretch > 0.3 && deep < 3.0 && at.z.abs() > 1.6 {
        // Round the post.
        let wide = 9.0 + 0.15 * hard;
        let time = (GOAL_HALF + 0.5 - at.z.abs()).max(0.0) / wide + 0.08;
        Vec3::new(-out * (deep / time).min(6.0), 1.5, away * wide)
    } else if stretch > 0.3 || hard > 20.0 {
        Vec3::new(
            out * (2.5 + dice.roll()),
            2.0 + dice.roll(),
            away * (5.0 + 0.2 * hard),
        )
    } else {
        // Fumbled.
        Vec3::new(out * (2.5 + dice.roll()), 1.5, dice.roll() * 2.5)
    };
    p.rest = 30;
    Some(Touch::Kicked(hard))
}

/// Shots at a keeper who is alone, for the tests and `examples/keeping.rs`.
pub mod range {
    use super::{arrives, place};
    use crate::ball::{Ball, RADIUS};
    use crate::body::{Make, Player};
    use crate::maths::{sqrt, yaw_of};
    use crate::pitch::{HALF_LENGTH, SPOT};
    use crate::rules::Phase;
    use crate::team::{Setup, skill};
    use crate::{World, cue, touch};
    use netplay::glam::Vec3;
    use netplay::{Game, Input, MAX_SEATS, Turn};

    #[derive(Clone, Copy, Debug, Default)]
    pub struct Shot {
        pub goal: bool,
        /// How far across from where the keeper stood the ball was saved.
        pub saved: Option<f32>,
        pub held: bool,
    }

    /// A match with nobody in it but the home keeper, whose goal is at -x.
    fn alone(seed: u32, keeping: f32, level: u32) -> (World, Setup) {
        let mut setup = World::level();
        for man in &mut setup.teams[0].squad {
            man[skill::KEEPING] = keeping;
        }
        let mut world = World::new(seed, 45 | level << 6);
        world.join(&setup, 0);
        world.phase = Phase::Play;
        for p in &mut world.players[1..] {
            p.gone = true;
        }
        (world, setup)
    }

    fn run(mut world: World, setup: &Setup) -> Shot {
        let from = world.players[0].pos.z;
        let mut shot = Shot::default();
        for tick in 1..200 {
            for (i, p) in world.players.iter_mut().enumerate().skip(1) {
                if p.free() {
                    p.pos = Vec3::new(0.0, 0.0, 100.0 + i as f32);
                }
            }
            world.step(setup, &Turn::new(tick, &[Input::default(); MAX_SEATS]));
            let save = world.heard[..usize::from(world.hears)]
                .iter()
                .find(|c| c.kind == cue::SAVE);
            if let Some(save) = save
                && shot.saved.is_none()
            {
                shot.saved = Some((save.pos.z - from).abs());
                shot.held = world.owner == Some(0);
            }
            shot.goal = world.score[1] > 0;
            if shot.goal || world.phase != Phase::Play || shot.held {
                break;
            }
        }
        shot
    }

    /// `from`: metres from the goal line and across; `target`: across and up in the goal; `speed` along the ground.
    pub fn shot(
        seed: u32,
        keeping: f32,
        level: u32,
        from: (f32, f32),
        target: (f32, f32),
        speed: f32,
    ) -> Shot {
        let (mut world, setup) = alone(seed, keeping, level);
        let start = Vec3::new(from.0 - HALF_LENGTH, RADIUS, from.1);
        let goal = Vec3::new(-HALF_LENGTH, target.1, target.0);
        let way = goal - start;
        let far = sqrt(way.x * way.x + way.z * way.z);
        let time = far / speed;
        let mut ball = Ball::at(start);
        ball.vel = Vec3::new(way.x / time, way.y / time + 4.9 * time, way.z / time);
        // Drag and bounces: correct the aim by where it really gets.
        for _ in 0..4 {
            world.flight.look(&ball);
            if let Some((ticks, at)) = arrives(&world, goal.x, 1.0) {
                let time = ticks as f32 / 60.0;
                ball.vel.z += (goal.z - at.z) / time;
                ball.vel.y += (goal.y - at.y) / time;
            }
        }
        world.ball = ball;
        world.last = 20;
        let pos = place(start, 1.0, 0.6);
        world.players[0] = Player {
            pos,
            yaw: yaw_of((start - pos).with_y(0.0)),
            breath: 1.0,
            ..Player::default()
        };
        run(world, &setup)
    }

    /// A penalty at `target`, struck with `power`.
    pub fn penalty(seed: u32, keeping: f32, level: u32, target: (f32, f32), power: f32) -> Shot {
        let (mut world, setup) = alone(seed, keeping, level);
        let spot = Vec3::new(SPOT - HALF_LENGTH, RADIUS, 0.0);
        world.ball = Ball::at(spot);
        world.last = 20;
        world.players[0].pos = Vec3::new(0.3 - HALF_LENGTH, 0.0, 0.0);
        world.players[0].vel = Vec3::ZERO;
        let kicker = &mut world.players[20];
        kicker.gone = false;
        kicker.pos = spot.with_y(0.0) + Vec3::X * 0.5;
        kicker.yaw = yaw_of(-Vec3::X);
        let at = Vec3::new(-HALF_LENGTH, target.1, target.0);
        let make = Make::Shoot {
            at,
            power,
            curl: 0.0,
        };
        let skills = &setup.teams[1].squad[0];
        touch::begin(kicker, make, &world.ball, skills, &mut world.dice);
        run(world, &setup)
    }
}

#[cfg(test)]
mod tests {
    use super::range::{Shot, penalty, shot};
    use super::*;
    use crate::pitch::BOX_DEPTH;
    use crate::rules::Phase;

    const ACROSS: [f32; 5] = [-7.0, -3.5, 0.0, 3.5, 7.0];

    fn share(shots: &[Shot]) -> f32 {
        shots.iter().filter(|s| s.goal).count() as f32 * 100.0 / shots.len() as f32
    }

    fn many(
        keeping: f32,
        distances: &[f32],
        targets: &[(f32, f32)],
        speeds: &[f32],
        mirror: f32,
    ) -> Vec<Shot> {
        let mut shots = Vec::new();
        for &d in distances {
            for &z in &ACROSS {
                for &(tz, ty) in targets {
                    for &v in speeds {
                        let seed = shots.len() as u32 + 1;
                        let from = (d, z * mirror);
                        shots.push(shot(seed, keeping, 1, from, (tz * mirror, ty), v));
                    }
                }
            }
        }
        shots
    }

    const MIDDLE: [(f32, f32); 6] = [
        (-1.8, 0.3),
        (0.0, 0.3),
        (1.8, 0.3),
        (-1.8, 1.4),
        (0.0, 1.4),
        (1.8, 1.4),
    ];
    const CORNERS: [(f32, f32); 6] = [
        (-3.2, 0.3),
        (3.2, 0.3),
        (-3.2, 1.2),
        (3.2, 1.2),
        (-3.1, 2.0),
        (3.1, 2.0),
    ];
    const ALL: [(f32, f32); 8] = [
        (-3.2, 0.3),
        (3.2, 0.3),
        (-2.0, 1.2),
        (2.0, 1.2),
        (-0.8, 0.4),
        (0.8, 0.4),
        (-2.8, 2.0),
        (2.8, 2.0),
    ];
    const SPEEDS: [f32; 4] = [20.0, 23.0, 26.0, 29.0];

    #[test]
    fn a_long_shot_at_the_middle_is_hardly_ever_a_goal() {
        let shots = many(0.6, &[25.0], &MIDDLE, &SPEEDS, 1.0);
        assert!(share(&shots) < 8.0, "{}", share(&shots));
    }

    #[test]
    fn well_placed_from_the_box_and_from_close_range_it_often_is() {
        let placed = share(&many(0.6, &[11.0, 13.5, 16.0], &CORNERS, &SPEEDS, 1.0));
        assert!((45.0..65.0).contains(&placed), "11..16 m: {placed}");
        let close = share(&many(0.6, &[6.0], &ALL, &SPEEDS, 1.0));
        assert!((60.0..80.0).contains(&close), "6 m: {close}");
    }

    #[test]
    fn better_keepers_save_more_and_no_save_is_far_fetched() {
        let by = |k| many(k, &[11.0, 16.0, 22.0], &ALL, &SPEEDS, 1.0);
        let (poor, good) = (by(0.4), by(0.85));
        assert!(
            share(&poor) > share(&good) + 5.0,
            "{} {}",
            share(&poor),
            share(&good)
        );
        let saves: Vec<f32> = good.iter().filter_map(|s| s.saved).collect();
        let mean = saves.iter().sum::<f32>() / saves.len() as f32;
        assert!(mean < 1.9, "{mean}");
    }

    #[test]
    fn left_and_right_are_the_same() {
        let by = |m| share(&many(0.6, &[11.0, 16.0, 22.0], &ALL, &SPEEDS, m));
        let (a, b) = (by(1.0), by(-1.0));
        assert!((a - b).abs() < 4.0, "{a} {b}");
    }

    #[test]
    fn a_low_corner_shot_from_18_metres_goes_in_and_one_beside_the_keeper_does_not() {
        let corner = |seed| shot(seed, 0.6, 1, (18.0, 0.0), (3.4, 0.2), 27.0).goal;
        assert!((1..=20).filter(|&seed| corner(seed)).count() >= 17);
        for seed in 1..=20 {
            let beside = shot(seed, 0.6, 1, (18.0, 0.0), (1.8, 0.8), 27.0);
            assert!(!beside.goal && beside.saved.is_some(), "{seed} {beside:?}");
        }
    }

    #[test]
    fn a_slow_ball_is_held_and_a_hard_one_at_full_stretch_never() {
        for seed in 1..=20 {
            let slow = shot(seed, 0.6, 1, (16.0, 0.0), (0.0, 0.6), 17.0);
            assert!(slow.held, "{seed} {slow:?}");
            let hard = shot(seed, 0.85, 1, (20.0, 0.0), (2.9, 1.0), 29.0);
            assert!(!hard.held, "{seed} {hard:?}");
        }
    }

    #[test]
    fn about_one_penalty_in_five_is_saved() {
        let mut shots = Vec::new();
        for seed in 1..=400_u32 {
            let z = [-3.0, -2.2, -1.2, 1.2, 2.2, 3.0][seed as usize % 6];
            let up = [0.3, 0.9, 1.6][seed as usize / 6 % 3];
            shots.push(penalty(seed, 0.6, 1, (z, up), 0.6));
        }
        let saved = shots.iter().filter(|s| s.saved.is_some()).count() / 4;
        assert!((14..=28).contains(&saved), "{saved} %");
    }

    #[test]
    fn hands_do_not_pull_the_ball() {
        let skills = Setup::default().teams[0].squad[0];
        let mut p = Player {
            pos: Vec3::new(-50.0, 0.0, 0.0),
            ..Player::default()
        };
        upright(&mut p, Act::Catch, Vec3::new(-50.0, 1.1, 0.0), 1);
        p.since = 1;
        let mut ball = Ball::at(Vec3::new(-50.0, 1.1, 0.6));
        assert!(hands(&mut p, &mut ball, &skills, &mut Dice(1)).is_none());
        ball.pos.z = 0.3;
        assert!(hands(&mut p, &mut ball, &skills, &mut Dice(1)).is_some());
    }

    #[test]
    fn stands_between_the_ball_and_the_goal_and_comes_out_with_the_range() {
        let out = |ball: Vec3| place(ball, 1.0, 0.6).x + HALF_LENGTH;
        let at = |d: f32| Vec3::new(d - HALF_LENGTH, 0.0, 0.0);
        assert!((0.7..1.5).contains(&out(at(6.0))));
        assert!((3.5..6.5).contains(&out(at(BOX_DEPTH + 1.0))));
        assert!((11.0..14.5).contains(&out(at(85.0))));
        let wide = place(Vec3::new(-40.0, 0.0, 20.0), 1.0, 0.6);
        assert!(wide.z > 0.0 && wide.x < -44.0, "{wide}");
    }

    #[test]
    fn a_held_ball_is_not_given_to_a_rival_in_the_way() {
        let mut w = <World as netplay::Game>::new(1, 6);
        let setup = Setup::default();
        for p in &mut w.players {
            p.pos = Vec3::new(20.0, 0.0, 30.0);
        }
        w.players[0].pos = Vec3::new(-48.0, 0.0, 0.0);
        w.players[1].pos = Vec3::new(-40.0, 0.0, 14.0);
        w.players[2].pos = Vec3::new(-40.0, 0.0, -14.0);
        w.players[12].pos = Vec3::new(-44.0, 0.0, 7.0);
        let to = give(&w, &setup, 0);
        assert!((to - w.players[2].pos).length() < 1.0, "{to}");
    }

    use netplay::{Game, Input, MAX_SEATS, Turn};

    /// A match with only the home keeper and `others`, who are put back where they were before every tick.
    fn scene(others: &[(usize, Vec3)]) -> (World, Setup) {
        let setup = Setup::default();
        let mut w = <World as Game>::new(1, 45 | 1 << 6);
        w.join(&setup, 0);
        w.phase = Phase::Play;
        for (i, p) in w.players.iter_mut().enumerate() {
            p.gone = i != 0;
            p.pos = Vec3::new(0.0, 0.0, 100.0 + i as f32);
        }
        for &(i, at) in others {
            w.players[i].gone = false;
            w.players[i].pos = at;
        }
        w.players[0].pos = Vec3::new(-51.0, 0.0, 0.0);
        (w, setup)
    }

    fn step(w: &mut World, setup: &Setup, pinned: &[(usize, Vec3)]) {
        for &(i, at) in pinned {
            w.players[i].pos = at;
            w.players[i].vel = Vec3::ZERO;
        }
        let tick = w.tick + 1;
        w.step(setup, &Turn::new(tick, &[Input::default(); MAX_SEATS]));
    }

    fn crossed(others: &[(usize, Vec3)]) -> Vec<Act> {
        let (mut w, setup) = scene(others);
        w.ball = Ball::at(Vec3::new(-44.0, 0.2, 20.0));
        w.ball.vel = Vec3::new(-4.3, 8.6, -14.6);
        w.last = 20;
        let mut acts = Vec::new();
        for _ in 0..200 {
            step(&mut w, &setup, others);
            acts.push(w.players[0].act);
        }
        acts
    }

    #[test]
    fn claims_a_cross_and_boxes_it_out_of_a_crowd() {
        let alone = crossed(&[]);
        assert!(
            alone.contains(&Act::Catch) && alone.contains(&Act::Hold),
            "{alone:?}"
        );
        let near = |z: f32| Vec3::new(-49.6, 0.0, z);
        let crowd = crossed(&[(1, near(3.2)), (20, near(5.4)), (21, near(2.3))]);
        assert!(
            crowd.contains(&Act::Punch) && !crowd.contains(&Act::Hold),
            "{crowd:?}"
        );
        assert_eq!(crowd.last(), Some(&Act::Move));
    }

    #[test]
    fn comes_out_against_a_forward_who_is_through() {
        let him = [(20, Vec3::new(-36.0, 0.0, 0.0))];
        let (mut w, setup) = scene(&him);
        for _ in 0..150 {
            w.ball = Ball::at(Vec3::new(-36.6, RADIUS, 0.0));
            w.owner = Some(20);
            step(&mut w, &setup, &him);
        }
        let x = w.players[0].pos.x;
        assert!((-42.0..-38.0).contains(&x), "{x}");
    }

    #[test]
    fn sweeps_up_a_through_ball_outside_the_box() {
        let him = [(20, Vec3::new(-10.0, 0.0, 20.0))];
        let (mut w, setup) = scene(&him);
        w.players[0].pos = Vec3::new(-40.0, 0.0, 0.0);
        w.ball = Ball::at(Vec3::new(-14.0, RADIUS, 0.0));
        w.ball.vel = Vec3::new(-17.0, 0.0, 0.0);
        w.last = 20;
        let cleared = (0..300).any(|_| {
            step(&mut w, &setup, &him);
            w.last == 0 && w.ball.vel.x > 8.0
        });
        assert!(
            cleared && w.score == [0, 0],
            "{} {}",
            w.ball.pos,
            w.players[0].pos
        );
    }

    #[test]
    fn gives_a_held_ball_away_within_four_seconds() {
        let others = [(1, Vec3::new(-38.0, 0.0, 15.0))];
        let (mut w, setup) = scene(&others);
        w.players[0].begin(Act::Hold, Meet::default());
        w.owner = Some(0);
        let thrown = (0..240).any(|_| {
            step(&mut w, &setup, &others);
            w.players[0].act == Act::Throw
        });
        assert!(thrown);
        for _ in 0..40 {
            step(&mut w, &setup, &others);
        }
        assert!(w.ball.vel.length() > 5.0 && w.players[0].act == Act::Move);
    }

    #[test]
    fn a_person_chooses_the_side_at_a_penalty() {
        for (y, way) in [(127, -1.0), (-127, 1.0)] {
            let (mut w, setup) = scene(&[]);
            w.pads[0].on = true;
            w.pads[0].team = 0;
            w.pads[0].input.y = y;
            dive_at_penalty(&mut w, 0, 20, &setup.teams[0].squad[0]);
            assert!(w.players[0].vel.z * way > 0.0, "{y} {}", w.players[0].vel);
        }
    }
}
