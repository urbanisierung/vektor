//! What players without a person do. Owner: `brains`. Now: keep the formation, the nearest goes to the ball, simple passes and shots.

use crate::World;
use crate::body::{Act, Make, Meet, Want};
use crate::pitch::{GOAL_HALF, HALF_LENGTH, HALF_WIDTH, SPOT};
use crate::rules::Phase;
use crate::team::{FORMATIONS, Setup, plan};
use netplay::glam::Vec3;

/// Where somebody belongs now.
pub fn home(world: &World, setup: &Setup, me: usize) -> Vec3 {
    let team = me / 11;
    let side = world.attacks(team);
    let form = &FORMATIONS[(setup.teams[team].plan[plan::FORMATION] as usize) % FORMATIONS.len()];
    let (up, across) = form[me % 11];
    let mut x = (up * 2.0 - 1.0) * HALF_LENGTH;
    let mut z = across * HALF_WIDTH;
    if world.phase == Phase::KickOff {
        x = (x * 0.62 - 12.0).min(-1.0);
        if me % 11 == 9 && world.taking == team as u8 {
            (x, z) = (-0.6, 0.4);
        }
    } else if !me.is_multiple_of(11) {
        // All shift with the ball, further up when it is ours.
        let ball = world.ball.pos.x * side;
        let ours = world.owner.is_some_and(|p| usize::from(p) / 11 == team);
        x += ball * 0.42 + if ours { 9.0 } else { -4.0 };
        z = z * 0.8 + world.ball.pos.z * side * 0.3;
    }
    let limit = HALF_LENGTH - 1.0;
    Vec3::new(x.clamp(-limit, limit) * side, 0.0, z * side)
}

pub fn want(world: &World, setup: &Setup, me: usize, skill: u32) -> Want {
    let p = &world.players[me];
    let team = me / 11;
    let side = world.attacks(team);
    let ball = &world.ball;
    let walk = |to: Vec3, sprint: bool| Want {
        go: ((to - p.pos).with_y(0.0) * 0.5).clamp_length_max(1.0),
        sprint: sprint && (to - p.pos).length() > 3.0,
        face: (ball.pos - p.pos).with_y(0.0),
        make: Make::Nothing,
    };
    let post = home(world, setup, me);
    if world.phase != Phase::Play {
        let restart = !matches!(world.phase, Phase::Goal | Phase::HalfTime | Phase::FullTime);
        if restart && world.taker() == me && world.phase != Phase::KickOff {
            return walk(world.spot, true);
        }
        return walk(post, false);
    }
    if me.is_multiple_of(11) {
        return keeper(world, me, side, walk);
    }
    let goal = Vec3::new(HALF_LENGTH * side, 0.0, 0.0);
    if world.owner == Some(me as u8) {
        let far = (goal - p.pos).length();
        let rival = world.nearest(1 - team, p.pos);
        let press = (world.players[rival].pos - p.pos).length();
        if far < 17.0 + (world.tick % 7) as f32 {
            let z = if (world.tick / 40).is_multiple_of(2) {
                2.8
            } else {
                -2.8
            };
            return Want {
                make: Make::Shoot {
                    at: Vec3::new(goal.x, 0.9, z),
                    power: 0.6,
                    curl: 0.0,
                },
                go: Vec3::X * side,
                ..Want::default()
            };
        }
        // Skilled teams pass earlier.
        if press < 1.7 + 0.5 * skill as f32 {
            let open = |q: usize| {
                let at = world.players[q].pos;
                let free = (world.players[world.nearest(1 - team, at)].pos - at).length();
                let far = (at - p.pos).length();
                free.min(9.0) + (at.x - p.pos.x) * side * 0.3 - (far - 16.0).abs() * 0.25
            };
            let best = world
                .mates(me)
                .filter(|(q, _)| *q != me && !q.is_multiple_of(11))
                .max_by(|a, b| open(a.0).total_cmp(&open(b.0)));
            if let Some((_, mate)) = best {
                return Want {
                    make: Make::Pass {
                        to: mate.pos + mate.vel * 0.5,
                        lofted: false,
                    },
                    go: Vec3::X * side,
                    ..Want::default()
                };
            }
        }
        return Want {
            go: (goal - p.pos).normalize_or_zero(),
            ..walk(goal, press > 6.0)
        };
    }
    let soon = ball.pos + ball.vel * 0.45;
    if world.nearest(team, soon) == me {
        let theirs = world.owner.is_some_and(|q| usize::from(q) / 11 != team);
        let mut want = walk(soon.with_y(0.0), true);
        want.go = (soon - p.pos).with_y(0.0).normalize_or_zero();
        if theirs && (ball.pos - p.pos).length() < 1.5 && world.tick.is_multiple_of(50) {
            want.make = Make::Tackle;
        }
        return want;
    }
    walk(post, false)
}

fn keeper(world: &World, me: usize, side: f32, walk: impl Fn(Vec3, bool) -> Want) -> Want {
    let p = &world.players[me];
    if p.act == Act::Hold {
        let mate = world.nearest(me / 11, p.pos + Vec3::X * side * 22.0);
        let make = Make::Pass {
            to: world.players[mate].pos,
            lofted: true,
        };
        return Want {
            make: if p.since > 90 { make } else { Make::Nothing },
            ..Want::default()
        };
    }
    let line = Vec3::new(-HALF_LENGTH * side, 0.0, 0.0);
    let to = (world.ball.pos - line).with_y(0.0);
    let out = (to.length() * 0.12).clamp(0.6, SPOT * 0.7);
    if to.length() < 9.0 && world.ball.vel.length() < 8.0 {
        return walk(world.ball.pos.with_y(0.0), true);
    }
    walk(line + to.normalize_or_zero() * out, false)
}

/// Keepers react to a shot by themselves, whoever leads the team.
pub fn save(world: &mut World, me: usize) {
    let side = world.attacks(me / 11);
    let ball = world.ball;
    let line = -HALF_LENGTH * side;
    let p = &mut world.players[me];
    let toward = -ball.vel.x * side;
    if !matches!(p.act, Act::Move) || toward < 9.0 || p.rest > 0 {
        return;
    }
    let time = (p.pos.x - ball.pos.x).abs() / toward;
    if !(0.06..0.55).contains(&time) || (ball.pos.x - line) * side < 0.0 {
        return;
    }
    let then = ball.ahead((time * 60.0) as u32);
    if then.pos.z.abs() > GOAL_HALF + 0.8 || then.pos.y > 2.9 {
        return;
    }
    let across = then.pos.z - p.pos.z;
    let meet = Meet {
        part: crate::body::Part::BothHands,
        tick: (time * 60.0) as u16,
        at: then.pos,
        ..Meet::default()
    };
    if across.abs() < 0.7 {
        p.begin(Act::Catch, meet);
    } else {
        p.begin(Act::Dive, meet);
        // To the keeper's own left or right.
        p.variant = u8::from(across * side > 0.0);
        p.vel = Vec3::new(0.0, 0.0, (across / time).clamp(-6.5, 6.5));
    }
}
