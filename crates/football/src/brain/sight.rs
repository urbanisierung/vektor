//! What a player sees in the game: who gets where first, which ways are open, what a place is worth.

use crate::World;
use crate::ball::ground_speed;
use crate::maths::{atan2, exp, sqrt};
use crate::pitch::{GOAL_HALF, HALF_LENGTH, HALF_WIDTH};
use netplay::DT;
use netplay::glam::Vec3;

/// The ball's way is known in steps of so many ticks.
pub const STEP: u32 = 5;
pub const STEPS: usize = 30;
/// What everybody reckons with, m/s, and seconds until a rival answers a pass.
const PACE: f32 = 7.0;


/// DEV
pub fn k(i: usize) -> f32 {
    static K: std::sync::OnceLock<Vec<f32>> = std::sync::OnceLock::new();
    K.get_or_init(|| {
        let mut v = vec![0.0, 0.02, 1.0, 11.5, 0.15, 0.3, 0.08, 0.3, 0.4, 0.7, 0.1, 0.006, 2.2, 2.5, 0.3, 30.0, 0.2, 0.6, 0.003, 0.5, 0.4, 9.0, 0.0, 0.2, 2.5, 0.2, 0.0005, 2.0, 0.5, 22.0, -36.0, 32.0, 14.0, 0.75, 5.0, 15.0, 38.0, 0.75, 0.3, 0.2, 1.5, 0.7, -5.0, 0.35, 0.5, 0.15, 0.285, 3.0];
        if let Ok(s) = std::env::var("K") {
            for p in s.split(',') {
                let (a, b) = p.split_once('=').unwrap();
                v[a.parse::<usize>().unwrap()] = b.parse().unwrap();
            }
        }
        v
    })[i]
}
pub fn flat(v: Vec3) -> Vec3 {
    v.with_y(0.0)
}
/// 0..1, a half at 0; `soft`: how gently it goes.
fn likely(margin: f32, soft: f32) -> f32 {
    1.0 / (1.0 + exp((-margin / soft).clamp(-20.0, 20.0)))
}

/// Seconds until somebody is at a place.
pub fn time_to(world: &World, i: usize, at: Vec3) -> f32 {
    let p = &world.players[i];
    let down = f32::from(p.fooled) * DT;
    (flat(at - p.pos - p.vel * 0.25).length() - 0.5).max(0.0) / PACE + 0.12 + down
}
/// Seconds until the first one of a team is there, without `but`.
pub fn first_of(world: &World, team: usize, at: Vec3, but: usize) -> f32 {
    let keeper = world.keeper(team);
    world
        .mates(team * 11)
        .filter(|(i, _)| *i != but && *i != keeper)
        .map(|(i, _)| time_to(world, i, at))
        .fold(9.0, f32::min)
}

/// The goal that a team attacks.
pub fn goal_of(world: &World, team: usize) -> Vec3 {
    Vec3::X * (HALF_LENGTH * world.attacks(team))
}
/// The angle that the goal fills as seen from a place, radians.
fn opening(at: Vec3, goal: Vec3) -> f32 {
    let deep = (goal.x - at.x).abs().max(0.3);
    atan2(GOAL_HALF - at.z, deep) + atan2(GOAL_HALF + at.z, deep)
}
/// What having the ball at a place is worth: about the chance that a goal follows. `x` grows towards the goal of `team`.
pub fn worth(world: &World, team: usize, at: Vec3) -> f32 {
    let goal = goal_of(world, team);
    let far = flat(goal - at).length();
    let up = (at.x * goal.x.signum() / HALF_LENGTH + 1.0) * 0.5;
    let wide = k(43) + (1.0 - k(43)) * (opening(at, goal) / k(44)).min(1.0);
    0.006 + k(1) * up + k(2) * exp(-far / k(3)) * wide
}
/// The chance that a shot from here goes in, for an average player.
pub fn chance(world: &World, team: usize, at: Vec3) -> f32 {
    let goal = goal_of(world, team);
    let angle = opening(at, goal);
    let mut p = (1.05 * angle * angle * sqrt(angle)).min(0.75);
    // Bodies in the way; the keeper counts a little, and much less when out of the goal.
    let keeper = world.keeper(1 - team);
    for (i, q) in world.mates((1 - team) * 11) {
        let (to, way) = (flat(q.pos - at), flat(goal - at));
        let share = to.dot(way) / way.length_squared().max(0.1);
        if i == keeper || !(0.03..0.95).contains(&share) {
            continue;
        }
        let aside = (to - way * share).length();
        if aside < 0.5 + share * 1.8 {
            p *= 0.62;
        }
    }
    p
}

/// A pass, reckoned through.
#[derive(Clone, Copy, Debug)]
pub struct Way {
    /// The chance that it arrives.
    pub sure: f32,
    /// Seconds of it.
    pub time: f32,
}

/// Along the grass from `from` to `to`, for `mate` to get, or for nobody in particular.
pub fn along_grass(world: &World, team: usize, from: Vec3, to: Vec3, mate: Option<usize>) -> Way {
    let way = flat(to - from);
    let far = way.length().max(0.5);
    let last = (3.2 + 0.16 * far).min(6.5);
    let start = ground_speed(far, last).min(29.0);
    let time = 2.0 * far / (start + last) + 0.15;
    let mut margin: f32 = 2.0;
    for (_, q) in world.mates((1 - team) * 11) {
        // Where the ball passes nearest, a little before and after.
        let ahead = q.pos + q.vel * 0.2;
        let share = (flat(ahead - from).dot(way) / (far * far)).clamp(0.0, 1.0);
        for s in [share, share * 0.5 + 0.5] {
            // It is quicker at first.
            let when = time * s * (0.8 + 0.2 * s);
            let there = (flat(from + way * s - ahead).length() - 0.55).max(0.0) / PACE;
            let near = if s * far < 1.5 { 0.0 } else { k(23) };
            margin = margin.min(there + near - when);
        }
    }
    let mut sure = likely(margin + 0.04, k(10));
    if let Some(mate) = mate {
        // The mate has to be there in time, and before the others.
        let mine = time_to(world, mate, to);
        sure *= likely(time + 0.45 - mine, 0.16);
    }
    Way { sure, time }
}

/// Through the air, coming down at `to`.
pub fn in_the_air(world: &World, team: usize, from: Vec3, to: Vec3, mate: usize) -> Way {
    let far = flat(to - from).length();
    let time = 0.55 + 0.17 * sqrt(far) * 1.35;
    let mine = time_to(world, mate, to).max(time);
    let theirs = first_of(world, 1 - team, to, 99).max(time - 0.5);
    let keeper = time_to(world, world.keeper(1 - team), to) + 0.3;
    Way {
        sure: likely(theirs.min(keeper) - mine + 0.25, 0.3) * 0.86,
        time,
    }
}

pub fn on_pitch(at: Vec3, room: f32) -> Vec3 {
    Vec3::new(
        at.x.clamp(room - HALF_LENGTH, HALF_LENGTH - room),
        0.0,
        at.z.clamp(room - HALF_WIDTH, HALF_WIDTH - room),
    )
}
