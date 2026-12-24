//! The roads: places where they meet or end, and the curves between them. Power and water run along them.
use crate::command::Fault;
use crate::index::Index;
use crate::land::Land;
use crate::maths::{V2, v2};
use crate::{PLAY, chunk_of};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;

pub struct Kind {
    pub name: &'static str,
    /// Metres from kerb to kerb.
    pub width: f32,
    /// Coins a metre, and a month for each kilometre.
    pub cost: f32,
    pub upkeep: f32,
    /// Vehicles a day before it slows down, metres a second.
    pub capacity: f32,
    pub speed: f32,
    /// Houses may stand at it.
    pub frontage: bool,
}
pub const KINDS: [Kind; 3] = [
    Kind {
        name: "street",
        width: 9.0,
        cost: 12.0,
        upkeep: 40.0,
        capacity: 9000.0,
        speed: 11.0,
        frontage: true,
    },
    Kind {
        name: "avenue",
        width: 17.0,
        cost: 28.0,
        upkeep: 110.0,
        capacity: 26000.0,
        speed: 14.0,
        frontage: true,
    },
    Kind {
        name: "highway",
        width: 21.0,
        cost: 60.0,
        upkeep: 160.0,
        capacity: 60000.0,
        speed: 27.0,
        frontage: false,
    },
];
/// Between the kerb and the first plot.
pub const PAVEMENT: f32 = 3.0;
/// How near a new end takes over a place that is there, and a road.
const SNAP: f32 = 14.0;
const SHORTEST: f32 = 16.0;
const STEEPEST: f32 = 0.14;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Node {
    pub at: V2,
    /// The world beyond the map.
    pub outside: bool,
}
/// A quadratic curve from node `a` to node `b`.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Segment {
    pub a: u32,
    pub b: u32,
    pub curve: [V2; 3],
    pub kind: u8,
    pub length: f32,
    /// There is a way from here to the outside.
    pub connected: bool,
    /// Share of the capacity that is used.
    pub load: f32,
}
pub fn at(c: &[V2; 3], t: f32) -> V2 {
    c[0].lerp(c[1], t).lerp(c[1].lerp(c[2], t), t)
}
pub fn way(c: &[V2; 3], t: f32) -> V2 {
    (c[1] - c[0]).lerp(c[2] - c[1], t).unit()
}
fn cut(c: &[V2; 3], t: f32) -> ([V2; 3], [V2; 3]) {
    let (p, q) = (c[0].lerp(c[1], t), c[1].lerp(c[2], t));
    let m = p.lerp(q, t);
    ([c[0], p, m], [m, q, c[2]])
}
const PARTS: usize = 24;
/// Points along a curve, evenly in t.
pub fn line(c: &[V2; 3]) -> [V2; PARTS + 1] {
    core::array::from_fn(|i| at(c, i as f32 / PARTS as f32))
}
pub fn length(c: &[V2; 3]) -> f32 {
    line(c).windows(2).map(|w| (w[1] - w[0]).length()).sum()
}
/// The nearest place on a curve: its t, and how far away.
pub fn nearest(c: &[V2; 3], p: V2) -> (f32, f32) {
    let points = line(c);
    let mut best = (0.0, f32::MAX);
    for (i, w) in points.windows(2).enumerate() {
        let d = w[1] - w[0];
        let s = ((p - w[0]).dot(d) / d.dot(d).max(1e-6)).clamp(0.0, 1.0);
        let away = (p - w[0].lerp(w[1], s)).length();
        if away < best.1 {
            best = ((i as f32 + s) / PARTS as f32, away);
        }
    }
    best
}
pub fn bounds(c: &[V2; 3], margin: f32) -> (V2, V2) {
    let of = |f: fn(f32, f32) -> f32, k: fn(&V2) -> f32| c.iter().map(k).reduce(f).unwrap_or(0.0);
    (
        v2(
            of(f32::min, |p| p.x) - margin,
            of(f32::min, |p| p.z) - margin,
        ),
        v2(
            of(f32::max, |p| p.x) + margin,
            of(f32::max, |p| p.z) + margin,
        ),
    )
}

/// What a road would be, before anything is built.
pub struct Plan {
    pub curve: [V2; 3],
    pub kind: u8,
    pub cost: f32,
    /// Along the new curve, where it meets which old one, and where along that.
    crossings: Vec<(f32, u32, f32)>,
}

#[derive(Default, Serialize, Deserialize)]
pub struct Roads {
    pub nodes: Vec<Option<Node>>,
    pub segments: Vec<Option<Segment>>,
    #[serde(skip)]
    pub index: Index,
    pub version: u32,
}
impl Roads {
    /// After loading.
    pub fn restore(&mut self) {
        self.index = Index::default();
        for (id, s) in self.segments.iter().enumerate() {
            if let Some(s) = s {
                let (low, high) = bounds(&s.curve, 0.0);
                self.index.add(id as u32, low, high);
            }
        }
    }
    pub fn each(&self) -> impl Iterator<Item = (u32, &Segment)> {
        self.segments
            .iter()
            .enumerate()
            .filter_map(|(i, s)| s.as_ref().map(|s| (i as u32, s)))
    }
    pub fn near(&self, low: V2, high: V2) -> impl Iterator<Item = (u32, &Segment)> {
        let found = self.index.near(low, high).into_iter();
        found.filter_map(|id| self.segments[id as usize].as_ref().map(|s| (id, s)))
    }
    /// The road nearest to a place within `reach` of its middle.
    pub fn pick(&self, p: V2, reach: f32) -> Option<(u32, f32, f32)> {
        self.near(p - v2(reach, reach), p + v2(reach, reach))
            .map(|(id, s)| (id, nearest(&s.curve, p)))
            .filter(|(_, (_, away))| *away <= reach)
            .min_by(|a, b| a.1.1.total_cmp(&b.1.1))
            .map(|(id, (t, away))| (id, t, away))
    }
    /// The end of a road, or the middle of one, that a new end would take over.
    pub fn snap(&self, p: V2) -> V2 {
        let near = self
            .nodes
            .iter()
            .flatten()
            .map(|n| (n.at, (n.at - p).length()));
        if let Some((at, _)) = near
            .filter(|n| n.1 < SNAP)
            .min_by(|a, b| a.1.total_cmp(&b.1))
        {
            return at;
        }
        match self.pick(p, SNAP) {
            Some((id, t, _)) => at(&self.segments[id as usize].as_ref().unwrap().curve, t),
            None => p,
        }
    }

    pub fn plan(&self, land: &Land, kind: u8, curve: [V2; 3]) -> Result<Plan, Fault> {
        let Some(what) = KINDS.get(kind as usize) else {
            return Err(Fault::Unknown);
        };
        let (from, to) = (self.snap(curve[0]), self.snap(curve[2]));
        // The middle follows what the ends did.
        let mid = curve[1] + (from - curve[0] + to - curve[2]) * 0.5;
        let curve = [from, mid, to];
        let long = length(&curve);
        if long < SHORTEST {
            return Err(Fault::Short);
        }
        let points = line(&curve);
        if points.iter().any(|p| p.x.abs() > PLAY || p.z.abs() > PLAY) {
            return Err(Fault::Outside);
        }
        for w in points.windows(2) {
            if land.wet(w[1].x, w[1].z) {
                return Err(Fault::Water);
            }
            let rise = land.height(w[1].x, w[1].z) - land.height(w[0].x, w[0].z);
            if rise.abs() > STEEPEST * (w[1] - w[0]).length().max(1.0) + 0.6 {
                return Err(Fault::Steep);
            }
        }
        let (low, high) = bounds(&curve, SNAP);
        let mut crossings = Vec::new();
        for (id, other) in self.near(low, high) {
            let theirs = line(&other.curve);
            let mut meets = Vec::new();
            for (i, a) in points.windows(2).enumerate() {
                for (j, b) in theirs.windows(2).enumerate() {
                    let (d, e, o) = (a[1] - a[0], b[1] - b[0], b[0] - a[0]);
                    let across = d.cross(e);
                    if across.abs() < 1e-4 {
                        continue;
                    }
                    let (s, t) = (o.cross(e) / across, o.cross(d) / across);
                    if (0.0..1.0).contains(&s) && (0.0..1.0).contains(&t) {
                        meets.push(((i as f32 + s) / PARTS as f32, (j as f32 + t) / PARTS as f32));
                    }
                }
            }
            // An end that touches a road without crossing it.
            for (own, p) in [(0.0, from), (1.0, to)] {
                let (t, away) = nearest(&other.curve, p);
                if away < 0.5 {
                    meets.retain(|m: &(f32, f32)| (at(&curve, m.0) - p).length() > SHORTEST);
                    meets.push((own, t));
                }
            }
            if meets.len() > 2 {
                return Err(Fault::Occupied);
            }
            crossings.extend(meets.into_iter().map(|(own, theirs)| (own, id, theirs)));
        }
        crossings.sort_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)));
        Ok(Plan {
            curve,
            kind,
            cost: long * what.cost,
            crossings,
        })
    }

    fn node(&mut self, p: V2) -> u32 {
        let near = |n: &Option<Node>| n.as_ref().is_some_and(|n| (n.at - p).length() < 1.5);
        if let Some(id) = self.nodes.iter().position(near) {
            return id as u32;
        }
        let new = Some(Node {
            at: p,
            outside: false,
        });
        let free = self
            .nodes
            .iter()
            .position(Option::is_none)
            .unwrap_or(self.nodes.len());
        if free == self.nodes.len() {
            self.nodes.push(new)
        } else {
            self.nodes[free] = new
        }
        free as u32
    }
    fn add(&mut self, kind: u8, mut curve: [V2; 3]) -> u32 {
        let (a, b) = (self.node(curve[0]), self.node(curve[2]));
        curve[0] = self.nodes[a as usize].as_ref().unwrap().at;
        curve[2] = self.nodes[b as usize].as_ref().unwrap().at;
        let (low, high) = bounds(&curve, 0.0);
        let new = Segment {
            a,
            b,
            curve,
            kind,
            length: length(&curve),
            connected: false,
            load: 0.0,
        };
        let free = self
            .segments
            .iter()
            .position(Option::is_none)
            .unwrap_or(self.segments.len());
        if free == self.segments.len() {
            self.segments.push(Some(new))
        } else {
            self.segments[free] = Some(new)
        }
        self.index.add(free as u32, low, high);
        free as u32
    }
    fn take(&mut self, id: u32) -> Option<Segment> {
        let gone = self.segments.get_mut(id as usize)?.take()?;
        let (low, high) = bounds(&gone.curve, 0.0);
        self.index.remove(id, low, high);
        Some(gone)
    }
    /// Cuts a road in two unless the place is one of its ends.
    fn split(&mut self, id: u32, p: V2) {
        let Some(s) = self.segments[id as usize].as_ref() else {
            return;
        };
        let (t, _) = nearest(&s.curve, p);
        let near = |q: V2| (q - p).length() < 1.5;
        if near(s.curve[0]) || near(s.curve[2]) {
            return;
        }
        let old = self.take(id).unwrap();
        let (mut one, mut two) = cut(&old.curve, t);
        (one[2], two[0]) = (p, p);
        self.add(old.kind, one);
        self.add(old.kind, two);
    }
    /// Returns the box in which things changed.
    pub fn build(&mut self, plan: &Plan) -> (V2, V2) {
        let mut stops = vec![0.0_f32];
        for &(own, _, _) in &plan.crossings {
            if own - stops[stops.len() - 1] > 0.01 {
                stops.push(own);
            }
        }
        if 1.0 - stops[stops.len() - 1] > 0.01 {
            stops.push(1.0)
        } else {
            *stops.last_mut().unwrap() = 1.0
        }
        let places: Vec<V2> = stops.iter().map(|&t| at(&plan.curve, t)).collect();
        for p in &places {
            // Splitting changes the numbers, so look anew each time.
            loop {
                let lies = |(_, s): &(u32, &Segment)| {
                    nearest(&s.curve, *p).1 < 0.7
                        && (s.curve[0] - *p).length() >= 1.5
                        && (s.curve[2] - *p).length() >= 1.5
                };
                let near = v2(1.0, 1.0);
                let Some(id) = self.near(*p - near, *p + near).find(lies).map(|(id, _)| id) else {
                    break;
                };
                self.split(id, *p);
            }
        }
        let mut rest = plan.curve;
        let mut from = 0.0;
        for (i, &t) in stops.iter().enumerate().skip(1) {
            let last = i + 1 == stops.len();
            let (one, two) = if last {
                (rest, rest)
            } else {
                cut(&rest, (t - from) / (1.0 - from))
            };
            self.add(plan.kind, one);
            rest = two;
            from = t;
        }
        self.connect();
        bounds(&plan.curve, 0.0)
    }
    pub fn remove(&mut self, id: u32) -> Option<(V2, V2)> {
        let gone = self.take(id)?;
        for end in [gone.a, gone.b] {
            if !self.each().any(|(_, s)| s.a == end || s.b == end) {
                self.nodes[end as usize] = None;
            }
        }
        self.connect();
        Some(bounds(&gone.curve, 0.0))
    }
    /// Finds out which roads lead outside.
    fn connect(&mut self) {
        self.version += 1;
        let mut arms = vec![Vec::new(); self.nodes.len()];
        for (id, s) in self.each() {
            arms[s.a as usize].push((id, s.b));
            arms[s.b as usize].push((id, s.a));
        }
        let mut open: Vec<u32> = (0..self.nodes.len() as u32)
            .filter(|&n| self.nodes[n as usize].as_ref().is_some_and(|n| n.outside))
            .collect();
        let mut seen: BTreeSet<u32> = open.iter().copied().collect();
        self.segments
            .iter_mut()
            .flatten()
            .for_each(|s| s.connected = false);
        while let Some(n) = open.pop() {
            for &(id, to) in &arms[n as usize] {
                self.segments[id as usize].as_mut().unwrap().connected = true;
                if seen.insert(to) {
                    open.push(to);
                }
            }
        }
    }
    /// Marks the node at a place as the world outside.
    pub fn open(&mut self, p: V2) {
        let id = self.node(p);
        self.nodes[id as usize].as_mut().unwrap().outside = true;
        self.connect();
    }
    /// The chunks that a road's picture lies in.
    pub fn chunks(low: V2, high: V2) -> BTreeSet<usize> {
        let mut out = BTreeSet::new();
        let mut z = low.z - 40.0;
        while z < high.z + 40.0 + crate::CHUNK {
            let mut x = low.x - 40.0;
            while x < high.x + 40.0 + crate::CHUNK {
                out.insert(chunk_of(x.min(high.x + 40.0), z.min(high.z + 40.0)));
                x += crate::CHUNK;
            }
            z += crate::CHUNK;
        }
        out
    }
}
