//! Tools to make a land with: coasts and rivers as distances to the shore, and rain that cuts valleys into what has been drawn.
use crate::WORLD;
use crate::maths::{V2, atan2, noise, rough, sin, smooth, sqrt, v2};

/// The coarse grid that lands are drawn and carved on.
pub const COARSE: usize = 257;
pub const COARSE_STEP: f32 = 32.0;

/// -1..1, several sizes at once; `size` metres for the largest.
pub fn waves(p: V2, size: f32, seed: u32) -> f32 {
    2.0 * rough(p.x / size, p.z / size, seed) - 1.0
}
/// The place, moved to and fro by up to `by` metres: makes straight things natural.
pub fn stir(p: V2, size: f32, by: f32, seed: u32) -> V2 {
    p + v2(waves(p, size, seed), waves(p, size, seed + 50)) * (by * 1.6)
}
/// Crests of mountains: 0..1, sharp at 1.
pub fn crests(p: V2, size: f32, seed: u32) -> f32 {
    let (mut sum, mut part, mut size, mut p) = (0.0, 0.5, size, p);
    for k in 0..4 {
        let fold = 1.0 - (2.0 * noise(p.x / size, p.z / size, seed + k) - 1.0).abs();
        sum += part * fold * fold;
        part *= 0.45;
        size *= 0.47;
        p = v2(0.8 * p.x + 0.6 * p.z, 0.8 * p.z - 0.6 * p.x);
    }
    sum / 0.87
}

/// A line drawn through places, each with half a width: a river, a ridge, a fault.
#[derive(Clone)]
pub struct Way {
    line: Vec<(V2, f32)>,
    /// A circle around every `PART` pieces of the line, as wide as the line there: what is far away is not looked at.
    parts: Vec<(V2, f32)>,
}
const PART: usize = 8;
impl Way {
    /// Runs smoothly through all of `points`: x, z, half the width there.
    pub fn new(points: &[[f32; 3]]) -> Self {
        let at = |i: isize| points[i.clamp(0, points.len() as isize - 1) as usize];
        let mut out = Vec::new();
        for i in 0..points.len() as isize - 1 {
            let [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
            let long = (v2(c[0], c[1]) - v2(b[0], b[1])).length();
            let steps = (long / 120.0).clamp(1.0, 12.0) as usize;
            for s in 0..steps {
                let t = s as f32 / steps as f32;
                let mix = |k: usize| {
                    let (a, b, c, d) = (a[k], b[k], c[k], d[k]);
                    b + 0.5
                        * t
                        * (c - a
                            + t * (2.0 * a - 5.0 * b + 4.0 * c - d + t * (3.0 * (b - c) + d - a)))
                };
                out.push((v2(mix(0), mix(1)), mix(2)));
            }
        }
        let end = at(points.len() as isize - 1);
        out.push((v2(end[0], end[1]), end[2]));
        let parts = (0..out.len() - 1)
            .step_by(PART)
            .map(|k| {
                let piece = &out[k..(k + PART + 1).min(out.len())];
                let middle = piece[0].0.lerp(piece[piece.len() - 1].0, 0.5);
                let far = |&(p, wide): &(V2, f32)| (p - middle).length() + wide;
                (middle, piece.iter().map(far).fold(0.0, f32::max) + 0.5)
            })
            .collect();
        Self { line: out, parts }
    }
    /// Metres from the edge, below 0 inside; and how far along, 0..1.
    pub fn near(&self, p: V2) -> (f32, f32) {
        let mut best = (f32::MAX, 0.0);
        for (n, &(middle, radius)) in self.parts.iter().enumerate() {
            if (p - middle).length() - radius > best.0 {
                continue;
            }
            let first = n * PART;
            let last = (first + PART + 1).min(self.line.len());
            for (k, w) in self.line[first..last].windows(2).enumerate() {
                let ((a, wide), (b, end)) = (w[0], w[1]);
                let d = b - a;
                let t = ((p - a).dot(d) / d.dot(d).max(1e-6)).clamp(0.0, 1.0);
                let away = (p - a.lerp(b, t)).length() - (wide + (end - wide) * t);
                if away < best.0 {
                    best = (
                        away,
                        ((first + k) as f32 + t) / (self.line.len() - 1) as f32,
                    );
                }
            }
        }
        best
    }
    /// Which way it runs near a place, 1 long, and half its width there.
    pub fn runs(&self, p: V2) -> (V2, f32) {
        let pieces = (self.line.len() - 1) as f32;
        let along = self.near(p).1 * pieces;
        let k = (along as usize).min(self.line.len() - 2);
        let ((a, wide), (b, end)) = (self.line[k], self.line[k + 1]);
        let part = along - k as f32;
        // Bends are followed evenly, not from piece to piece.
        let (from, to) = (k.saturating_sub(1), (k + 2).min(self.line.len() - 1));
        let (before, after) = (b - self.line[from].0, self.line[to].0 - a);
        let d = before.lerp(after, part);
        (d * (1.0 / d.length().max(1e-3)), wide + (end - wide) * part)
    }
    pub fn off(&self, p: V2) -> f32 {
        self.near(p).0
    }
    /// Above 0 to the right of the way.
    pub fn side(&self, p: V2) -> f32 {
        let mut best = (f32::MAX, 0.0);
        for w in self.line.windows(2) {
            let (a, d) = (w[0].0, w[1].0 - w[0].0);
            let t = ((p - a).dot(d) / d.dot(d).max(1e-6)).clamp(0.0, 1.0);
            let away = (p - a - d * t).length();
            if away < best.0 {
                best = (away, d.cross(p - a));
            }
        }
        best.1
    }
}
/// Metres from the edge of a round thing, below 0 inside; `frayed` 0..1 how much its edge wanders.
pub fn blob(p: V2, at: V2, radius: f32, frayed: f32, seed: u32) -> f32 {
    let d = p - at;
    let far = d.length();
    let way = d * (1.0 / far.max(1.0));
    let own = noise(way.x * 1.7 + 9.0, way.z * 1.7 + 9.0, seed) - 0.5
        + 0.5 * (noise(way.x * 4.3 + 9.0, way.z * 4.3 + 9.0, seed + 1) - 0.5);
    far - radius * (1.0 + frayed * own)
}
/// The same, long and turned: `half` along and across, `turn` radians from east to south.
pub fn oval(p: V2, at: V2, half: V2, turn: f32, frayed: f32, seed: u32) -> f32 {
    let (s, c) = (sin(turn), crate::maths::cos(turn));
    let d = p - at;
    let q = v2((d.x * c + d.z * s) / half.x, (d.z * c - d.x * s) / half.z);
    blob(
        q * half.x.min(half.z),
        V2::default(),
        half.x.min(half.z),
        frayed,
        seed,
    )
}
/// Two distances as one land or water: the smaller, without a crease where they meet.
pub fn join(a: f32, b: f32, soft: f32) -> f32 {
    let h = (0.5 + 0.5 * (b - a) / soft).clamp(0.0, 1.0);
    b + (a - b) * h - soft * h * (1.0 - h)
}
/// Bearing of a place around another, radians.
pub fn bearing(p: V2, at: V2) -> f32 {
    atan2(p.z - at.z, p.x - at.x)
}

fn spot(i: usize) -> V2 {
    let at = |k: usize| k as f32 * COARSE_STEP - WORLD;
    v2(at(i % COARSE), at(i / COARSE))
}
/// A number for every place of the coarse grid.
pub fn draw(mut f: impl FnMut(V2) -> f32) -> Vec<f32> {
    (0..COARSE * COARSE).map(|i| f(spot(i))).collect()
}

/// Rain on a land for a long time: water runs downhill to where `shore` is below 0 or out of the map, and cuts valleys that
/// join each other. `strength`: 0 none, 1 old mountains. Returns how much water passes each place, in cells.
pub fn rain(h: &mut [f32], shore: &[f32], strength: f32) -> Vec<f32> {
    const N: usize = COARSE;
    let rim = |i: usize| {
        let (x, z) = (i % N, i / N);
        x == 0 || z == 0 || x == N - 1 || z == N - 1
    };
    let ends = |i: usize| shore[i] < 0.0 || rim(i);
    const AROUND: [(isize, f32); 8] = [
        (-1, 1.0),
        (1, 1.0),
        (-(N as isize), 1.0),
        (N as isize, 1.0),
        (-(N as isize) - 1, core::f32::consts::SQRT_2),
        (-(N as isize) + 1, core::f32::consts::SQRT_2),
        (N as isize - 1, core::f32::consts::SQRT_2),
        (N as isize + 1, core::f32::consts::SQRT_2),
    ];
    // First every hollow is filled just so far that water finds a way out: from the shores inwards, the lowest place first.
    let mut heap = std::collections::BinaryHeap::new();
    let mut seen = vec![false; N * N];
    // Whole numbers have an order, and ties are broken by the place.
    let key = |h: f32, i: usize| std::cmp::Reverse(((h * 1024.0) as i32, i as u32));
    for i in (0..N * N).filter(|&i| ends(i)) {
        seen[i] = true;
        heap.push(key(h[i], i));
    }
    while let Some(std::cmp::Reverse((_, i))) = heap.pop() {
        let i = i as usize;
        if rim(i) && !(0..8).any(|k| step(i, AROUND[k].0).is_some_and(|n| !seen[n])) {
            continue;
        }
        for (by, _) in AROUND {
            let Some(n) = step(i, by) else { continue };
            if !seen[n] {
                seen[n] = true;
                h[n] = h[n].max(h[i] + 0.02);
                heap.push(key(h[n], n));
            }
        }
    }
    let mut to = vec![0_u32; N * N];
    let mut long = vec![1.0_f32; N * N];
    let mut order: Vec<u32> = Vec::with_capacity(N * N);
    let mut water = vec![1.0_f32; N * N];
    let mut into = vec![0_u32; N * N + 1];
    let mut from = vec![0_u32; N * N];
    const ROUNDS: usize = 9;
    for round in 0..ROUNDS {
        for i in 0..N * N {
            to[i] = i as u32;
            if ends(i) {
                continue;
            }
            let mut best = 0.0;
            for (by, far) in AROUND {
                let n = (i as isize + by) as usize;
                let fall = (h[i] - h[n]) / far;
                if fall > best {
                    best = fall;
                    to[i] = n as u32;
                    long[i] = far;
                }
            }
        }
        // Who runs into whom, so that places can be taken from the mouths upwards.
        into.fill(0);
        for (i, &t) in to.iter().enumerate() {
            let t = t as usize;
            if t != i {
                into[t + 1] += 1;
            }
        }
        for i in 0..N * N {
            into[i + 1] += into[i];
        }
        let mut next = into.clone();
        order.clear();
        for (i, &t) in to.iter().enumerate() {
            let t = t as usize;
            if t == i {
                order.push(i as u32);
            } else {
                from[next[t] as usize] = i as u32;
                next[t] += 1;
            }
        }
        let mut done = 0;
        while done < order.len() {
            let i = order[done] as usize;
            done += 1;
            order.extend_from_slice(&from[into[i] as usize..into[i + 1] as usize]);
        }
        water.fill(1.0);
        for &i in order.iter().rev() {
            let (i, t) = (i as usize, to[i as usize] as usize);
            if t != i {
                water[t] += water[i];
            }
        }
        if round + 1 == ROUNDS {
            break;
        }
        for &i in &order {
            let (i, t) = (i as usize, to[i as usize] as usize);
            if t != i {
                let f = 0.055 * strength * sqrt(water[i]) / long[i];
                h[i] = (h[i] + f * h[t]) / (1.0 + f);
            }
        }
        // Slopes creep: nothing stays as sharp as water cut it.
        let old = h.to_vec();
        for i in (0..N * N).filter(|&i| !ends(i)) {
            let mean = 0.25 * (old[i - 1] + old[i + 1] + old[i - N] + old[i + N]);
            h[i] += 0.22 * (mean - old[i]);
        }
    }
    water
}
fn step(i: usize, by: isize) -> Option<usize> {
    let n = i as isize + by;
    let (x, to) = ((i % COARSE) as isize, n.rem_euclid(COARSE as isize));
    ((x - to).abs() <= 1 && n >= 0 && n < (COARSE * COARSE) as isize).then_some(n as usize)
}

/// From the coarse grid to one `fine` times as fine, along smooth curves. Rows of the result as they come.
pub fn refine(coarse: &[f32], fine: usize) -> Vec<f32> {
    let side = (COARSE - 1) * fine + 1;
    let weights: Vec<[f32; 4]> = (0..fine)
        .map(|k| {
            let t = k as f32 / fine as f32;
            let (t2, t3) = (t * t, t * t * t);
            // Between a curve through the points and one that only follows them: no overshooting at cliffs.
            let cut = 0.25;
            let through = [
                0.5 * (-t3 + 2.0 * t2 - t),
                0.5 * (3.0 * t3 - 5.0 * t2 + 2.0),
                0.5 * (-3.0 * t3 + 4.0 * t2 + t),
                0.5 * (t3 - t2),
            ];
            let u = 1.0 - t;
            let near = [
                u * u * u / 6.0,
                (3.0 * t3 - 6.0 * t2 + 4.0) / 6.0,
                (-3.0 * t3 + 3.0 * t2 + 3.0 * t + 1.0) / 6.0,
                t3 / 6.0,
            ];
            core::array::from_fn(|i| through[i] * cut + near[i] * (1.0 - cut))
        })
        .collect();
    let of = |k: usize| (k / fine, &weights[k % fine]);
    let last = COARSE - 1;
    let around = |i: usize| [i.saturating_sub(1), i, (i + 1).min(last), (i + 2).min(last)];
    let mut rows = vec![0.0_f32; COARSE * side];
    for (from, to) in coarse.chunks(COARSE).zip(rows.chunks_mut(side)) {
        for (k, out) in to.iter_mut().enumerate() {
            let (i, w) = of(k);
            let at = around(i);
            *out = (0..4).map(|n| from[at[n]] * w[n]).sum();
        }
    }
    let mut out = vec![0.0_f32; side * side];
    for (k, to) in out.chunks_mut(side).enumerate() {
        let (j, w) = of(k);
        let at = around(j);
        for n in 0..4 {
            let from = &rows[at[n] * side..(at[n] + 1) * side];
            for (o, v) in to.iter_mut().zip(from) {
                *o += v * w[n];
            }
        }
    }
    out
}

/// Makes the land around a place even: as high as it is on the whole there, with gentle waves left. For good land to begin on.
pub fn iron(h: &mut [f32], shore: &[f32], at: V2, radius: f32) {
    let of = |i: usize| (spot(i) - at).length();
    let (mut sum, mut count) = (0.0, 0.0);
    for i in (0..h.len()).filter(|&i| shore[i] > 0.0) {
        let part = smooth(radius, 0.0, of(i));
        sum += part * h[i];
        count += part;
    }
    let mean = sum / f32::max(count, 1.0);
    for i in (0..h.len()).filter(|&i| shore[i] > 0.0) {
        let part = smooth(1.5 * radius, 0.75 * radius, of(i));
        // Differences that remain count a tenth, and never more than 4 m.
        let even = mean + ((h[i] - mean) * 0.1).clamp(-4.0, 4.0);
        h[i] += (even - h[i]) * part;
    }
}

/// The land at a place between those of the coarse grid.
pub fn read(h: &[f32], p: V2) -> f32 {
    let at = |v: f32| ((v + WORLD) / COARSE_STEP).clamp(0.0, (COARSE - 1) as f32 - 0.001);
    let (u, v) = (at(p.x), at(p.z));
    let (i, j) = (u as usize, v as usize);
    let (u, v) = (u - i as f32, v - j as f32);
    let k = j * COARSE + i;
    (h[k] * (1.0 - u) + h[k + 1] * u) * (1.0 - v)
        + (h[k + COARSE] * (1.0 - u) + h[k + COARSE + 1] * u) * v
}
/// Opens a valley along a line that lies at given heights, where the land is higher.
pub fn open(h: &mut [f32], line: &[(V2, f32)]) {
    for (i, h) in h.iter_mut().enumerate() {
        let p = spot(i);
        let (mut near, mut bed) = (f32::MAX, 0.0);
        for (q, y) in line.iter().step_by(4) {
            let d = *q - p;
            if d.dot(d) < near {
                (near, bed) = (d.dot(d), *y);
            }
        }
        *h -= (*h - bed).max(0.0) * smooth(900.0, 120.0, sqrt(near));
    }
}

/// 0 at the water, 1 from `wide` metres on.
pub fn ashore(off: f32, wide: f32) -> f32 {
    smooth(0.0, wide, off)
}
