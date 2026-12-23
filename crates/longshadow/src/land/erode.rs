//! Rain and time: water collects downhill, cuts its valleys the deeper the more of it there is, and slopes too
//! steep for their rock slide. An implicit solution of the stream power law, so that a few dozen steps are enough.

use crate::maths::{floor, hash, rough_sqrt};
use alloc::{vec, vec::Vec};
use core::f32::consts::SQRT_2;

pub struct Grid {
    pub n: usize,
    /// Metres between samples.
    pub cell: f32,
    pub h: Vec<f32>,
    /// Where water leaves: never changed.
    pub base: Vec<bool>,
    /// Metres it rises per step.
    pub lift: Vec<f32>,
    /// How easily it is cut.
    pub soft: Vec<f32>,
    /// Steepest slope that holds, rise per metre.
    pub talus: Vec<f32>,
    /// It is never cut lower than this.
    pub low: Vec<f32>,
    /// Square metres of land that drain through here.
    pub area: Vec<f32>,
}

const NONE: u32 = u32::MAX;
/// Of the queue that sorts by height, metres.
const BUCKET: f32 = 0.25;
const LOWEST: f32 = -40.0;
const AROUND: [(i32, i32); 8] = [
    (1, 0),
    (0, 1),
    (-1, 0),
    (0, -1),
    (1, 1),
    (-1, 1),
    (-1, -1),
    (1, -1),
];

impl Grid {
    pub fn new(n: usize, cell: f32) -> Self {
        let all = n * n;
        Self {
            n,
            cell,
            h: vec![0.0; all],
            base: vec![false; all],
            lift: vec![0.0; all],
            soft: vec![0.0; all],
            talus: vec![1.0; all],
            low: vec![-60.0; all],
            area: vec![0.0; all],
        }
    }

    pub fn erode(&mut self, steps: u32) {
        let (n, all) = (self.n, self.n * self.n);
        // Shifted a little, or every stream would run along the grid.
        let shift: Vec<(f32, f32)> = (0..all as i32)
            .map(|i| (0.7 * hash(i, 0, 211) - 0.35, 0.7 * hash(i, 1, 211) - 0.35))
            .collect();
        let mut order: Vec<u32> = Vec::with_capacity(all);
        let mut rank = vec![NONE; all];
        let mut parent = vec![0u32; all];
        let mut water = vec![0.0f32; all];
        let mut next = vec![NONE; all];
        let mut head: Vec<u32> = Vec::new();
        for _ in 0..steps {
            // Flood from the outlets: every sample gets a way out, hollows over their lowest rim.
            order.clear();
            rank.fill(NONE);
            head.clear();
            head.resize(4096, NONE);
            let bucket = |h: f32| (((h - LOWEST) / BUCKET) as usize).min(4095);
            const QUEUED: u32 = u32::MAX - 1;
            for i in 0..all {
                if self.base[i] {
                    rank[i] = QUEUED;
                    parent[i] = i as u32;
                    water[i] = self.h[i];
                    let b = bucket(self.h[i]);
                    next[i] = head[b];
                    head[b] = i as u32;
                }
            }
            for b in 0..head.len() {
                while head[b] != NONE {
                    let i = head[b] as usize;
                    head[b] = next[i];
                    rank[i] = order.len() as u32;
                    order.push(i as u32);
                    self.around(i, |j, _| {
                        if rank[j] == NONE {
                            rank[j] = QUEUED;
                            parent[j] = i as u32;
                            water[j] = self.h[j].max(water[i]);
                            let b = bucket(water[j]).max(b);
                            next[j] = head[b];
                            head[b] = j as u32;
                        }
                    });
                }
            }
            // Downhill the steepest way, or out of the hollow.
            for &i in &order {
                let i = i as usize;
                if self.base[i] {
                    continue;
                }
                let mut best = 0.0;
                let mut to = parent[i];
                self.around(i, |j, d| {
                    if rank[j] < rank[i] {
                        let slope = (self.h[i] - self.h[j]) / self.length(&shift, i, j, d);
                        if slope > best {
                            best = slope;
                            to = j as u32;
                        }
                    }
                });
                parent[i] = to;
            }
            self.area.fill(self.cell * self.cell);
            for &i in order.iter().rev() {
                let (i, to) = (i as usize, parent[i as usize] as usize);
                if to != i {
                    self.area[to] += self.area[i];
                }
            }
            for &i in &order {
                let (i, to) = (i as usize, parent[i as usize] as usize);
                if to == i || (self.lift[i] == 0.0 && self.soft[i] == 0.0) {
                    continue;
                }
                let (dx, dz) = (
                    (i % n).abs_diff(to % n) as i32,
                    (i / n).abs_diff(to / n) as i32,
                );
                let straight = self.cell * if dx + dz == 2 { SQRT_2 } else { 1.0 };
                let d = self.length(&shift, i, to, straight);
                let cut = self.soft[i] * rough_sqrt(self.area[i]) / d;
                let below = self.h[to];
                let h = (self.h[i] + self.lift[i] + cut * below) / (1.0 + cut);
                // Never lower than where it drains to: hollows fill up.
                let h = h.clamp(below + 0.002 * d, below + self.talus[i] * d);
                self.h[i] = h.max(self.low[i]);
            }
        }
    }

    fn length(&self, shift: &[(f32, f32)], i: usize, j: usize, straight: f32) -> f32 {
        let (dx, dz) = (
            (j % self.n) as f32 - (i % self.n) as f32 + shift[j].0 - shift[i].0,
            (j / self.n) as f32 - (i / self.n) as f32 + shift[j].1 - shift[i].1,
        );
        (self.cell * rough_sqrt(dx * dx + dz * dz)).max(0.5 * straight)
    }

    fn around(&self, i: usize, mut visit: impl FnMut(usize, f32)) {
        let (n, x, z) = (self.n as i32, (i % self.n) as i32, (i / self.n) as i32);
        for (k, (dx, dz)) in AROUND.into_iter().enumerate() {
            let (x, z) = (x + dx, z + dz);
            if x >= 0 && z >= 0 && x < n && z < n {
                let d = self.cell * if k < 4 { 1.0 } else { SQRT_2 };
                visit((z * n + x) as usize, d);
            }
        }
    }

    /// Smooth between the samples (Catmull-Rom); `u` and `v` in samples.
    pub fn sample(values: &[f32], n: usize, u: f32, v: f32) -> f32 {
        let last = (n - 2) as f32;
        let (i, j) = (floor(u).clamp(0.0, last), floor(v).clamp(0.0, last));
        let (a, b) = (weights(u - i), weights(v - j));
        let at = |i: i32, max: usize| i.clamp(0, max as i32 - 1) as usize;
        let mut sum = 0.0;
        for (y, wy) in b.into_iter().enumerate() {
            let row = at(j as i32 + y as i32 - 1, n) * n;
            for (x, wx) in a.into_iter().enumerate() {
                sum += wx * wy * values[row + at(i as i32 + x as i32 - 1, n)];
            }
        }
        sum
    }

    pub fn linear(values: &[f32], n: usize, u: f32, v: f32) -> f32 {
        let last = (n - 2) as f32;
        let (i, j) = (floor(u).clamp(0.0, last), floor(v).clamp(0.0, last));
        let (s, t) = ((u - i).clamp(0.0, 1.0), (v - j).clamp(0.0, 1.0));
        let k = j as usize * n + i as usize;
        (values[k] * (1.0 - s) + values[k + 1] * s) * (1.0 - t)
            + (values[k + n] * (1.0 - s) + values[k + n + 1] * s) * t
    }
}

fn weights(t: f32) -> [f32; 4] {
    let (t2, t3) = (t * t, t * t * t);
    [
        0.5 * (-t3 + 2.0 * t2 - t),
        0.5 * (3.0 * t3 - 5.0 * t2 + 2.0),
        0.5 * (-3.0 * t3 + 4.0 * t2 + t),
        0.5 * (t3 - t2),
    ]
}
