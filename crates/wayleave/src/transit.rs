//! Lines of buses, trams and trains: where they run, how often, who rides, and who is left standing.
use crate::command::Fault;
use crate::maths::V2;
use crate::roads::{self, BOULEVARD, KINDS, Roads, TRAM_STREET};
use crate::traffic::{PARTS, Traffic};
use serde::{Deserialize, Serialize};

pub struct Service {
    pub name: &'static str,
    /// People in one vehicle.
    pub room: f32,
    /// Metres a second at most, on a free road.
    pub speed: f32,
    /// Coins for a vehicle, and a month.
    pub cost: f32,
    pub upkeep: f32,
}
pub const SERVICES: [Service; 2] = [
    Service {
        name: "bus",
        room: 70.0,
        speed: 13.0,
        cost: 400.0,
        upkeep: 32.0,
    },
    Service {
        name: "tram",
        room: 190.0,
        speed: 14.0,
        cost: 1600.0,
        upkeep: 70.0,
    },
];
pub const MOST_LINES: usize = 64;
pub const MOST_STOPS: usize = 40;
const MOST_VEHICLES: u8 = 40;
/// Seconds at a stop.
pub const DWELL: f32 = 14.0;
/// People walk this far to a stop, metres, and between two.
const WALK: f32 = 480.0;
const CHANGE: f32 = 130.0;
/// Metres a second on foot, with the corners that a straight line leaves out.
const PACE: f32 = 1.35 / 1.25;
/// Rides one after another at most.
const ROUNDS: usize = 3;
/// Seconds that a coin of the fare feels like.
const COIN: f32 = 70.0;
/// Of the riders of a day in one direction, those of the busiest hour.
const PEAK: f32 = 0.17;
const NONE: u16 = u16::MAX;

/// A stop on the way of a line: the arc it lies on, how far along, and seconds since the first stop.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Call {
    pub stop: u16,
    /// Place in `Line::path`.
    pub step: u32,
    pub along: f32,
    pub at: f32,
}
#[derive(Clone, Default, Serialize, Deserialize)]
pub struct Line {
    pub kind: u8,
    pub vehicles: u8,
    /// Coins for a ride.
    pub fare: f32,
    pub stops: Vec<V2>,
    /// The first stop is also the last: vehicles go round. Otherwise there and back.
    pub ring: bool,
    /// The whole way as arcs, round and round; empty: broken.
    pub path: Vec<u32>,
    pub calls: Vec<Call>,
    /// Seconds for the whole way.
    pub round: f32,
    /// Riders a day after each call, by eighth of the city, and of the one under way.
    parts: [Vec<u32>; PARTS],
    fresh: Vec<u32>,
    /// Boarding a day, the same way.
    boards: [u32; PARTS],
    boarding: u32,
    /// How full the fullest part of the way is in the busiest hour: above 1 people are left standing.
    pub full: f32,
    /// Where its vehicles are.
    pub runs: Vec<crate::fleet::Mover>,
}
impl Line {
    pub fn headway(&self) -> f32 {
        self.round / f32::from(self.vehicles.max(1))
    }
    pub fn riders(&self) -> f32 {
        self.boards.iter().sum::<u32>() as f32 / 16.0
    }
    /// Riders a day after a call.
    pub fn load(&self, call: usize) -> f32 {
        self.parts.iter().map(|p| p[call]).sum::<u32>() as f32 / 16.0
    }
    fn broken(&self) -> bool {
        self.path.is_empty()
    }
    fn wait(&self) -> f32 {
        // Whoever does not fit waits for the next one.
        let crowd = 1.0 + 2.5 * (self.full - 0.85).clamp(0.0, 4.0);
        20.0 + (0.5 * self.headway()).min(900.0) * 1.4 * crowd + self.fare * COIN
    }
    fn forget(&mut self) {
        let n = self.calls.len();
        for list in self.parts.iter_mut().chain([&mut self.fresh]) {
            list.clear();
            list.resize(n, 0);
        }
        (self.boards, self.boarding) = ([0; PARTS], 0);
        self.full = 0.0;
    }
}

#[derive(Clone, Copy)]
struct Stop {
    line: u16,
    at: V2,
}
/// How a stop was reached within so many rides.
#[derive(Clone, Copy)]
struct Reached {
    seconds: f32,
    /// A line, NONE: on foot from the start, or `CHANGED`.
    line: u16,
    from: u16,
    to: u16,
}
const CHANGED: u16 = NONE - 1;
const NOWHERE: Reached = Reached {
    seconds: f32::MAX,
    line: NONE,
    from: 0,
    to: 0,
};

#[derive(Default, Serialize, Deserialize)]
pub struct Transit {
    pub lines: Vec<Option<Line>>,
    #[serde(skip)]
    stops: Vec<Stop>,
    /// The first stop of each line in `stops`.
    #[serde(skip)]
    first: Vec<u16>,
    /// Stops that can be walked to from each node, and from each stop: ranges in `walks`.
    #[serde(skip)]
    near: Vec<(u32, u32)>,
    #[serde(skip)]
    changes: Vec<(u32, u32)>,
    #[serde(skip)]
    walks: Vec<(u16, f32)>,
    #[serde(skip)]
    reached: [Vec<Reached>; ROUNDS + 1],
    #[serde(skip)]
    leaving: Vec<f32>,
    /// Rises when lines or their ways change.
    #[serde(skip)]
    pub version: u32,
}

/// The journeys from one node.
pub struct Rides<'a> {
    transit: &'a mut Transit,
    open: bool,
}

/// A line as the player wants it.
#[derive(Clone, Debug, PartialEq)]
pub struct Wanted {
    /// An old one to change, or none for a new one.
    pub line: Option<usize>,
    /// Of `SERVICES`.
    pub kind: u8,
    /// 0 takes the line away.
    pub vehicles: u8,
    pub fare: f32,
    /// In order; none: as they are. When the last is the first, vehicles go round, else there and back.
    pub stops: Vec<V2>,
}
/// What a command would do to the lines.
pub struct Laid {
    pub id: usize,
    pub line: Option<Line>,
    pub cost: f32,
}

impl Transit {
    /// A line through places on the roads; `id` of an old one to change it, or the first free.
    pub fn plan(&self, roads: &Roads, traffic: &Traffic, wanted: &Wanted) -> Result<Laid, Fault> {
        let &Wanted {
            line: id,
            kind,
            vehicles,
            fare,
            ref stops,
        } = wanted;
        let places = stops;
        if let (Some(id), 0) = (id, vehicles) {
            let there = self.lines.get(id).is_some_and(Option::is_some);
            return if there {
                Ok(Laid {
                    id,
                    line: None,
                    cost: 0.0,
                })
            } else {
                Err(Fault::Unknown)
            };
        }
        let what = SERVICES.get(kind as usize).ok_or(Fault::Unknown)?;
        let old = id
            .and_then(|id| self.lines.get(id))
            .and_then(Option::as_ref);
        if id.is_some() && old.is_none() {
            return Err(Fault::Unknown);
        }
        let free = || {
            self.lines
                .iter()
                .position(Option::is_none)
                .unwrap_or(self.lines.len())
        };
        let id = id.unwrap_or_else(free);
        if id >= MOST_LINES {
            return Err(Fault::Unknown);
        }
        let mut stops: Vec<V2> = Vec::with_capacity(places.len());
        for &p in places.iter().take(MOST_STOPS) {
            let (road, t, _) = roads.front(p, 24.0).ok_or(Fault::NoRoad)?;
            let s = roads.segments[road as usize].as_ref().unwrap();
            if !serves(kind, s.kind) {
                return Err(Fault::NoRoad);
            }
            stops.push(roads::at(&s.curve, t.clamp(0.15, 0.85)));
        }
        // An old line keeps its stops when none are given.
        if let (Some(old), true) = (old, places.is_empty()) {
            stops.clone_from(&old.stops);
        }
        let ring = stops.len() > 3 && (stops[0] - stops[stops.len() - 1]).length() < 30.0;
        if ring && !places.is_empty() {
            stops.pop();
        }
        let ring = ring || (places.is_empty() && old.is_some_and(|o| o.ring));
        stops.dedup_by(|a, b| (*a - *b).length() < 30.0);
        if stops.len() < 2 {
            return Err(Fault::Short);
        }
        let vehicles = vehicles.clamp(1, MOST_VEHICLES);
        let same = old
            .is_some_and(|o| o.kind == kind && o.stops == stops && o.ring == ring && !o.broken());
        let mut line = Line {
            kind,
            vehicles,
            fare: fare.clamp(0.0, 10.0),
            ring,
            ..Line::default()
        };
        if let (Some(old), true) = (old, same) {
            line = Line {
                vehicles,
                fare: line.fare,
                ..old.clone()
            };
        } else {
            line.stops = stops;
            if !lay(&mut line, roads, traffic) {
                return Err(Fault::NoRoad);
            }
            line.forget();
        }
        let had = old.filter(|o| o.kind == kind).map_or(0, |o| o.vehicles);
        let cost = f32::from(vehicles.saturating_sub(had)) * what.cost;
        Ok(Laid {
            id,
            line: Some(line),
            cost,
        })
    }
    pub fn put(&mut self, laid: Laid, roads: &Roads, traffic: &mut Traffic) {
        if laid.id >= self.lines.len() {
            self.lines.resize_with(laid.id + 1, || None);
        }
        self.lines[laid.id] = laid.line;
        self.index(roads, traffic);
        traffic.weigh();
    }

    /// Roads have changed: lines whose way is gone look for another.
    pub fn sync(&mut self, roads: &Roads, traffic: &mut Traffic, fresh: bool) {
        if !fresh {
            for line in self.lines.iter_mut().flatten() {
                let whole = !line.broken()
                    && line.path.iter().enumerate().all(|(i, &arc)| {
                        let next = line.path[(i + 1) % line.path.len()];
                        traffic.meet(arc, next)
                    })
                    && line.calls.iter().all(|c| {
                        on(
                            roads,
                            line.path[c.step as usize],
                            line.stops[c.stop as usize],
                        )
                    });
                if !whole {
                    let calls = line.calls.len();
                    if !lay(line, roads, traffic) {
                        line.path.clear();
                        line.calls.clear();
                    }
                    if line.calls.len() != calls {
                        line.forget();
                    }
                }
            }
        }
        self.index(roads, traffic);
    }
    /// What follows from the lines and the roads.
    fn index(&mut self, roads: &Roads, traffic: &mut Traffic) {
        self.version += 1;
        self.stops.clear();
        self.first.clear();
        for (id, line) in self.lines.iter().enumerate() {
            self.first.push(self.stops.len() as u16);
            let Some(line) = line.as_ref().filter(|l| !l.broken()) else {
                continue;
            };
            self.stops.extend(line.stops.iter().map(|&at| Stop {
                line: id as u16,
                at,
            }));
        }
        self.walks.clear();
        self.near.clear();
        self.changes.clear();
        for node in &roads.nodes {
            let from = self.walks.len();
            if let Some(node) = node.as_ref().filter(|n| !n.outside) {
                for (id, stop) in self.stops.iter().enumerate() {
                    let away = (stop.at - node.at).length();
                    if away < WALK {
                        self.walks.push((id as u16, away / PACE));
                    }
                }
                // Only the nearest are worth a look.
                if self.walks.len() - from > 10 {
                    self.walks[from..]
                        .sort_unstable_by(|a, b| a.1.total_cmp(&b.1).then(a.0.cmp(&b.0)));
                    self.walks.truncate(from + 10);
                }
            }
            self.near.push((from as u32, self.walks.len() as u32));
        }
        for one in &self.stops {
            let from = self.walks.len();
            for (id, stop) in self.stops.iter().enumerate() {
                let away = (stop.at - one.at).length();
                if stop.line != one.line && away < CHANGE {
                    self.walks.push((id as u16, away / PACE + 5.0));
                }
            }
            self.changes.push((from as u32, self.walks.len() as u32));
        }
        self.leaving.clear();
        self.leaving.resize(self.stops.len(), 0.0);
        for list in &mut self.reached {
            list.clear();
            list.resize(self.stops.len(), NOWHERE);
        }
        self.crowd(traffic);
    }
    /// How many buses an hour each arc has.
    fn crowd(&self, traffic: &mut Traffic) {
        traffic.buses.fill(0.0);
        for line in self.lines.iter().flatten() {
            for &arc in &line.path {
                traffic.buses[arc as usize] += 3600.0 / line.headway().max(1.0);
            }
        }
    }

    pub fn begin(&mut self) {
        for line in self.lines.iter_mut().flatten() {
            line.fresh.fill(0);
            line.boarding = 0;
        }
    }
    /// An eighth of the city has chosen. Once a month the lines get to know how long their way takes now.
    pub fn finish(&mut self, part: usize, traffic: &mut Traffic) {
        for line in self.lines.iter_mut().flatten() {
            core::mem::swap(&mut line.parts[part], &mut line.fresh);
            line.boards[part] = line.boarding;
            if part + 1 == PARTS {
                clock(line, traffic);
            }
            let most = (0..line.calls.len())
                .map(|i| line.load(i))
                .fold(0.0, f32::max);
            let room = SERVICES[line.kind as usize].room * 3600.0 / line.headway().max(1.0);
            line.full = most * PEAK / room;
        }
        if part + 1 == PARTS {
            self.crowd(traffic);
        }
    }
    /// Coins of a month: from fares, and for vehicles.
    pub fn month(&self) -> [f32; 2] {
        self.lines
            .iter()
            .flatten()
            .fold([0.0; 2], |[fares, upkeep], l| {
                [
                    // A day of riders stands for the month: a day of the calendar is a second.
                    fares + l.riders() * l.fare * 0.5,
                    upkeep + f32::from(l.vehicles) * SERVICES[l.kind as usize].upkeep,
                ]
            })
    }

    /// Looks for all rides from a node.
    pub fn from(&mut self, node: u32, outside: bool) -> Rides<'_> {
        let (a, b) = self.near.get(node as usize).copied().unwrap_or((0, 0));
        let open = !outside && a != b;
        if open {
            self.ride(a, b);
        }
        Rides {
            transit: self,
            open,
        }
    }
    fn ride(&mut self, a: u32, b: u32) {
        let [first, rest @ ..] = &mut self.reached;
        first.fill(NOWHERE);
        for &(stop, seconds) in &self.walks[a as usize..b as usize] {
            first[stop as usize].seconds = seconds;
        }
        let mut before = first;
        for now in rest {
            now.copy_from_slice(before);
            for (id, line) in self.lines.iter().enumerate() {
                let Some(line) = line.as_ref().filter(|l| !l.broken()) else {
                    continue;
                };
                let stop = |c: usize| self.first[id] as usize + line.calls[c].stop as usize;
                let n = line.calls.len();
                let wait = line.wait();
                // Where one got on, and when that one's clock would have shown 0.
                let mut on: Option<(u16, f32)> = None;
                if (0..line.stops.len())
                    .all(|s| before[self.first[id] as usize + s].seconds == f32::MAX)
                {
                    continue;
                }
                for turn in 0..2 * n {
                    let c = turn % n;
                    let clock = line.calls[c].at + if turn >= n { line.round } else { 0.0 };
                    let here = stop(c);
                    if let Some((from, zero)) = on
                        && zero + clock < now[here].seconds
                    {
                        now[here] = Reached {
                            seconds: zero + clock,
                            line: id as u16,
                            from,
                            to: c as u16,
                        };
                    }
                    let start = before[here].seconds;
                    if start < f32::MAX && on.is_none_or(|(_, zero)| start + wait - clock < zero) {
                        on = Some((c as u16, start + wait - clock));
                    }
                }
            }
            // Over to stops nearby.
            for s in 0..now.len() {
                let here = now[s];
                if here.line >= CHANGED {
                    continue;
                }
                let (a, b) = self.changes[s];
                for &(to, walk) in &self.walks[a as usize..b as usize] {
                    if here.seconds + walk < now[to as usize].seconds {
                        now[to as usize] = Reached {
                            seconds: here.seconds + walk,
                            line: CHANGED,
                            from: s as u16,
                            to: 0,
                        };
                    }
                }
            }
            before = now;
        }
    }

    /// Query 8. For each line: number; kind | vehicles << 8 | ring << 16 | broken << 17; fare; riders a day; how full; seconds between
    /// two vehicles; seconds round; count of stops, then each: place, riders a day after it (along the line); count of points
    /// of its way, then each.
    pub fn words(&self, roads: &Roads, out: &mut Vec<u32>) {
        for (id, line) in self.lines.iter().enumerate() {
            let Some(l) = line else { continue };
            out.push(id as u32);
            out.push(
                u32::from(l.kind)
                    | u32::from(l.vehicles) << 8
                    | u32::from(l.ring) << 16
                    | u32::from(l.broken()) << 17,
            );
            out.extend([l.fare, l.riders(), l.full, l.headway(), l.round].map(f32::to_bits));
            out.push(l.stops.len() as u32);
            for (i, p) in l.stops.iter().enumerate() {
                let call = l.calls.iter().position(|c| c.stop as usize == i);
                let load = call.map_or(0.0, |c| l.load(c));
                out.extend([p.x, p.z, load].map(f32::to_bits));
            }
            let count = out.len();
            out.push(0);
            for &arc in &l.path {
                let Some(Some(s)) = roads.segments.get(arc as usize / 2) else {
                    continue;
                };
                for k in 0..4 {
                    let t = k as f32 / 4.0;
                    let p = roads::at(&s.curve, if arc % 2 == 0 { t } else { 1.0 - t });
                    out.extend([p.x.to_bits(), p.z.to_bits()]);
                    out[count] += 1;
                }
            }
        }
    }
}

impl Rides<'_> {
    fn best(&self, node: u32) -> Option<(u16, f32)> {
        let t = &self.transit;
        let (a, b) = *t.near.get(node as usize)?;
        t.walks[a as usize..b as usize]
            .iter()
            // Who only walks does not ride.
            .filter(|w| t.reached[ROUNDS][w.0 as usize].line != NONE)
            .map(|&(s, walk)| (s, t.reached[ROUNDS][s as usize].seconds + walk))
            .min_by(|a, b| a.1.total_cmp(&b.1))
    }
    /// Seconds to a node, as they feel.
    pub fn to(&self, node: u32) -> f32 {
        match self.open {
            true => self.best(node).map_or(1e6, |b| b.1),
            false => 1e6,
        }
    }
    /// So many ride to a node a day, and back.
    pub fn go(&mut self, node: u32, riders: f32) {
        if self.open
            && riders > 0.0
            && let Some((stop, _)) = self.best(node)
        {
            self.transit.leaving[stop as usize] += riders;
        }
    }
    pub fn finish(self) {
        if !self.open {
            return;
        }
        let t = self.transit;
        for stop in 0..t.stops.len() {
            let riders = core::mem::take(&mut t.leaving[stop]);
            let units = (riders * 16.0) as u32;
            if units == 0 {
                continue;
            }
            let mut at = stop;
            let mut round = ROUNDS;
            while round > 0 {
                let r = t.reached[round][at];
                // Reached with fewer rides.
                let before = &t.reached[round - 1][at];
                if before.seconds == r.seconds && before.line == r.line {
                    round -= 1;
                    continue;
                }
                if r.line == CHANGED {
                    at = r.from as usize;
                    continue;
                }
                if r.line == NONE {
                    break;
                }
                let line = t.lines[r.line as usize].as_mut().unwrap();
                let n = line.calls.len();
                let mut along = |from: usize, to: usize| {
                    let mut c = from;
                    while c != to {
                        line.fresh[c] += units;
                        c = (c + 1) % n;
                    }
                };
                let (from, to) = (r.from as usize, r.to as usize);
                along(from, to);
                if line.ring {
                    along(to, from)
                } else {
                    along((n - to) % n, (n - from) % n)
                }
                line.boarding += 2 * units;
                at = t.first[r.line as usize] as usize + line.calls[from].stop as usize;
                round -= 1;
            }
        }
    }
}

/// Whether a service may stop, and trams drive, on a kind of road.
pub fn serves(service: u8, road: u8) -> bool {
    match service {
        0 => KINDS[road as usize].frontage && KINDS[road as usize].capacity > 0.0,
        // Trams need rails.
        _ => matches!(road, BOULEVARD | TRAM_STREET),
    }
}
fn on(roads: &Roads, arc: u32, p: V2) -> bool {
    let road = roads
        .segments
        .get(arc as usize / 2)
        .and_then(Option::as_ref);
    road.is_some_and(|s| roads::nearest(&s.curve, p).1 < 3.0)
}

/// Finds the way of a line past all its stops and round again. False: there is none.
fn lay(line: &mut Line, roads: &Roads, traffic: &Traffic) -> bool {
    line.path.clear();
    line.calls.clear();
    line.runs.clear();
    let mut order: Vec<usize> = (0..line.stops.len()).collect();
    if !line.ring {
        order.extend((1..line.stops.len() - 1).rev());
    }
    let mut places = Vec::with_capacity(order.len());
    for &stop in &order {
        let Some((road, t, _)) = roads.front(line.stops[stop], 3.0) else {
            return false;
        };
        places.push((stop, road, t));
    }
    // Which way to drive past the first stop: both are tried.
    let mut best: Option<(f32, Vec<u32>, Vec<Call>)> = None;
    let mut leg = Vec::new();
    for turn in 0..2 {
        let (mut path, mut calls) = (Vec::new(), Vec::new());
        let mut arc = 2 * places[0].1 + turn;
        let start = arc;
        let mut sum = 0.0;
        let mut whole = true;
        for (i, &(stop, road, t)) in places.iter().enumerate() {
            if i > 0 {
                let ways = [2 * road, 2 * road + 1];
                let found = ways
                    .into_iter()
                    .filter_map(|to| {
                        traffic
                            .between(arc, to, line.kind, &mut leg)
                            .map(|s| (s, to))
                    })
                    .min_by(|a, b| a.0.total_cmp(&b.0));
                let Some((seconds, to)) = found else {
                    whole = false;
                    break;
                };
                traffic.between(arc, to, line.kind, &mut leg);
                path.extend_from_slice(&leg);
                sum += seconds;
                arc = to;
            }
            let length = traffic.length(arc);
            let along = length * if arc % 2 == 0 { t } else { 1.0 - t };
            // The arc itself comes last in `path` once the vehicle has left it.
            calls.push(Call {
                stop: stop as u16,
                step: path.len() as u32,
                along,
                at: 0.0,
            });
            path.push(arc);
        }
        if !whole {
            continue;
        }
        let Some(seconds) = traffic.between(arc, start, line.kind, &mut leg) else {
            continue;
        };
        path.extend_from_slice(&leg);
        sum += seconds;
        if best.as_ref().is_none_or(|b| sum < b.0) {
            best = Some((sum, path, calls));
        }
    }
    let Some((_, path, calls)) = best else {
        return false;
    };
    (line.path, line.calls) = (path, calls);
    clock(line, traffic);
    true
}
/// When a vehicle is at each stop, with the traffic there is.
fn clock(line: &mut Line, traffic: &Traffic) {
    let Some(first) = line.calls.first() else {
        return;
    };
    let most = SERVICES[line.kind as usize].speed;
    let zero = -first.along / traffic.length(line.path[0]).max(1.0);
    let mut seconds = 0.0;
    let mut next = 0;
    for (step, &arc) in line.path.iter().enumerate() {
        let whole = traffic.ride(arc, most);
        if step == 0 {
            seconds = zero * whole;
        }
        while next < line.calls.len() && line.calls[next].step as usize == step {
            let call = &mut line.calls[next];
            call.at =
                seconds + whole * call.along / traffic.length(arc).max(1.0) + DWELL * next as f32;
            next += 1;
        }
        seconds += whole;
    }
    line.round =
        seconds + traffic.ride(line.path[0], most) * -zero + DWELL * line.calls.len() as f32;
}
