//! The land: heights every 8 m, what covers it every 4 m. Roads and players change it, by a `Change` that can be looked at
//! before it is applied, and taken back after.
use crate::WORLD;
use crate::maths::{V2, smooth, v2};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

pub const SIDE: usize = 1025;
pub const SPACING: f32 = 8.0;
pub const COVER_SIDE: usize = 2049;
pub const COVER_SPACING: f32 = 4.0;
/// Heights that somebody has changed are whole parts of this many to a metre, so that they are small in a save.
const PARTS: f32 = 64.0;
/// Metres to the side for one up, on the banks of what has been dug or heaped.
const BANK: f32 = 2.0;
/// Metres over the water that a city's shore stands at least.
const QUAY: f32 = 1.25;
/// How far a bank reaches at most.
const BANK_REACH: f32 = 72.0;

/// `Area` of packages/newyork, as the engine paints it.
pub mod area {
    pub const TOWN: u8 = 0;
    /// Wherever the land lies below 0.
    pub const WATER: u8 = 1;
    pub const GRASS: u8 = 2;
    pub const WOOD: u8 = 3;
    pub const SAND: u8 = 4;
    pub const PAVED: u8 = 6;
    pub const MARSH: u8 = 8;
    pub const ROCK: u8 = 11;
    pub const PARKING: u8 = 14;
    /// Fields and meadows with hedges between them.
    pub const FARM: u8 = 18;
    /// Low bushes and thin grass, high up or on poor ground.
    pub const HEATH: u8 = 19;
}

pub struct Land {
    /// Rows along x. Below 0 under water.
    pub heights: Vec<f32>,
    pub cover: Vec<u8>,
    /// Rises when one of the two changes.
    pub version: u32,
    /// What somebody has changed: which height, and what nature gave.
    changed: BTreeMap<u32, f32>,
    /// The cover that nature gave, where water has come or gone.
    natural: BTreeMap<u32, u8>,
    /// Boxes of the last changes, the newest last.
    boxes: Vec<(u32, (V2, V2))>,
}

/// The middle of a bed with its heights, and how far it reaches to both sides.
pub type Bed<'a> = (&'a [(V2, f32)], f32);

/// Heights as they were before a change, small enough for a save: runs of neighbours, each a gap and then steps from one height to the next.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Way(Vec<(u32, Vec<i32>)>);
impl Way {
    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }
    /// Whether all of it lies in the world: a save may be broken.
    pub fn sound(&self) -> bool {
        let all: u64 = self
            .0
            .iter()
            .map(|r| u64::from(r.0) + r.1.len() as u64)
            .sum();
        all <= (SIDE * SIDE) as u64
    }
}

/// Earth that would be moved.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Change {
    /// Which height, before, after. In order.
    pub cells: Vec<(u32, f32, f32)>,
    /// Cubic metres taken away, and heaped up.
    pub cut: f32,
    pub fill: f32,
}
impl Change {
    fn put(&mut self, cell: usize, before: f32, after: f32) {
        let after = libm::roundf(after * PARTS) / PARTS;
        if (after - before).abs() < 1.0 / PARTS {
            return;
        }
        let moved = (after - before) * SPACING * SPACING;
        if moved > 0.0 {
            self.fill += moved
        } else {
            self.cut -= moved
        }
        self.cells.push((cell as u32, before, after));
    }
    /// The land that looks different afterwards.
    pub fn bounds(&self) -> (V2, V2) {
        let (mut low, mut high) = (v2(WORLD, WORLD), v2(-WORLD, -WORLD));
        for &(cell, _, _) in &self.cells {
            let p = place(cell as usize);
            low = v2(low.x.min(p.x - SPACING), low.z.min(p.z - SPACING));
            high = v2(high.x.max(p.x + SPACING), high.z.max(p.z + SPACING));
        }
        (low, high)
    }
}

/// Where a height lies.
pub fn place(cell: usize) -> V2 {
    let at = |i: usize| i as f32 * SPACING - WORLD;
    v2(at(cell % SIDE), at(cell / SIDE))
}
/// The heights in a box: first and last column, first and last row.
fn cells(low: V2, high: V2) -> [usize; 4] {
    let at = |v: f32| ((v + WORLD) / SPACING).clamp(0.0, (SIDE - 1) as f32);
    let up = |v: f32| libm::ceilf(at(v)) as usize;
    [
        up(low.x),
        at(high.x) as usize,
        up(low.z),
        at(high.z) as usize,
    ]
}

impl Land {
    pub fn new(heights: Vec<f32>, cover: Vec<u8>) -> Self {
        assert_eq!(heights.len(), SIDE * SIDE);
        assert_eq!(cover.len(), COVER_SIDE * COVER_SIDE);
        Self {
            heights,
            cover,
            version: 1,
            changed: BTreeMap::new(),
            natural: BTreeMap::new(),
            boxes: Vec::new(),
        }
    }
    pub fn height(&self, x: f32, z: f32) -> f32 {
        let at = |v: f32| ((v + WORLD) / SPACING).clamp(0.0, (SIDE - 1) as f32 - 0.001);
        let (u, v) = (at(x), at(z));
        let (i, j) = (u as usize, v as usize);
        let (u, v) = (u - i as f32, v - j as f32);
        let h = |i: usize, j: usize| self.heights[j * SIDE + i];
        let (a, b, c, d) = (h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1));
        // As the engine draws it: two triangles, split from the first corner to the last.
        if u > v {
            a + (b - a) * u + (d - b) * v
        } else {
            a + (d - c) * u + (c - a) * v
        }
    }
    /// Metres up for one to the side.
    pub fn slope(&self, x: f32, z: f32) -> f32 {
        let d = v2(
            self.height(x + SPACING, z) - self.height(x - SPACING, z),
            self.height(x, z + SPACING) - self.height(x, z - SPACING),
        );
        d.length() / (2.0 * SPACING)
    }
    pub fn cover_at(&self, x: f32, z: f32) -> u8 {
        let at = |v: f32| (((v + WORLD) / COVER_SPACING + 0.5) as usize).min(COVER_SIDE - 1);
        self.cover[at(z) * COVER_SIDE + at(x)]
    }
    pub fn wet(&self, x: f32, z: f32) -> bool {
        self.cover_at(x, z) == area::WATER
    }

    /// A bed `half` metres to both sides of a line whose points say how high it shall lie there, with banks of 1:2 beside it. Where
    /// `fixed` holds, nothing moves. For roads and railways, and for a player who levels land.
    pub fn grade(&self, line: &[(V2, f32)], half: f32, fixed: impl Fn(V2) -> bool) -> Change {
        self.grades(&[(line, half)], fixed)
    }
    /// Several beds at once: the land follows the one that is nearest.
    pub fn grades(&self, lines: &[Bed], fixed: impl Fn(V2) -> bool) -> Change {
        let mut change = Change::default();
        let widest = lines.iter().map(|l| l.1).fold(0.0, f32::max);
        let Some(&(first, _)) = lines.iter().find_map(|l| l.0.first()) else {
            return change;
        };
        // One height further, so that the whole width lies on the bed.
        let further = 0.85 * SPACING;
        let far = widest + further + BANK_REACH;
        let (mut low, mut high) = (first, first);
        for (p, _) in lines.iter().flat_map(|l| l.0) {
            low = v2(low.x.min(p.x), low.z.min(p.z));
            high = v2(high.x.max(p.x), high.z.max(p.z));
        }
        let [i0, i1, j0, j1] = cells(low - v2(far, far), high + v2(far, far));
        if i1 < i0 || j1 < j0 {
            return change;
        }
        // The nearest place on a line, by height: how far beside its bed, and how high that lies there.
        let wide = i1 - i0 + 1;
        let mut near = vec![(f32::MAX, 0.0_f32); wide * (j1 - j0 + 1)];
        let pairs = lines.iter().filter(|l| !l.0.is_empty()).flat_map(|l| {
            let last = l.0.len() - 1;
            (0..last.max(1)).map(move |k| (l.0[k], l.0[(k + 1).min(last)], l.1 + further))
        });
        for ((a, ya), (b, yb), half) in pairs {
            let far = half + BANK_REACH;
            let d = b - a;
            let [u0, u1, v0, v1] = cells(
                v2(a.x.min(b.x) - far, a.z.min(b.z) - far),
                v2(a.x.max(b.x) + far, a.z.max(b.z) + far),
            );
            for j in v0..=v1 {
                for i in u0..=u1 {
                    let p = place(j * SIDE + i);
                    let t = ((p - a).dot(d) / d.dot(d).max(1e-6)).clamp(0.0, 1.0);
                    let away = (p - a.lerp(b, t)).length() - half;
                    let best = &mut near[(j - j0) * wide + i - i0];
                    if away < best.0 {
                        *best = (away, ya + (yb - ya) * t);
                    }
                }
            }
        }
        for j in j0..=j1 {
            for i in i0..=i1 {
                let (away, bed) = near[(j - j0) * wide + i - i0];
                if away > BANK_REACH {
                    continue;
                }
                let cell = j * SIDE + i;
                let old = self.heights[cell];
                let play = away.max(0.0) / BANK;
                // Land that would need a longer bank keeps its own slope from there on.
                let ends = smooth(BANK_REACH - 3.0 * SPACING, BANK_REACH, away);
                let new = old.clamp(bed - play, bed + play);
                let new = new + (old - new) * ends;
                if (new - old).abs() >= 0.5 / PARTS && !fixed(place(cell)) {
                    change.put(cell, old, new);
                }
            }
        }
        change
    }
    /// Makes the bed of something from `a` to `b`, `half` wide to each side, end at the water with a quay instead of a bank: what was
    /// water beside it stays water, and the last land before it comes up to the bed or to the height of a quay.
    pub fn quay(&self, change: &mut Change, a: V2, b: V2, half: f32, fixed: impl Fn(V2) -> bool) {
        const BESIDE: f32 = 2.5 * SPACING;
        let d = b - a;
        let away = |p: V2| {
            let t = ((p - a).dot(d) / d.dot(d).max(1e-6)).clamp(0.0, 1.0);
            (p - a.lerp(b, t)).length() - half
        };
        change.cells.retain(|&(cell, before, _)| {
            before >= 0.0 || away(place(cell as usize)) <= 0.85 * SPACING
        });
        let reach = v2(half + BESIDE, half + BESIDE);
        let [i0, i1, j0, j1] = cells(
            v2(a.x.min(b.x), a.z.min(b.z)) - reach,
            v2(a.x.max(b.x), a.z.max(b.z)) + reach,
        );
        for j in j0..=j1 {
            for i in i0..=i1 {
                let cell = j * SIDE + i;
                let known = change.cells.iter().position(|c| c.0 as usize == cell);
                let now = known.map_or(self.heights[cell], |k| change.cells[k].2);
                let p = place(cell);
                if (0.0..QUAY).contains(&now) && away(p) < BESIDE && !fixed(p) {
                    match known {
                        Some(k) => change.cells[k].2 = QUAY,
                        None => change.cells.push((cell as u32, self.heights[cell], QUAY)),
                    }
                }
            }
        }
        change.cells.sort_unstable_by_key(|c| c.0);
        (change.cut, change.fill) = (0.0, 0.0);
        for &(_, before, after) in &change.cells {
            let metres = (after - before) * SPACING * SPACING;
            if metres > 0.0 {
                change.fill += metres;
            } else {
                change.cut -= metres;
            }
        }
    }
    /// Up or down by `metres` under a brush that is drawn along a line: all of it in the middle, nothing at `radius`.
    pub fn heap(
        &self,
        line: &[V2],
        radius: f32,
        metres: f32,
        fixed: impl Fn(V2) -> bool,
    ) -> Change {
        let mut change = Change::default();
        let Some(&first) = line.first() else {
            return change;
        };
        let reach = v2(radius, radius);
        let (mut low, mut high) = (first, first);
        for p in line {
            low = v2(low.x.min(p.x), low.z.min(p.z));
            high = v2(high.x.max(p.x), high.z.max(p.z));
        }
        let [i0, i1, j0, j1] = cells(low - reach, high + reach);
        for j in j0..=j1 {
            for i in i0..=i1 {
                let cell = j * SIDE + i;
                let p = place(cell);
                let mut away = f32::MAX;
                for k in 0..line.len().max(2) - 1 {
                    let (a, b) = (line[k], line[(k + 1).min(line.len() - 1)]);
                    let d = b - a;
                    let t = ((p - a).dot(d) / d.dot(d).max(1e-6)).clamp(0.0, 1.0);
                    away = away.min((p - a.lerp(b, t)).length());
                }
                if away < radius && !fixed(p) {
                    let old = self.heights[cell];
                    let new = old + metres * smooth(radius, radius * 0.25, away);
                    change.put(cell, old, new.clamp(-30.0, 400.0));
                }
            }
        }
        change
    }

    /// For maps: as if the land had always been so.
    pub(crate) fn settle(&mut self, change: &Change) {
        self.apply(change);
        self.changed.clear();
        self.natural.clear();
        self.boxes.clear();
        self.version = 1;
    }
    /// Returns the box in which the land looks different.
    pub fn apply(&mut self, change: &Change) -> (V2, V2) {
        self.set(change, |&(cell, _, after)| (cell, after))
    }
    /// The other way.
    pub fn revert(&mut self, change: &Change) -> (V2, V2) {
        self.set(change, |&(cell, before, _)| (cell, before))
    }
    /// How to come back from a change, asked before it is applied.
    pub fn way_back(&self, change: &Change) -> Way {
        let mut way = Way::default();
        let (mut last, mut next) = (0, 0);
        for &(cell, before, _) in &change.cells {
            if way.0.is_empty() || cell != next {
                way.0.push((cell - next, Vec::new()));
            }
            let to = &mut way.0.last_mut().expect("just made").1;
            if self.changed.contains_key(&cell) {
                let now = libm::roundf(before * PARTS) as i32;
                let step = now - last;
                // 0 is what nature gave.
                to.push(if step >= 0 { step + 1 } else { step });
                last = now;
            } else {
                to.push(0);
            }
            next = cell + 1;
        }
        way
    }
    /// Goes back; returns the box in which the land looks different.
    pub fn go_back(&mut self, way: &Way) -> (V2, V2) {
        let mut change = Change::default();
        let (mut cell, mut last) = (0, 0);
        for (gap, steps) in &way.0 {
            cell += gap;
            for &step in steps {
                let now = self.heights[cell as usize];
                let old = match step {
                    0 => *self.changed.get(&cell).unwrap_or(&now),
                    _ => {
                        last += if step > 0 { step - 1 } else { step };
                        last as f32 / PARTS
                    }
                };
                change.cells.push((cell, now, old));
                cell += 1;
            }
        }
        self.apply(&change)
    }
    fn set(&mut self, change: &Change, to: impl Fn(&(u32, f32, f32)) -> (u32, f32)) -> (V2, V2) {
        if change.cells.is_empty() {
            return (V2::default(), V2::default());
        }
        for cell in &change.cells {
            let (cell, height) = to(cell);
            let here = &mut self.heights[cell as usize];
            let first = *self.changed.entry(cell).or_insert(*here);
            *here = height;
            if first == height {
                self.changed.remove(&cell);
            }
        }
        for &(cell, _, _) in &change.cells {
            self.soak(cell as usize);
        }
        let bounds = change.bounds();
        self.version += 1;
        if self.boxes.len() == 64 {
            self.boxes.remove(0);
        }
        self.boxes.push((self.version, bounds));
        bounds
    }
    /// Water where the land lies below 0 around a height, and what was there before where it does not.
    fn soak(&mut self, cell: usize) {
        let (i, j) = (cell % SIDE * 2, cell / SIDE * 2);
        for v in j.saturating_sub(1)..=(j + 1).min(COVER_SIDE - 1) {
            for u in i.saturating_sub(1)..=(i + 1).min(COVER_SIDE - 1) {
                let at = v * COVER_SIDE + u;
                let h = self.height(
                    u as f32 * COVER_SPACING - WORLD,
                    v as f32 * COVER_SPACING - WORLD,
                );
                let was = *self.natural.get(&(at as u32)).unwrap_or(&self.cover[at]);
                let now = match was {
                    _ if h < 0.0 => area::WATER,
                    area::WATER if h < 1.0 => area::SAND,
                    area::WATER => area::GRASS,
                    dry => dry,
                };
                if now != self.cover[at] {
                    self.natural.entry(at as u32).or_insert(self.cover[at]);
                    self.cover[at] = now;
                }
            }
        }
    }
    /// The box that holds all changes after a version; None: nothing. The whole world when it is too long ago.
    pub fn since(&self, version: u32) -> Option<(V2, V2)> {
        if version >= self.version {
            return None;
        }
        let all = v2(WORLD, WORLD);
        match self.boxes.first() {
            Some(&(oldest, _)) if oldest <= version + 1 => self
                .boxes
                .iter()
                .filter(|b| b.0 > version)
                .map(|b| b.1)
                .reduce(|a, b| {
                    (
                        v2(a.0.x.min(b.0.x), a.0.z.min(b.0.z)),
                        v2(a.1.x.max(b.1.x), a.1.z.max(b.1.z)),
                    )
                }),
            _ => Some((all * -1.0, all)),
        }
    }

    /// What was changed, for a save: how many heights are left out before each, and how much it differs from the one before.
    pub fn saved(&self) -> Vec<(u32, i32)> {
        let (mut next, mut last) = (0, 0);
        self.changed
            .keys()
            .map(|&cell| {
                let height = (self.heights[cell as usize] * PARTS) as i32;
                let entry = (cell - next, height.wrapping_sub(last));
                (next, last) = (cell + 1, height);
                entry
            })
            .collect()
    }
    /// The same onto land as its map made it. False: this was no such list.
    pub fn restore(&mut self, saved: &[(u32, i32)]) -> bool {
        let (mut next, mut last) = (0_u32, 0_i32);
        for &(gap, step) in saved {
            let Some(cell) = next
                .checked_add(gap)
                .filter(|&c| (c as usize) < SIDE * SIDE)
            else {
                return false;
            };
            (next, last) = (cell + 1, last.wrapping_add(step));
            let here = &mut self.heights[cell as usize];
            self.changed.insert(cell, *here);
            *here = last as f32 / PARTS;
        }
        let cells: Vec<u32> = self.changed.keys().copied().collect();
        cells.into_iter().for_each(|c| self.soak(c as usize));
        true
    }

    /// Which land lies under water when it stands at `level`: what is lower and has a way to the river or the sea that is lower
    /// too. A dike without a gap keeps dry what is behind it.
    pub fn flood(&self, level: f32) -> Flood {
        let mut wet = vec![false; SIDE * SIDE];
        let mut open: Vec<u32> = Vec::new();
        for (i, &h) in self.heights.iter().enumerate() {
            if h < 0.0 {
                wet[i] = true;
                // From the shores only: open water has nowhere to go.
                let (x, z) = (i % SIDE, i / SIDE);
                let dry = |i: usize| self.heights[i] >= 0.0;
                if x > 0 && dry(i - 1)
                    || x + 1 < SIDE && dry(i + 1)
                    || z > 0 && dry(i - SIDE)
                    || z + 1 < SIDE && dry(i + SIDE)
                {
                    open.push(i as u32);
                }
            }
        }
        while let Some(at) = open.pop() {
            let (i, j) = (at as usize % SIDE, at as usize / SIDE);
            let around = [
                (i > 0).then(|| at - 1),
                (i + 1 < SIDE).then(|| at + 1),
                (j > 0).then(|| at - SIDE as u32),
                (j + 1 < SIDE).then(|| at + SIDE as u32),
            ];
            for next in around.into_iter().flatten() {
                if !wet[next as usize] && self.heights[next as usize] < level {
                    wet[next as usize] = true;
                    open.push(next);
                }
            }
        }
        Flood { level, wet }
    }
}

pub struct Flood {
    pub level: f32,
    /// By height of the land.
    pub wet: Vec<bool>,
}
impl Flood {
    /// Metres of water over a place, 0 where it is dry.
    pub fn depth(&self, land: &Land, p: V2) -> f32 {
        let at = |v: f32| (((v + WORLD) / SPACING + 0.5).max(0.0) as usize).min(SIDE - 1);
        if self.wet[at(p.z) * SIDE + at(p.x)] {
            (self.level - land.height(p.x, p.z)).max(0.0)
        } else {
            0.0
        }
    }
}
