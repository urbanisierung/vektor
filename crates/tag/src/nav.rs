//! Ways through the courtyard for the bots: places, links between them, and how to run a link.
//! `cargo run --release -p tag --example nav` finds the links by running them and writes
//! `nav_links.rs`. Do that after every change to the level or the movement; a test complains.

use crate::{
    Solids, button,
    movement::{Move, Runner},
    nav_links::LINKS,
};
use netplay::{
    Input,
    glam::{Vec2, Vec3, vec3},
};

const fn p(x: f32, y: f32, z: f32) -> Vec3 {
    vec3(x, y, z)
}

pub const PLACES: [Vec3; 122] = [
    // plaza
    p(-14.5, 0.0, -6.0),
    p(-14.5, 0.0, 2.0),
    p(-8.0, 0.0, -13.0),
    p(-8.0, 0.0, 1.0),
    p(-8.0, 0.0, 9.8),
    p(0.0, 0.0, 0.0),
    p(0.0, 0.0, -13.5),
    p(0.0, 0.0, 12.0),
    p(5.0, 0.0, -13.0),
    p(5.0, 0.0, 0.0),
    p(10.0, 0.0, -5.0),
    p(10.5, 0.0, -11.5),
    p(15.0, 0.0, -6.0),
    p(15.0, 0.0, 2.0),
    p(11.4, 0.0, -2.5),
    p(5.5, 0.0, 12.0),
    p(9.5, 0.0, 12.0),
    p(13.0, 0.0, 6.2),
    p(16.0, 0.0, 12.0),
    p(-11.4, 0.0, -14.0),
    p(-12.0, 0.0, 11.5),
    p(-19.5, 0.0, 0.5),
    p(-15.5, 0.0, 10.5),
    p(-10.0, 0.0, -21.0),
    p(2.0, 0.0, -21.0),
    p(14.0, 0.0, -21.0),
    p(-10.0, 0.0, -16.0),
    p(2.0, 0.0, -16.0),
    p(14.0, 0.0, -16.0),
    p(-19.5, 0.0, -10.7),
    p(-19.5, 0.0, -14.7),
    p(-15.5, 0.0, -10.7),
    p(-19.5, 0.0, 11.5),
    p(18.2, 0.0, -10.0),
    // blocks beside the terraces
    p(3.7, 1.5, 16.0),
    p(4.3, 1.5, -8.0),
    p(-4.3, 1.5, 8.0),
    p(-19.0, 1.5, -3.0),
    // north terrace
    p(-22.0, 3.0, -18.5),
    p(-16.0, 3.0, -18.5),
    p(-10.0, 3.0, -18.5),
    p(-4.0, 3.0, -18.5),
    p(0.0, 3.0, -17.7),
    p(5.0, 3.0, -18.5),
    p(10.5, 3.0, -18.0),
    p(16.0, 3.0, -18.5),
    p(22.0, 3.0, -18.5),
    p(16.4, 3.0, -22.75),
    // west terraces
    p(-20.0, 3.0, -12.0),
    p(-18.0, 3.0, -14.0),
    p(-18.0, 3.0, -8.5),
    p(-23.4, 3.0, -5.4),
    p(-20.0, 3.0, -5.0),
    p(-23.4, 3.0, 6.2),
    p(-20.0, 3.0, 10.0),
    p(-20.0, 3.0, 15.0),
    p(-17.7, 3.0, 5.6),
    p(-18.0, 4.75, 7.0),
    // south terrace
    p(-21.0, 3.0, 18.5),
    p(-12.0, 3.0, 18.0),
    p(-6.0, 3.0, 18.5),
    p(0.0, 3.0, 18.0),
    p(4.0, 3.0, 18.0),
    p(9.5, 3.0, 21.0),
    p(13.0, 3.0, 18.0),
    p(18.0, 3.0, 18.0),
    // east terrace
    p(18.3, 3.0, 8.0),
    p(18.3, 3.0, 0.5),
    p(18.0, 3.0, -2.5),
    p(22.0, 3.0, -1.0),
    p(18.0, 3.0, -8.5),
    p(18.0, 3.0, -13.0),
    p(19.0, 4.75, 14.0),
    p(20.5, 4.75, -6.0),
    p(17.6, 3.0, 15.8),
    // islands, stones, the low bridge
    p(0.0, 3.0, 8.5),
    p(-1.65, 3.0, 7.0),
    p(1.65, 3.0, 7.0),
    p(-3.0, 3.0, 6.25),
    p(0.0, 3.0, 10.5),
    p(0.0, 3.0, -8.5),
    p(-1.65, 3.0, -7.0),
    p(1.65, 3.0, -7.0),
    p(3.0, 3.0, -8.5),
    p(0.0, 3.0, 14.0),
    p(7.5, 3.0, -8.5),
    p(12.5, 3.6, -8.5),
    p(-10.0, 3.0, -8.5),
    p(-3.0, 3.0, 9.5),
    // north balcony
    p(-21.0, 6.5, -21.5),
    p(-14.0, 6.5, -21.0),
    p(-7.0, 6.5, -21.0),
    p(0.0, 6.5, -21.0),
    p(7.0, 6.5, -21.0),
    p(9.3, 6.5, -22.7),
    p(9.3, 6.5, -20.6),
    // the bridges between the balconies
    p(7.0, 6.5, -14.0),
    p(7.0, 6.5, -5.0),
    p(7.0, 6.5, 1.0),
    p(7.0, 6.5, 7.0),
    p(10.5, 6.5, 9.5),
    p(3.0, 6.5, 9.5),
    p(-3.0, 6.5, 9.5),
    p(-10.0, 6.5, 9.5),
    p(-16.0, 6.5, 9.5),
    // east balconies
    p(18.0, 6.5, 9.5),
    p(22.0, 6.5, 11.0),
    p(23.4, 6.5, 4.2),
    p(19.0, 6.5, 12.0),
    p(18.0, 6.5, 4.0),
    p(23.4, 6.5, -8.2),
    p(20.5, 6.5, -8.0),
    p(21.0, 6.5, -14.0),
    p(19.7, 6.5, -20.4),
    // south-west balcony and the long ramp
    p(-20.0, 6.5, 11.0),
    p(-20.0, 6.5, 17.0),
    p(-20.0, 6.5, 22.0),
    p(-12.0, 6.5, 22.0),
    p(-5.0, 6.5, 22.0),
    p(2.0, 4.75, 22.0),
    p(-18.0, 6.5, 8.6),
    p(-23.0, 6.5, 8.6),
];
pub const N: usize = PLACES.len();
pub const NONE: u8 = 255;

/// How to get along a link.
pub mod by {
    /// Straight on, also over an edge.
    pub const RUN: u8 = 0;
    /// Jump at edges and obstacles; walls beside the way are run along.
    pub const JUMP: u8 = 1;
    /// And kick off the wall towards the end.
    pub const KICK: u8 = 2;
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Link {
    pub from: u8,
    pub to: u8,
    pub by: u8,
    pub ticks: u8,
    /// The way touches the plaza.
    pub wet: bool,
    /// With a wall-run.
    pub wall: bool,
}

pub const fn link(from: u8, to: u8, by: u8, ticks: u8, wet: bool, wall: bool) -> Link {
    Link {
        from,
        to,
        by,
        ticks,
        wet,
        wall,
    }
}

/// The shortest ways between all places. In the dry ones the plaza is a long detour.
#[derive(Clone)]
pub struct Ways {
    /// Ticks.
    cost: [[u16; N]; N],
    /// The index of the first link.
    first: [[u16; N]; N],
}

const FAR: u16 = 20_000;
const WET: u16 = 1500;

impl Ways {
    pub fn new(dry: bool) -> Self {
        let mut ways = Self {
            cost: [[FAR; N]; N],
            first: [[u16::MAX; N]; N],
        };
        for (i, row) in ways.cost.iter_mut().enumerate() {
            row[i] = 0;
        }
        for (i, l) in LINKS.iter().enumerate() {
            let mut cost = u16::from(l.ticks) + if dry && l.wet { WET } else { 0 };
            if l.wall {
                // Shows off.
                cost = cost * 3 / 4;
            }
            let (a, b) = (usize::from(l.from), usize::from(l.to));
            if cost < ways.cost[a][b] {
                (ways.cost[a][b], ways.first[a][b]) = (cost, i as u16);
            }
        }
        for k in 0..N {
            for a in 0..N {
                let to = ways.cost[a][k];
                if to >= FAR {
                    continue;
                }
                for b in 0..N {
                    let cost = to + ways.cost[k][b];
                    if cost < ways.cost[a][b] {
                        (ways.cost[a][b], ways.first[a][b]) = (cost, ways.first[a][k]);
                    }
                }
            }
        }
        ways
    }

    pub fn ticks(&self, from: usize, to: usize) -> u16 {
        self.cost[from][to]
    }

    pub fn first(&self, from: usize, to: usize) -> Option<&'static Link> {
        LINKS.get(usize::from(self.first[from][to]))
    }
}

/// The place next to `pos`. Height counts more: it takes a detour.
pub fn nearest(pos: Vec3) -> usize {
    let mut best = (f32::INFINITY, 0);
    for (i, place) in PLACES.iter().enumerate() {
        let d = *place - pos;
        let far = d.x * d.x + d.z * d.z + d.y * d.y * 16.0;
        if far < best.0 {
            best = (far, i);
        }
    }
    best.1
}

/// As `nearest`, but not behind a wall, if there is another.
pub fn nearest_open(level: &Solids, pos: Vec3) -> usize {
    let first = nearest(pos);
    let eye = pos + Vec3::Y * 0.9;
    let far = |i: usize| {
        let d = PLACES[i] - pos;
        d.x * d.x + d.z * d.z + d.y * d.y * 16.0
    };
    let mut best = first;
    let mut limit = 0.0;
    for _ in 0..5 {
        let d = PLACES[best] + Vec3::Y * 0.9 - eye;
        let len = d.length();
        if len < 0.5 || level.ray(eye, d / len, len, |_| false).is_none() {
            return best;
        }
        limit = far(best).max(limit);
        let next = (0..N)
            .filter(|i| far(*i) > limit)
            .min_by(|a, b| far(*a).total_cmp(&far(*b)));
        let Some(next) = next else { break };
        best = next;
    }
    first
}

pub fn arrived(r: &Runner, to: Vec3) -> bool {
    let d = to - r.pos;
    d.y.abs() < 0.6 && d.x * d.x + d.z * d.z < 0.49 && !r.state.on_wall()
}

fn flat(v: Vec3) -> Vec3 {
    vec3(v.x, 0.0, v.z)
}

/// The yaw that looks along `d`.
pub fn yaw_to(d: Vec3) -> u16 {
    let turn = Vec2::new(-d.z, -d.x).to_angle();
    (turn * (65536.0 / core::f32::consts::TAU)) as i32 as u16
}

/// The controls to run straight at `to`, looking there at most `turn` further than now.
pub fn steer(level: &Solids, r: &Runner, to: Vec3, by: u8, turn: u16) -> Input {
    let d = flat(to - r.pos);
    let off = yaw_to(d).wrapping_sub(r.yaw) as i16;
    let most = turn.min(i16::MAX as u16) as i16;
    let yaw = r.yaw.wrapping_add(off.clamp(-most, most) as u16);
    let mut input = Input {
        yaw,
        ..Input::default()
    };
    // The feet go where they should while the head still turns; only a turn round takes a stop.
    let grounded = matches!(r.state, Move::Ground | Move::Slide);
    let dir = d.normalize_or_zero();
    let ahead = Vec2::from_angle(input.yaw_f());
    let (fwd, right) = (vec3(-ahead.y, 0.0, -ahead.x), vec3(ahead.x, 0.0, -ahead.y));
    if r.state.on_wall() {
        input.y = 127;
    } else if !grounded || off.unsigned_abs() < 20_000 {
        (input.x, input.y) = ((dir.dot(right) * 127.0) as i8, (dir.dot(fwd) * 127.0) as i8);
    }
    if by == by::RUN || r.holds_jump() {
        return input;
    }
    let jump = if grounded {
        let edge = level.ray(r.pos + dir * 0.5 + Vec3::Y * 0.3, Vec3::NEG_Y, 0.9, |_| {
            false
        });
        let ahead = level.ray(r.pos + Vec3::Y * 0.45, dir, 1.1, |_| false);
        off.unsigned_abs() < 4000
            && d.length() > 1.0
            && (edge.is_none() || ahead.is_some_and(|h| h.normal.y.abs() < 0.3))
    } else {
        by == by::KICK && r.state.on_wall() && d.length() < 7.0
    };
    if jump {
        input.buttons = button::JUMP;
    }
    input
}

/// Of a normal bot, per tick: 430 degrees per second.
pub const TURN: u16 = 1300;

/// Runs a link from slightly different starts. Ticks of the slowest, whether the plaza was
/// touched and whether it ran along a wall; None if one of them fails.
pub fn try_link(level: &Solids, a: usize, b: usize, by: u8) -> Option<(u8, bool, bool)> {
    let (from, to) = (PLACES[a], PLACES[b]);
    let d = flat(to - from).normalize_or_zero();
    let side = vec3(-d.z, 0.0, d.x);
    let starts = [
        (Vec3::ZERO, Vec3::ZERO),
        (side * 0.35, d * 7.0),
        (side * -0.35, d * 7.0),
        (d * -0.4, side * 6.0),
        (d * 0.4, side * -6.0),
    ];
    let mut worst = (0, false, false);
    for (off, vel) in starts {
        let mut r = Runner::at(from + Vec3::Y * 0.02);
        r.step(level, Input::default(), false);
        // Shifted only where there is a floor.
        let mut moved = r;
        moved.pos += off;
        moved.step(level, Input::default(), false);
        if moved.state == Move::Ground {
            r = moved;
        }
        r.vel = vel;
        r.yaw = yaw_to(if vel == Vec3::ZERO { d } else { vel });
        let mut ticks = 0;
        while !arrived(&r, to) {
            if ticks == 240 {
                return None;
            }
            ticks += 1;
            r.step(level, steer(level, &r, to, by, TURN), false);
            worst.2 |= r.state.on_wall();
            worst.1 |= crate::rules::on_plaza(level, &r);
        }
        worst.0 = worst.0.max(ticks);
    }
    Some(worst)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::level::courtyard;

    /// A sample: all of them take a minute without optimisation.
    #[test]
    fn the_links_still_work() {
        let level = courtyard();
        for l in LINKS.iter().step_by(12) {
            let again = try_link(&level, l.from.into(), l.to.into(), l.by);
            let same = again == Some((l.ticks, l.wet, l.wall));
            assert!(same, "run `--example nav` again: {l:?} {again:?}");
        }
    }

    #[test]
    fn every_terrace_can_be_reached_and_the_plaza_avoided() {
        let (ways, dry) = (Ways::new(false), Ways::new(true));
        for (a, from) in PLACES.iter().enumerate() {
            for (b, to) in PLACES.iter().enumerate() {
                assert!(ways.ticks(a, b) < 2000, "{a} {b}");
                if from.y > 2.0 && to.y > 2.0 {
                    assert!(dry.ticks(a, b) < WET, "{a} {b}");
                }
            }
        }
    }

    /// The canyon, the west and the east wall, both ways.
    #[test]
    fn the_wall_runs_lead_where_they_should() {
        for [z, x] in [[7.0, 1.65], [7.0, -1.65], [5.8, -23.4], [6.2, 23.4]] {
            let at = |sign: f32| {
                let near = |i: &usize| {
                    let p = PLACES[*i];
                    p.x == x && p.z * sign > 0.0 && (p.z.abs() - z).abs() < 2.5
                };
                (0..N).find(near).unwrap() as u8
            };
            for (a, b) in [(at(1.0), at(-1.0)), (at(-1.0), at(1.0))] {
                let l = LINKS.iter().find(|l| (l.from, l.to) == (a, b)).unwrap();
                assert!(l.wall && !l.wet, "{l:?}");
            }
        }
    }
}
