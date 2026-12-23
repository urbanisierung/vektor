//! The five bell wardens and the Escapement: one idea each. None is hurt until its works lie open, and what opens them
//! is light or shade at the right moment. A third of its health is one phase; an opening costs it half of that at most.

use super::{
    Asks, Foe, act,
    body::flat,
    kinds::{MOVES, Shape, moves},
};
use crate::{
    hero::{Act, HEIGHT, Hero},
    light::{Hour, Light},
    maths::sqrt,
    now::Now,
};
use netplay::glam::Vec3;

/// Where one stands. The places set these: `Built::arenas`.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Arena {
    /// On the floor, in the middle.
    pub at: Vec3,
    pub yaw: f32,
    /// It wakes when she comes nearer than this, and gives up at one and a half times that.
    pub radius: f32,
    /// What the Rake can get stuck in, x and z: masts, posts.
    pub posts: [Option<(f32, f32)>; 4],
}

/// Ticks that its works lie open.
const OPEN: u16 = 270;
/// Ticks in which the Dipper drinks, and ticks after which the Escapement turns the light again.
const DRINK: u16 = 170;
const TURNS: u8 = 7;
/// A shadow is never looked for farther away than this.
const SHADOW: f32 = 9.0;

/// 0, 1, 2: how often it has been brought down.
pub fn phase(foe: &Foe) -> u8 {
    u8::from(foe.health < 0.67) + u8::from(foe.health < 0.34)
}

/// The Sinker carries lamps until its last phase.
pub fn shines(foe: &Foe) -> bool {
    foe.bell() == Hour::Midnight && phase(foe) < 2 && !foe.broken()
}

fn is(foe: &Foe, i: u8) -> bool {
    foe.act == act::MOVE + i
}

/// Whether a blow gets into its works.
pub fn open(foe: &Foe) -> bool {
    let stage = foe.moving().map_or(0, |m| m.1);
    foe.act == act::OPEN
        || match foe.bell() {
            Hour::Held => foe.held && stage == 1,
            Hour::Six => is(foe, moves::SNUFF) && stage > 0,
            Hour::Nine => foe.held && foe.act == act::DRINK,
            Hour::Noon => foe.held && is(foe, moves::ROLL) && stage == 1,
            Hour::Dusk => false,
            Hour::Midnight => stage == 2,
        }
}

/// Sixths of its health: what one opening can cost it.
const PARTS: f32 = 6.0;

fn part(health: f32) -> u8 {
    // A hair less than whole counts as whole.
    libm::ceilf(health * PARTS - 0.01) as u8
}

/// What of a blow gets through.
pub fn take(foe: &Foe, hard: f32) -> f32 {
    if !open(foe) {
        return 0.0;
    }
    hard.min(foe.health - f32::from(part(foe.health) - 1) / PARTS)
}

/// After a blow: when that was all that this opening gives, it wrenches itself shut and goes on, faster. A held one
/// does so once it wakes.
pub fn shut(foe: &mut Foe, before: f32) {
    if part(foe.health) < part(before) {
        foe.become_(act::STAGGER);
        foe.count = 0;
    }
}

/// The light is back on it. What shade cut short has jammed.
pub fn woke(foe: &mut Foe) {
    let jams = match foe.bell() {
        Hour::Held => foe.moving().is_some_and(|m| m.1 < 2),
        Hour::Nine => foe.act == act::DRINK,
        Hour::Noon => is(foe, moves::ROLL) && foe.moving().is_some_and(|m| m.1 == 1),
        _ => false,
    };
    if jams {
        foe.become_(act::OPEN);
    }
}

/// From her feet to the end of her shadow.
fn cast(sun: Vec3) -> Vec3 {
    let long = HEIGHT * flat(sun).length() / sun.y.max(0.02);
    -flat(sun).normalize_or_zero() * long.min(SHADOW)
}

/// Where she has to stand so that her shadow ends at `post`.
pub(super) fn under(sun: Vec3, post: Vec3) -> Vec3 {
    post - cast(sun)
}

/// Where the shadow of her head falls.
fn shadow(now: &Now<'_>, hero: &Hero) -> Vec3 {
    let tip = hero.pos + cast(now.light.sun());
    tip.with_y(now.height(tip.x, tip.z).max(hero.pos.y - 1.0))
}

pub fn live(foe: &mut Foe, now: &Now<'_>, hero: &mut Hero, bright: bool, asks: &mut Asks) {
    let Some(arena) = now.valley.arenas[foe.bell() as usize] else {
        return;
    };
    if foe.act == act::BROKEN {
        return;
    }
    let spec = foe.spec();
    // Not from the stairs far below.
    let away = flat(hero.pos - arena.at)
        .length()
        .max((hero.pos.y - arena.at.y).abs());
    let left = away > arena.radius * 1.5 || hero.act == Act::Down;
    if left && foe.act != act::SLEEP {
        // Back to its place, and whole again.
        foe.health = 1.0;
        if spec.run == 0.0 || foe.steer(now, arena.at, spec.walk) < 1.0 {
            foe.become_(act::SLEEP);
        } else if foe.act != act::WALK {
            foe.become_(act::WALK);
        }
        return;
    }
    let bold = u16::from(phase(foe));
    match foe.act {
        act::SLEEP => {
            foe.count = 0;
            if away < arena.radius && !left {
                foe.become_(act::NOTICE);
            }
        }
        act::NOTICE => {
            foe.face(hero.pos, spec.turn);
            if foe.since > 100 {
                foe.become_(act::CHASE);
            }
        }
        act::CHASE => fight(foe, now, hero, bright, asks),
        act::DRINK => {
            foe.go(now, Vec3::ZERO);
            foe.face(hero.pos, spec.turn * 0.4);
            if hero
                .tools
                .blow
                .is_some_and(|b| b.force >= 2.0 && foe.reached(&b))
            {
                foe.become_(act::OPEN);
            } else if foe.since > DRINK {
                foe.begin(moves::FLASH);
            }
        }
        act::STAGGER => {
            foe.go(now, Vec3::ZERO);
            if foe.since > 80 {
                foe.begin(if spec.run == 0.0 {
                    moves::RING
                } else {
                    moves::STAMP
                });
            }
        }
        act::OPEN => {
            foe.go(now, Vec3::ZERO);
            if foe.since > OPEN - 30 * bold {
                foe.become_(act::CHASE);
            }
        }
        act::WALK => foe.become_(act::CHASE),
        _ => {
            let before = foe.moving();
            let rake = is(foe, moves::RAKE);
            let aim = foe.aim;
            if foe.bell() == Hour::Held && matches!(before, Some((_, 0))) {
                // Turns in steps, once per beat.
                if foe.since.is_multiple_of(22) {
                    foe.face(hero.pos, 60.0);
                    foe.aim = hero.pos;
                }
            } else {
                foe.carry_on(now, hero);
            }
            if rake {
                foe.aim = match foe.moving() {
                    Some((i, 0)) if foe.since + super::kinds::COMMITS < MOVES[i].wind => {
                        shadow(now, hero)
                    }
                    _ => aim,
                };
                let lands = matches!((before, foe.moving()), (Some((_, 1)), Some((_, 1))));
                let near = |p: &(f32, f32)| {
                    let (x, z) = (p.0 - aim.x, p.1 - aim.z);
                    sqrt(x * x + z * z) < 1.9
                };
                if lands && arena.posts.iter().flatten().any(near) {
                    foe.become_(act::OPEN);
                }
            }
            if foe.act == act::OPEN && foe.bell() == Hour::Noon {
                // A wall alone does not topple this one.
                foe.act = act::STAGGER;
            }
            if foe.act == act::CHASE {
                foe.waits = foe.waits.min(34 - 12 * bold as u8);
            }
        }
    }
}

/// Chooses what to do next.
fn fight(foe: &mut Foe, now: &Now<'_>, hero: &Hero, bright: bool, asks: &mut Asks) {
    let spec = foe.spec();
    let d = flat(hero.pos - foe.pos).length();
    if foe.waits > 0 {
        close_in(foe, now, hero.pos, d);
        return;
    }
    let every = |n: u8| foe.count > 0 && foe.count.is_multiple_of(n);
    let next = match foe.bell() {
        Hour::Held => {
            if phase(foe) > 0 && foe.count >= TURNS && !now.light.turning() {
                foe.count = 0;
                // Round the clock, but only to where light still reaches it: it would hold itself.
                asks.turn = (1..5)
                    .filter_map(|i| Hour::from_u8((now.light.to as u8 + i) % 5))
                    .find(|to| {
                        let light = Light {
                            from: *to,
                            to: *to,
                            left: 0,
                        };
                        light.open(now.valley, foe.heart(), now.lights)
                    });
            }
            Some([moves::SWEEP, moves::DROP, moves::RING][usize::from(foe.count) % 3])
        }
        // Two blows, or only one, before it reaches for the lamp again.
        Hour::Six if matches!(foe.count % 8, 2 | 5 | 7) => {
            // Puts out the light nearest to it: hers, on her belt or where she has set it down.
            let lamp = now.lights.glows().iter().map(|g| g.from).min_by(|a, b| {
                a.distance_squared(foe.pos)
                    .total_cmp(&b.distance_squared(foe.pos))
            });
            foe.aim = lamp.map_or(hero.pos, |l| l.with_y(l.y.min(hero.pos.y.max(foe.pos.y))));
            Some(moves::SNUFF)
        }
        Hour::Nine if every(3) => {
            foe.count += 1;
            foe.become_(act::DRINK);
            return;
        }
        // Blind to whoever throws no shadow.
        Hour::Dusk if !bright => None,
        _ => {
            let fits =
                |i: &&u8| (MOVES[usize::from(**i)].near..MOVES[usize::from(**i)].far).contains(&d);
            let many = spec.moves.iter().filter(fits).count().max(1);
            spec.moves
                .iter()
                .filter(fits)
                .nth(usize::from(foe.count) % many)
                .copied()
        }
    };
    match next {
        Some(i) => {
            // Has to look that way first, unless it strikes all round.
            let round = matches!(MOVES[usize::from(i)].shape, Shape::Ring { .. })
                || matches!(MOVES[usize::from(i)].shape, Shape::Arc { half, .. } if half > 3.0);
            let off = super::angle(foe.yaw, crate::hero::facing(flat(hero.pos - foe.pos))).abs();
            if round || off < 0.4 || spec.run == 0.0 {
                foe.begin(i);
            } else {
                foe.face(hero.pos, spec.turn);
            }
        }
        // It looks where it saw her last, but only while it does not see her.
        None if foe.bell() == Hour::Dusk && !bright => close_in(foe, now, foe.aim, d),
        None => close_in(foe, now, hero.pos, d),
    }
}

fn close_in(foe: &mut Foe, now: &Now<'_>, to: Vec3, d: f32) {
    let spec = foe.spec();
    if d > spec.stand && spec.run > 0.0 {
        foe.steer(now, to, spec.run);
    } else {
        foe.face(to, spec.turn);
        foe.go(now, Vec3::ZERO);
    }
}
