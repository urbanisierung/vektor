//! What a city needs beside homes and work, by road. Power, water, sewage, waste and heat run along the roads: where there is too
//! little, the roads farthest from the source go without. Fire, police, health, schools and leisure have a reach over roads and
//! places: everybody goes to the nearest, and where more come than there are places, all get less.
//! One service is worked out per tick, each once a day; nothing is spread over days, so a saved city goes on as it was.
use crate::buildings::{Building, Buildings, NETWORKS, SERVICES, Service, thing};
use crate::lots::Zone;
use crate::maths::{noise, smooth, v2};
use crate::policies::{Policies, Policy};
use crate::roads::{KINDS, Roads};
use crate::traffic::Traffic;
use crate::transit::Transit;
use serde::{Deserialize, Serialize};
use std::collections::BinaryHeap;

/// Of a whole service, as of its last count.
#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize)]
pub struct Sum {
    /// People, pupils or units: what is asked for, what could be given, what arrives.
    pub need: f32,
    pub made: f32,
    pub got: f32,
}
/// One building that serves: how many come, and how many it is enough for.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Post {
    pub building: u32,
    pub used: f32,
    pub gives: f32,
}
#[derive(Clone, Default, Serialize, Deserialize)]
pub struct Services {
    /// By service, then by road: 0 none to 255 all that is needed.
    pub reach: [Vec<u8>; SERVICES],
    pub sums: [Sum; SERVICES],
    pub posts: [Vec<Post>; SERVICES],
    /// By road: minutes to work, and to shops, school and leisure.
    pub minutes: Vec<u8>,
    pub shops: Vec<u8>,
    /// Of the roads when the networks were last worked out; any other asks for them anew.
    #[serde(skip)]
    pub version: u32,
    /// In the batteries, and what they hold at most.
    pub charge: f32,
    pub store: f32,
    /// Share of the power used that wind and sun made.
    pub clean: f32,
}

/// What changes from day to day and is not the city's doing.
#[derive(Clone, Copy, Debug)]
pub struct Day {
    pub number: u32,
    /// 0..1 through the year, from January.
    pub year: f32,
    pub snow: f32,
    /// Factors of the scenario.
    pub power: f32,
    pub wind: f32,
    pub heat: f32,
    /// A heat wave.
    pub hot: bool,
}
impl Day {
    pub fn winter(&self) -> f32 {
        let far = (self.year - 0.5).abs() * 2.0;
        smooth(0.35, 0.9, far).max(self.snow)
    }
    /// How hard it blows and how clear it is, 0..1.
    pub fn blows(&self) -> f32 {
        let gusts = noise(self.number as f32 / 9.0, 0.5, 71);
        ((0.35 + 0.95 * gusts) * self.wind).clamp(0.0, 1.3)
    }
    pub fn shines(&self) -> f32 {
        let clouds = noise(self.number as f32 / 6.0, 0.5, 72);
        (1.0 - 0.6 * self.winter()) * (0.45 + 0.7 * clouds)
    }
}

/// The roads as a net to walk over. `cost` is in centimetres of an ordinary street.
struct Ways {
    first: Vec<u32>,
    arms: Vec<(u32, u32)>,
    cost: Vec<u32>,
}
impl Ways {
    fn new(roads: &Roads, snow: f32, budget: f32) -> Self {
        let mut first = vec![0_u32; roads.nodes.len() + 1];
        let mut cost = vec![0; roads.segments.len()];
        for (id, s) in roads.each() {
            first[s.a as usize + 1] += 1;
            first[s.b as usize + 1] += 1;
            let slow = 1.0 + 1.5 * (s.load - 0.7).max(0.0) + 0.6 * snow / budget;
            let quick = KINDS[s.kind as usize].speed / KINDS[0].speed;
            cost[id as usize] = 1 + (s.length * 100.0 * slow / quick) as u32;
        }
        for i in 1..first.len() {
            first[i] += first[i - 1];
        }
        let mut next = first.clone();
        let mut arms = vec![(0, 0); *first.last().unwrap_or(&0) as usize];
        for (id, s) in roads.each() {
            for (from, to) in [(s.a, s.b), (s.b, s.a)] {
                arms[next[from as usize] as usize] = (id, to);
                next[from as usize] += 1;
            }
        }
        Self { first, arms, cost }
    }
    /// From roads to all others: how far, and which start is nearest. `starts`: road, metres it reaches (0 without end).
    fn spread(&self, roads: &Roads, starts: &[(u32, f32)]) -> Vec<(u32, u32)> {
        const FAR: (u32, u32) = (u32::MAX, u32::MAX);
        let mut nodes = vec![FAR; roads.nodes.len()];
        let mut open = BinaryHeap::new();
        let limit = |start: u32| match starts[start as usize].1 {
            0.0 => u32::MAX - 1,
            v => (v * 100.0) as u32,
        };
        let ends = |id: u32| {
            let s = roads.segments[id as usize].as_ref()?;
            Some([s.a, s.b])
        };
        for (i, &(road, _)) in starts.iter().enumerate() {
            let half = self.cost[road as usize] / 2;
            for n in ends(road).into_iter().flatten() {
                if (half, i as u32) < nodes[n as usize] {
                    nodes[n as usize] = (half, i as u32);
                    open.push(core::cmp::Reverse((half, i as u32, n)));
                }
            }
        }
        while let Some(core::cmp::Reverse((far, start, n))) = open.pop() {
            if (far, start) > nodes[n as usize] {
                continue;
            }
            for &(id, to) in
                &self.arms[self.first[n as usize] as usize..self.first[n as usize + 1] as usize]
            {
                let next = (far + self.cost[id as usize], start);
                if next < nodes[to as usize] && next.0 <= limit(start) {
                    nodes[to as usize] = next;
                    open.push(core::cmp::Reverse((next.0, start, to)));
                }
            }
        }
        let mut out: Vec<(u32, u32)> = (0..roads.segments.len() as u32)
            .map(|id| {
                let Some([a, b]) = ends(id) else { return FAR };
                let (far, start) = nodes[a as usize].min(nodes[b as usize]);
                if start == u32::MAX {
                    return FAR;
                }
                let far = far + self.cost[id as usize] / 2;
                if far > limit(start) {
                    FAR
                } else {
                    (far, start)
                }
            })
            .collect();
        for (i, &(road, _)) in starts.iter().enumerate().rev() {
            out[road as usize] = (0, i as u32);
        }
        out
    }
    /// Which roads hang together: a number for each.
    fn islands(&self, roads: &Roads) -> Vec<u32> {
        let mut of = vec![u32::MAX; roads.nodes.len()];
        for n in 0..of.len() {
            if of[n] != u32::MAX {
                continue;
            }
            let mut open = vec![n as u32];
            of[n] = n as u32;
            while let Some(m) = open.pop() {
                for &(_, to) in
                    &self.arms[self.first[m as usize] as usize..self.first[m as usize + 1] as usize]
                {
                    if of[to as usize] == u32::MAX {
                        of[to as usize] = n as u32;
                        open.push(to);
                    }
                }
            }
        }
        let own =
            |s: &Option<crate::roads::Segment>| s.as_ref().map_or(u32::MAX, |s| of[s.a as usize]);
        roads.segments.iter().map(own).collect()
    }
}

/// From how many people on a town expects a service; before that nobody misses it. All of it is expected at twice as many.
pub const EXPECTED: [f32; SERVICES] = [
    0.0, 0.0, 900.0, 450.0, 0.0, 400.0, 1200.0, 700.0, 300.0, 1600.0, 9000.0, 250.0, 4500.0, 3000.0,
];
pub fn expected(service: Service, people: u32) -> f32 {
    match EXPECTED[service as usize] {
        0.0 => 1.0,
        from => smooth(from, 2.0 * from, people as f32),
    }
}

/// How much a building asks of a service.
pub fn need(b: &Building, service: Service, policies: &Policies, day: &Day) -> f32 {
    if b.built < 1.0 || b.fire == crate::buildings::RUIN {
        return 0.0;
    }
    let (people, homes) = (f32::from(b.people), f32::from(b.homes));
    let (workers, jobs) = (f32::from(b.workers), f32::from(b.jobs));
    let ages = &b.folk.ages;
    let own = |home: f32, work: [f32; 4]| {
        people * home
            + workers
                * match (b.item, b.zone()) {
                    (0, Zone::Shops) => work[0],
                    (0, Zone::Offices) => work[1],
                    (0, Zone::Industry) => work[2],
                    _ => work[3],
                }
    };
    match service {
        Service::Power => {
            let hot = if day.hot { 1.25 } else { 1.0 };
            // Lamps and machines ask for a little even when nobody is there.
            (own(1.0, [1.4, 1.0, 3.0, 0.8]) + 0.3 * homes + 0.15 * jobs)
                * hot
                * policies.factor(Policy::ThickWalls, 0.88)
        }
        Service::Water => {
            let hot = if day.hot { 1.35 } else { 1.0 };
            (own(1.0, [0.5, 0.4, 1.3, 0.5]) + 0.3 * homes + 0.1 * jobs)
                * hot
                * policies.factor(Policy::WaterMeters, 0.82)
        }
        Service::Sewage => own(1.0, [0.5, 0.4, 1.2, 0.5]),
        Service::Waste => {
            own(1.0, [1.0, 0.4, 1.0, 0.4]) * policies.factor(Policy::SortedWaste, 0.7)
        }
        Service::Heat => {
            own(1.0, [0.3, 0.3, 0.2, 0.3]) * day.snow * policies.factor(Policy::ThickWalls, 0.75)
        }
        Service::Fire => people + 0.5 * jobs,
        Service::Police => people + 0.4 * workers,
        Service::Health => people + 1.5 * f32::from(ages[3]),
        // Ten years of school for the younger, three for some of the older ones.
        Service::School => 0.6 * f32::from(ages[0]),
        Service::High => 0.3 * f32::from(ages[0]),
        Service::University => 0.35 * f32::from(ages[1]),
        Service::Leisure | Service::Culture | Service::Transit => people,
    }
}

impl Services {
    pub fn at(&self, service: Service, road: u32) -> f32 {
        let v = self.reach[service as usize].get(road as usize);
        f32::from(v.copied().unwrap_or(0)) / 255.0
    }

    /// Works out one service anew. `budgets`: factors by service, then of the roads.
    #[allow(clippy::too_many_arguments)]
    pub fn count(
        &mut self,
        service: Service,
        b: &Buildings,
        roads: &Roads,
        policies: &Policies,
        budgets: &[f32],
        day: &Day,
        whole: bool,
    ) {
        // Buses and trams are `transit.rs`'s.
        if service == Service::Transit {
            return;
        }
        let k = service as usize;
        let ways = Ways::new(roads, day.snow, budgets[SERVICES].max(0.5));
        let mut asked = vec![0.0_f32; roads.segments.len()];
        let mut starts: Vec<(u32, f32)> = Vec::new();
        let mut gives: Vec<f32> = Vec::new();
        self.posts[k].clear();
        let (mut clean, mut cells) = (0.0, 0.0);
        for (id, b) in b.each() {
            let Some(road) = asked.get_mut(b.road as usize) else {
                continue;
            };
            *road += need(b, service, policies, day);
            let Some(item) = b
                .thing()
                .filter(|i| i.service == Some(service) && b.works())
            else {
                continue;
            };
            let mut amount = item.gives;
            if service == Service::Power {
                amount *= day.power
                    * match b.item - 1 {
                        thing::TURBINE => day.blows() * (0.85 + b.y / 160.0).min(1.5),
                        thing::SOLAR => day.shines(),
                        _ => 1.0,
                    };
                if matches!(b.item - 1, thing::TURBINE | thing::SOLAR) {
                    clean += amount;
                }
                cells += f32::from(u8::from(b.item - 1 == thing::BATTERY));
            }
            if service == Service::Heat {
                amount *= day.heat;
            }
            let budget = budgets[k];
            let (amount, reach) = if k < NETWORKS {
                (amount * (0.6 + 0.4 * budget), 0.0)
            } else {
                (amount * budget, item.reach * (0.7 + 0.3 * budget))
            };
            self.posts[k].push(Post {
                building: id,
                used: 0.0,
                gives: amount,
            });
            starts.push((b.road, reach));
            gives.push(amount);
        }
        let need: f32 = asked.iter().sum();
        let mut sum = Sum {
            need,
            made: gives.iter().sum(),
            got: 0.0,
        };
        let near = ways.spread(roads, &starts);
        // Several on one road are as one.
        let first: Vec<usize> = starts
            .iter()
            .map(|s| near[s.0 as usize].1 as usize)
            .collect();
        let mut pool = vec![0.0; gives.len()];
        first.iter().zip(&gives).for_each(|(&f, g)| pool[f] += g);
        let reach = &mut self.reach[k];
        reach.clear();
        reach.resize(roads.segments.len(), 0);
        if k < NETWORKS {
            let islands = ways.islands(roads);
            let mut left = std::collections::BTreeMap::<u32, f32>::new();
            for (s, g) in starts.iter().zip(&gives) {
                *left.entry(islands[s.0 as usize]).or_default() += g;
            }
            if service == Service::Power {
                self.store = cells * 6000.0;
                let spare = sum.made - need;
                let flow = spare.clamp(-self.charge, (self.store - self.charge).max(-self.charge));
                // Only the count of the day moves it, not one after a new road.
                if whole {
                    self.charge += flow;
                }
                if flow < 0.0 {
                    let battery = |b: &&Building| b.item == thing::BATTERY + 1 && b.works();
                    for b in b.each().map(|(_, b)| b).filter(battery) {
                        *left.entry(islands[b.road as usize]).or_default() -= flow / cells;
                    }
                    clean -= flow;
                    sum.made -= flow;
                }
                self.clean = (clean / need.max(1.0)).min(1.0);
            }
            let mut order: Vec<(u32, u32)> = near
                .iter()
                .enumerate()
                .filter(|(_, n)| n.1 != u32::MAX)
                .map(|(id, n)| (n.0, id as u32))
                .collect();
            order.sort_unstable();
            for (_, id) in order {
                let Some(left) = left.get_mut(&islands[id as usize]) else {
                    continue;
                };
                let asks = asked[id as usize];
                if *left >= asks && *left > 0.0 {
                    *left -= asks;
                    sum.got += asks;
                    reach[id as usize] = 255;
                } else {
                    // Everybody beyond goes without, too: one can see where it ends.
                    *left = -1.0;
                }
            }
            let share = need.min(sum.made) / sum.made.max(1.0);
            self.posts[k]
                .iter_mut()
                .for_each(|p| p.used = p.gives * share);
        } else {
            let mut used = vec![0.0; gives.len()];
            for (n, asks) in near.iter().zip(&asked).filter(|(n, _)| n.1 != u32::MAX) {
                used[n.1 as usize] += asks;
            }
            for (id, n) in near.iter().enumerate().filter(|(_, n)| n.1 != u32::MAX) {
                let i = n.1 as usize;
                let limit = starts[i].1 * 100.0;
                // At the edge of its reach it helps a little less than next door.
                let far = 1.0 - 0.35 * smooth(0.5, 1.0, n.0 as f32 / limit.max(1.0));
                let room = (pool[i] / used[i].max(1.0)).min(1.0);
                reach[id] = (255.0 * far * room) as u8;
                sum.got += asked[id] * room;
            }
            for (i, p) in self.posts[k].iter_mut().enumerate() {
                p.used = used[first[i]] * p.gives / pool[first[i]].max(1.0);
            }
        }
        self.sums[k] = sum;
    }
    /// Ways to work and to the rest, as people there travel; where nobody lives yet, a middling guess.
    pub fn ways(&mut self, roads: &Roads, traffic: &Traffic) {
        let minutes = |v: f32| (v / 60.0).min(250.0) as u8;
        self.minutes.clear();
        self.shops.clear();
        for id in 0..roads.segments.len() as u32 {
            let [work, rest] = traffic.reach(roads, id).unwrap_or([660.0, 540.0]);
            self.minutes.push(minutes(work));
            self.shops.push(minutes(rest));
        }
    }
    /// Stops within a walk, better the more often something comes.
    pub fn stops(&mut self, roads: &Roads, transit: &Transit, people: f32) {
        const WALK: f32 = 320.0;
        let reach = &mut self.reach[Service::Transit as usize];
        reach.clear();
        reach.resize(roads.segments.len(), 0);
        for line in transit
            .lines
            .iter()
            .flatten()
            .filter(|l| !l.path.is_empty())
        {
            let good = (1.25 - line.headway() / 1500.0).clamp(0.3, 1.0)
                * (1.6 - 0.6 * line.full).clamp(0.4, 1.0);
            for &stop in &line.stops {
                let far = v2(WALK, WALK);
                for (id, s) in roads.near(stop - far, stop + far) {
                    let away = (s.curve[1] - stop)
                        .length()
                        .min((s.curve[0] - stop).length())
                        .min((s.curve[2] - stop).length());
                    let v = (255.0 * good * (1.0 - 0.4 * smooth(120.0, WALK, away))) as u8;
                    if away < WALK {
                        reach[id as usize] = reach[id as usize].max(v);
                    }
                }
            }
        }
        let had = roads
            .each()
            .map(|(id, _)| f32::from(reach[id as usize]))
            .sum::<f32>()
            / (255.0 * roads.each().count().max(1) as f32);
        self.sums[Service::Transit as usize] = Sum {
            need: people,
            made: people * had,
            got: people * had,
        };
    }
}
