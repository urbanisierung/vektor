//! The roads: places where they meet or end, and the curves between them. Power and water run along them.
use crate::chunk_of;
use crate::index::Index;
use crate::junctions::Rule;
use crate::land::Land;
use crate::maths::{V2, v2};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;

pub struct Kind {
    pub name: &'static str,
    /// Metres from kerb to kerb.
    pub width: f32,
    /// Coins a metre, and a month for each kilometre.
    pub cost: f32,
    pub upkeep: f32,
    /// Vehicles a day before it slows down, metres a second. 0 where no car may go.
    pub capacity: f32,
    pub speed: f32,
    /// Metres up for one along, at most.
    pub steep: f32,
    /// Houses may stand at it.
    pub frontage: bool,
    /// Cars go only from its start to its end.
    pub one_way: bool,
    /// It passes over other roads and meets them only where one of the two ends.
    pub apart: bool,
    /// Tracks: they meet only tracks.
    pub rail: bool,
    /// Its bit in the locks of a scenario.
    pub lock: u8,
}
const STREET: Kind = Kind {
    name: "street",
    width: 9.0,
    cost: 12.0,
    upkeep: 40.0,
    capacity: 9000.0,
    speed: 11.0,
    steep: 0.12,
    frontage: true,
    one_way: false,
    apart: false,
    rail: false,
    lock: 0,
};
/// The numbers of saves and of the page: add at the end.
pub const KINDS: [Kind; 11] = [
    STREET,
    Kind {
        name: "avenue",
        width: 17.0,
        cost: 28.0,
        upkeep: 110.0,
        capacity: 26000.0,
        speed: 14.0,
        steep: 0.1,
        lock: 1,
        ..STREET
    },
    Kind {
        name: "highway",
        width: 21.0,
        cost: 60.0,
        upkeep: 160.0,
        capacity: 60000.0,
        speed: 27.0,
        steep: 0.07,
        frontage: false,
        apart: true,
        lock: 2,
        ..STREET
    },
    Kind {
        name: "lane",
        width: 6.0,
        cost: 7.0,
        upkeep: 18.0,
        capacity: 3000.0,
        speed: 8.0,
        steep: 0.16,
        lock: 3,
        ..STREET
    },
    Kind {
        name: "tree-lined street",
        width: 12.0,
        cost: 18.0,
        upkeep: 58.0,
        lock: 4,
        ..STREET
    },
    Kind {
        name: "tram boulevard",
        width: 24.0,
        cost: 52.0,
        upkeep: 190.0,
        capacity: 24000.0,
        speed: 14.0,
        steep: 0.07,
        lock: 5,
        ..STREET
    },
    Kind {
        name: "one-way street",
        width: 7.0,
        cost: 10.0,
        upkeep: 32.0,
        capacity: 10000.0,
        one_way: true,
        lock: 6,
        ..STREET
    },
    Kind {
        name: "path",
        width: 4.0,
        cost: 3.0,
        upkeep: 6.0,
        capacity: 0.0,
        speed: 0.0,
        steep: 0.18,
        frontage: false,
        lock: 3,
        ..STREET
    },
    Kind {
        name: "railway",
        width: 9.0,
        cost: 45.0,
        upkeep: 120.0,
        capacity: 0.0,
        speed: 0.0,
        steep: 0.04,
        frontage: false,
        apart: true,
        rail: true,
        lock: 7,
        ..STREET
    },
    Kind {
        name: "tram street",
        width: 11.0,
        cost: 26.0,
        upkeep: 85.0,
        capacity: 8000.0,
        steep: 0.08,
        lock: 5,
        ..STREET
    },
    Kind {
        name: "ramp",
        width: 7.0,
        cost: 24.0,
        upkeep: 60.0,
        capacity: 16000.0,
        speed: 17.0,
        steep: 0.08,
        frontage: false,
        one_way: true,
        lock: 2,
        ..STREET
    },
];
pub const HIGHWAY: u8 = 2;
/// The two with rails for trams, 1.6 m to both sides of their middle.
pub const BOULEVARD: u8 = 5;
pub const TRAM_STREET: u8 = 9;
pub const ONE_WAY: u8 = 6;
pub const RAMP: u8 = 10;
/// Between the kerb and the first plot.
pub const PAVEMENT: f32 = 3.0;
/// The shortest road that is built, and the shortest piece between two places where roads meet.
pub const SHORTEST: f32 = 16.0;
pub const STUB: f32 = 8.0;

/// How a piece of road lies.
pub mod form {
    /// On the land.
    pub const GROUND: u8 = 0;
    pub const BRIDGE: u8 = 1;
    pub const TUNNEL: u8 = 2;
}
/// What carries a bridge.
pub mod style {
    pub const BEAM: u8 = 0;
    pub const ARCH: u8 = 1;
    pub const CABLE: u8 = 2;
    /// What carries a bridge of this length.
    pub fn of(length: f32) -> u8 {
        match length {
            l if l < 70.0 => BEAM,
            l if l < 190.0 => ARCH,
            _ => CABLE,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Node {
    pub at: V2,
    pub y: f32,
    /// The world beyond the map.
    pub outside: bool,
    /// Who goes first here, when the player has said so.
    pub rule: Rule,
}
/// A quadratic curve from node `a` to node `b`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Segment {
    pub a: u32,
    pub b: u32,
    pub curve: [V2; 3],
    /// Heights that belong to `curve`. On the ground only the first and the last are right: the land says the rest.
    pub y: [f32; 3],
    pub kind: u8,
    /// See `form` and, for bridges, `style`.
    pub form: u8,
    pub style: u8,
    /// Part of a roundabout: who drives here goes first.
    pub ring: bool,
    pub length: f32,
    /// There is a way from here to the outside.
    pub connected: bool,
    /// Share of the capacity that is used.
    pub load: f32,
}
impl Segment {
    pub fn what(&self) -> &'static Kind {
        &KINDS[self.kind as usize]
    }
    pub fn half(&self) -> f32 {
        self.what().width / 2.0
    }
    pub fn ground(&self) -> bool {
        self.form == form::GROUND
    }
    /// How high it lies at `t` of its curve.
    pub fn height(&self, land: &Land, t: f32) -> f32 {
        if self.ground() {
            let p = at(&self.curve, t);
            land.height(p.x, p.z)
        } else {
            let [a, b, c] = self.y;
            (a + (b - a) * t) * (1.0 - t) + (b + (c - b) * t) * t
        }
    }
    /// Away from the node, along the road.
    pub fn from(&self, node: u32) -> V2 {
        let [a, m, b] = self.curve;
        if node == self.a {
            (m - a).unit()
        } else {
            (m - b).unit()
        }
    }
    /// Coins a month.
    pub fn upkeep(&self) -> f32 {
        let dear = [1.0, 4.0, 5.0][self.form as usize];
        self.what().upkeep * dear * self.length / 1000.0
    }
}
pub fn at(c: &[V2; 3], t: f32) -> V2 {
    c[0].lerp(c[1], t).lerp(c[1].lerp(c[2], t), t)
}
pub fn way(c: &[V2; 3], t: f32) -> V2 {
    (c[1] - c[0]).lerp(c[2] - c[1], t).unit()
}
pub fn cut(c: &[V2; 3], t: f32) -> ([V2; 3], [V2; 3]) {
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
    let mut best = (0.0, f32::MAX);
    let mut from = c[0];
    for i in 0..PARTS {
        let to = at(c, (i + 1) as f32 / PARTS as f32);
        let d = to - from;
        let s = ((p - from).dot(d) / d.dot(d).max(1e-6)).clamp(0.0, 1.0);
        let off = p - from.lerp(to, s);
        let away = off.dot(off);
        if away < best.1 {
            best = ((i as f32 + s) / PARTS as f32, away);
        }
        from = to;
    }
    // The curve itself, not its chords.
    let mut t = best.0;
    let bend = (c[0] + c[2] - c[1] * 2.0) * 2.0;
    for _ in 0..2 {
        let off = at(c, t) - p;
        let slope = (c[1] - c[0]).lerp(c[2] - c[1], t) * 2.0;
        let turn = slope.dot(slope) + off.dot(bend);
        if turn > 1e-3 {
            t = (t - off.dot(slope) / turn).clamp(0.0, 1.0);
        }
    }
    let away = (at(c, t) - p).length();
    let chord = crate::maths::sqrt(best.1);
    if away <= chord {
        (t, away)
    } else {
        (best.0, chord)
    }
}
/// Where two curves cross: t on the first, t on the second.
pub fn meets(one: &[V2; 3], two: &[V2; 3]) -> Vec<(f32, f32)> {
    let mut out: Vec<(f32, f32)> = Vec::new();
    let ((la, ha), (lb, hb)) = (bounds(one, 0.1), bounds(two, 0.1));
    if la.x > hb.x || lb.x > ha.x || la.z > hb.z || lb.z > ha.z {
        return out;
    }
    let (a, b) = (line(one), line(two));
    let along = |c: &[V2; 3], t: f32| (c[1] - c[0]).lerp(c[2] - c[1], t) * 2.0;
    for i in 0..PARTS {
        for j in 0..PARTS {
            let (d, e, o) = (a[i + 1] - a[i], b[j + 1] - b[j], b[j] - a[i]);
            let across = d.cross(e);
            if across.abs() < 1e-6 {
                continue;
            }
            let (s, t) = (o.cross(e) / across, o.cross(d) / across);
            if !(-0.01..1.01).contains(&s) || !(-0.01..1.01).contains(&t) {
                continue;
            }
            let (mut s, mut t) = ((i as f32 + s) / PARTS as f32, (j as f32 + t) / PARTS as f32);
            for _ in 0..3 {
                let (d, e, o) = (along(one, s), along(two, t), at(two, t) - at(one, s));
                let across = d.cross(e);
                if across.abs() > 1e-6 {
                    s = (s + o.cross(e) / across).clamp(0.0, 1.0);
                    t = (t + o.cross(d) / across).clamp(0.0, 1.0);
                }
            }
            let p = at(one, s);
            let new = (at(two, t) - p).length() < 0.5
                && out.iter().all(|&(o, _)| (at(one, o) - p).length() > 1.0);
            if new {
                out.push((s, t));
            }
        }
    }
    out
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

#[derive(Default, Serialize, Deserialize)]
pub struct Roads {
    pub nodes: Vec<Option<Node>>,
    pub segments: Vec<Option<Segment>>,
    #[serde(skip)]
    pub index: Index,
    /// Rises with every change, on this machine only.
    #[serde(skip)]
    pub version: u32,
    /// What was in the places that changed, the oldest first. `undo.rs` takes it after every deed.
    #[serde(skip)]
    pub before: Before,
}
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Before {
    pub nodes: Vec<(u32, Option<Node>)>,
    pub segments: Vec<(u32, Option<Segment>)>,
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
    pub fn get(&self, id: u32) -> &Segment {
        self.segments[id as usize].as_ref().expect("a road")
    }
    pub fn spot(&self, node: u32) -> &Node {
        self.nodes[node as usize].as_ref().expect("a node")
    }
    /// The road nearest to a place within `reach` of its middle.
    pub fn pick(&self, p: V2, reach: f32) -> Option<(u32, f32, f32)> {
        self.pick_of(p, reach, |_| true)
    }
    /// The same among roads that houses can stand at.
    pub fn front(&self, p: V2, reach: f32) -> Option<(u32, f32, f32)> {
        self.pick_of(p, reach, |s| s.ground() && s.what().frontage)
    }
    pub fn pick_of(
        &self,
        p: V2,
        reach: f32,
        which: impl Fn(&Segment) -> bool,
    ) -> Option<(u32, f32, f32)> {
        self.near(p - v2(reach, reach), p + v2(reach, reach))
            .filter(|(_, s)| which(s))
            .map(|(id, s)| (id, nearest(&s.curve, p)))
            .filter(|(_, (_, away))| *away <= reach)
            .min_by(|a, b| a.1.1.total_cmp(&b.1.1))
            .map(|(id, (t, away))| (id, t, away))
    }
    /// The node at a place, or a new one there. Tracks and roads never share one.
    pub(crate) fn node(&mut self, p: V2, y: f32, rail: bool) -> u32 {
        let near = self
            .near(p - v2(2.0, 2.0), p + v2(2.0, 2.0))
            .filter(|(_, s)| s.what().rail == rail)
            .flat_map(|(_, s)| [(s.a, s.curve[0], s.y[0]), (s.b, s.curve[2], s.y[2])])
            .find(|(_, at, high)| (*at - p).length() < 1.5 && (high - y).abs() < 3.0);
        if let Some((id, _, _)) = near {
            return id;
        }
        // Whose road has just been taken up to be cut.
        let bare = |(id, n): (usize, &Option<Node>)| {
            let n = n.as_ref()?;
            ((n.at - p).length() < 1.5 && (n.y - y).abs() < 3.0).then_some(id as u32)
        };
        let bare = self.nodes.iter().enumerate().find_map(bare);
        if let Some(id) = bare.filter(|&id| self.arms(id).next().is_none()) {
            return id;
        }
        let free = self.nodes.iter().position(Option::is_none);
        let id = free.unwrap_or(self.nodes.len());
        if id == self.nodes.len() {
            self.nodes.push(None);
        }
        self.set_node(
            id as u32,
            Some(Node {
                at: p,
                y,
                outside: false,
                rule: Rule::Auto,
            }),
        );
        id as u32
    }
    pub(crate) fn set_node(&mut self, id: u32, node: Option<Node>) {
        let old = core::mem::replace(&mut self.nodes[id as usize], node);
        self.before.nodes.push((id, old));
    }
    /// Puts a road in a place of the list, whatever was there.
    pub(crate) fn set(&mut self, id: u32, new: Option<Segment>) -> Option<Segment> {
        if self.segments.len() <= id as usize {
            self.segments.resize(id as usize + 1, None);
        }
        let old = core::mem::replace(&mut self.segments[id as usize], new);
        if let Some(old) = &old {
            let (low, high) = bounds(&old.curve, 0.0);
            self.index.remove(id, low, high);
        }
        if let Some(new) = &self.segments[id as usize] {
            let (low, high) = bounds(&new.curve, 0.0);
            self.index.add(id, low, high);
        }
        self.before.segments.push((id, old.clone()));
        old
    }
    /// Puts back what was there, and returns the box in which that is.
    pub(crate) fn restore_before(&mut self, before: Before) -> Option<(V2, V2)> {
        let mut changed: Option<(V2, V2)> = None;
        for (id, old) in before.segments.into_iter().rev() {
            let curve = old.as_ref().map(|s| s.curve);
            let gone = self.set(id, old).map(|s| s.curve);
            for c in [curve, gone].into_iter().flatten() {
                let (low, high) = bounds(&c, 0.0);
                changed = Some(changed.map_or((low, high), |(a, b)| {
                    (
                        v2(a.x.min(low.x), a.z.min(low.z)),
                        v2(b.x.max(high.x), b.z.max(high.z)),
                    )
                }));
            }
        }
        for (id, old) in before.nodes.into_iter().rev() {
            if self.nodes.len() <= id as usize {
                self.nodes.resize(id as usize + 1, None);
            }
            self.set_node(id, old);
        }
        self.tidy(&[]);
        self.connect();
        self.before = Before::default();
        changed
    }
    pub(crate) fn add(&mut self, mut new: Segment) -> u32 {
        let rail = new.what().rail;
        new.a = self.node(new.curve[0], new.y[0], rail);
        // The second must find the first when both are new.
        new.b = if (new.curve[0] - new.curve[2]).length() < 1.5 {
            new.a
        } else {
            self.node(new.curve[2], new.y[2], rail)
        };
        for (end, node) in [(0, new.a), (2, new.b)] {
            let node = self.spot(node);
            (new.curve[end], new.y[end]) = (node.at, node.y);
        }
        new.length = length(&new.curve);
        let free = self.segments.iter().position(Option::is_none);
        let id = free.unwrap_or(self.segments.len()) as u32;
        self.set(id, Some(new));
        id
    }
    /// Cuts a road on the ground in two at a place on it, unless that is one of its ends.
    pub(crate) fn split(&mut self, id: u32, p: V2, y: f32) {
        let s = self.get(id);
        let t = nearest(&s.curve, p).0;
        let near = |q: V2| (q - p).length() < 1.5;
        if near(s.curve[0]) || near(s.curve[2]) {
            return;
        }
        let old = self.set(id, None).expect("a road");
        let (mut one, mut two) = cut(&old.curve, t);
        (one[2], two[0]) = (p, p);
        let [a, _, b] = old.y;
        for (curve, y) in [(one, [a, (a + y) / 2.0, y]), (two, [y, (y + b) / 2.0, b])] {
            self.add(Segment {
                curve,
                y,
                ..old.clone()
            });
        }
    }
    /// Nodes that no road needs go, and so do empty places at the ends of the lists.
    pub(crate) fn tidy(&mut self, nodes: &[u32]) {
        for &n in nodes {
            let Some(Some(node)) = self.nodes.get(n as usize) else {
                continue;
            };
            let used = self
                .near(node.at, node.at)
                .any(|(_, s)| s.a == n || s.b == n);
            if !used {
                self.set_node(n, None);
            }
        }
        while self.nodes.last().is_some_and(Option::is_none) {
            self.nodes.pop();
        }
        while self.segments.last().is_some_and(Option::is_none) {
            self.segments.pop();
        }
    }
    /// Returns the box in which things changed.
    pub fn remove(&mut self, id: u32) -> Option<(V2, V2)> {
        self.segments.get(id as usize)?.as_ref()?;
        let gone = self.set(id, None)?;
        self.tidy(&[gone.a, gone.b]);
        self.connect();
        Some(bounds(&gone.curve, 0.0))
    }
    /// The roads at a node.
    pub fn arms(&self, node: u32) -> impl Iterator<Item = (u32, &Segment)> {
        let at = self.spot(node).at;
        self.near(at, at)
            .filter(move |(_, s)| s.a == node || s.b == node)
    }
    /// Finds out which roads lead outside.
    pub(crate) fn connect(&mut self) {
        self.version += 1;
        let mut arms = vec![Vec::new(); self.nodes.len()];
        // Whoever comes to live here comes by car.
        for (id, s) in self.each().filter(|(_, s)| s.what().capacity > 0.0) {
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
        for node in self.nodes.iter_mut().flatten() {
            node.outside |= (node.at - p).length() < 1.5;
        }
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
