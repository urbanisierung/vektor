//! Who drives, rides, cycles and walks where. Every node of the roads is a place where trips begin and end. A few nodes each
//! tick look for their ways under the load there is, an eighth of all nodes at a time, so that each eighth reacts to the others.
//! Volumes are whole numbers (`UNIT`), so what is taken away is exactly what was added, and saves stay small.
use crate::buildings::Buildings;
use crate::junctions::{self, Junction};
use crate::lots::Zone;
use crate::maths::V2;
use crate::roads::{KINDS, Roads};
use crate::transit::{Rides, Transit};
use crate::{DAY, MONTH};
use core::cmp::Reverse;
use serde::{Deserialize, Serialize};
use std::cell::RefCell;
use std::collections::{BTreeMap, BinaryHeap};

/// Parts of a vehicle or a trip that are counted, and of a second in the search.
const UNIT: f32 = 16.0;
const TIME: f32 = 16.0;
pub const PARTS: usize = 8;
/// To and from work, to and from the rest, lorries, on foot, by bicycle: each a day.
pub const FLOWS: usize = 7;
const WORK: usize = 0;
const HOME: usize = 1;
const OUT: usize = 2;
const BACK: usize = 3;
const LORRY: usize = 4;
const FOOT: usize = 5;
const CYCLE: usize = 6;
/// Morning, midday, evening, night.
pub const SLICES: usize = 4;
pub const HOURS: [f32; SLICES] = [3.0, 7.0, 4.0, 10.0];
/// Share of each flow in each slice.
const WHEN: [[f32; SLICES]; FLOWS] = [
    [0.84, 0.11, 0.02, 0.03],
    [0.02, 0.12, 0.78, 0.08],
    [0.15, 0.45, 0.35, 0.05],
    [0.05, 0.4, 0.43, 0.12],
    [0.22, 0.52, 0.12, 0.14],
    [0.2, 0.42, 0.33, 0.05],
    [0.32, 0.26, 0.36, 0.06],
];
/// A lorry or a bus takes the room of so many cars.
const LONG: f32 = 2.0;
/// Of the vehicles of a day that a road carries before it slows down, those of one hour one way.
const HOUR: f32 = 0.06;
const FAR: u32 = u32::MAX;
const NONE: u32 = u32::MAX;
/// How strongly time puts people off, seconds: for work, for the rest, between ways to travel.
const PATIENCE: [f32; 2] = [700.0, 320.0];
const CHOOSY: f32 = 200.0;
/// The world outside is this far from the last road, seconds.
const OUTSIDE: f32 = 300.0;

/// What happens where roads meet.
#[repr(u8)]
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Crossing {
    /// No more than two roads: nobody waits.
    #[default]
    Free = 0,
    /// The larger road goes first.
    Give = 1,
    Lights = 2,
}

/// One way along a road: number `2 * road`, and `+ 1` for the way back. Length 0: there is none.
#[derive(Clone, Copy, Default, PartialEq)]
struct Arc {
    from: u32,
    to: u32,
    length: f32,
    kind: u8,
}
/// What nodes send and draw a day, in `UNIT`s.
#[derive(Clone, Copy, Default, Serialize, Deserialize)]
struct Place {
    /// Workers who live here, other trips of those who live here, lorries that start here.
    sends: [u32; 3],
    /// Jobs, things to do, goods wanted.
    draws: [u32; 3],
}
/// Of one eighth: trips in all, by bus and tram, by car; seconds of all ways to work, and how many.
#[derive(Clone, Copy, Default, Serialize, Deserialize)]
struct Tally {
    trips: f32,
    riders: f32,
    cars: f32,
    seconds: f32,
    workers: f32,
}

/// Whose trip it is, for one in each eighth that uses an arc.
type Sample = (u32, u32);

#[derive(Default, Serialize, Deserialize)]
pub struct Traffic {
    part: u8,
    /// The next node to look at.
    next: u32,
    parts: [Vec<[u32; FLOWS]>; PARTS],
    /// What the eighth under way has so far.
    fresh: Vec<[u32; FLOWS]>,
    places: Vec<Place>,
    /// Workers who came, and what makes places with more jobs than comers more attractive.
    came: Vec<f32>,
    pull: Vec<f32>,
    /// Seconds to work and to the rest, from each node; 0: nobody has looked yet.
    times: Vec<[u16; 2]>,
    tallies: [Tally; PARTS],
    tally: Tally,

    #[serde(skip)]
    total: Vec<[u32; FLOWS]>,
    #[serde(skip)]
    samples: [Vec<Sample>; PARTS],
    #[serde(skip)]
    fresh_samples: Vec<Sample>,
    #[serde(skip)]
    arcs: Vec<Arc>,
    /// Arcs by the node that they leave and that they reach: `first[n]..first[n + 1]`.
    #[serde(skip)]
    leaving: (Vec<u32>, Vec<u32>),
    #[serde(skip)]
    reaching: (Vec<u32>, Vec<u32>),
    #[serde(skip)]
    crossings: Vec<Crossing>,
    #[serde(skip)]
    spots: Vec<V2>,
    /// In `TIME`s: mornings and evenings, with the wait at the end.
    #[serde(skip)]
    costs: [Vec<u32>; 2],
    #[serde(skip)]
    trees: [Tree; 2],
    #[serde(skip)]
    falloff: Falloff,
    /// Buses and trams an hour on each arc, see `Transit`.
    #[serde(skip)]
    pub buses: Vec<f32>,
    /// By arc and slice: 1 is where it slows down.
    #[serde(skip)]
    loads: Vec<[f32; SLICES]>,
    /// Rises when volumes have changed.
    #[serde(skip)]
    pub version: u32,
}

/// The fastest ways from one node to all, or from all to one.
#[derive(Default)]
struct Tree {
    time: Vec<u32>,
    metres: Vec<f32>,
    /// The arc by which a node is reached.
    by: Vec<u32>,
    order: Vec<u32>,
    open: BinaryHeap<Reverse<(u32, u32)>>,
    load: Vec<[f32; 5]>,
}
impl Tree {
    fn grow(
        &mut self,
        root: u32,
        back: bool,
        arcs: &[Arc],
        next: &(Vec<u32>, Vec<u32>),
        costs: &[u32],
    ) {
        let nodes = next.0.len() - 1;
        self.time.clear();
        self.time.resize(nodes, FAR);
        self.metres.resize(nodes, 0.0);
        self.by.resize(nodes, NONE);
        self.order.clear();
        self.open.clear();
        self.time[root as usize] = 0;
        self.metres[root as usize] = 0.0;
        self.by[root as usize] = NONE;
        self.open.push(Reverse((0, root)));
        while let Some(Reverse((time, node))) = self.open.pop() {
            let n = node as usize;
            if time > self.time[n] {
                continue;
            }
            self.order.push(node);
            for &id in &next.1[next.0[n] as usize..next.0[n + 1] as usize] {
                let arc = &arcs[id as usize];
                let to = if back { arc.from } else { arc.to };
                // Not everybody takes the same of two ways that are nearly as good.
                let taste =
                    (root.wrapping_mul(0x9e37_79b1) ^ (id >> 1).wrapping_mul(0x85eb_ca6b)) >> 27;
                let new = time + ((costs[id as usize] * (240 + taste)) >> 8);
                if new < self.time[to as usize] {
                    self.time[to as usize] = new;
                    self.metres[to as usize] = self.metres[n] + arc.length;
                    self.by[to as usize] = id;
                    self.open.push(Reverse((new, to)));
                }
            }
        }
    }
}

/// e to the power of -x, from a table.
struct Falloff(Vec<f32>);
impl Default for Falloff {
    fn default() -> Self {
        Self(
            (0..=16 * 32)
                .map(|i| libm::expf(-(i as f32) / 32.0))
                .collect(),
        )
    }
}
impl Falloff {
    fn at(&self, x: f32) -> f32 {
        let i = x.max(0.0) * 32.0;
        let k = i as usize;
        match self.0.get(k + 1) {
            Some(b) => self.0[k] + (b - self.0[k]) * (i - k as f32),
            None => 0.0,
        }
    }
}

/// A search for one way: few nodes of many, so they are kept in a tree.
#[derive(Default)]
struct Search {
    best: BTreeMap<u32, (u32, u32)>,
    open: BinaryHeap<Reverse<(u32, u32, u32)>>,
}
thread_local! {
    static SEARCH: RefCell<Search> = RefCell::default();
}

fn mix(a: u32, b: u32) -> f32 {
    let h = (a.wrapping_mul(0x27d4_eb2d) ^ b.wrapping_mul(0x1656_67b1)).wrapping_mul(0x85eb_ca6b);
    ((h ^ (h >> 15)) >> 8) as f32 / 16_777_216.0
}

impl Traffic {
    /// After roads have changed, or a city was read. New roads take over the traffic of those they were cut from.
    pub fn sync(&mut self, roads: &Roads, fresh: bool) {
        let nodes = roads.nodes.len();
        // Never fewer than before: a road that is gone may leave something to a new one.
        let count = (2 * roads.segments.len()).max(self.parts[0].len());
        let old = core::mem::take(&mut self.arcs);
        self.arcs = vec![Arc::default(); count];
        for (id, s) in roads.each() {
            let one = Arc {
                from: s.a,
                to: s.b,
                length: s.length,
                kind: s.kind,
            };
            // No cars on paths and tracks; on a one-way road none come back.
            if s.what().capacity > 0.0 {
                self.arcs[2 * id as usize] = one;
            }
            if s.what().capacity > 0.0 && !s.what().one_way {
                self.arcs[2 * id as usize + 1] = Arc {
                    from: s.b,
                    to: s.a,
                    ..one
                };
            }
        }
        for list in self.parts.iter_mut().chain([&mut self.fresh]) {
            list.resize(count, [0; FLOWS]);
        }
        self.total.resize(count, [0; FLOWS]);
        for list in self.samples.iter_mut().chain([&mut self.fresh_samples]) {
            list.resize(count, (NONE, NONE));
        }
        self.buses.resize(count, 0.0);
        self.loads.resize(count, [0.0; SLICES]);
        self.places.resize(nodes, Place::default());
        self.came.resize(nodes, 0.0);
        self.pull.resize(nodes, 1.0);
        self.times.resize(nodes, [0; 2]);
        if !fresh {
            self.inherit(&old);
        }
        let list = |by: fn(&Arc) -> u32| {
            let mut first = vec![0_u32; nodes + 1];
            let real = || self.arcs.iter().enumerate().filter(|(_, a)| a.length > 0.0);
            real().for_each(|(_, a)| first[by(a) as usize + 1] += 1);
            for n in 0..nodes {
                first[n + 1] += first[n];
            }
            let mut at = first.clone();
            let mut ids = vec![0_u32; first[nodes] as usize];
            for (id, a) in real() {
                ids[at[by(a) as usize] as usize] = id as u32;
                at[by(a) as usize] += 1;
            }
            (first, ids)
        };
        (self.leaving, self.reaching) = (list(|a| a.from), list(|a| a.to));
        self.spots.clear();
        self.spots.extend(
            roads
                .nodes
                .iter()
                .map(|n| n.as_ref().map_or(V2::default(), |n| n.at)),
        );
        self.crossings = (0..nodes as u32)
            .map(|n| match roads.nodes[n as usize] {
                None => Crossing::Free,
                Some(_) => match junctions::judge(roads, n).0 {
                    Junction::End | Junction::Bend => Crossing::Free,
                    Junction::Lights => Crossing::Lights,
                    _ => Crossing::Give,
                },
            })
            .collect();
        for id in 0..count {
            self.total[id] = [0; FLOWS];
            for part in &self.parts {
                (0..FLOWS).for_each(|f| self.total[id][f] += part[id][f]);
            }
        }
    }
    /// A road that is new keeps what ran on the one it lies on, if that is gone.
    fn inherit(&mut self, old: &[Arc]) {
        let none = Arc::default();
        let gone: Vec<usize> = (0..old.len())
            .step_by(2)
            .filter(|&i| old[i].length > 0.0 && self.arcs.get(i) != Some(&old[i]))
            .collect();
        let new: Vec<usize> = (0..self.arcs.len())
            .step_by(2)
            .filter(|&i| self.arcs[i] != *old.get(i).unwrap_or(&none))
            .collect();
        // One of the ends is still the same: that is how a cut road looks.
        let heir = |i: usize| {
            let a = &self.arcs[i];
            gone.iter().find_map(|&g| {
                let o = &old[g];
                let whole = a.kind == o.kind && a.length > 0.0 && a.length <= o.length;
                match (
                    whole,
                    a.from == o.from || a.to == o.to,
                    a.from == o.to || a.to == o.from,
                ) {
                    (true, true, _) => Some((g, 0)),
                    (true, _, true) => Some((g, 1)),
                    _ => None,
                }
            })
        };
        let heirs: Vec<_> = new.iter().map(|&i| (i, heir(i))).collect();
        for list in self.parts.iter_mut().chain([&mut self.fresh]) {
            let was: Vec<_> = heirs
                .iter()
                .map(|(_, h)| {
                    h.map_or([[0; FLOWS]; 2], |(g, turn)| {
                        [list[g + turn], list[g + 1 - turn]]
                    })
                })
                .collect();
            for ((i, _), was) in heirs.iter().zip(was) {
                [list[*i], list[*i + 1]] = was;
            }
        }
        for list in self.samples.iter_mut().chain([&mut self.fresh_samples]) {
            for (i, _) in &heirs {
                [list[*i], list[*i + 1]] = [(NONE, NONE); 2];
            }
        }
    }

    /// Vehicles an hour on an arc in a slice, as many as cars take room.
    fn rate(&self, arc: usize, slice: usize) -> f32 {
        let t = &self.total[arc];
        let cars: f32 = (0..=LORRY)
            .map(|f| t[f] as f32 * WHEN[f][slice] * if f == LORRY { LONG } else { 1.0 })
            .sum();
        cars / (UNIT * HOURS[slice]) + self.buses[arc] * LONG
    }
    /// How many times longer a road takes at this share of what it carries.
    pub fn slower(load: f32) -> f32 {
        let two = load * load;
        (1.0 + 0.2 * two + 1.1 * two * two).min(10.0)
    }
    fn share(&self, arc: usize, slice: usize) -> f32 {
        self.loads[arc][slice]
    }
    /// Seconds that a driver waits at the end of an arc.
    fn wait(&self, arc: usize, slice: usize) -> f32 {
        let a = &self.arcs[arc];
        let own = self.share(arc, slice);
        match self.crossings[a.to as usize] {
            Crossing::Free => 0.0,
            Crossing::Lights => (9.0 + 14.0 * own * own * own).min(90.0),
            Crossing::Give => {
                let arms = self.around(a.to);
                // Those who go first are in the way of those who do not.
                let (mut first, mut across) = (0.0_f32, 0.0);
                let rank = |id: u32| KINDS[self.arcs[id as usize].kind as usize].capacity;
                let mine = rank(arc as u32);
                for &id in arms {
                    first = first.max(rank(id));
                }
                for &id in arms {
                    if id as usize != arc && rank(id) >= mine {
                        across += self.rate(id as usize, slice);
                    }
                }
                let busy = across / 900.0;
                if mine == first && arms.iter().any(|&id| rank(id) < first) {
                    1.0
                } else {
                    (3.0 + 16.0 * busy * busy + 6.0 * own * own).min(90.0)
                }
            }
        }
    }
    fn around(&self, node: u32) -> &[u32] {
        let (first, ids) = &self.reaching;
        &ids[first[node as usize] as usize..first[node as usize + 1] as usize]
    }
    /// What each arc costs now.
    pub fn weigh(&mut self) {
        for id in 0..self.arcs.len() {
            let carries = KINDS[self.arcs[id].kind as usize].capacity * HOUR;
            self.loads[id] = core::array::from_fn(|slice| self.rate(id, slice) / carries);
        }
        let mut costs = core::mem::take(&mut self.costs);
        for (list, slice) in costs.iter_mut().zip([0, 2]) {
            list.clear();
            list.extend((0..self.arcs.len()).map(|id| match self.arcs[id].length {
                0.0 => 0,
                _ => (self.seconds(id, slice) * TIME) as u32 + 1,
            }));
        }
        self.costs = costs;
        self.version += 1;
    }
    /// From one end of an arc to the other, with the wait there.
    pub fn seconds(&self, arc: usize, slice: usize) -> f32 {
        let a = &self.arcs[arc];
        a.length / KINDS[a.kind as usize].speed * Self::slower(self.share(arc, slice))
            + self.wait(arc, slice)
    }

    /// Counts anew what every node sends and draws.
    fn count(&mut self, roads: &Roads, buildings: &Buildings) {
        self.places.fill(Place::default());
        let mut sum = [0.0_f32; 3]; // workers, jobs, goods made
        for (_, b) in buildings.each() {
            let Some(Some(s)) = roads.segments.get(b.road as usize) else {
                continue;
            };
            if b.built < 1.0 || !s.connected {
                continue;
            }
            let (people, jobs) = (f32::from(b.people), f32::from(b.jobs));
            let (goods, wants, fun) = match b.zone() {
                Zone::Industry => (jobs * 0.5, jobs * 0.12, 0.0),
                Zone::Shops => (0.0, jobs * 0.35, jobs * 6.0),
                Zone::Offices => (0.0, jobs * 0.03, jobs * 0.2),
                Zone::None => (0.0, jobs * 0.05, 25.0 + 4.0 * jobs),
                _ => (0.0, people * 0.01, people * 0.12),
            };
            sum[0] += people * 0.5;
            sum[1] += jobs;
            sum[2] += goods;
            let own = [[people * 0.5, people * 1.1, goods], [jobs, fun, wants]];
            for end in [s.a, s.b] {
                let place = &mut self.places[end as usize];
                for (list, own) in [&mut place.sends, &mut place.draws].into_iter().zip(own) {
                    list.iter_mut()
                        .zip(own)
                        .for_each(|(sum, v)| *sum += (v * 0.5 * UNIT) as u32);
                }
            }
        }
        let gates = roads
            .nodes
            .iter()
            .flatten()
            .filter(|n| n.outside)
            .count()
            .max(1) as f32;
        let [workers, jobs, goods] = sum;
        for (n, node) in roads.nodes.iter().enumerate() {
            if node.as_ref().is_some_and(|n| n.outside) {
                let part = |v: f32| (v / gates * UNIT) as u32;
                let place = &mut self.places[n];
                place.sends = [
                    part((jobs - workers).max(0.0) * 0.8 + jobs * 0.04),
                    part(workers * 0.1),
                    part(goods * 0.2 + jobs * 0.08),
                ];
                place.draws = [
                    part((workers - jobs).max(0.0) * 0.6 + workers * 0.04),
                    part(workers * 0.2),
                    part(goods * 0.6 + jobs * 0.02),
                ];
            }
        }
        // Nobody drives to a job that there is not.
        let (sent, drawn) = self.places.iter().fold((0.0_f32, 0.0_f32), |(s, d), p| {
            (s + p.sends[0] as f32, d + p.draws[0] as f32)
        });
        if sent > drawn {
            for p in &mut self.places {
                p.sends[0] = (p.sends[0] as f32 * drawn / sent) as u32;
            }
        }
    }

    /// One tick: some nodes send their people out.
    pub fn step(&mut self, roads: &mut Roads, buildings: &Buildings, transit: &mut Transit) {
        let nodes = roads.nodes.len();
        if self.next == 0 {
            self.begin(roads, buildings, transit);
        }
        let mut left = 1 + nodes / (MONTH - DAY) as usize;
        while left > 0 && (self.next as usize) < nodes {
            let node = self.next;
            self.next += 1;
            if node as usize % PARTS != self.part as usize {
                continue;
            }
            if self.places[node as usize].sends != [0; 3] {
                let outside = roads.nodes[node as usize]
                    .as_ref()
                    .is_some_and(|n| n.outside);
                self.send(node, outside, roads, transit);
                left -= 1;
            }
        }
        if self.next as usize >= nodes {
            self.finish(roads, transit);
        }
    }
    fn begin(&mut self, roads: &Roads, buildings: &Buildings, transit: &mut Transit) {
        if self.part == 0 {
            for (n, pull) in self.pull.iter_mut().enumerate() {
                let (want, came) = (self.places[n].draws[0] as f32 / UNIT, self.came[n]);
                if want > 0.0 && came > 0.0 {
                    *pull = (*pull * (want / came).clamp(0.5, 2.0)).clamp(0.05, 20.0);
                }
            }
            self.came.fill(0.0);
        }
        self.count(roads, buildings);
        self.fresh.fill([0; FLOWS]);
        self.fresh_samples.fill((NONE, NONE));
        self.tally = Tally::default();
        transit.begin();
    }
    fn finish(&mut self, roads: &mut Roads, transit: &mut Transit) {
        let part = self.part as usize;
        for (id, new) in self.fresh.iter().enumerate() {
            for (f, new) in new.iter().enumerate() {
                self.total[id][f] = self.total[id][f] - self.parts[part][id][f] + new;
            }
        }
        core::mem::swap(&mut self.parts[part], &mut self.fresh);
        core::mem::swap(&mut self.samples[part], &mut self.fresh_samples);
        self.tallies[part] = self.tally;
        transit.finish(part, self);
        self.weigh();
        for (id, s) in roads.segments.iter_mut().enumerate() {
            if let Some(s) = s {
                s.load = (0..SLICES)
                    .flat_map(|slice| [self.share(2 * id, slice), self.share(2 * id + 1, slice)])
                    .fold(0.0, f32::max);
            }
        }
        self.part = (self.part + 1) % PARTS as u8;
        self.next = 0;
    }

    /// Everybody who starts at a node goes, and comes back.
    fn send(&mut self, node: u32, outside: bool, roads: &Roads, transit: &mut Transit) {
        let mut trees = core::mem::take(&mut self.trees);
        let [out, back] = &mut trees;
        out.grow(node, false, &self.arcs, &self.leaving, &self.costs[0]);
        back.grow(node, true, &self.arcs, &self.reaching, &self.costs[1]);
        for tree in [&mut *out, &mut *back] {
            tree.load.clear();
            tree.load.resize(self.places.len(), [0.0; 5]);
        }
        let sends = self.places[node as usize].sends.map(|v| v as f32 / UNIT);
        let mut rides = transit.from(node, outside);

        // How well each place can be reached, and by what; then everybody chooses.
        let ways = |n: u32, rides: &Rides, home: &Tree| {
            let car =
                (out.time[n as usize] as f32 + home.time[n as usize] as f32) / (2.0 * TIME) + 150.0;
            let metres = out.metres[n as usize];
            let (foot, cycle) = if outside {
                (1e6, 1e6)
            } else {
                (metres * 1.15, metres * 0.29 + 110.0)
            };
            [car, rides.to(n), foot, cycle]
        };
        let gate = |n: u32| roads.nodes[n as usize].as_ref().is_some_and(|n| n.outside);
        let mut sums = [0.0_f32; 3];
        let mut means = [0.0_f32; 2];
        for &n in &out.order {
            let draws = &self.places[n as usize].draws;
            if *draws == [0; 3] || back.time[n as usize] == FAR || (outside && gate(n)) {
                continue;
            }
            let ways = ways(n, &rides, back);
            let best =
                ways.iter().copied().fold(f32::MAX, f32::min) + if gate(n) { OUTSIDE } else { 0.0 };
            let work =
                draws[0] as f32 * self.pull[n as usize] * self.falloff.at(best / PATIENCE[0]);
            let rest = draws[1] as f32 * self.falloff.at(best / PATIENCE[1]);
            means[0] += work * best;
            means[1] += rest * best;
            sums[0] += work;
            sums[1] += rest;
            sums[2] += draws[2] as f32 * self.falloff.at(ways[0] / 900.0);
        }
        for k in 0..2 {
            if sums[k] > 0.0 {
                self.times[node as usize][k] = (means[k] / sums[k]).clamp(1.0, 65_000.0) as u16;
            }
        }
        let rates: [f32; 3] = core::array::from_fn(|k| {
            if sums[k] > 0.0 {
                sends[k] / sums[k]
            } else {
                0.0
            }
        });
        for &n in &out.order {
            let draws = self.places[n as usize].draws;
            if draws == [0; 3] || back.time[n as usize] == FAR || (outside && gate(n)) {
                continue;
            }
            let ways = ways(n, &rides, back);
            let best = ways.iter().copied().fold(f32::MAX, f32::min);
            let far = best + if gate(n) { OUTSIDE } else { 0.0 };
            let work = rates[0]
                * draws[0] as f32
                * self.pull[n as usize]
                * self.falloff.at(far / PATIENCE[0]);
            let rest = rates[1] * draws[1] as f32 * self.falloff.at(far / PATIENCE[1]);
            let goods = rates[2] * draws[2] as f32 * self.falloff.at(ways[0] / 900.0);
            let likes = ways.map(|w| self.falloff.at((w - best) / CHOOSY));
            let all: f32 = likes.iter().sum();
            let [car, ride, foot, cycle] = likes.map(|l| l / all);
            let trips = work + rest;
            // Some share a car.
            let load = [
                work * car * 0.9,
                rest * car * 0.7,
                goods,
                trips * foot,
                trips * cycle,
            ];
            out.load[n as usize] = load;
            back.load[n as usize] = load;
            rides.go(n, trips * ride);
            self.came[n as usize] += work;
            self.tally.trips += trips;
            self.tally.riders += trips * ride;
            self.tally.cars += trips * car;
            self.tally.seconds += work * best;
            self.tally.workers += work;
        }
        rides.finish();

        // From the farthest inwards, every arc gets what goes on behind it.
        for (tree, flows) in [(&mut *out, [WORK, OUT]), (&mut *back, [HOME, BACK])] {
            for at in (1..tree.order.len()).rev() {
                let n = tree.order[at] as usize;
                let load = tree.load[n];
                let id = tree.by[n] as usize;
                let arc = &self.arcs[id];
                let before = if flows[0] == WORK { arc.from } else { arc.to } as usize;
                (0..5).for_each(|k| tree.load[before][k] += load[k]);
                let fresh = &mut self.fresh[id];
                for (flow, v) in [flows[0], flows[1], LORRY, FOOT, CYCLE]
                    .into_iter()
                    .zip(load)
                {
                    fresh[flow] += (v * UNIT + mix(id as u32 ^ node << 8, flow as u32)) as u32;
                }
            }
        }
        self.sample(node, out);
        self.trees = trees;
    }
    /// Remembers for each arc one of those who use it: more likely one of many.
    fn sample(&mut self, node: u32, out: &Tree) {
        for (k, &n) in out.order.iter().enumerate().skip(1) {
            let id = out.by[n as usize] as usize;
            let load = out.load[n as usize];
            let own = load[0] + load[1] + load[2];
            let all = self.fresh[id];
            let sum = (all[WORK] + all[OUT] + all[LORRY]) as f32 / UNIT;
            if own > 0.0 && mix(node, id as u32) * sum.max(0.01) < own {
                // Someone behind this arc: go on outwards for a while.
                let far = out.order.len() - k;
                let mut goal = n;
                for step in 0..6 {
                    let at = out.order[k + (mix(node ^ id as u32, step) * far as f32) as usize];
                    if self.behind(out, at, n) && self.places[at as usize].draws != [0; 3] {
                        goal = at;
                        break;
                    }
                }
                self.fresh_samples[id] = (node, goal);
            }
        }
    }
    fn behind(&self, tree: &Tree, mut n: u32, root: u32) -> bool {
        for _ in 0..200 {
            if n == root {
                return true;
            }
            match tree.by[n as usize] {
                NONE => return false,
                id => n = self.arcs[id as usize].from,
            }
        }
        false
    }

    /// Seconds from a road to work and to shops, school and leisure, the way people there travel. None: nobody lives there yet.
    pub fn reach(&self, roads: &Roads, road: u32) -> Option<[f32; 2]> {
        let s = roads.segments.get(road as usize)?.as_ref()?;
        let [a, b] = [s.a, s.b].map(|n| self.times[n as usize]);
        let mean = |k: usize| match (a[k], b[k]) {
            (0, v) | (v, 0) => f32::from(v),
            (v, w) => f32::from(v / 2 + w / 2),
        };
        (mean(0) > 0.0 || mean(1) > 0.0).then(|| [mean(0), mean(1)])
    }
    /// Minutes to work on average, percent of all trips by bus, tram and train, percent by car.
    pub fn habits(&self) -> [f32; 3] {
        let sum = |f: fn(&Tally) -> f32| self.tallies.iter().map(f).sum::<f32>();
        let trips = sum(|t| t.trips).max(1.0);
        [
            sum(|t| t.seconds) / sum(|t| t.workers).max(1.0) / 60.0,
            100.0 * sum(|t| t.riders) / trips,
            100.0 * sum(|t| t.cars) / trips,
        ]
    }
    pub fn crossing(&self, node: u32) -> Crossing {
        self.crossings
            .get(node as usize)
            .copied()
            .unwrap_or_default()
    }
    /// A day's volume of a flow on an arc.
    pub fn volume(&self, arc: usize, flow: usize) -> f32 {
        self.total[arc][flow] as f32 / UNIT
    }

    pub fn length(&self, arc: u32) -> f32 {
        self.arcs[arc as usize].length
    }
    pub fn start(&self, arc: u32) -> u32 {
        self.arcs[arc as usize].from
    }
    /// Metres a second on the free road, and how many times longer it takes between morning and evening.
    pub fn flowing(&self, arc: usize) -> (f32, f32) {
        let free = KINDS[self.arcs[arc].kind as usize].speed;
        let slower: f32 = (0..3).map(|k| Self::slower(self.share(arc, k))).sum();
        (free, slower / 3.0)
    }
    /// Whether others cross where an arc ends.
    pub fn busy(&self, arc: u32) -> bool {
        self.crossing(self.arcs[arc as usize].to) != Crossing::Free
    }
    /// 1 straight on, 0 a right angle, -1 back, from one arc into the next: measured between their ends.
    pub fn turn(&self, arc: u32, next: u32) -> f32 {
        let way = |id: u32| {
            let a = &self.arcs[id as usize];
            (self.spots[a.to as usize] - self.spots[a.from as usize]).unit()
        };
        way(arc).dot(way(next))
    }
    /// Whether one arc leads into another.
    pub fn meet(&self, arc: u32, next: u32) -> bool {
        let of = |id: u32| self.arcs.get(id as usize).filter(|a| a.length > 0.0);
        matches!((of(arc), of(next)), (Some(a), Some(b)) if a.to == b.from)
    }
    /// Seconds along an arc for a vehicle that goes no faster than `most`, between the rush and the quiet hours.
    pub fn ride(&self, arc: u32, most: f32) -> f32 {
        let id = arc as usize;
        let a = &self.arcs[id];
        let speed = KINDS[a.kind as usize].speed.min(most);
        let one =
            |slice| a.length / speed * Self::slower(self.share(id, slice)) + self.wait(id, slice);
        0.5 * (one(0) + one(2))
    }
    /// The fastest way from the end of one arc to the start of another: its arcs in `out`, and seconds with the first one.
    pub fn between(&self, from: u32, to: u32, service: u8, out: &mut Vec<u32>) -> Option<f32> {
        out.clear();
        let (start, goal) = (self.arcs[from as usize].to, self.arcs[to as usize].from);
        if self.arcs[to as usize].length <= 0.0 || self.arcs[from as usize].length <= 0.0 {
            return None;
        }
        SEARCH.with_borrow_mut(|s| {
            s.best.clear();
            s.open.clear();
            s.best.insert(start, (0, NONE));
            s.open.push(Reverse((0, 0, start)));
            while let Some(Reverse((_, time, node))) = s.open.pop() {
                if node == goal {
                    let mut n = goal;
                    while n != start {
                        let id = s.best[&n].1;
                        out.push(id);
                        n = self.arcs[id as usize].from;
                    }
                    out.reverse();
                    return Some((time + self.costs[0][from as usize]) as f32 / TIME);
                }
                if s.best[&node].0 < time {
                    continue;
                }
                let (first, ids) = &self.leaving;
                for &id in &ids[first[node as usize] as usize..first[node as usize + 1] as usize] {
                    let a = &self.arcs[id as usize];
                    // Turning round in the road is a last resort.
                    let turn = if node == start && id == from ^ 1 {
                        60 * TIME as u32
                    } else {
                        0
                    };
                    if !crate::transit::serves(service, a.kind) && service > 0 {
                        continue;
                    }
                    let new = time + self.costs[0][id as usize] + turn;
                    if s.best.get(&a.to).is_none_or(|b| new < b.0) {
                        s.best.insert(a.to, (new, id));
                        let left = (self.spots[a.to as usize] - self.spots[goal as usize]).length();
                        s.open
                            .push(Reverse((new + (left / 28.0 * TIME) as u32, new, a.to)));
                    }
                }
            }
            None
        })
    }

    /// Query 6 without a road: `ROAD` words for each: number; crossing at its start | at its end << 8; vehicles an hour in the four
    /// slices along it, then back; metres a second in the slices as bytes of 1/4, along it and back; share of lorries and of
    /// buses, 0..255, each along and back; people on foot and bicycles a day; seconds to work and to the rest.
    pub fn words(&self, roads: &Roads, out: &mut Vec<u32>) {
        for (id, s) in roads.each() {
            let at = 2 * id as usize;
            out.push(id);
            out.push(self.crossing(s.a) as u32 | (self.crossing(s.b) as u32) << 8);
            let mut shares = [0; 4];
            for way in 0..2 {
                for slice in 0..SLICES {
                    let t = &self.total[at + way];
                    let buses = self.buses[at + way];
                    let flow = |f: usize| t[f] as f32 * WHEN[f][slice] / (UNIT * HOURS[slice]);
                    let all = (0..=LORRY).map(flow).sum::<f32>() + buses;
                    out.push(all.to_bits());
                    if slice == 1 && all > 0.0 {
                        shares[way] = (flow(LORRY) / all * 255.0) as u8;
                        shares[2 + way] = (buses / all * 255.0) as u8;
                    }
                }
            }
            for way in 0..2 {
                let speed = |slice| {
                    let free = KINDS[s.kind as usize].speed;
                    (free / Self::slower(self.share(at + way, slice)) * 4.0).clamp(1.0, 255.0) as u8
                };
                out.push(u32::from_le_bytes([speed(0), speed(1), speed(2), speed(3)]));
            }
            out.push(u32::from_le_bytes(shares));
            for flow in [FOOT, CYCLE] {
                out.push((self.volume(at, flow) + self.volume(at + 1, flow)).to_bits());
            }
            let [work, rest] = self.reach(roads, id).unwrap_or([0.0; 2]);
            out.extend([work.to_bits(), rest.to_bits()]);
        }
    }
    /// Query 6 of one road: who drives here. Up to 16 times: vehicles a day like this one, place where they start, where they go.
    pub fn who(&self, roads: &Roads, road: u32, out: &mut Vec<u32>) {
        for arc in [2 * road as usize, 2 * road as usize + 1] {
            for part in 0..PARTS {
                let Some(&(from, to)) = self.samples[part].get(arc) else {
                    return;
                };
                let node = |n: u32| roads.nodes.get(n as usize).and_then(Option::as_ref);
                if let (Some(from), Some(to)) = (node(from), node(to)) {
                    let t = &self.parts[part][arc];
                    let sum = (t[WORK] + t[OUT] + t[LORRY]) as f32 / UNIT;
                    out.extend([sum, from.at.x, from.at.z, to.at.x, to.at.z].map(f32::to_bits));
                }
            }
        }
    }
}
