//! Penalties until one team has won: five each, then one each. Both teams shoot at the goal at +x.

use crate::ball::{Ball, RADIUS};
use crate::body::{Act, Make};
use crate::maths::{cos, sin};
use crate::pitch::{GOAL_HALF, GOAL_HEIGHT, HALF_LENGTH, HALF_WIDTH, SPOT};
use crate::rules::{Ends, Phase};
use crate::setpiece::{self, Set};
use crate::team::{Setup, skill};
use crate::{PLAYERS, World, keeper, pad, referee, subs, touch};
use netplay::glam::Vec3;

/// Stages of one kick in `Set::stage`.
const COMING: u8 = 0;
const FLYING: u8 = 1;
const DONE: u8 = 2;
/// Kicks each that the record holds; level even then, it starts again.
const MOST: u8 = 16;

pub fn begin(world: &mut World, setup: &Setup) {
    subs::hurry(world);
    referee::dead_ball(world);
    world.enter(Phase::Shootout);
    (world.referee.kicks, world.referee.scored) = ([0; 2], [0; 2]);
    world.spot = Vec3::new(HALF_LENGTH - SPOT, 0.0, 0.0);
    next(world, setup);
    // Nothing has been played yet: nobody has to walk there.
    if world.ends == Ends::OnlyShootout {
        setpiece::gather(world);
    }
}

/// Who shoots now, and where everybody waits.
fn next(world: &mut World, setup: &Setup) {
    let kicks = world.referee.kicks;
    let team = usize::from(kicks[0] + kicks[1]) % 2;
    world.taking = team as u8;
    // The best go first; after the last one the best again.
    let mut order = [(0.0, 0); 11];
    let mut n = 0;
    for (i, p) in world.mates(team * 11) {
        let skills = &setup.teams[team].squad[usize::from(p.shirt)];
        order[n] = (skills[skill::FINISHING], i);
        n += 1;
    }
    order[..n].sort_unstable_by(|a, b| b.0.total_cmp(&a.0).then(a.1.cmp(&b.1)));
    let taker = order[usize::from(kicks[team]) % n.max(1)].1;
    let (mine, theirs) = (world.keeper(team), world.keeper(1 - team));
    let post = core::array::from_fn(|i| {
        if i == theirs {
            Vec3::new(HALF_LENGTH - 0.15, 0.0, 0.0)
        } else if i == mine {
            Vec3::new(HALF_LENGTH - 6.0, 0.0, HALF_WIDTH - 12.0)
        } else {
            let turn = i as f32 * core::f32::consts::TAU / PLAYERS as f32;
            Vec3::new(cos(turn), 0.0, sin(turn)) * 7.0
        }
    });
    world.set = Set {
        post,
        taker: taker as u8,
        ..Set::default()
    };
    world.since = 0;
    for p in &mut world.players {
        if p.act == Act::Hold {
            p.begin(Act::Move, Default::default());
        }
    }
    world.ball = Ball::at(world.spot.with_y(RADIUS));
}

pub fn run(world: &mut World, setup: &Setup) {
    let skip = core::mem::take(&mut world.go_on);
    let taker = usize::from(world.set.taker);
    let team = usize::from(world.taking);
    let keeper = world.keeper(1 - team);
    world.set.waited = world.set.waited.saturating_add(1);
    match world.set.stage {
        COMING => {
            // Nobody else is to play with it.
            world.ball = Ball::at(world.spot.with_y(RADIUS));
            world.owner = None;
            let hand = setpiece::hand(world);
            if let Some(i) = hand {
                world.pads[i].leads = world.set.taker;
            }
            let pressed = hand.and_then(|i| pad::restart(world, i));
            if skip || world.since >= setpiece::PATIENCE && !world.set.running {
                setpiece::gather(world);
            }
            let there = (world.players[taker].pos - setpiece::stand(world)).length() < 0.7;
            if !world.set.running {
                let ready = skip || world.since >= 120 && (there || world.since >= 600);
                let by_hand = pressed.map(|make| match make {
                    Make::Shoot { at, power, curl } => Make::Shoot {
                        at: at.with_x(HALF_LENGTH),
                        power,
                        curl,
                    },
                    // Whatever button it was, it is a shot.
                    Make::Pass { to, .. } => Make::Shoot {
                        at: Vec3::new(HALF_LENGTH, 0.6, to.z.clamp(-GOAL_HALF, GOAL_HALF)),
                        power: 0.5,
                        curl: 0.0,
                    },
                    other => other,
                });
                if !ready || hand.is_some() && by_hand.is_none() && world.since < 720 {
                    return;
                }
                world.set.make = by_hand.or_else(|| Some(setpiece::penalty(world, 1.0)));
                world.set.running = true;
                world.whistle(team, 1.0);
            }
            let near = (world.spot - world.players[taker].pos).with_y(0.0).length();
            if near < 1.15 || world.since > 900 {
                kick(world, setup);
            }
        }
        FLYING => {
            // All kicks go to the end at +x.
            keeper::penalty(world, setup, keeper, -1.0);
            keeper::in_the_way(world, keeper, -1.0);
            let ball = world.ball;
            let over = ball.pos.x > HALF_LENGTH + RADIUS;
            let goal = over && ball.pos.z.abs() < GOAL_HALF && ball.pos.y < GOAL_HEIGHT;
            let t = world.set.waited;
            let gone = over || t > 20 && (ball.vel.x < -0.5 || t > 150);
            if goal || gone || world.players[keeper].act == Act::Hold {
                if goal {
                    world.referee.scored[team] |= 1 << world.referee.kicks[team];
                }
                world.referee.kicks[team] += 1;
                (world.set.stage, world.set.waited) = (DONE, 0);
            }
        }
        _ => {
            if world.set.waited < 120 && !skip {
                return;
            }
            if decided(world) {
                world.whistle(team, 3.0);
                world.enter(Phase::FullTime);
                return;
            }
            let kicks = world.referee.kicks;
            if kicks == [MOST; 2] {
                (world.referee.kicks, world.referee.scored) = ([0; 2], [0; 2]);
            }
            next(world, setup);
        }
    }
}

fn kick(world: &mut World, setup: &Setup) {
    let taker = usize::from(world.set.taker);
    let make = world.set.make.unwrap_or_default();
    let p = &mut world.players[taker];
    let way = (world.spot - p.pos).with_y(0.0);
    p.begin(Act::Move, Default::default());
    if way.length() > 1.3 {
        p.pos = world.spot - Vec3::X * 0.6;
    }
    p.vel = p.vel.clamp_length_max(1.5);
    p.yaw = crate::maths::yaw_of(Vec3::X);
    world.ball = Ball::at(world.spot.with_y(RADIUS));
    let skills = &setup.teams[taker / 11].squad[usize::from(p.shirt)];
    touch::begin(p, make, &world.ball, skills, &mut world.dice);
    world.last = taker as u8;
    (world.set.stage, world.set.waited) = (FLYING, 0);
}

/// Whether the one behind cannot catch up any more.
fn decided(world: &World) -> bool {
    let kicks = world.referee.kicks;
    let [a, b] = world.referee.scored.map(u16::count_ones);
    let left = |t: usize| 5_u32.saturating_sub(u32::from(kicks[t]));
    if kicks[0] <= 5 && kicks[1] <= 5 {
        a > b + left(1) || b > a + left(0)
    } else {
        kicks[0] == kicks[1] && a != b
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use netplay::Game;

    #[test]
    fn it_is_over_when_nobody_can_catch_up() {
        let mut w = World::new(1, 1);
        let mut after = |kicks, scored| {
            (w.referee.kicks, w.referee.scored) = (kicks, scored);
            decided(&w)
        };
        assert!(after([3, 3], [0b111, 0]));
        assert!(!after([3, 2], [0b011, 0]));
        assert!(!after([5, 5], [0b11111, 0b11111]));
        assert!(!after([6, 5], [0b111111, 0b11111]));
        assert!(after([6, 6], [0b111111, 0b011111]));
    }
}
