//! The ideal line and the speed that a car can hold on it. Made once, when a road is loaded.

use crate::car::{AIR, GRAVITY, RPM};
use crate::maths::{sqrt, table};
use crate::ribbon::Ribbon;
use crate::sheet::Sheet;
use netplay::glam::Vec2;

#[derive(Clone, Debug)]
pub struct Line {
    /// Per node of the road: metres to the right of its centre, m/s, and 1/m to the right.
    pub d: Vec<f32>,
    /// What the engine reaches between the bends, with the store in use.
    pub speed: Vec<f32>,
    /// What bends and brakes allow, however strong the engine is.
    pub limit: Vec<f32>,
    pub curve: Vec<f32>,
    /// Seconds from node 0 to each node at that speed, and for a whole lap at the end.
    pub time: Vec<f32>,
}

impl Line {
    /// `margin`: room between the centre of the car and the edge of the road.
    pub fn new(road: &Ribbon, sheet: &Sheet, margin: f32) -> Self {
        Self::in_air(road, sheet, margin, 1.0)
    }
    /// High up, where the air is `thin` (a share of that at the sea).
    pub fn in_air(road: &Ribbon, sheet: &Sheet, margin: f32, thin: f32) -> Self {
        let d = shape(road, margin);
        let curve = curves(road, &d);
        let (speed, limit, time) = speeds(road, sheet, thin, &d, &curve);
        Self {
            d,
            speed,
            limit,
            curve,
            time,
        }
    }
    fn between(&self, list: &[f32], seg: usize, t: f32) -> f32 {
        let next = (seg + 1) % list.len();
        list[seg] + (list[next] - list[seg]) * t
    }
    /// Metres to the right, the limit in m/s, 1/m at a place of the road.
    pub fn at(&self, seg: usize, t: f32) -> (f32, f32, f32) {
        (
            self.between(&self.d, seg, t),
            self.between(&self.limit, seg, t),
            self.between(&self.curve, seg, t),
        )
    }
    pub fn lap_time(&self) -> f32 {
        self.time[self.time.len() - 1]
    }
}

fn point(road: &Ribbon, i: usize, d: f32) -> Vec2 {
    let (p, a) = (road.nodes[i].pos, road.heading_at(i));
    Vec2::new(p.x - a.y * d, p.z + a.x * d)
}

/// The smoothest way between the edges: an elastic band without tension, first in coarse steps.
fn shape(road: &Ribbon, margin: f32) -> Vec<f32> {
    let n = road.nodes.len();
    let limit = |i: usize| {
        let node = &road.nodes[i];
        let low = -(node.left.width - margin).max(0.0);
        (low, (node.right.width - margin).max(0.0))
    };
    let mut d = vec![0.0; n];
    let mut stride = 16;
    while stride >= 1 {
        let count = n / stride;
        let at = |k: i32| {
            let k = if road.closed {
                k.rem_euclid(count as i32)
            } else {
                k.clamp(0, count as i32 - 1)
            };
            // Evenly over the whole road, also when `stride` does not divide it.
            k as usize * n / count
        };
        for _ in 0..600 {
            for k in 0..count as i32 {
                let i = at(k);
                let p = |k: i32| point(road, at(k), d[at(k)]);
                let best = (4.0 * (p(k - 1) + p(k + 1)) - p(k - 2) - p(k + 2)) / 6.0;
                let a = road.heading_at(i);
                let off = (best - point(road, i, d[i])).dot(Vec2::new(-a.y, a.x));
                let (low, high) = limit(i);
                d[i] = (d[i] + 1.2 * off).clamp(low, high);
            }
        }
        // Between the places that were moved: straight lines, the start of the next round.
        for k in 0..count as i32 {
            let (a, b) = (at(k), at(k + 1));
            let span = if b > a { b - a } else { n - a };
            let (da, db) = (d[a], d[b]);
            for j in 1..span {
                let i = (a + j) % n;
                let (low, high) = limit(i);
                d[i] = (da + (db - da) * j as f32 / span as f32).clamp(low, high);
            }
        }
        stride /= 2;
    }
    d
}

fn curves(road: &Ribbon, d: &[f32]) -> Vec<f32> {
    let n = d.len();
    let raw: Vec<f32> = (0..n)
        .map(|i| {
            let (h, j) = if road.closed {
                ((i + n - 2) % n, (i + 2) % n)
            } else {
                (i.saturating_sub(2), (i + 2).min(n - 1))
            };
            let (a, b, c) = (
                point(road, h, d[h]),
                point(road, i, d[i]),
                point(road, j, d[j]),
            );
            let area = (b - a).perp_dot(c - b);
            let sides = a.distance(b) * b.distance(c) * a.distance(c);
            if sides > 1e-6 {
                2.0 * area / sides
            } else {
                0.0
            }
        })
        .collect();
    (0..n)
        .map(|i| {
            let (h, j) = ((i + n - 1) % n, (i + 1) % n);
            0.25 * raw[h] + 0.5 * raw[i] + 0.25 * raw[j]
        })
        .collect()
}

fn speeds(
    road: &Ribbon,
    sheet: &Sheet,
    thin: f32,
    d: &[f32],
    curve: &[f32],
) -> (Vec<f32>, Vec<f32>, Vec<f32>) {
    let n = d.len();
    // The outer tyres carry more and hold less for it.
    let [share, falloff] = sheet.fine.map_or([0.95, sheet.tyre.falloff], |f| f.holds);
    let mu = share * sheet.tyre.mu[0].min(sheet.tyre.mu[1]);
    let m = sheet.mass;
    let (q, drag) = (
        0.5 * AIR * thin * sheet.lift[0] / m,
        0.5 * AIR * thin * sheet.drag[0] / m,
    );
    let open = 0.5 * AIR * thin * sheet.drag[1] / m;
    // m/s^2 that the tyres hold at a speed: friction falls with the load.
    let hold = |v: f32, dip: f32| {
        let load = (GRAVITY + (q + dip) * v * v).max(0.3 * GRAVITY);
        let less = 1.0 - falloff * (load / GRAVITY - 1.0);
        mu * load * less.max(sheet.tyre.floor)
    };
    // 1/m that the road bends upwards here: over a crest the car gets light. Only where the sheet is that exact.
    let dips: Vec<f32> = (0..n)
        .map(|i| {
            if sheet.fine.is_none() {
                return 0.0;
            }
            let at = |k: usize| road.rise((i + n + k - 5) % n);
            let more = at(7) + at(8) + at(9) - at(1) - at(2) - at(3);
            (more / 3.0 / (6.0 * road.length() / n as f32)).clamp(-0.004, 0.004)
        })
        .collect();
    let gears = &sheet.gears[..sheet.gear_count()];
    let pull = |v: f32| {
        let best = gears.iter().fold(0.0_f32, |best, g| {
            let rpm = (v / sheet.wheel_radius * g * RPM).max(sheet.launch_rpm);
            best.max(table(sheet.torque, rpm) * g)
        });
        let [from, to] = sheet.push_fade;
        let fade = 1.0 - ((v - from) / (to - from)).clamp(0.0, 1.0);
        let push = sheet.push
            * sheet
                .fine
                .map_or(fade, |f| table(f.push, v) * sheet.efficiency);
        (best * sheet.efficiency / sheet.wheel_radius + push / v.max(12.0)) / m
    };
    let mut v: Vec<f32> = (0..n)
        .map(|i| {
            // Camber helps where it leans into the bend.
            let node = &road.nodes[i];
            let camber = if d[i] < 0.0 {
                -node.left.camber
            } else {
                node.right.camber
            };
            let lean = -camber * curve[i].signum() * GRAVITY;
            let k = curve[i].abs().max(1e-5);
            let (mut low, mut high) = (4.0, 105.0);
            for _ in 0..24 {
                let mid = 0.5 * (low + high);
                if mid * mid * k <= hold(mid, dips[i]) + lean {
                    low = mid;
                } else {
                    high = mid;
                }
            }
            low
        })
        .collect();
    let run: Vec<f32> = (0..n)
        .map(|i| {
            let j = (i + 1) % n;
            point(road, i, d[i]).distance(point(road, j, d[j])).max(0.1)
        })
        .collect();
    let spare = |v: f32, k: f32, i: usize| {
        let (all, across) = (hold(v, dips[i]), v * v * k.abs());
        sqrt((all * all - across * across).max(0.0))
    };
    let rounds = if road.closed { 2 } else { 1 };
    let last = if road.closed { n } else { n - 1 };
    for _ in 0..rounds {
        for i in (0..last).rev() {
            let j = (i + 1) % n;
            // Not all that the tyres have: a driver is never exactly on the line.
            let slow =
                0.82 * spare(v[j], curve[j], j) + drag * v[j] * v[j] + GRAVITY * road.rise(i);
            v[i] = v[i].min(sqrt(v[j] * v[j] + 2.0 * slow.max(1.0) * run[i]));
        }
    }
    let limit = v.clone();
    for _ in 0..rounds {
        for i in 0..last {
            let j = (i + 1) % n;
            let grip = 0.55 * spare(v[i], curve[i], i);
            let air = if curve[i].abs() < 0.0015 { open } else { drag };
            let go = pull(v[i]).min(grip) - air * v[i] * v[i] - GRAVITY * road.rise(i);
            v[j] = v[j].min(sqrt((v[i] * v[i] + 2.0 * go * run[i]).max(16.0)));
        }
    }
    let mut time = vec![0.0; n + 1];
    for i in 0..n {
        time[i + 1] = time[i] + run[i] / (0.5 * (v[i] + v[(i + 1) % n])).max(1.0);
    }
    (v, limit, time)
}
