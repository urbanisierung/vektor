//! Training: small scenes with few players that repeat. A success is a goal of the home team, the tries are its shots.

use crate::ball::{Ball, RADIUS};
use crate::body::{Act, Make, Want};
use crate::maths::yaw_of;
use crate::pitch::{GOAL_HALF, GOAL_HEIGHT, HALF_LENGTH, HALF_WIDTH, SPOT, in_box};
use crate::rules::Phase;
use crate::school::{self, SCHOOL};
use crate::setpiece::{self, Set};
use crate::team::Setup;
use crate::{PLAYERS, World, count, referee};
use netplay::glam::Vec3;

/// `Drill` in packages/football-wasm.
pub const PASSING: u8 = 1;
pub const SHOOTING: u8 = 2;
pub const CROSSING: u8 = 3;
pub const DEFENDING: u8 = 4;
pub const FREE_KICKS: u8 = 5;
pub const PENALTIES: u8 = 6;
const TRIES: u16 = 10;
/// Ticks between the end of a try and the next.
const BETWEEN: u16 = 90;
const OVER: u8 = 1;

/// Puts the scene up for the next try.
pub fn begin(world: &mut World, setup: &Setup) {
    if world.drill == SCHOOL {
        return school::begin(world, setup);
    }
    let (a, b) = (world.dice.roll(), world.dice.roll());
    let side = if a < 0.0 { -1.0 } else { 1.0 };
    referee::dead_ball(world);
    // Both keepers are always there: without one somebody else would be taken for it.
    let mut cast = [None; PLAYERS];
    cast[0] = Some(Vec3::new(-HALF_LENGTH + 1.0, 0.0, 0.0));
    cast[11] = Some(Vec3::new(HALF_LENGTH - 1.0, 0.0, 0.0));
    let mut put = |who: usize, x: f32, z: f32| cast[who] = Some(Vec3::new(x, 0.0, z));
    let (ball, phase) = match world.drill {
        PASSING => {
            put(9, b * 8.0 - 0.6, a * 8.0);
            put(10, 14.0 + b * 5.0, 10.0 + a * 4.0);
            put(7, 12.0 + a * 5.0, -12.0 + b * 4.0);
            put(13, 8.0, b * 6.0);
            (Vec3::new(b * 8.0, 0.0, a * 8.0), Phase::Play)
        }
        SHOOTING => {
            let at = Vec3::new(HALF_LENGTH - 19.0 + b * 3.0, 0.0, a * 12.0);
            put(9, at.x - 0.7, at.z);
            (at, Phase::Play)
        }
        CROSSING => {
            let at = Vec3::new(HALF_LENGTH - 12.0 + b * 5.0, 0.0, side * 24.0);
            put(10, at.x - 0.7, at.z);
            put(9, HALF_LENGTH - 13.0, -side * 3.0 + b * 3.0);
            put(13, HALF_LENGTH - 6.0, side * 4.0);
            (at, Phase::Play)
        }
        DEFENDING => {
            let at = Vec3::new(b * 6.0, 0.0, a * 18.0);
            put(20, at.x + 0.7, at.z);
            put(3, at.x - 16.0, at.z * 0.6);
            (at, Phase::Play)
        }
        FREE_KICKS => {
            let at = Vec3::new(HALF_LENGTH - 23.0 + b * 4.0, 0.0, a * 14.0);
            put(9, at.x - 3.0, at.z);
            put(10, at.x - 6.0, -at.z);
            for i in 12..17 {
                put(i, HALF_LENGTH - 10.0, (i as f32 - 14.0) * 3.0);
            }
            (at, Phase::FreeKick)
        }
        _ => {
            put(9, HALF_LENGTH - SPOT - 3.0, 1.0);
            (Vec3::new(HALF_LENGTH - SPOT, 0.0, 0.0), Phase::Penalty)
        }
    };
    for (i, at) in cast.iter().enumerate() {
        let p = &mut world.players[i];
        p.gone = at.is_none();
        p.leaves = false;
        p.breath = 1.0;
        p.rest = 0;
        let parked = Vec3::new(i as f32 - 11.0, 0.0, -HALF_WIDTH - 4.0);
        let to = at.unwrap_or(parked);
        setpiece::place(p, to, ball - to);
    }
    world.set = Set::default();
    (world.taking, world.spot) = (0, ball);
    world.enter(phase);
    world.ball = Ball::at(ball.with_y(RADIUS));
    world.last = match world.drill {
        CROSSING => 10,
        DEFENDING => 20,
        _ => 9,
    };
    if phase == Phase::Play {
        world.players[usize::from(world.last)].yaw = yaw_of(Vec3::X);
    } else {
        setpiece::arrange(world, setup);
    }
}

/// Whether the try has ended, and well.
fn outcome(world: &World) -> Option<bool> {
    let ball = world.ball;
    let goal = |side: f32| {
        ball.pos.x * side > HALF_LENGTH + RADIUS
            && ball.pos.z.abs() < GOAL_HALF
            && ball.pos.y < GOAL_HEIGHT
    };
    let out = ball.pos.x.abs() > HALF_LENGTH + RADIUS || ball.pos.z.abs() > HALF_WIDTH + RADIUS;
    let last = usize::from(world.last);
    let t = world.since;
    let held = |team| world.players[world.keeper(team)].act == Act::Hold;
    let end = |won| Some(won);
    match world.drill {
        PASSING if last != 9 && last < 11 && last != 0 => end(true),
        PASSING if out || last >= 11 || t > 600 => end(false),
        CROSSING if last == 9 && in_box(ball.pos.x, ball.pos.z, 1.0) => end(true),
        DEFENDING if goal(-1.0) => end(false),
        DEFENDING if last < 11 || out || t > 480 => end(true),
        PASSING | DEFENDING => None,
        _ if goal(1.0) => end(true),
        _ if out || held(1) || t > 600 => end(false),
        // A free kick or a penalty that has lost its way.
        FREE_KICKS | PENALTIES if t > 40 && (ball.vel.x < -0.5 || ball.vel.length() < 0.5) => {
            end(false)
        }
        _ => None,
    }
}

pub fn run(world: &mut World, setup: &Setup) {
    if world.drill == SCHOOL {
        return school::run(world, setup);
    }
    world.go_on = false;
    if world.set.stage == OVER {
        world.set.waited += 1;
        if world.set.waited >= BETWEEN {
            if world.counts[0][count::SHOTS] >= TRIES {
                world.enter(Phase::FullTime);
            } else {
                begin(world, setup);
            }
        }
        return;
    }
    match world.phase {
        Phase::Play => {
            if let Some(won) = outcome(world) {
                world.counts[0][count::SHOTS] += 1;
                world.score[0] += u8::from(won);
                (world.set.stage, world.set.waited) = (OVER, 0);
            }
        }
        Phase::FullTime => {}
        _ => setpiece::run(world, setup),
    }
}

/// What the computer does in a scene, while the ball is in play.
pub fn want(world: &World, me: usize) -> Want {
    if world.drill == SCHOOL {
        return school::want(world, me);
    }
    let p = &world.players[me];
    let ball = world.ball.pos.with_y(0.0);
    let team = me / 11;
    let side = world.attacks(team);
    let walk = |to: Vec3| Want {
        go: ((to - p.pos).with_y(0.0) * 0.8).clamp_length_max(1.0),
        face: ball - p.pos,
        ..Want::default()
    };
    if me == world.keeper(team) {
        let line = Vec3::new(-HALF_LENGTH * side, 0.0, 0.0);
        return walk(line + (ball - line).normalize_or_zero() * 1.5);
    }
    let chase = || walk(world.ball.ahead(20).pos.with_y(0.0));
    let done = world.set.stage == OVER;
    let actor = match world.drill {
        CROSSING => 10,
        DEFENDING => 20,
        _ => 9,
    };
    if done {
        return Want::default();
    }
    if me == actor && usize::from(world.last) == actor {
        let near = (ball - p.pos).length() < 1.4;
        let goal = Vec3::new(HALF_LENGTH * side, 0.0, 0.0);
        let mut want = chase();
        if !near {
            return want;
        }
        want.make = match world.drill {
            PASSING if world.since > 45 => {
                let mate = if world.tick.is_multiple_of(2) { 10 } else { 7 };
                Make::Pass {
                    to: world.players[mate].pos,
                    lofted: false,
                }
            }
            CROSSING if world.since > 40 => Make::Pass {
                to: world.players[9].pos,
                lofted: true,
            },
            SHOOTING | DEFENDING
                if world.since > 30
                    && (goal - p.pos).length() < 25.0
                    && world.tick.is_multiple_of(10) =>
            {
                let z = if world.tick.is_multiple_of(20) {
                    3.1
                } else {
                    -3.1
                };
                Make::Shoot {
                    at: Vec3::new(goal.x, 0.8, z),
                    power: 0.9,
                    curl: 0.0,
                }
            }
            _ => Make::Nothing,
        };
        if want.make == Make::Nothing {
            want.go = (goal - p.pos).normalize_or_zero() * 0.6;
        }
        return want;
    }
    match me {
        // The one in the way goes for the ball, and tackles the one who has it.
        3 | 13 => {
            let mut want = chase();
            let carried = world
                .owner
                .is_some_and(|o| usize::from(o) / 11 != team && (ball - p.pos).length() < 1.3);
            if carried && world.tick.is_multiple_of(30) {
                want.make = Make::Tackle;
            }
            // Not at once: the other one is given a start.
            if world.since < 30 {
                want.go *= 0.0;
            }
            want
        }
        // A mate goes to meet the ball once it is on the way.
        _ if usize::from(world.last) != me && world.ball.vel.length() > 3.0 => {
            let soon = world.ball.ahead(30).pos.with_y(0.0);
            if (soon - p.pos).length() < 12.0 {
                walk(soon)
            } else {
                walk(p.pos)
            }
        }
        _ => Want {
            face: ball - p.pos,
            ..Want::default()
        },
    }
}
