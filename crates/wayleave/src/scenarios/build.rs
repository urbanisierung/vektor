//! Tools to put a town there before the player comes. They grow it by the rules of the game, only faster and for nothing.
use crate::lots::Zone;
use crate::maths::{V2, cos, noise, sin, v2};
use crate::{City, Command, PLAY, growth};
use core::cmp::Reverse;
use std::collections::BinaryHeap;

pub fn road(city: &mut City, kind: u8, a: V2, b: V2) {
    bend(city, kind, a, a.lerp(b, 0.5), b);
}
pub fn bend(city: &mut City, kind: u8, a: V2, middle: V2, b: V2) {
    act(
        city,
        &Command::Road {
            kind,
            curve: [a, middle, b],
        },
    );
}
pub fn zone(city: &mut City, zone: Zone, at: V2, radius: f32) {
    act(
        city,
        &Command::Zone {
            zone,
            radius,
            places: vec![at],
        },
    );
}
pub fn place(city: &mut City, item: u8, at: V2) {
    act(city, &Command::Place { item, at });
}
fn act(city: &mut City, command: &Command) {
    // A town that cannot be built is a fault of the scenario: the tests must hear of it.
    if let Err(fault) = city.act(command) {
        city.state.story.tally[7] += 1.0;
        if cfg!(debug_assertions) || std::env::var_os("SCENARIO").is_some() {
            eprintln!("setup: {command:?}: {fault:?}");
        }
    }
}
/// Builds on the zoned plots until `share` of the tries of a full town are spent, all houses finished and `full` of 1 lived in.
pub fn grow(city: &mut City, people: u32, full: f32) {
    let all = [1.0; 6];
    let mut have = 0;
    let mut idle = 0;
    while have < people && idle < 40_000 {
        idle += 1;
        let id = city.state.rng.below(city.state.roads.segments.len().max(1));
        let Some(Some(s)) = city.state.roads.segments.get(id) else {
            continue;
        };
        if !s.connected {
            continue;
        }
        let rng = &mut city.state.rng;
        let Some(mut b) = growth::sprout(id as u32, &city.strips[id], &city.zones, &all, rng)
        else {
            continue;
        };
        idle = 0;
        b.built = 1.0;
        b.level = 1 + (b.seed % 3) as u8;
        growth::size(&mut b, 0.3);
        b.people = (f32::from(b.homes * 3) * full) as u16;
        have += u32::from(b.people);
        city.raise(b);
    }
    city.state
        .buildings
        .list
        .iter_mut()
        .flatten()
        .for_each(|b| b.built = 1.0);
    city.tally();
}

/// Streets around `at`, turned by `turn` radians: `blocks` to both sides, each `size` metres. Every third one along is an avenue. What the
/// land does not allow is left out.
pub fn quarter(city: &mut City, at: V2, turn: f32, blocks: (i32, i32), size: (f32, f32)) {
    let (ahead, side) = (v2(cos(turn), sin(turn)), v2(-sin(turn), cos(turn)));
    let corner = |i: i32, j: i32| at + ahead * (i as f32 * size.0) + side * (j as f32 * size.1);
    // No town is a rectangle: the edge frays.
    let inside = |i: i32, j: i32| {
        let (u, v) = (i as f32 / blocks.0 as f32, j as f32 / blocks.1 as f32);
        let p = corner(i, j);
        u * u + v * v < 1.0 + 0.7 * noise(p.x / 90.0, p.z / 90.0, 5)
    };
    for j in -blocks.1..=blocks.1 {
        let kind = u8::from(j.rem_euclid(3) == 0);
        for i in (-blocks.0..blocks.0).filter(|&i| inside(i, j) && inside(i + 1, j)) {
            try_road(city, kind, corner(i, j), corner(i + 1, j));
        }
    }
    for i in -blocks.0..=blocks.0 {
        for j in (-blocks.1..blocks.1).filter(|&j| inside(i, j) && inside(i, j + 1)) {
            try_road(city, 0, corner(i, j), corner(i, j + 1));
        }
    }
}
fn try_road(city: &mut City, kind: u8, a: V2, b: V2) -> bool {
    let curve = [a, a.lerp(b, 0.5), b];
    city.act(&Command::Road { kind, curve }).is_ok()
}
/// A road from place to place that goes around water and slopes.
pub fn link(city: &mut City, kind: u8, from: V2, to: V2) {
    let way = path(city, from, to);
    let mut at = 0;
    while at + 1 < way.len() {
        let next = (at + 1..way.len().min(at + 16))
            .rev()
            .find(|&n| try_road(city, kind, way[at], way[n]));
        match next {
            Some(n) => at = n,
            None => return city.state.story.tally[7] += 1.0,
        }
    }
    if way.is_empty() {
        city.state.story.tally[7] += 1.0;
    }
}
/// Dry and gentle, in steps of 40 m; empty when there is none.
pub fn path(city: &City, from: V2, to: V2) -> Vec<V2> {
    const STEP: f32 = 40.0;
    const SIDE: i32 = 101;
    let cell = |p: V2| {
        let at = |v: f32| (libm::roundf((v + PLAY) / STEP) as i32).clamp(1, SIDE - 1);
        at(p.z) * SIDE + at(p.x)
    };
    let place = |c: i32| {
        v2(
            (c % SIDE) as f32 * STEP - PLAY,
            (c / SIDE) as f32 * STEP - PLAY,
        )
    };
    let (start, end) = (cell(from), cell(to));
    let mut best = vec![(u32::MAX, -1); (SIDE * SIDE) as usize];
    let mut open = BinaryHeap::from([(Reverse(0_u32), start)]);
    best[start as usize].0 = 0;
    while let Some((Reverse(so_far), c)) = open.pop() {
        if c == end {
            break;
        }
        if so_far > best[c as usize].0 {
            continue;
        }
        for (dx, dz) in [
            (1, 0),
            (0, 1),
            (-1, 0),
            (0, -1),
            (1, 1),
            (-1, 1),
            (1, -1),
            (-1, -1),
        ] {
            let (x, z) = (c % SIDE + dx, c / SIDE + dz);
            if !(1..SIDE - 1).contains(&x) || !(1..SIDE - 1).contains(&z) {
                continue;
            }
            let (a, b) = (place(c), place(z * SIDE + x));
            let dry = (1..=4).all(|k| {
                let p = a.lerp(b, k as f32 / 4.0);
                !city.land.wet(p.x, p.z)
            });
            let rise = (city.land.height(b.x, b.z) - city.land.height(a.x, a.z)).abs();
            let long = (b - a).length();
            if !dry || rise > 0.11 * long {
                continue;
            }
            let cost = so_far + (long + 14.0 * rise) as u32;
            let n = (z * SIDE + x) as usize;
            if cost < best[n].0 {
                best[n] = (cost, c);
                open.push((Reverse(cost), n as i32));
            }
        }
    }
    if best[end as usize].1 < 0 {
        return Vec::new();
    }
    let mut way = vec![to];
    let mut c = best[end as usize].1;
    while c >= 0 && c != start {
        way.push(place(c));
        c = best[c as usize].1;
    }
    way.push(from);
    way.reverse();
    way
}
/// Where the highway ends.
pub fn entry(city: &City) -> V2 {
    let inside = city.state.roads.nodes.iter().flatten().find(|n| !n.outside);
    inside.map_or(v2(0.0, 0.0), |n| n.at)
}
