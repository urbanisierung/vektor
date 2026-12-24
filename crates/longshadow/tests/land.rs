//! What the land promises to everything that is built on it.

use longshadow::{
    Valley,
    land::{Cover, MIN, SIDE, SPACING, WALKABLE},
    map,
};
use netplay::glam::{Vec2, Vec3};
use std::{cmp::Reverse, collections::BinaryHeap, sync::LazyLock};

static VALLEY: LazyLock<Valley> = LazyLock::new(Valley::new);

fn position(k: usize) -> Vec2 {
    Vec2::new((k % SIDE) as f32, (k / SIDE) as f32) * SPACING + MIN
}

fn sample(x: f32, z: f32) -> usize {
    let at = |v: f32| ((v - MIN) / SPACING).round() as usize;
    at(z) * SIDE + at(x)
}

/// Metres on foot from one place to every sample, never steeper than she can stand, never swimming.
fn walks(from: usize) -> Vec<f32> {
    let land = &VALLEY.land;
    let open: Vec<bool> = (0..SIDE * SIDE)
        .map(|k| {
            let p = position(k);
            land.normal(p.x, p.y).y >= WALKABLE
                && land
                    .water(p.x, p.y)
                    .is_none_or(|w| w - land.heights[k] < 1.1)
        })
        .collect();
    let mut far = vec![f32::MAX; SIDE * SIDE];
    let mut queue = BinaryHeap::new();
    let start = sample(map::PLACES[from].x, map::PLACES[from].z);
    far[start] = 0.0;
    queue.push(Reverse((0, start)));
    while let Some(Reverse((d, k))) = queue.pop() {
        if d as f32 / 100.0 > far[k] + 0.02 {
            continue;
        }
        let (i, j) = ((k % SIDE) as i32, (k / SIDE) as i32);
        for (di, dj) in [
            (1, 0),
            (0, 1),
            (-1, 0),
            (0, -1),
            (1, 1),
            (-1, 1),
            (-1, -1),
            (1, -1),
        ] {
            let (x, z) = (i + di, j + dj);
            if x < 0 || z < 0 || x >= SIDE as i32 || z >= SIDE as i32 {
                continue;
            }
            let to = z as usize * SIDE + x as usize;
            let flat = ((di * di + dj * dj) as f32).sqrt() * SPACING;
            let sum = far[k] + flat.hypot(land.heights[to] - land.heights[k]);
            if open[to] && sum < far[to] {
                far[to] = sum;
                queue.push(Reverse(((sum * 100.0) as u32, to)));
            }
        }
    }
    far
}

#[test]
fn every_place_is_less_than_four_minutes_from_the_next() {
    for from in 0..map::PLACES.len() {
        let roads: Vec<_> = map::ROADS.iter().filter(|r| r.0 == from).collect();
        let trails: Vec<_> = map::TRAILS.iter().filter(|t| t.0 == from).collect();
        if roads.is_empty() && trails.is_empty() {
            continue;
        }
        let far = walks(from);
        for (_, to) in roads {
            let p = map::PLACES[*to];
            let minutes = far[sample(p.x, p.z)] / 4.6 / 60.0;
            println!("{} - {}: {minutes:.1} min", map::PLACES[from].name, p.name);
            assert!(minutes < 4.0, "{} - {}", map::PLACES[from].name, p.name);
        }
        for (_, x, z) in trails {
            let minutes = far[sample(*x, *z)] / 4.6 / 60.0;
            println!("{} - ({x}, {z}): {minutes:.1} min", map::PLACES[from].name);
            assert!(minutes < 4.0, "{} - ({x}, {z})", map::PLACES[from].name);
        }
    }
}

#[test]
fn from_every_place_two_others_can_be_seen() {
    let top = |i: usize| {
        let p = map::PLACES[i];
        let high = if i == 1 {
            map::NEEDLE_HEIGHT * 0.9
        } else {
            16.0
        };
        let (x, z) = if i == 1 { (0.0, 0.0) } else { (p.x, p.z) };
        Vec3::new(x, VALLEY.land.height(x, z) + high, z)
    };
    for (i, p) in map::PLACES.iter().enumerate() {
        // From somewhere on its level ground.
        let seen: Vec<_> = (0..map::PLACES.len())
            .filter(|j| *j != i)
            .filter(|j| {
                (0..16).any(|a| {
                    let edge = Vec2::from_angle(a as f32 * std::f32::consts::FRAC_PI_8) * p.flat;
                    let (x, z) = (p.x + edge.x, p.z + edge.y);
                    let eye = Vec3::new(x, VALLEY.land.height(x, z) + 1.6, z);
                    let to = top(*j) - eye;
                    let far = to.length();
                    VALLEY.land.ray(eye, to / far, far - 1.0).is_none()
                })
            })
            .map(|j| map::PLACES[j].name)
            .collect();
        println!("{}: {seen:?}", p.name);
        assert!(seen.len() >= 2, "{} sees {seen:?}", p.name);
    }
}

#[test]
fn a_climb_finds_a_ledge_before_the_breath_ends() {
    let land = &VALLEY.land;
    let mut climbs = Vec::new();
    for j in (20..SIDE - 20).step_by(7) {
        for i in (20..SIDE - 20).step_by(7) {
            let mut p = position(j * SIDE + i);
            if land.normal(p.x, p.y).y >= WALKABLE {
                continue;
            }
            let start = land.height(p.x, p.y);
            for _ in 0..400 {
                let n = land.normal(p.x, p.y);
                if n.y >= WALKABLE {
                    break;
                }
                p -= Vec2::new(n.x, n.z).normalize() * 0.5;
            }
            climbs.push(land.height(p.x, p.y) - start);
        }
    }
    climbs.sort_by(f32::total_cmp);
    let at = |part: f32| climbs[(climbs.len() as f32 * part) as usize];
    println!(
        "{} climbs: half {:.0} m, 90 % {:.0} m, 98 % {:.0} m",
        climbs.len(),
        at(0.5),
        at(0.9),
        at(0.98)
    );
    assert!(at(0.9) < 20.0 && at(0.98) < 40.0);
}

#[test]
fn no_holes_and_no_needles() {
    let h = &VALLEY.land.heights;
    let (mut holes, mut needles) = (0, 0);
    for j in 2..SIDE - 2 {
        for i in 2..SIDE - 2 {
            let k = j * SIDE + i;
            let ring = [1, SIDE, SIDE + 1, SIDE - 1].map(|d| (h[k + d], h[k - d]));
            let low = ring.iter().fold(f32::MAX, |m, r| m.min(r.0).min(r.1));
            let high = ring.iter().fold(f32::MIN, |m, r| m.max(r.0).max(r.1));
            holes += u32::from(h[k] < low - 1.5);
            needles += u32::from(h[k] > high + 2.5);
            if h[k] < low - 1.5 || h[k] > high + 2.5 {
                println!("{} at {:?}, {low} to {high}", h[k], position(k));
            }
            assert!(h[k].is_finite());
        }
    }
    println!("{holes} holes, {needles} needles");
    assert!(holes == 0 && needles == 0);
}

#[test]
fn the_river_runs_from_the_tarn_to_the_sea() {
    let land = &VALLEY.land;
    let river = land
        .banks
        .iter()
        .skip(1)
        .position(|b| b.first)
        .expect("a second stream");
    let banks = &land.banks[..=river];
    assert!(banks[0].level > 200.0 && banks[river].level < 0.0);
    let mut dry = 0;
    for pair in banks.windows(2) {
        assert!(pair[1].level <= pair[0].level, "water runs downhill");
        dry += u32::from(land.water(pair[0].at.x, pair[0].at.y).is_none());
    }
    // At a fall a sample can stand out of the water.
    assert!(dry < 40, "{dry} of {} points are dry", banks.len());
    for (x, z, _) in map::FORDS {
        let near = banks
            .iter()
            .min_by(|a, b| {
                let far = |b: &longshadow::land::line::Bank| b.at.distance(Vec2::new(x, z));
                far(a).total_cmp(&far(b))
            })
            .expect("has banks");
        assert!(near.depth < 0.6, "the ford at {x}, {z} is {near:?}");
    }
    assert!(land.water(map::TARN.x, map::TARN.y).is_some());
}

#[test]
fn every_minute_lies_dry_and_near_a_path() {
    let land = &VALLEY.land;
    let far = walks(0);
    for (i, (x, z)) in map::MINUTES.into_iter().enumerate() {
        let (p, place) = (Vec2::new(x, z), map::PLACES[i / 3]);
        assert!(land.normal(x, z).y > 0.88, "minute {i} is steep");
        assert!(land.water(x, z).is_none(), "minute {i} is wet");
        assert!(far[sample(x, z)] < 3000.0, "minute {i} cannot be reached");
        let to = p.distance(Vec2::new(place.x, place.z));
        assert!(to < 290.0, "minute {i} is {to:.0} m from {}", place.name);
        let way = land.ways.iter().flatten().map(|w| w.distance(p));
        let way = way.fold(f32::MAX, f32::min);
        assert!(way < 70.0, "minute {i} is {way:.0} m from a path");
        for (x, z) in &map::MINUTES[..i] {
            assert!(p.distance(Vec2::new(*x, *z)) > 60.0, "minute {i} crowds");
        }
    }
}

#[test]
fn each_heliograph_sees_the_next() {
    let far = walks(0);
    let eye = |(x, z): (f32, f32), high| Vec3::new(x, VALLEY.land.height(x, z) + high, z);
    let mut chain: Vec<Vec3> = map::HELIOGRAPHS.iter().map(|h| eye(*h, 4.0)).collect();
    chain.push(eye(map::LIGHTHOUSE, 18.0));
    for (i, pair) in chain.windows(2).enumerate() {
        let to = pair[1] - pair[0];
        let d = to.length();
        assert!(VALLEY.land.ray(pair[0], to / d, d - 2.0).is_none(), "{i}");
        assert!(far[sample(pair[0].x, pair[0].z)] < 3000.0, "{i} on foot");
    }
}

#[test]
fn all_kinds_of_ground_exist() {
    for kind in 0..=Cover::Marsh as u8 {
        let n = VALLEY
            .land
            .cover
            .iter()
            .filter(|c| **c as u8 == kind)
            .count();
        println!("{kind}: {n}");
        assert!(n > 300, "cover {kind}: {n} samples");
    }
}
