//! A plain fighter for tests and balance: steps aside when it sees a blow coming, strikes while a warden gets back up,
//! and knows the one trick that each bell warden asks for.

use super::{
    Foe, Kind, act, bells,
    body::{ahead, flat},
    kinds::{MOVES, Shape, moves},
};
use crate::{
    Valley, World, button,
    hero::{Act, LampIs},
    light::Hour,
    maths::hash,
};
use core::f32::consts::TAU;
use netplay::{Input, glam::Vec3};

/// One tick against foe `i`. `skill` 0..1: how many of the blows it reacts to.
pub fn fight(world: &World, valley: &Valley, i: usize, skill: f32, tick: u32) -> Input {
    let (hero, foe) = (&world.hero, &world.foes.list[i]);
    let to = flat(foe.pos - hero.pos);
    let d = (to.length() - foe.spec().radius).max(0.0);
    let mut input = Input {
        yaw: (crate::hero::facing(to) / TAU * 65536.0) as i32 as u16,
        ..Input::default()
    };
    if hero.act == Act::Down || foe.kind == Kind::None {
        return input;
    }
    if hero.tools.lock != Some(i as u8) && d < 14.0 && tick.is_multiple_of(2) {
        input.buttons |= button::LOCK;
        return input;
    }
    let weak = match foe.kind {
        Kind::Bell => bells::open(foe),
        // From behind or while it is down.
        Kind::Roller => foe.act == act::OPEN || ahead(foe.yaw).dot(to) > 0.0,
        Kind::CrowScarer => true,
        _ => {
            foe.held
                || matches!(foe.act, act::STAGGER | act::OPEN | act::REST | act::WALK)
                || foe.moving().is_some_and(|m| m.1 == 2)
        }
    };
    if matches!(hero.act, Act::Strike | Act::Heavy) {
        // A second one right after the first.
        input.buttons |=
            button::STRIKE * u16::from(weak && d < 1.6 && hero.since > 14 && hero.since < 20);
        return input;
    }
    if dodges(world, foe, i, skill, tick, &mut input) {
        return input;
    }
    if foe.kind == Kind::Bell && trick(world, valley, foe, d, tick, &mut input) {
        return input;
    }
    if hero.spent || (hero.breath < 2.5 && hero.tools.charge() == 0.0) {
        // Gets her breath back out of reach.
        input.y = if d < 6.0 { -127 } else { 0 };
        return input;
    }
    if weak {
        near(world, d, tick, &mut input);
    } else {
        keep(foe, d, &mut input);
    }
    input
}

/// Goes there and strikes: a light blow with every press, so press and let go.
fn near(world: &World, d: f32, tick: u32, input: &mut Input) {
    input.y = if d > 1.0 { 127 } else { 0 };
    if d > 2.0 && world.hero.breath > 5.0 {
        input.buttons |= button::SPRINT;
    }
    if d < 1.4 && tick.is_multiple_of(2) {
        input.buttons |= button::STRIKE;
    }
}

/// Stays just out of reach and moves to the side.
fn keep(foe: &Foe, d: f32, input: &mut Input) {
    let room = if foe.spec().moves.contains(&moves::CHARGE) {
        6.0
    } else {
        2.8
    };
    input.y = if d > room + 1.0 {
        127
    } else if d < room {
        -127
    } else {
        0
    };
    input.x = 50;
}

/// Out of the way of what is about to land.
fn dodges(world: &World, foe: &Foe, i: usize, skill: f32, tick: u32, input: &mut Input) -> bool {
    let hero = &world.hero;
    let awake = |b: &&super::Bolt| b.left > 0 && !b.held && !b.ours;
    let coming = world.foes.bolts.iter().filter(awake).any(|b| {
        let to = hero.pos + Vec3::Y - b.pos;
        to.length() < 5.0 && to.dot(b.vel) > 0.0
    });
    if coming && hash((tick / 40) as i32, 1, 7) < skill {
        input.buttons |= button::GUARD;
        return true;
    }
    let Some((k, stage)) = foe.moving().filter(|_| !foe.held) else {
        return false;
    };
    let m = &MOVES[k];
    // The same answer for the whole of this move.
    let begun = tick.wrapping_sub(foe.since.into());
    if hash((begun / 2) as i32, i as i32, 9) >= skill {
        return false;
    }
    let soon = stage == 0 && foe.since + 9 >= m.wind;
    let to = flat(foe.pos - hero.pos).length();
    match m.shape {
        Shape::Ring { reach } => {
            let front = reach * f32::from(foe.since.saturating_sub(m.wind)) / f32::from(m.hit);
            if stage == 1 && (to - front).abs() < 3.2 && to > front - 0.5 {
                input.buttons |= button::JUMP;
                return true;
            }
            false
        }
        Shape::Body if stage < 2 && (soon || stage == 1) && to < 12.0 => {
            let comes = flat(hero.pos - foe.pos).dot(ahead(foe.yaw)) > -0.5;
            if !comes {
                return false;
            }
            input.x = 127;
            if to < 5.5 {
                input.buttons |= button::DODGE * u16::from(tick.is_multiple_of(2));
            } else {
                input.buttons |= button::SPRINT;
            }
            true
        }
        Shape::Arc { reach, .. } | Shape::Spot { radius: reach } if soon => {
            let hits = matches!(m.shape, Shape::Spot { .. }) || to < reach + 1.5;
            if hits && !hero.spent {
                input.x = 127;
                // Past a narrow one, back from a wide one.
                let wide = matches!(m.shape, Shape::Arc { half, .. } if half > 0.6);
                input.y = if wide && foe.kind != Kind::Bell {
                    -90
                } else {
                    30
                };
                input.buttons |= button::DODGE * u16::from(tick.is_multiple_of(2));
                return true;
            }
            false
        }
        _ => false,
    }
}

/// What opens each of the large ones. True when it has decided what to do.
fn trick(world: &World, valley: &Valley, foe: &Foe, d: f32, tick: u32, input: &mut Input) -> bool {
    let hero = &world.hero;
    let open = bells::open(foe);
    let planted = hero.tools.parasol;
    let press = tick.is_multiple_of(2);
    match foe.bell() {
        // Shade at the right moment: plant the parasol at its foot, and take it away again.
        Hour::Held | Hour::Nine | Hour::Noon => {
            let now = match foe.bell() {
                Hour::Held => foe.moving().is_some_and(|m| m.1 == 0),
                Hour::Nine => foe.act == act::DRINK,
                _ => false,
            };
            let done = if foe.held { !open } else { !now };
            let far = planted.map_or(0.0, |p| flat(p - hero.pos).length());
            let stuck =
                foe.held && !open || foe.bell() != Hour::Noon && done || foe.since > 60 && now;
            if let Some(foot) = planted.filter(|_| stuck) {
                if far > 2.5 {
                    go(input, hero.pos, foot);
                } else {
                    input.buttons |= button::PARASOL * u16::from(press);
                }
                return true;
            }
            if foe.bell() == Hour::Noon {
                // In its way, long before it comes.
                if planted.is_none() && !open && d > 3.0 {
                    input.buttons |= button::PARASOL * u16::from(press);
                    return true;
                }
                if let Some(foot) = planted.filter(|_| !open) {
                    // Behind the parasol, seen from the warden.
                    let out = flat(foot - foe.pos).normalize_or_zero();
                    go(input, hero.pos, foot + out * 2.4);
                    return true;
                }
                return false;
            }
            if now && planted.is_none() {
                input.y = 127;
                input.buttons |= if d < 0.9 {
                    button::PARASOL * u16::from(press)
                } else {
                    button::SPRINT
                };
                return true;
            }
            false
        }
        // The lamp as bait: it burns until the arm is out, then it goes dark.
        Hour::Six => {
            let wants = !open;
            if hero.lamp_on != wants && hero.tools.lamp == LampIs::OnBelt {
                input.buttons |= button::LAMP * u16::from(press);
                return true;
            }
            false
        }
        // So that the shadow of her head falls on a post.
        Hour::Dusk => {
            let sun = world.light.sun();
            let Some(post) = nearest_post(world, valley, foe) else {
                return false;
            };
            if open {
                return false;
            }
            go(input, hero.pos, bells::under(sun, post));
            true
        }
        Hour::Midnight => {
            if bells::phase(foe) == 2 && !hero.lamp_on {
                input.buttons |= button::LAMP * u16::from(press);
                return true;
            }
            false
        }
    }
}

fn nearest_post(world: &World, valley: &Valley, foe: &Foe) -> Option<Vec3> {
    let hero = world.hero.pos;
    let arena = valley.arenas[foe.bell() as usize]?;
    let posts = arena.posts.into_iter().flatten();
    posts.map(|(x, z)| Vec3::new(x, hero.y, z)).min_by(|a, b| {
        a.distance_squared(hero)
            .total_cmp(&b.distance_squared(hero))
    })
}

/// Walks to a point whatever it faces.
fn go(input: &mut Input, from: Vec3, to: Vec3) {
    let way = flat(to - from);
    if way.length() > 0.4 {
        input.yaw = (crate::hero::facing(way) / TAU * 65536.0) as i32 as u16;
        input.y = 127;
    }
}
