//! Without the ball: the shape of the team, offers and runs when it is ours, marking and lines when it is theirs.

use super::sight::{along_grass, first_of, flat, goal_of, on_pitch, worth};
use super::{Level, NOBODY, Task};
use crate::World;
use crate::pitch::{HALF_LENGTH, HALF_WIDTH};
use crate::team::{FORMATIONS, Setup, plan, skill};
use netplay::glam::Vec3;

/// Ticks of a run behind the line.
const RUN: u32 = 140;

/// 0 the last line, 1 the first forward; and the share across.
fn role(world: &World, me: usize) -> (f32, f32) {
    let form = world.plans[me / 11][plan::FORMATION] as usize % FORMATIONS.len();
    let (up, across) = FORMATIONS[form][me % 11];
    (((up - 0.17) / 0.55).clamp(0.0, 1.0), across)
}

/// The place in the team's shape for the ball where it is.
pub fn home(world: &World, me: usize) -> Vec3 {
    let team = me / 11;
    let side = world.attacks(team);
    let plans = &world.plans[team];
    let (up, across) = role(world, me);
    let ball = world.minds.focus;
    let (bx, bz) = (ball.x * side, ball.z * side);
    let mind = &world.minds.teams[team];
    let (x, z) = if mind.has {
        // Stretched: wide, and as deep as the other line allows.
        let back = super::sight::k(34) + super::sight::k(35) * ((bx + 25.0) / 45.0).clamp(0.0, 1.0);
        let bottom = (bx - back).clamp(-41.0, -3.0 + 8.0 * plans[plan::LINE]);
        let top = (bx + super::sight::k(36))
            .max(bottom + 30.0)
            .min(world.offside_line(team).max(bx) - 0.6);
        let top = top.max(bottom + 14.0);
        // The backs outside go with the attack, and near the goal the midfield closes up.
        let wing = if up < 0.25 && across.abs() > 0.5 && bx > -5.0 {
            0.32
        } else {
            0.0
        };
        let near = ((bx - super::sight::k(42)) / 20.0).clamp(0.0, 1.0);
        let up = (up + wing).min(1.0);
        let up = up + near * up * (1.0 - up) * 1.1;
        let wide = 0.7 + 0.32 * plans[plan::WIDTH];
        let mut z = across * HALF_WIDTH * wide + bz * 0.12;
        // The ball is outside: into the box with them, the far one to the far post.
        let cross = near * ((bz.abs() - 9.0) / 9.0).clamp(0.0, 1.0);
        if up > 0.6 && (z * bz < 0.0 || z.abs() < 9.0) {
            z += (across * 7.0 - bz.signum() * 2.0 - z) * cross;
        }
        (bottom + up * (top - bottom), z)
    } else {
        // Close together, between the ball and the goal.
        let hold = super::sight::k(30) + 21.0 * plans[plan::LINE];
        let bottom = (bx - super::sight::k(29)).min(hold).max(-46.0);
        let deep = super::sight::k(31) + 5.0 * (1.0 - plans[plan::PRESSING]);
        // Forwards stay up, so that there is somebody to play to.
        let rest = if up > 0.9 { super::sight::k(32) } else { 0.0 };
        (
            bottom + up * deep + rest,
            across * HALF_WIDTH * super::sight::k(33) + bz * 0.42,
        )
    };
    on_pitch(Vec3::new(x * side, 0.0, z * side), 1.5)
}

/// A new place for somebody whose team has the ball.
pub fn offer(world: &mut World, setup: &Setup, me: usize) {
    let team = me / 11;
    let side = world.attacks(team);
    let base = home(world, me);
    let line = world.offside_line(team);
    let mind = world.minds.men[me];
    let p = world.players[me];
    let (up, _) = role(world, me);
    let owner = world.minds.teams[team].on_ball;
    let ball = world.minds.focus;
    let skills = &setup.teams[team].squad[usize::from(p.shirt)];

    if mind.task == Task::Run && world.tick < mind.until {
        return;
    }
    // Behind them: the line is near, the one with the ball can look up.
    let far = flat(p.pos - ball).length();
    let carrier = world.players[owner.min(21)];
    let looks = owner < 22 && carrier.pressed < 0.55 && world.owner == Some(owner as u8);
    let runs = world
        .mates(me)
        .filter(|(i, _)| world.minds.men[*i].task == Task::Run)
        .count();
    let depth = p.pos.x * side;
    if looks
        && runs < 3
        && up > 0.45
        && depth > line - super::sight::k(21)
        && line < HALF_LENGTH - 9.0
        && (8.0..40.0).contains(&far)
    {
        let bold = super::sight::k(4)
            + 0.10 * skills[skill::POSITIONING]
            + 0.08 * world.plans[team][plan::DIRECT];
        if (world.dice.roll() + 1.0) * 0.5 < bold {
            // Where the gap between two of them is widest.
            let deep = (line + 13.0).min(HALF_LENGTH - 6.0) * side;
            let gap = |z: f32| {
                let way = Vec3::new((line + 2.0) * side, 0.0, (z + p.pos.z) * 0.5);
                first_of(world, 1 - team, way, NOBODY)
                    - (z - p.pos.z).abs() * 0.02
                    - z.abs() * 0.008
            };
            let z = [-10.0, -5.0, 0.0, 5.0, 10.0]
                .map(|d| (p.pos.z + d).clamp(-28.0, 28.0))
                .into_iter()
                .max_by(|a, b| gap(*a).total_cmp(&gap(*b)))
                .unwrap_or(p.pos.z);
            let mind = &mut world.minds.men[me];
            (mind.post, mind.task, mind.until) =
                (Vec3::new(deep, 0.0, z), Task::Run, world.tick + RUN);
            return;
        }
    }

    // The two nearest come to help, everybody else opens the pitch.
    let nearer = world
        .mates(me)
        .filter(|(i, q)| *i != me && *i != owner && flat(q.pos - ball).length() < far)
        .count();
    let helps = nearer < 2 && far < 26.0;
    let base = if helps {
        let to = flat(p.pos - ball).normalize_or(Vec3::X * -side);
        base.lerp(ball + to * 11.0, 0.55)
    } else {
        base
    };
    let mut best = (f32::MIN, base);
    for k in 0..14_usize {
        let at = match k {
            0 => base,
            // Where one was going already.
            13 => mind.post,
            k => {
                let turn = k as f32 * core::f32::consts::FRAC_PI_3 + if k > 6 { 0.5 } else { 0.0 };
                let ring = if k > 6 { 9.0 } else { 4.5 };
                base + Vec3::new(crate::maths::cos(turn), 0.0, crate::maths::sin(turn)) * ring
            }
        };
        let mut at = on_pitch(at, 1.5);
        at.x = (at.x * side).min(line.max(ball.x * side) - 0.5) * side;
        let way = along_grass(world, team, ball, at, None);
        let free = first_of(world, 1 - team, at, NOBODY).min(1.6);
        let crowd: f32 = world
            .mates(me)
            .filter(|(i, _)| *i != me)
            .map(|(i, q)| {
                let there = if i == owner {
                    q.pos
                } else {
                    world.minds.men[i].post
                };
                (9.0 - flat(there - at).length()).max(0.0)
            })
            .sum();
        let near = (6.0 - flat(at - ball).length()).max(0.0);
        let score = way.sure * (0.35 + 6.0 * worth(world, team, at)) + 0.22 * free
            - 0.035 * crowd
            - 0.028 * flat(at - base).length()
            - 0.1 * near
            + if k == 13 { 0.05 } else { 0.0 };
        if score > best.0 {
            best = (score, at);
        }
    }
    let mind = &mut world.minds.men[me];
    (mind.post, mind.task) = (best.1, Task::Hold);
}

/// Who takes whom, for the whole team at once.
pub fn mark(world: &mut World, team: usize, level: &Level) {
    let side = world.attacks(team);
    let other = 1 - team;
    let goal = goal_of(world, other);
    let ball = world.minds.focus;
    let mind = world.minds.teams[team];
    let keeper = world.keeper(team);
    let mut free = [false; 11];
    for i in team * 11..team * 11 + 11 {
        if world.players[i].gone {
            continue;
        }
        let busy = i == keeper || i == usize::from(mind.chaser) || i == usize::from(mind.second);
        free[i % 11] = !busy;
        if !busy {
            let post = home(world, i);
            let mind = &mut world.minds.men[i];
            (mind.post, mind.task) = (post, Task::Hold);
        }
    }
    // The most dangerous of them first.
    let mut rivals = [(0.0_f32, NOBODY); 11];
    let their_keeper = world.keeper(other);
    for (i, q) in world.mates(other * 11) {
        if i == their_keeper || i == mind.rival {
            continue;
        }
        rivals[i % 11] = (worth(world, other, q.pos + q.vel * 0.5), i);
    }
    rivals.sort_unstable_by(|a, b| b.0.total_cmp(&a.0));
    let bottom = (0..11)
        .filter(|k| free[*k])
        .map(|k| world.minds.men[team * 11 + k].post.x * side)
        .fold(HALF_LENGTH, f32::min);
    for (danger, r) in rivals {
        if r == NOBODY || danger < 0.02 {
            break;
        }
        let q = &world.players[r];
        let him = flat(q.pos + q.vel * super::sight::k(20));
        // Goal side of him, and a step towards the ball.
        let close = (0.9 + (1.0 - danger * 6.0).max(0.0) * 3.0) * level.loose * super::sight::k(13);
        let mut at = him
            + (goal - him).normalize_or_zero() * close
            + flat(ball - him).normalize_or_zero() * (0.5 * close);
        // The line is held while the ball is far from the goal: beyond it they are offside.
        if flat(ball - goal).length() > 27.0 {
            at.x = (at.x * side).max(bottom - 1.0) * side;
        }
        let cost = |k: usize| {
            let i = team * 11 + k;
            flat(world.minds.men[i].post - at).length()
                + 0.6 * flat(world.players[i].pos - at).length()
        };
        let best = (0..11)
            .filter(|k| free[*k])
            .min_by(|a, b| cost(*a).total_cmp(&cost(*b)));
        let Some(k) = best.filter(|k| cost(*k) < 17.0 + 60.0 * danger) else {
            continue;
        };
        free[k] = false;
        let mind = &mut world.minds.men[team * 11 + k];
        (mind.post, mind.task) = (on_pitch(at, 0.8), Task::Mark);
    }
}
