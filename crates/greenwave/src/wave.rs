//! The green wave: lights and cross traffic, both from the tick alone.

use crate::course::{Course, Junction};
use netplay::glam::{Vec2, Vec3};
use netplay::{DT, TICK_HZ};
use racing::contact::Block;

/// How much slower than the ideal line the green travels: a clean drive without boost keeps up with it, a
/// boost runs ahead of it and into the red.
pub const PACE: f32 = 1.17;
/// Ticks of a whole cycle, and of it green and amber; the rest is red.
pub const CYCLE: u32 = 24 * TICK_HZ;
pub const GREEN: u32 = 8 * TICK_HZ;
pub const AMBER: u32 = 2 * TICK_HZ;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Light {
    Red = 0,
    Amber = 1,
    Green = 2,
}

/// Ticks into the cycle of this light, `tick` ticks after the start. 0: it has just turned green.
fn clock(junction: &Junction, tick: u32) -> u32 {
    (tick + CYCLE - junction.late % CYCLE) % CYCLE
}

pub fn light(junction: &Junction, tick: u32) -> Light {
    match clock(junction, tick) {
        t if t < GREEN => Light::Green,
        t if t < GREEN + AMBER => Light::Amber,
        _ => Light::Red,
    }
}

/// What drives across, by kind: a cab, a van, a bus. Half of the body, m.
pub const KINDS: [Vec3; 3] = [
    Vec3::new(0.95, 0.75, 2.4),
    Vec3::new(1.05, 1.2, 2.9),
    Vec3::new(1.27, 1.55, 6.1),
];
/// Per junction at most: one from each side.
pub const LANES: usize = 2;
/// m/s, and how far to both sides of the course they are there, m.
const SPEED: f32 = 11.0;
pub const REACH: f32 = 52.0;
/// Ticks for the whole way over.
const OVER: u32 = (2.0 * REACH / SPEED / DT) as u32;
/// Beside the middle of their street, m.
const LANE: f32 = 2.6;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Vehicle {
    pub kind: usize,
    pub block: Block,
}

fn dice(junction: usize, lane: usize, turn: u32) -> u32 {
    let mut x = (junction as u32) << 8 ^ (lane as u32) << 4 ^ turn;
    x = (x ^ x >> 16 ^ 0x9e37_79b9).wrapping_mul(0x21f0_aaad);
    x = (x ^ x >> 15).wrapping_mul(0x735a_2d97);
    x ^ x >> 15
}

/// What crosses at junction `i` in `lane` now. Only while its light is red, and gone before it is green.
pub fn traffic(course: &Course, i: usize, lane: usize, tick: u32) -> Option<Vehicle> {
    let j = &course.junctions[i];
    if !j.through {
        return None;
    }
    let now = clock(j, tick);
    // The round tells one red from the next.
    let round = tick.saturating_sub(now) / CYCLE;
    let luck = dice(i, lane, round);
    if luck % 100 >= 55 {
        return None;
    }
    let room = CYCLE - GREEN - AMBER - OVER;
    let since = now.checked_sub(GREEN + AMBER + (luck >> 8) % room)?;
    if since >= OVER {
        return None;
    }
    let kind = [0, 0, 0, 1, 1, 2][(luck >> 20) as usize % 6];
    let half = KINDS[kind];
    let ahead = if lane == 0 { j.across } else { -j.across };
    let right = Vec2::new(-ahead.y, ahead.x);
    let at = ahead * (since as f32 * DT * SPEED - REACH)
        + right * if course.left { -LANE } else { LANE };
    let place = |s: f32| course.road.at(s, 0.0).0.y;
    Some(Vehicle {
        kind,
        block: Block {
            pos: Vec3::new(j.pos.x + at.x, place(j.s) + half.y + 0.25, j.pos.z + at.y),
            vel: Vec3::new(ahead.x, 0.0, ahead.y) * SPEED,
            ahead,
            half,
        },
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn at_the_pace_of_the_wave_every_light_is_green() {
        let course = Course::of(0);
        // Behind the front of the green by up to 7 s.
        for behind in [0, 3 * TICK_HZ, 7 * TICK_HZ] {
            for j in &course.junctions {
                assert_eq!(light(j, j.late + behind), Light::Green, "{} m", j.s);
            }
        }
        // It travels: from one end of the course to the other in about three and a half minutes, never back.
        assert!(course.junctions.windows(2).all(|j| j[0].late < j[1].late));
        let last = course.junctions[course.junctions.len() - 1].late / TICK_HZ;
        assert!((170..230).contains(&last), "{last} s");
        // Standing in front of one of them, one sees everything.
        let seen = |l| {
            (0..CYCLE)
                .filter(|t| light(&course.junctions[9], *t) == l)
                .count() as u32
        };
        assert_eq!(seen(Light::Green), GREEN);
        assert_eq!(seen(Light::Amber), AMBER);
    }

    #[test]
    fn traffic_is_on_the_course_only_at_red() {
        let course = Course::of(0);
        let mut met = 0;
        for i in 0..course.junctions.len() {
            for tick in (0..CYCLE * 4).step_by(7) {
                for lane in 0..LANES {
                    let Some(v) = traffic(&course, i, lane, tick) else {
                        continue;
                    };
                    met += 1;
                    assert!(course.junctions[i].through);
                    assert_eq!(light(&course.junctions[i], tick), Light::Red);
                    assert_eq!(traffic(&course, i, lane, tick), Some(v));
                }
            }
        }
        assert!(met > 500, "{met}");
    }
}
