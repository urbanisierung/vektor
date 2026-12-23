//! Paths as people would have walked them: the least effort from place to place, along the slopes, over the fords,
//! and on a path that is already there rather than beside it.

use super::{
    MIN, SIDE, SPACING,
    line::{Nearest, curve},
};
use crate::map;
use alloc::{
    collections::{BTreeSet, BinaryHeap},
    vec,
    vec::Vec,
};
use core::{cmp::Reverse, f32::consts::SQRT_2};
use netplay::glam::Vec2;

/// Of the grid they are looked for on: every fourth sample.
const N: usize = 257;
const EVERY: usize = 4;
const CELL: f32 = EVERY as f32 * SPACING;
/// Metres per point of a path.
pub const STEP: f32 = 2.0;

const MOVES: [(i32, i32, f32); 16] = [
    (1, 0, 1.0),
    (0, 1, 1.0),
    (-1, 0, 1.0),
    (0, -1, 1.0),
    (1, 1, SQRT_2),
    (-1, 1, SQRT_2),
    (-1, -1, SQRT_2),
    (1, -1, SQRT_2),
    (2, 1, 2.2361),
    (1, 2, 2.2361),
    (-1, 2, 2.2361),
    (-2, 1, 2.2361),
    (-2, -1, 2.2361),
    (-1, -2, 2.2361),
    (1, -2, 2.2361),
    (2, -1, 2.2361),
];

fn cell(p: Vec2) -> usize {
    let at = |v: f32| ((v - MIN) / CELL + 0.5).clamp(0.0, (N - 1) as f32) as usize;
    at(p.y) * N + at(p.x)
}

fn point(k: usize) -> Vec2 {
    Vec2::new(MIN + (k % N) as f32 * CELL, MIN + (k / N) as f32 * CELL)
}

/// One list of points for each way of `map::ROADS` and `map::TRAILS`. `deep`: how deep the water is there.
pub fn find(heights: &[f32], deep: &impl Fn(Vec2) -> f32) -> Vec<Vec<Vec2>> {
    let mut rough = vec![0.0; N * N];
    let mut h = vec![0.0; N * N];
    for k in 0..N * N {
        let (i, j) = (k % N * EVERY, k / N * EVERY);
        h[k] = heights[j * SIDE + i];
        // How uneven it is across: a path is cut into it, but not gladly.
        let at = |di: i32, dj: i32| {
            let i = (i as i32 + di).clamp(0, SIDE as i32 - 1) as usize;
            let j = (j as i32 + dj).clamp(0, SIDE as i32 - 1) as usize;
            heights[j * SIDE + i]
        };
        let slope = ((at(2, 0) - at(-2, 0)).abs()).max((at(0, 2) - at(0, -2)).abs()) / 8.0;
        rough[k] = 1.0 + 6.0 * (slope - 0.25).max(0.0);
        let water = deep(point(k));
        if water > 0.0 {
            rough[k] += if water > 0.7 { 60.0 } else { 5.0 };
        }
    }
    let mut ways: Vec<Vec<Vec2>> = Vec::new();
    let mut used = BTreeSet::new();
    let place = |i: usize| Vec2::new(map::PLACES[i].x, map::PLACES[i].z);
    let roads = map::ROADS.iter().map(|(a, b)| (place(*a), place(*b)));
    let trails = map::TRAILS
        .iter()
        .map(|(a, x, z)| (place(*a), Vec2::new(*x, *z)));
    for (from, to) in roads.chain(trails) {
        let (start, end) = (cell(from), cell(to));
        let mut cost = vec![u32::MAX; N * N];
        let mut before = vec![0u32; N * N];
        let mut open = BinaryHeap::new();
        cost[start] = 0;
        open.push(Reverse((0u32, start as u32)));
        while let Some(Reverse((_, k))) = open.pop() {
            let k = k as usize;
            if k == end {
                break;
            }
            if before[k] & DONE != 0 {
                continue;
            }
            before[k] |= DONE;
            let (i, j) = ((k % N) as i32, (k / N) as i32);
            for (di, dj, far) in MOVES {
                let (x, z) = (i + di, j + dj);
                if x < 2 || z < 2 || x >= N as i32 - 2 || z >= N as i32 - 2 {
                    continue;
                }
                let to = z as usize * N + x as usize;
                let d = far * CELL;
                let grade = (h[to] - h[k]).abs() / d;
                let climb = grade / 0.13;
                let mut effort = (1.0 + climb * climb) * 0.5 * (rough[k] + rough[to]);
                if used.contains(&(to as u32)) && used.contains(&(k as u32)) {
                    effort *= 0.5;
                }
                let sum = cost[k] + (d * effort * 16.0) as u32;
                if sum < cost[to] {
                    cost[to] = sum;
                    before[to] = k as u32;
                    let left = point(to).distance(point(end));
                    open.push(Reverse((sum + (left * 8.0) as u32, to as u32)));
                }
            }
        }
        let mut back = vec![to];
        let mut k = end;
        while k != start {
            used.insert(k as u32);
            k = (before[k] & !DONE) as usize;
            back.push(point(k));
        }
        used.insert(start as u32);
        *back.last_mut().expect("has a start") = from;
        back.reverse();
        ways.push(smooth(&back));
    }
    ways
}
const DONE: u32 = 1 << 31;

/// Corners off, then a point every `STEP`.
fn smooth(way: &[Vec2]) -> Vec<Vec2> {
    let mut knots = way.to_vec();
    for _ in 0..2 {
        for i in 1..knots.len() - 1 {
            knots[i] = 0.5 * knots[i] + 0.25 * (knots[i - 1] + knots[i + 1]);
        }
    }
    curve(&knots, STEP).into_iter().map(|(p, _)| p).collect()
}

/// Cuts the ways into the land; returns how far every sample is from the middle of one.
pub fn cut(heights: &mut [f32], ways: &[Vec<Vec2>], wet: &impl Fn(usize) -> bool) -> Vec<f32> {
    let at = |p: Vec2| super::height(heights, p.x, p.y);
    let mut points = Vec::new();
    let mut levels = Vec::new();
    for way in ways {
        let own: Vec<f32> = way.iter().map(|p| at(*p)).collect();
        for i in 0..way.len() {
            // The mean of 14 m each way, less at the ends.
            let reach = 7.min(i).min(way.len() - 1 - i);
            let part = &own[i - reach..=i + reach];
            levels.push(part.iter().sum::<f32>() / part.len() as f32);
        }
        points.extend_from_slice(way);
    }
    let near = Nearest::new(points.into_iter(), 9.0);
    for (k, h) in heights.iter_mut().enumerate() {
        let d = near.distance[k];
        if d < 9.0 && !wet(k) {
            let level = levels[usize::from(near.index[k])];
            // Steep banks above and below a cut, wide ones on easy ground.
            let wide = (2.5 + 2.0 * (*h - level).abs()).min(9.0);
            *h = crate::maths::mix(level, *h, crate::maths::ramp(1.6, wide, d));
        }
    }
    near.distance
}
