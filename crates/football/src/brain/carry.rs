//! With the ball: shoot, pass, run or clear, whatever is worth most. Values are chances of a goal, see `sight::worth`.

use super::sight::{self, along_grass, chance, flat, goal_of, in_the_air, on_pitch, worth};
use super::{Level, Task};
use crate::World;
use crate::body::{Act, Make, Stance, Trick};
use crate::maths::{along, cos, exp, sin};
use crate::pitch::{GOAL_HALF, HALF_LENGTH, HALF_WIDTH, in_box};
use crate::team::{Setup, plan, skill};
use crate::touch::Dice;
use netplay::glam::Vec3;

/// Playing it at once is harder than it looks.
const AT_ONCE: f32 = 0.88;

/// What somebody with the ball has decided.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Choice {
    pub make: Make,
    pub go: Vec3,
    pub sprint: bool,
    pub stance: Stance,
    /// For whom the pass is.
    pub mate: Option<u8>,
    pub dbg: [f32; 4],
    pub tops: [f32; 6],
    pub sures: [f32; 6],
}

/// `at`: where the ball will be played from. `first`: it is still on its way to `me`.
pub fn decide(
    world: &World,
    dice: &mut Dice,
    setup: &Setup,
    me: usize,
    at: Vec3,
    first: bool,
    level: &Level,
) -> Choice {
    let team = me / 11;
    let p = world.players[me];
    let skills = &setup.teams[team].squad[usize::from(p.shirt)];
    let plans = world.plans[team];
    let side = world.attacks(team);
    let goal = goal_of(world, team);
    let from = flat(at);
    let pressed = p.pressed;
    // Bad judges are off by more.
    let blur = level.blur * (1.5 - skills[skill::VISION]);
    let mut other = *dice;
    let mut noise = move || other.roll() * blur * sight::k(7);
    let _ = dice.roll();

    // Losing it here gives them this.
    let lose = |place: Vec3| sight::k(0) + sight::k(38) * worth(world, 1 - team, place);
    let patience = 0.5 + plans[plan::DIRECT];
    let range = flat(goal - from).length();
    let own_end = from.x * side < -HALF_LENGTH + 24.0;

    // Whoever has had it for long gets rid of it.
    let slow = (f32::from(world.minds.men[me].had) / 60.0 - sight::k(19)).clamp(0.0, 8.0);

    // Running on, or standing.
    let mut best = f32::MIN;
    let mut choice = Choice::default();
    let mut tops = [-9.0_f32; 6];
    let mut sures = [0.0_f32; 6];
    let ahead = flat(goal - from).normalize_or(Vec3::X * side);
    let old = world.minds.men[me].choice.go;
    let now = p.vel.normalize_or(along(p.yaw));
    for k in 0..17_usize {
        let long = k > 8;
        let (way, far) = if k == 8 {
            (Vec3::ZERO, 0.0)
        } else {
            let turn = k as f32 * core::f32::consts::FRAC_PI_4;
            let (s, c) = (sin(turn), cos(turn));
            let way = Vec3::new(ahead.x * c - ahead.z * s, 0.0, ahead.x * s + ahead.z * c);
            (way, if long { 9.0 } else { sight::k(24) })
        };
        let to = from + way * far;
        if to.x.abs() > HALF_LENGTH - 1.0 || to.z.abs() > HALF_WIDTH - 0.8 {
            continue;
        }
        let time = sight::k(25) + far / 6.5 + 0.12 * (1.0 - way.dot(now)) + if first { 0.25 } else { 0.0 };
        let theirs = sight::first_of(world, 1 - team, to, 99);
        let good = 0.35 * (skills[skill::DRIBBLING] - 0.6);
        let sure = 1.0 / (1.0 + exp(-(theirs - time + sight::k(17) + good) / sight::k(16)));
        // It has to go well for longer than this one step.
        let sure = netplay::glam::FloatExt::lerp(sure, sure * sure * sure, sight::k(28));
        // Whoever stands with it gets nowhere.
        let still = if far == 0.0 { 0.75 } else { 1.0 };
        let mut value =
            sure * (sight::k(0) + worth(world, team, from + way * (if long { far } else { far * sight::k(27) })) * still) - (1.0 - sure) * lose(to);
        // Dribbling is not the game: passing is.
        value -= sight::k(18) + sight::k(11) * slow;
        value -= sight::k(26) * ((from.x - to.x) * side).max(0.0);
        // On the way that was chosen, unless there is a better one.
        value += 0.004 * way.dot(old);
        value += noise() * 0.6;
        if value > tops[0] {
            (tops[0], sures[0]) = (value, sure);
        }
        if value > best {
            best = value;
            let open = sight::first_of(world, 1 - team, from + way * 7.0, 99) > sight::k(41);
            choice = Choice {
                go: way * if own_end || far == 0.0 { 1.0 } else { 0.9 },
                sprint: open && far > 0.0 && way.dot(ahead) > 0.3 && p.breath > 0.25,
                stance: if far == 0.0 && pressed > 0.4 {
                    Stance::Shield
                } else {
                    Stance::Free
                },
                ..Choice::default()
            };
        }
    }

    // A shot.
    let mut xg = chance(world, team, from) * (0.65 + 0.6 * skills[skill::FINISHING]);
    xg *= 1.0 - 0.35 * pressed;
    let high = at.y > 1.25;
    if high {
        xg *= 0.4 + 0.3 * skills[skill::HEADING];
    } else if first {
        xg *= 0.7;
    }
    let shot = xg + noise();
    (tops[1], sures[1]) = (shot, xg);
    if range < 32.0 && shot > (level.greedy * sight::k(5)).max(best * sight::k(6)) {
        best = shot;
        choice = Choice {
            make: shoot(world, dice, me, from, xg, high, 1.5 - skills[skill::FINISHING]),
            go: ahead,
            ..Choice::default()
        };
    }

    let crosses = from.x * side > 28.0 && from.z.abs() > 12.0;
    // A pass to everybody, to the feet and into the way.
    let line = world.offside_line(team);
    let keeper = world.keeper(team);
    for j in team * 11..team * 11 + 11 {
        let q = world.players[j];
        if j == me || q.gone || q.leaves || matches!(q.act, Act::Fall | Act::Slide) {
            continue;
        }
        let about = flat(q.pos - from).length();
        if about < 3.0 || about > 62.0 {
            continue;
        }
        // Seen a little wrong: that is where offsides come from.
        let seen = noise() * 34.0;
        if (q.pos.x + q.vel.x * sight::k(39)) * side > line + 0.1 + seen && !world.referee.clean {
            continue;
        }
        let run = world.minds.men[j].task == Task::Run;
        let forward = Vec3::X * side;
        for kind in 0..4 {
            // Feet, into the run, high to the feet, high into the run.
            let into = kind & 1 == 1;
            let lofted = kind >= 2;
            if lofted && about < if crosses { 9.0 } else { 17.0 }
                || into && !run && q.vel.dot(forward) < 2.0
            {
                continue;
            }
            if j == keeper && (into || lofted || from.x * side > -10.0) {
                continue;
            }
            let time = 0.35 + about / if lofted { 19.0 } else { 14.0 };
            let lead = if into {
                q.vel.clamp_length_max(8.0) * (time + 0.35)
                    + (goal - q.pos).normalize_or_zero() * 2.5
            } else {
                q.vel.clamp_length_max(6.0) * time * 0.8
            };
            let to = on_pitch(flat(q.pos) + lead, 1.5);
            let way = if lofted {
                in_the_air(world, team, from, to, j)
            } else {
                along_grass(world, team, from, to, Some(j))
            };
            let skilled = skills[if lofted {
                skill::CROSSING
            } else {
                skill::PASSING
            }];
            let far = flat(to - from).length();
            let hits = 1.0
                - (0.004 + 0.010 * (1.0 - skilled))
                    * far
                    * (1.0 + pressed)
                    * if high { 2.5 } else { 1.0 };
            // The reckoning is too careful, as matches show.
            let bold = if lofted { 1.0 } else { sight::k(37) };
            let sure = netplay::glam::FloatExt::lerp(way.sure, crate::maths::sqrt(way.sure), 2.0 - 2.0 * bold)
                * if lofted && !crosses { sight::k(9) } else { 1.0 }
                * hits.max(0.1)
                * if first { sight::k(8) * AT_ONCE } else { 1.0 };
            let theirs = sight::first_of(world, 1 - team, to, 99);
            let free = ((theirs - way.time.max(0.4) + 0.3) / 1.2).clamp(0.0, 1.0);
            let gains = worth(world, team, to);
            let mut value =
                sure * (sight::k(0) + gains * (0.72 + 0.4 * free)) - (1.0 - sure) * lose(to);
            // The keeper is for need, a direct team looks ahead, the other one keeps the ball.
            value += 0.0045 * (sure - 0.55) * (1.6 - patience);
            value += 0.0002 * (to.x - from.x) * side * sure * (patience - 0.7);
            if j == keeper {
                value -= 0.004;
            }
            if usize::from(world.minds.teams[team].from) == j {
                value -= 0.0012; // not back and forth
            }
            value += noise();
            if value > tops[2 + kind] {
                (tops[2 + kind], sures[2 + kind]) = (value, sure);
            }
            if value > best {
                best = value;
                choice = Choice {
                    make: Make::Pass { to, lofted },
                    go: flat(to - from).normalize_or_zero() * 0.5,
                    mate: Some(j as u8),
                    dbg: [
                        sure,
                        kind as f32,
                        flat(to - from).length(),
                        if first { 1.0 } else { 0.0 },
                    ],
                    ..Choice::default()
                };
            }
        }
    }

    // Away with it.
    if in_box(from.x, from.z, -side) || own_end && (pressed > 0.4 || high) {
        let z = if from.z < 0.0 { -1.0 } else { 1.0 };
        let mut to = on_pitch(from + Vec3::new(42.0 * side, 0.0, z * 14.0), 4.0);
        // Close to the own line and in need: behind it, rather a corner than a goal.
        if from.x * side < -HALF_LENGTH + 8.0 && from.z.abs() > 5.0 && pressed > 0.5 {
            to = from + Vec3::new(-14.0 * side, 0.0, z * 9.0);
        }
        let risk = lose(from) * (0.25 + 0.5 * pressed);
        if best < 0.012 - 0.35 * risk || high && pressed > 0.2 {
            return Choice {
                make: Make::Pass { to, lofted: true },
                go: ahead,
                ..Choice::default()
            };
        }
    }

    // Somebody in front, one on one: a trick now and then.
    if choice.make == Make::Nothing
        && !first
        && p.act == Act::Move
        && (0.35..0.75).contains(&pressed)
    {
        let rival = world.players[world.nearest(1 - team, from)];
        let to = flat(rival.pos - from);
        let bold = level.tricks * skills[skill::DRIBBLING];
        if to.dot(choice.go) > 0.0 && rival.fooled == 0 && (dice.roll() + 1.0) * 0.5 < bold {
            let which = match (dice.roll() * 2.0) as i32 {
                -1 => Trick::Feint,
                1 => Trick::Roll,
                _ => Trick::StepOver,
            };
            let left = Vec3::new(ahead.z, 0.0, -ahead.x);
            let to = if to.dot(left) > 0.0 { -left } else { left };
            choice.make = Make::Trick { which, to };
        }
    }
    (choice.tops, choice.sures) = (tops, sures);
    choice
}

/// Where in the goal, and how.
fn shoot(world: &World, dice: &mut Dice, me: usize, from: Vec3, xg: f32, high: bool, poor: f32) -> Make {
    let team = me / 11;
    let side = world.attacks(team);
    let goal = goal_of(world, team);
    let keeper = world.players[world.keeper(1 - team)].pos;
    let range = flat(goal - from).length();
    let (a, b) = (dice.roll(), dice.roll());
    let out = (goal.x - keeper.x) * side;
    if !high && out > 5.0 && range > out + 6.0 && range < 30.0 && b > -0.4 {
        return Make::Chip {
            at: goal + Vec3::new(0.0, 1.2, a * 1.5),
        };
    }
    // The corner that the keeper leaves, now and then the other one.
    let shadow = from.z + (keeper.z - from.z) * range / (range - out).max(1.0);
    let mut z = if shadow > 0.0 { -1.0 } else { 1.0 };
    if a > 0.72 {
        z = -z;
    }
    // Nobody hits quite what they aim at, least of all in a hurry.
    let off = sight::k(45) * range * poor * (1.0 + world.players[me].pressed)
        * if high { sight::k(47) } else { 1.0 };
    let (c, d) = (dice.roll() * off, dice.roll() * off * 0.6);
    let near = 0.45 + 0.35 * (b + 1.0) * 0.5;
    let placed = !high && (13.0..24.0).contains(&range) && z * from.z < 0.0 && b > -0.2;
    Make::Shoot {
        at: Vec3::new(
            goal.x,
            (0.35 + 0.85 * (b + 1.0) * if high { 0.4 } else { 1.0 } + d).max(0.1),
            z * (GOAL_HALF - near) + c,
        ),
        power: if placed {
            0.55
        } else {
            (0.55 + range * 0.013 - xg * 0.2).clamp(0.4, 0.92)
        },
        curl: if placed { z * side * 0.8 } else { 0.0 },
    }
}
