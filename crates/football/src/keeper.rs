//! Keepers: where they stand, when they come out, what they save, whom they give it to. Owner: `brains`.

use crate::World;
use crate::ball::Ball;
use crate::body::{Act, Make, Meet, Part, Player, Want};
use crate::pitch::{GOAL_HALF, HALF_LENGTH, SPOT};
use crate::team::{SKILLS, skill};
use crate::touch::{Dice, Touch};
use netplay::glam::Vec3;

pub fn want(world: &World, me: usize, side: f32, walk: impl Fn(Vec3, bool) -> Want) -> Want {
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
        part: Part::BothHands,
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

/// The dive at a penalty of a shootout, at whichever goal they stand: a stub until keepers read the taker.
pub fn penalty(world: &mut World, _: &crate::team::Setup, me: usize) {
    let ball = world.ball;
    let guess = world.dice.roll();
    let p = &mut world.players[me];
    let side = -p.pos.x.signum();
    let toward = -ball.vel.x * side;
    if !matches!(p.act, Act::Move) || toward < 9.0 || p.rest > 0 {
        return;
    }
    let time = (p.pos.x - ball.pos.x).abs() / toward;
    if !(0.06..0.55).contains(&time) {
        return;
    }
    let then = ball.ahead((time * 60.0) as u32);
    let mut across = then.pos.z - p.pos.z;
    // Now and then the wrong way.
    if guess > 0.3 {
        across = -across;
    }
    let meet = Meet {
        part: Part::BothHands,
        tick: (time * 60.0) as u16,
        at: then.pos,
        ..Meet::default()
    };
    if across.abs() < 0.7 {
        p.begin(Act::Catch, meet);
    } else {
        p.begin(Act::Dive, meet);
        p.variant = u8::from(across * side > 0.0);
        p.vel = Vec3::new(0.0, 0.0, (across / time).clamp(-6.5, 6.5));
    }
}

/// Whether the hands of a keeper who dives or catches get the ball in this tick.
pub fn hands(
    p: &mut Player,
    ball: &mut Ball,
    skills: &[f32; SKILLS],
    dice: &mut Dice,
) -> Option<Touch> {
    // Arms' length around where the dive has brought the body.
    let hands = p.pos + Vec3::Y * 1.0;
    if (ball.pos - hands).length() >= 1.15 {
        return None;
    }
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
    Some(Touch::Kicked(hard))
}
