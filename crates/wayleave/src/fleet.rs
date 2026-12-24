//! Single vehicles with a job and a place: fire engines, ambulances, police, refuse lorries, ploughs; and how buses and trams
//! move along their lines. They need their real time through real traffic, in seconds of the picture: 60 ticks each.
use crate::buildings::{Buildings, CATALOG, RUIN};
use crate::land::Land;
use crate::maths::{Rng, V2, atan2};
use crate::roads::{self, KINDS, Roads};
use crate::traffic::Traffic;
use crate::transit::{DWELL, Line, SERVICES, Transit};
use serde::{Deserialize, Serialize};

const TICK: f32 = 1.0 / 60.0;
/// Metres before and after a crossing in which they turn.
const TURN: f32 = 9.0;
/// Metres a second for each second.
const PULL: f32 = 1.6;
const BRAKE: f32 = 2.6;
/// Most single vehicles at once.
const MOST: usize = 400;

#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Job {
    Fire = 2,
    Ambulance = 3,
    Police = 4,
    Refuse = 5,
    Plough = 6,
}
impl Job {
    /// Who needs to be there soon drives past the others.
    pub fn urgent(self) -> bool {
        matches!(self, Self::Fire | Self::Ambulance)
    }
    fn most(self) -> f32 {
        match self {
            Self::Fire | Self::Ambulance => 22.0,
            Self::Police => 17.0,
            Self::Refuse | Self::Plough => 11.0,
        }
    }
}

/// Something under way on a list of arcs.
#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize)]
pub struct Mover {
    step: u32,
    along: f32,
    speed: f32,
    /// Seconds it stands yet.
    stands: f32,
    /// The next stop.
    next: u16,
}

/// The middle of the lane for long vehicles: metres to the right of the middle of the road.
fn lane(kind: u8, tram: bool) -> f32 {
    match KINDS[kind as usize].width {
        // On the rails in the middle.
        _ if tram => 1.6,
        w if w > 22.0 => 8.0,
        w if w > 18.0 => 6.2,
        w if w > 14.0 => 5.1,
        // One lane for all.
        _ if KINDS[kind as usize].one_way => 0.0,
        w if w < 7.0 => 1.4,
        _ => 1.6,
    }
}
/// A place on an arc in its lane, and the way ahead there.
fn on(roads: &Roads, arc: u32, along: f32, tram: bool) -> Option<(V2, V2)> {
    let s = roads.segments.get(arc as usize / 2)?.as_ref()?;
    let t = (along / s.length.max(0.1)).clamp(0.0, 1.0);
    let t = if arc.is_multiple_of(2) { t } else { 1.0 - t };
    let ahead = roads::way(&s.curve, t) * if arc.is_multiple_of(2) { 1.0 } else { -1.0 };
    Some((
        roads::at(&s.curve, t) + ahead.right() * lane(s.kind, tram),
        ahead,
    ))
}
/// Where something is that drives from arc to arc, with round corners.
fn spot(
    roads: &Roads,
    path: &[u32],
    ring: bool,
    step: usize,
    along: f32,
    tram: bool,
) -> Option<(V2, V2)> {
    let arc = *path.get(step)?;
    let long = roads.segments.get(arc as usize / 2)?.as_ref()?.length;
    let n = path.len();
    let after = (along > long - TURN && (ring || step + 1 < n))
        .then(|| (step, (step + 1) % n, along - long));
    let before = (along < TURN && (ring || step > 0)).then(|| ((step + n - 1) % n, step, along));
    let Some((a, b, past)) = after.or(before) else {
        return on(roads, arc, along, tram);
    };
    let (a, b) = (path[a], path[b]);
    let length = |arc: u32| {
        roads
            .segments
            .get(arc as usize / 2)
            .and_then(Option::as_ref)
            .map(|s| s.length)
    };
    let reach = TURN.min(length(a)? / 2.0).min(length(b)? / 2.0);
    if past.abs() >= reach {
        return on(roads, arc, along, tram);
    }
    let ((p, go), (q, leave)) = (
        on(roads, a, length(a)? - reach, tram)?,
        on(roads, b, reach, tram)?,
    );
    let u = 0.5 + 0.5 * past / reach;
    let across = go.cross(leave);
    // Where both lanes meet; for a straight way or a turn on the spot simply between them.
    let mid = match across.abs() > 0.15 {
        true => p + go * ((q - p).cross(leave) / across).clamp(0.0, 3.0 * TURN),
        false => p.lerp(q, 0.5) + (go - leave) * (reach * 0.5),
    };
    let c = [p, mid, q];
    Some((roads::at(&c, u), roads::way(&c, u)))
}

/// How high the road lies there: the land under `p`, or the deck of a bridge.
fn high(roads: &Roads, land: &Land, arc: u32, along: f32, p: V2) -> f32 {
    match roads
        .segments
        .get(arc as usize / 2)
        .and_then(Option::as_ref)
    {
        Some(s) if !s.ground() => {
            let t = (along / s.length.max(0.1)).clamp(0.0, 1.0);
            s.height(land, if arc.is_multiple_of(2) { t } else { 1.0 - t })
        }
        _ => land.height(p.x, p.z),
    }
}

/// Metres a second on an arc now.
fn pace(traffic: &Traffic, arc: u32, most: f32, urgent: bool) -> f32 {
    let (free, slower) = traffic.flowing(arc as usize);
    // The others make room.
    let slower = if urgent {
        1.0 + 0.25 * (slower - 1.0)
    } else {
        slower
    };
    (free / slower).min(most).max(0.8)
}

impl Mover {
    /// A tick further. `stop`: arc and metres along it where it has to stand. True: it stands there now.
    fn go(
        &mut self,
        traffic: &Traffic,
        path: &[u32],
        ring: bool,
        stop: Option<(u32, f32)>,
        most: f32,
        urgent: bool,
    ) -> bool {
        if self.stands > 0.0 {
            self.stands -= TICK;
            self.speed = 0.0;
            return false;
        }
        let Some(&arc) = path.get(self.step as usize) else {
            return false;
        };
        let long = traffic.length(arc);
        let mut want = pace(traffic, arc, most, urgent);
        let left = long - self.along;
        // Corners and crossings are taken slowly.
        let next = path
            .get(self.step as usize + 1)
            .or(if ring { path.first() } else { None });
        if let Some(&next) = next
            && traffic.busy(arc)
        {
            let corner = traffic.turn(arc, next);
            let slow = if corner < 0.7 {
                4.5
            } else if urgent {
                14.0
            } else {
                9.0
            };
            want = want.min(slow + (left * 0.5).max(0.0));
        }
        let mut there = false;
        if let Some((step, at)) = stop
            && step == self.step
        {
            let left = at - self.along;
            want = want.min(1.2 + left.max(0.0) * 0.55);
            there = left < 0.4;
        }
        self.speed += (want - self.speed).clamp(-BRAKE * 2.0 * TICK, PULL * TICK);
        if there {
            self.speed = 0.0;
            return true;
        }
        self.along += self.speed * TICK;
        if self.along >= long {
            if self.step as usize + 1 < path.len() {
                self.step += 1;
                self.along -= long;
            } else if ring {
                self.step = 0;
                self.along -= long;
            } else {
                self.along = long;
                return true;
            }
        }
        false
    }
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
enum Doing {
    Going,
    /// Seconds left.
    Working(f32),
    Home,
}
#[derive(Clone, Serialize, Deserialize)]
struct Vehicle {
    number: u16,
    job: Job,
    /// Its building, and where it is wanted.
    from: u32,
    to: u32,
    /// Seconds of work there, and more places after that one.
    work: f32,
    tour: u8,
    path: Vec<u32>,
    /// Metres along the last arc.
    end: f32,
    at: Mover,
    doing: Doing,
}
/// Who shall go where, to work there for so many seconds of the picture, and then to so many more places nearby.
#[derive(Clone, Copy, Debug)]
pub struct Call {
    pub job: Job,
    pub from: u32,
    pub to: u32,
    pub work: f32,
    pub tour: u8,
}
/// A call that was answered: the vehicle has done its work there.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Done {
    pub job: Job,
    pub from: u32,
    pub to: u32,
}

#[derive(Serialize, Deserialize)]
pub struct Fleet {
    all: Vec<Vehicle>,
    count: u16,
    rng: Rng,
    /// Work done since somebody took them with `take`.
    done: Vec<Done>,
    /// Snow lies: ploughs drive.
    pub snow: bool,
}
impl Default for Fleet {
    fn default() -> Self {
        Self {
            all: Vec::new(),
            count: 0,
            rng: Rng::new(77),
            done: Vec::new(),
            snow: false,
        }
    }
}

/// Which arc and how far along a building's door is, for both ways of its road.
fn doors(
    roads: &Roads,
    buildings: &Buildings,
    id: u32,
) -> Option<impl Iterator<Item = (u32, f32)> + Clone> {
    let b = buildings.list.get(id as usize)?.as_ref()?;
    let s = roads.segments.get(b.road as usize)?.as_ref()?;
    let along = roads::nearest(&s.curve, b.at).0 * s.length;
    let both = [(2 * b.road, along), (2 * b.road + 1, s.length - along)];
    // Into a one-way street there is only one.
    Some(both.into_iter().take(if s.what().one_way { 1 } else { 2 }))
}
/// The best way from one of these places to one of those.
fn way(
    traffic: &Traffic,
    from: impl Iterator<Item = (u32, f32)>,
    to: impl Iterator<Item = (u32, f32)> + Clone,
) -> Option<(Vec<u32>, f32, f32)> {
    let mut leg = Vec::new();
    let mut best: Option<(f32, Vec<u32>, f32, f32)> = None;
    for (a, start) in from {
        for (b, end) in to.clone() {
            if a == b && end > start {
                return Some((vec![a], start, end));
            }
            if let Some(seconds) = traffic.between(a, b, 0, &mut leg)
                && best.as_ref().is_none_or(|b| seconds < b.0)
            {
                let mut path = vec![a];
                path.extend_from_slice(&leg);
                path.push(b);
                best = Some((seconds, path, start, end));
            }
        }
    }
    best.map(|(_, path, start, end)| (path, start, end))
}

impl Fleet {
    /// Sends a vehicle from a building to another. False: there is no way.
    pub fn call(
        &mut self,
        roads: &Roads,
        buildings: &Buildings,
        traffic: &Traffic,
        call: Call,
    ) -> bool {
        let Call {
            job,
            from,
            to,
            work,
            tour,
        } = call;
        let (Some(a), Some(b)) = (doors(roads, buildings, from), doors(roads, buildings, to))
        else {
            return false;
        };
        if self.all.len() >= MOST {
            return false;
        }
        let Some((path, start, end)) = way(traffic, a, b) else {
            return false;
        };
        self.count = self.count.wrapping_add(1);
        self.all.push(Vehicle {
            number: self.count,
            job,
            from,
            to,
            work,
            tour,
            path,
            end,
            at: Mover {
                along: start,
                ..Mover::default()
            },
            doing: Doing::Going,
        });
        true
    }
    /// How many of a building are out.
    pub fn out(&self, from: u32) -> usize {
        self.all.iter().filter(|v| v.from == from).count()
    }
    pub fn take(&mut self) -> Vec<Done> {
        core::mem::take(&mut self.done)
    }

    /// Roads have changed: whoever has lost the way looks for another, or is gone.
    pub fn sync(&mut self, roads: &Roads, buildings: &Buildings, traffic: &Traffic) {
        self.all.retain_mut(|v| {
            let whole = v.path.windows(2).all(|w| traffic.meet(w[0], w[1]))
                && traffic.length(v.path[v.path.len() - 1]) > 0.0;
            whole || {
                let here = [(v.path[v.at.step as usize], v.at.along)];
                traffic.length(here[0].0) >= here[0].1 && v.send(roads, buildings, traffic, &here)
            }
        });
    }

    pub fn step(
        &mut self,
        roads: &Roads,
        buildings: &Buildings,
        traffic: &Traffic,
        transit: &mut Transit,
    ) {
        for line in transit.lines.iter_mut().flatten() {
            run(line, traffic);
        }
        let mut k = 0;
        while k < self.all.len() {
            let v = &mut self.all[k];
            let mut gone = false;
            match v.doing {
                Doing::Working(left) if left > 0.0 => v.doing = Doing::Working(left - TICK),
                Doing::Working(_) => {
                    if self.done.len() < 256 {
                        self.done.push(Done {
                            job: v.job,
                            from: v.from,
                            to: v.to,
                        });
                    }
                    let here = [(v.path[v.at.step as usize], v.at.along)];
                    v.doing = Doing::Home;
                    if v.tour > 0 {
                        v.tour -= 1;
                        if let Some(to) = near(buildings, &mut self.rng, v.to) {
                            v.to = to;
                            v.doing = Doing::Going;
                        }
                    }
                    gone = !v.send(roads, buildings, traffic, &here);
                }
                _ => {
                    let stop = (v.path.len() as u32 - 1, v.end);
                    let urgent = v.job.urgent() && v.doing == Doing::Going;
                    if v.at
                        .go(traffic, &v.path, false, Some(stop), v.job.most(), urgent)
                    {
                        gone = v.doing == Doing::Home;
                        v.doing = Doing::Working(v.work);
                    }
                }
            }
            if gone {
                drop(self.all.swap_remove(k))
            } else {
                k += 1
            }
        }
    }

    /// An engine from the nearest house that has one left, to every fire that has none.
    fn alarm(&mut self, roads: &Roads, buildings: &Buildings, traffic: &Traffic) {
        for (to, b) in buildings.each() {
            if b.fire == 0
                || b.fire == RUIN
                || self.all.iter().any(|v| v.job == Job::Fire && v.to == to)
            {
                continue;
            }
            let mut best = (f32::MAX, None);
            for (from, house) in buildings.each().filter(|(_, h)| h.item > 0 && h.works()) {
                let most = match CATALOG[house.item as usize - 1].name {
                    "fire-house" => 2,
                    "fire-station" => 6,
                    _ => continue,
                };
                let far = (house.at - b.at).length();
                if far < best.0 && self.out(from) < most {
                    best = (far, Some(from));
                }
            }
            let Some(from) = best.1 else { return };
            let call = Call {
                job: Job::Fire,
                from,
                to,
                work: 9.0,
                tour: 0,
            };
            self.call(roads, buildings, traffic, call);
        }
    }
    /// Once a day: whoever burns is helped, and the rounds that nobody has to call for. One building is asked.
    pub fn day(&mut self, roads: &Roads, buildings: &Buildings, traffic: &Traffic) {
        let count = buildings.list.len();
        if count == 0 {
            return;
        }
        self.alarm(roads, buildings, traffic);
        // Some tries, for places like these are few.
        for _ in 0..24 {
            let id = self.rng.below(count) as u32;
            let Some(b) = buildings.list[id as usize]
                .as_ref()
                .filter(|b| b.item > 0 && b.built >= 1.0)
            else {
                continue;
            };
            let (job, most, tour, work) = match CATALOG[b.item as usize - 1].name {
                "recycling-yard" | "landfill" | "incinerator" => (Job::Refuse, 4, 7, 5.0),
                "bus-depot" if self.snow => (Job::Plough, 3, 10, 0.5),
                "police-post" => (Job::Police, 1, 5, 4.0),
                "police-station" => (Job::Police, 4, 5, 4.0),
                "clinic" => (Job::Ambulance, 1, 0, 8.0),
                "hospital" => (Job::Ambulance, 3, 0, 8.0),
                _ => continue,
            };
            if self.out(id) >= most {
                continue;
            }
            let Some(to) = near(buildings, &mut self.rng, id) else {
                continue;
            };
            let from = id;
            self.call(
                roads,
                buildings,
                traffic,
                Call {
                    job,
                    from,
                    to,
                    work,
                    tour,
                },
            );
            return;
        }
    }

    /// Query 7. For each vehicle, and each section of a tram: number (line << 16 | vehicle << 8 | section, or 1 << 31 | vehicle); kind | urgent
    /// << 8 | stands << 9 | sections << 16 | section << 24; x, y, z; the way ahead in radians; metres a second; how full, 0..1 and more.
    pub fn words(&self, roads: &Roads, land: &Land, transit: &Transit, out: &mut Vec<u32>) {
        let mut put =
            |number: u32, look: u32, (p, ahead): (V2, V2), y: f32, speed: f32, full: f32| {
                out.extend([number, look]);
                out.extend([p.x, y, p.z, atan2(ahead.z, ahead.x), speed, full].map(f32::to_bits));
            };
        for (id, line) in transit.lines.iter().enumerate() {
            let Some(line) = line else { continue };
            let sections = if line.kind == 1 { 4 } else { 1 };
            for (k, at) in line.runs.iter().enumerate() {
                let stands = u32::from(at.speed < 0.3) << 9;
                for section in 0..sections {
                    let back = section as f32 * 9.0;
                    let (mut step, mut along) = (at.step as usize, at.along - back);
                    while along < 0.0 {
                        step = (step + line.path.len() - 1) % line.path.len();
                        let long = roads.segments[line.path[step] as usize / 2]
                            .as_ref()
                            .map_or(1e3, |s| s.length);
                        along += long;
                    }
                    if let Some(place) = spot(roads, &line.path, true, step, along, line.kind == 1)
                    {
                        let look = u32::from(line.kind)
                            | stands
                            | (sections as u32) << 16
                            | (section as u32) << 24;
                        put(
                            (id << 16 | k << 8 | section) as u32,
                            look,
                            place,
                            high(roads, land, line.path[step], along, place.0),
                            at.speed,
                            line.full,
                        );
                    }
                }
            }
        }
        for v in &self.all {
            if let Some(place) = spot(roads, &v.path, false, v.at.step as usize, v.at.along, false)
            {
                let urgent = v.job.urgent() && v.doing != Doing::Home;
                let stands = matches!(v.doing, Doing::Working(_));
                let look = v.job as u32 | u32::from(urgent) << 8 | u32::from(stands) << 9 | 1 << 16;
                let arc = v.path[v.at.step as usize];
                let y = high(roads, land, arc, v.at.along, place.0);
                put(
                    1 << 31 | u32::from(v.number),
                    look,
                    place,
                    y,
                    v.at.speed,
                    0.0,
                );
            }
        }
    }
}
impl Vehicle {
    /// On to where it is wanted, or home.
    fn send(
        &mut self,
        roads: &Roads,
        buildings: &Buildings,
        traffic: &Traffic,
        here: &[(u32, f32)],
    ) -> bool {
        let goal = if self.doing == Doing::Home {
            self.from
        } else {
            self.to
        };
        let Some(doors) = doors(roads, buildings, goal) else {
            return false;
        };
        let Some((path, start, end)) = way(traffic, here.iter().copied(), doors) else {
            return false;
        };
        (self.path, self.end) = (path, end);
        self.at = Mover {
            step: 0,
            along: start,
            speed: self.at.speed,
            ..Mover::default()
        };
        true
    }
}
/// A building not far from another.
fn near(buildings: &Buildings, rng: &mut Rng, from: u32) -> Option<u32> {
    let at = buildings.list.get(from as usize)?.as_ref()?.at;
    (0..12).find_map(|k| {
        let id = rng.below(buildings.list.len());
        let b = buildings.list[id].as_ref()?;
        (id as u32 != from && b.built >= 1.0 && (b.at - at).length() < 300.0 + 150.0 * k as f32)
            .then_some(id as u32)
    })
}

/// The vehicles of a line drive a tick; new ones start evenly along the way.
fn run(line: &mut Line, traffic: &Traffic) {
    let count = if line.path.is_empty() {
        0
    } else {
        line.vehicles as usize
    };
    if line.runs.len() != count {
        line.runs.clear();
        let whole: f32 = line.path.iter().map(|&a| traffic.length(a)).sum();
        for k in 0..count {
            let mut along = whole * k as f32 / count as f32;
            let mut step = 0;
            while step + 1 < line.path.len() && along > traffic.length(line.path[step]) {
                along -= traffic.length(line.path[step]);
                step += 1;
            }
            let ahead = |c: &crate::transit::Call| (c.step, c.along) > (step as u32, along);
            let next = line.calls.iter().position(ahead).unwrap_or(0) as u16;
            line.runs.push(Mover {
                step: step as u32,
                along,
                next,
                ..Mover::default()
            });
        }
    }
    let most = SERVICES[line.kind as usize].speed;
    for at in &mut line.runs {
        let call = &line.calls[at.next as usize];
        if at.go(
            traffic,
            &line.path,
            true,
            Some((call.step, call.along)),
            most,
            false,
        ) {
            at.stands = DWELL * 0.4;
            at.next = (at.next + 1) % line.calls.len() as u16;
        }
    }
}
