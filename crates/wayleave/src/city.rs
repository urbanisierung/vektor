//! The city as a whole: takes commands, and lets time pass.
use crate::buildings::{Building, Buildings, CATALOG};
use crate::command::{Command, Fault, How};
use crate::economy::Economy;
use crate::growth;
use crate::land::{Change, Land};
use crate::lots::{self, DEEP, PLOT, Strip, Zone, Zones};
use crate::maps;
use crate::maths::{Rng, V2, v2};
use crate::roads::{self, KINDS, PAVEMENT, Plan, Roads};
use crate::scenario::{self, Rule, Story};
use crate::scenarios::SCENARIOS;
use crate::traffic::Traffic;
use crate::transit::{Laid, Transit};
use crate::{CHUNKS, DAY, MONTH, PLAY, chunk_of};
use serde::{Deserialize, Serialize};

/// Steps of the sim for one of the page, by speed.
const PACE: [u32; 4] = [0, 1, 3, 8];
const SAVE: u32 = 4;
/// Coins for a cubic metre of earth that is moved.
const EARTH: f32 = 0.05;

/// What is saved, but for the zones.
#[derive(Serialize, Deserialize)]
pub struct State {
    pub map: u32,
    pub tick: u32,
    pub speed: u8,
    pub rng: Rng,
    pub roads: Roads,
    pub buildings: Buildings,
    pub economy: Economy,
    pub story: Story,
    pub traffic: Traffic,
    pub transit: Transit,
}
pub struct City {
    pub land: Land,
    /// What the map says of itself, without its land.
    pub place: maps::Place,
    pub state: State,
    pub zones: Zones,
    pub strips: Vec<Strip>,
    /// By chunk: rises whenever its picture changes.
    pub versions: [u32; CHUNKS * CHUNKS],
}

/// What moving earth costs: what is dug up there can be heaped here, the rest is carted.
pub fn earth(change: &Change) -> f32 {
    EARTH * (change.cut.max(change.fill) + 0.5 * (change.cut - change.fill).abs())
}
/// What a command would do, and what it costs.
pub enum Deed {
    Road(Plan),
    Zone(Zone, Vec<V2>),
    Place(Building, f32),
    RemoveRoad(u32),
    RemoveBuilding(u32),
    Tax(Zone, f32),
    Speed(u8),
    Answer(u8, f32),
    Begin(u8, u32, bool),
    Shape(Change),
    Line(Box<Laid>),
}
impl Deed {
    pub fn cost(&self) -> f32 {
        match self {
            Self::Road(plan) => plan.cost,
            Self::Place(_, cost) | Self::Answer(_, cost) => *cost,
            Self::Zone(_, plots) => 2.0 * plots.len() as f32,
            Self::RemoveRoad(_) | Self::RemoveBuilding(_) => 20.0,
            Self::Shape(change) => earth(change),
            Self::Line(laid) => laid.cost,
            _ => 0.0,
        }
    }
}

impl City {
    pub fn new(map: u32) -> Self {
        let made = maps::make(map);
        let mut city = Self {
            land: made.land,
            place: made.place,
            state: State {
                map,
                tick: 0,
                speed: 1,
                rng: Rng::new(map + 1),
                roads: Roads::default(),
                buildings: Buildings::default(),
                economy: Economy::default(),
                story: Story::default(),
                traffic: Traffic::default(),
                transit: Transit::default(),
            },
            zones: Zones::default(),
            strips: Vec::new(),
            versions: [1; CHUNKS * CHUNKS],
        };
        let [a, b] = made.entry;
        let highway = KINDS.len() as u8 - 1;
        let plan = city
            .state
            .roads
            .plan(&city.land, highway, [a, a.lerp(b, 0.5), b]);
        let changed = city
            .state
            .roads
            .build(&plan.unwrap_or_else(|fault| panic!("the map's entry: {fault:?}")));
        city.state.roads.open(a);
        city.relay(changed);
        city
    }

    pub fn plan(&self, command: &Command) -> Result<Deed, Fault> {
        let State {
            roads,
            buildings,
            economy,
            story,
            ..
        } = &self.state;
        story.has(command)?;
        let deed = match command {
            Command::Road { kind, curve } => {
                let plan = roads.plan(&self.land, *kind, *curve)?;
                let half = KINDS[*kind as usize].width / 2.0 + 1.0;
                for p in roads::line(&plan.curve) {
                    if buildings.near(p, p).any(|(_, b)| b.covers(p, half)) {
                        return Err(Fault::Occupied);
                    }
                }
                Deed::Road(plan)
            }
            Command::Zone {
                zone,
                radius,
                places,
            } => {
                // In order from west to east: only those near a plot are looked at, however many a stroke has.
                let mut places = places.clone();
                places.sort_by(|a, b| a.x.total_cmp(&b.x));
                let near = |p: V2| {
                    let first = places.partition_point(|c| c.x < p.x - radius);
                    places[first..]
                        .iter()
                        .take_while(|c| c.x <= p.x + radius)
                        .any(|c| (*c - p).length() <= *radius)
                };
                let plots: Vec<V2> = self
                    .strips
                    .iter()
                    .flat_map(|s| &s.plots)
                    .filter(|p| p.fit && self.zones.get(p.at) != *zone)
                    .filter(|p| near(p.at))
                    .map(|p| p.at)
                    .collect();
                if plots.is_empty() {
                    return Err(Fault::Nothing);
                }
                Deed::Zone(*zone, plots)
            }
            Command::Place { item, at } => {
                let what = CATALOG.get(*item as usize).ok_or(Fault::Unknown)?;
                Deed::Place(self.site(*item, what.wide, what.deep, *at)?, what.cost)
            }
            Command::Remove { at } => match buildings.at(*at) {
                Some(id) => Deed::RemoveBuilding(id),
                None => {
                    let found = roads.pick(*at, 12.0);
                    let near = |id: u32| {
                        KINDS[roads.segments[id as usize].as_ref().unwrap().kind as usize].width
                    };
                    let (id, _, _) = found
                        .filter(|f| f.2 < near(f.0) / 2.0 + 2.0)
                        .ok_or(Fault::Nothing)?;
                    Deed::RemoveRoad(id)
                }
            },
            Command::Tax { zone, percent } => Deed::Tax(*zone, *percent),
            Command::Speed(speed) => Deed::Speed(*speed),
            Command::Answer { question, answer } => {
                let cost = scenario::price(story, *question, *answer).ok_or(Fault::Nothing)?;
                Deed::Answer(*answer, cost)
            }
            Command::Begin {
                scenario,
                map,
                rich,
            } => {
                if *scenario as usize >= SCENARIOS.len() {
                    return Err(Fault::Unknown);
                }
                Deed::Begin(*scenario, *map, *rich)
            }
            Command::Shape {
                how,
                radius,
                metres,
                stroke,
            } => Deed::Shape(self.shape(*how, *radius, *metres, stroke)?),
            Command::Line(wanted) => {
                let State {
                    traffic, transit, ..
                } = &self.state;
                Deed::Line(Box::new(transit.plan(roads, traffic, wanted)?))
            }
        };
        let cost = self.price(&deed);
        story.passes(command, cost)?;
        if cost > 0.0 && cost > economy.money {
            Err(Fault::Money)
        } else {
            Ok(deed)
        }
    }

    /// Whether the land at a place must stay as it is: something stands or runs there.
    pub fn fixed(&self, p: V2) -> bool {
        let far = v2(6.0, 6.0);
        self.state
            .buildings
            .near(p - far, p + far)
            .any(|(_, b)| b.covers(p, 5.0))
            || self.state.roads.pick(p, 20.0).is_some_and(|(id, _, away)| {
                let kind = self.state.roads.segments[id as usize]
                    .as_ref()
                    .unwrap()
                    .kind;
                away < KINDS[kind as usize].width / 2.0 + PAVEMENT + 4.0
            })
    }
    fn shape(&self, how: How, radius: f32, metres: f32, stroke: &[V2]) -> Result<Change, Fault> {
        let first = *stroke.first().ok_or(Fault::Nothing)?;
        if stroke.iter().any(|p| p.x.abs() > PLAY || p.z.abs() > PLAY) {
            return Err(Fault::Outside);
        }
        let long: f32 = stroke.windows(2).map(|w| (w[1] - w[0]).length()).sum();
        if long > 2.0 * PLAY {
            return Err(Fault::Outside);
        }
        let height = |p: V2| self.land.height(p.x, p.z);
        let fixed = |p: V2| p.x.abs() > PLAY || p.z.abs() > PLAY || self.fixed(p);
        let change = match how {
            How::Raise => self.land.heap(stroke, radius, metres, fixed),
            How::Lower => self.land.heap(stroke, radius, -metres, fixed),
            How::Level => {
                let bed: Vec<_> = stroke.iter().map(|&p| (p, height(first))).collect();
                self.land.grade(&bed, radius, fixed)
            }
            How::Slope => {
                let last = stroke[stroke.len() - 1];
                if (last - first).length() < 8.0 {
                    return Err(Fault::Short);
                }
                self.land.grade(
                    &[(first, height(first)), (last, height(last))],
                    radius,
                    fixed,
                )
            }
        };
        if change.cells.is_empty() {
            Err(Fault::Nothing)
        } else {
            Ok(change)
        }
    }

    /// Where a building of the catalogue would stand: at the road nearest to `p`, on free plots.
    fn site(&self, item: u8, wide: u8, deep: u8, p: V2) -> Result<Building, Fault> {
        let (road, _, _) = self.state.roads.pick(p, 70.0).ok_or(Fault::NoRoad)?;
        let strip = &self.strips[road as usize];
        let (w, d) = (wide as usize, deep as usize);
        if strip.places < w {
            return Err(Fault::NoRoad);
        }
        let mut best: Option<(f32, usize, usize)> = None;
        for side in 0..2 {
            for place in 0..=strip.places - w {
                let middle = strip.get(side, place, 0).at.lerp(
                    strip.get(side, place + w - 1, (d - 1).min(DEEP - 1)).at,
                    0.5,
                );
                let away = (middle - p).length();
                let free = (place..place + w).all(|k| {
                    (0..d.min(DEEP)).all(|r| {
                        let q = strip.get(side, k, r);
                        q.fit && !q.taken
                    })
                });
                if free && best.is_none_or(|b| away < b.0) {
                    best = Some((away, side, place));
                }
            }
        }
        let (away, side, place) = best.ok_or(Fault::Occupied)?;
        if away > 60.0 {
            return Err(Fault::Occupied);
        }
        let (one, two) = (strip.get(side, place, 0), strip.get(side, place + w - 1, 0));
        let back = (one.back + two.back).unit();
        let front = one.at.lerp(two.at, 0.5) - back * (PLOT / 2.0);
        let at = front + back * (f32::from(deep) * PLOT / 2.0);
        Ok(Building {
            at,
            y: self.land.height(at.x, at.z),
            back,
            wide,
            deep,
            item: item + 1,
            zone: 0,
            level: 1,
            floors: 1,
            seed: (at.x as i32 ^ at.z as i32) as u16,
            road,
            built: 0.0,
            homes: 0,
            people: 0,
            jobs: CATALOG[item as usize].jobs,
            workers: 0,
        })
    }

    pub fn act(&mut self, command: &Command) -> Result<(), Fault> {
        let deed = self.plan(command)?;
        self.state.economy.money -= self.price(&deed);
        match deed {
            Deed::Road(plan) => {
                let changed = self.state.roads.build(&plan);
                self.relay(changed);
            }
            Deed::Zone(zone, plots) => {
                for p in plots {
                    self.zones.paint(p, zone);
                    self.touch(p);
                }
            }
            Deed::Place(building, _) => self.raise(building),
            Deed::RemoveRoad(id) => {
                if let Some(changed) = self.state.roads.remove(id) {
                    self.relay(changed);
                }
            }
            Deed::RemoveBuilding(id) => self.clear(id),
            Deed::Tax(zone, percent) => self.state.economy.tax[zone as usize] = percent,
            Deed::Speed(speed) => self.state.speed = speed,
            Deed::Answer(answer, _) => scenario::answer(self, answer),
            Deed::Begin(number, map, rich) => {
                *self = Self::begin(number, map);
                self.state.story.rich = rich;
            }
            Deed::Shape(change) => {
                let changed = self.land.apply(&change);
                self.relay(changed);
            }
            Deed::Line(laid) => {
                let State {
                    roads,
                    traffic,
                    transit,
                    ..
                } = &mut self.state;
                transit.put(*laid, roads, traffic);
            }
        }
        scenario::teach(self);
        Ok(())
    }

    /// A scenario as it stands on its first day, or free play on a map.
    pub fn begin(number: u8, map: u32) -> Self {
        let what = &SCENARIOS[number as usize];
        let mut city = Self::new(if number == 0 { map } else { what.map });
        city.state.economy.money = f32::MAX;
        (what.setup)(&mut city);
        city.state.economy.money = what.money;
        city.state.tick = what.month * MONTH;
        city.state.story = Story::new(number, city.state.tick);
        city
    }
    /// What a deed costs here and now.
    pub fn price(&self, deed: &Deed) -> f32 {
        let story = &self.state.story;
        match deed {
            Deed::Answer(_, cost) => *cost,
            _ if story.rich => 0.0,
            _ => deed.cost() * story.rule(Rule::Prices),
        }
    }
    /// Gives the roads around a place another kind: a bridge under repair, a street made wider.
    pub fn resurface(&mut self, at: V2, radius: f32, kind: u8) {
        let reach = v2(radius, radius);
        let ids: Vec<u32> = self
            .state
            .roads
            .near(at - reach, at + reach)
            .filter(|(_, s)| roads::nearest(&s.curve, at).1 <= radius)
            .map(|(id, _)| id)
            .collect();
        for id in ids {
            let s = self.state.roads.segments[id as usize].as_mut().unwrap();
            if KINDS[s.kind as usize].frontage {
                s.kind = kind;
                let changed = roads::bounds(&s.curve, 0.0);
                self.state.roads.version += 1;
                self.relay(changed);
            }
        }
    }
    /// Takes a building away, whoever lives there.
    pub fn clear(&mut self, id: u32) {
        if let Some(gone) = self.state.buildings.remove(id) {
            self.occupy(&gone);
        }
    }

    fn touch(&mut self, p: V2) {
        self.versions[chunk_of(p.x, p.z)] += 1;
    }
    /// Marks the plots under a building that came or went.
    fn occupy(&mut self, b: &Building) {
        let (low, high) = b.bounds();
        let near: Vec<u32> = self
            .state
            .roads
            .near(low - v2(70.0, 70.0), high + v2(70.0, 70.0))
            .map(|(id, _)| id)
            .collect();
        for id in near {
            for plot in &mut self.strips[id as usize].plots {
                if b.covers(plot.at, 1.0) {
                    plot.taken = self
                        .state
                        .buildings
                        .near(plot.at, plot.at)
                        .any(|(_, b)| b.covers(plot.at, 1.0));
                }
            }
        }
        for p in [low, high, v2(low.x, high.z), v2(high.x, low.z)] {
            self.touch(p);
        }
    }
    pub fn raise(&mut self, mut b: Building) {
        b.y = self.land.height(b.at.x, b.at.z);
        let bed = if b.item > 0 {
            self.bed(&mut b)
        } else {
            Change::default()
        };
        let copy = b.clone();
        self.state.buildings.add(b);
        self.occupy(&copy);
        if !bed.cells.is_empty() {
            let changed = self.land.apply(&bed);
            self.relay(changed);
        }
    }
    /// What the player places stands level, as high as the pavement before its door.
    fn bed(&self, b: &mut Building) -> Change {
        let (wide, deep) = (f32::from(b.wide) * PLOT, f32::from(b.deep) * PLOT);
        let front = b.at - b.back * (deep / 2.0);
        b.y = self.land.height(front.x, front.z);
        let (along, long, short) = if wide > deep {
            (b.back.right(), wide, deep)
        } else {
            (b.back, deep, wide)
        };
        let half = along * (long / 2.0);
        self.land.grade(
            &[(b.at - half, b.y), (b.at + half, b.y)],
            short / 2.0,
            |p| self.fixed(p),
        )
    }
    /// Lays the plots anew around roads that changed. Buildings there find their road again.
    fn relay(&mut self, (low, high): (V2, V2)) {
        let State {
            roads, buildings, ..
        } = &mut self.state;
        self.strips.resize(roads.segments.len(), Strip::default());
        let reach = v2(100.0, 100.0);
        for (id, s) in roads.segments.iter().enumerate() {
            if s.is_none() {
                self.strips[id] = Strip::default();
            }
        }
        let near: Vec<u32> = roads
            .near(low - reach, high + reach)
            .map(|(id, _)| id)
            .collect();
        for id in near {
            let taken = |p: V2| buildings.near(p, p).any(|(_, b)| b.covers(p, 1.0));
            self.strips[id as usize] = lots::lay(id, roads, &self.strips, &self.land, taken);
        }
        let around: Vec<u32> = buildings
            .near(low - reach, high + reach)
            .map(|(id, _)| id)
            .collect();
        for id in around {
            let b = buildings.list[id as usize].as_mut().unwrap();
            let front = b.at - b.back * (f32::from(b.deep) * PLOT / 2.0 + PAVEMENT);
            match roads.pick(front, 16.0) {
                Some((road, _, _)) => b.road = road,
                None => {
                    // Nobody reaches it any more.
                    buildings.remove(id);
                }
            }
        }
        for chunk in Roads::chunks(low, high) {
            self.versions[chunk] += 1;
        }
        self.reroute(false);
    }

    fn reroute(&mut self, fresh: bool) {
        let State {
            roads,
            traffic,
            transit,
            ..
        } = &mut self.state;
        traffic.sync(roads, fresh);
        if !fresh && transit.lines.iter().any(Option::is_some) {
            traffic.weigh();
        }
        transit.sync(roads, traffic, fresh);
        traffic.weigh();
    }

    /// One step of the page.
    pub fn step(&mut self) {
        for _ in 0..PACE[self.state.speed as usize & 3] {
            self.pass();
        }
    }
    fn pass(&mut self) {
        self.grow();
        let State {
            roads,
            buildings,
            traffic,
            transit,
            ..
        } = &mut self.state;
        traffic.step(roads, buildings, transit);
        let tick = self.state.tick;
        if tick.is_multiple_of(MONTH) {
            scenario::month(self);
        }
        if tick.is_multiple_of(DAY) {
            scenario::day(self);
        }
    }
    fn grow(&mut self) {
        let State {
            tick,
            rng,
            roads,
            buildings,
            economy,
            transit,
            ..
        } = &mut self.state;
        *tick += 1;
        if tick.is_multiple_of(DAY) {
            economy.day(buildings);
        }
        if tick.is_multiple_of(MONTH) {
            economy.month(buildings, roads);
            let [fares, upkeep] = transit.month();
            economy.income += fares;
            economy.expenses += upkeep;
            economy.money += fares - upkeep;
        }
        // A twentieth of all buildings each step: they rise, fill and empty.
        let slice = 20;
        let count = buildings.list.len();
        for id in (*tick as usize % slice..count).step_by(slice) {
            let Some(b) = &mut buildings.list[id] else {
                continue;
            };
            if b.built < 1.0 {
                b.built = (b.built + 0.02).min(1.0);
                self.versions[chunk_of(b.at.x, b.at.z)] += u32::from(b.built >= 1.0);
                continue;
            }
            let room = b.homes * 3;
            if b.people < room && rng.share() < 0.3 {
                b.people += 1;
            }
            let share = (economy.people as f32 * 0.5 / (economy.jobs as f32 + 1.0)).min(1.0);
            b.workers = (f32::from(b.jobs) * share) as u16;
        }
        let new = {
            let id = rng.below(roads.segments.len().max(1));
            match roads.segments.get(id) {
                Some(Some(s)) if s.connected => {
                    growth::sprout(id as u32, &self.strips[id], &self.zones, &economy.wish, rng)
                }
                _ => None,
            }
        };
        if let Some(b) = new {
            self.raise(b);
        }
    }

    /// The zones go in runs of equal bytes: count, zone.
    pub fn save(&self) -> Vec<u8> {
        let mut runs: Vec<(u32, u8)> = Vec::new();
        for &z in &self.zones.0 {
            match runs.last_mut() {
                Some((n, zone)) if *zone == z => *n += 1,
                _ => runs.push((1, z)),
            }
        }
        postcard::to_allocvec(&(SAVE, runs, self.land.saved(), &self.state))
            .expect("a city can be written")
    }
    pub fn load(bytes: &[u8]) -> Option<Self> {
        let (version, bytes): (u32, _) = postcard::take_from_bytes(bytes).ok()?;
        if version != SAVE {
            return None;
        }
        type Rest = (Vec<(u32, u8)>, Vec<(u32, i32)>, State);
        let (runs, shaped, mut state): Rest = postcard::from_bytes(bytes).ok()?;
        let count: u64 = runs.iter().map(|r| u64::from(r.0)).sum();
        if !state.story.sound() || count != Zones::default().0.len() as u64 {
            return None;
        }
        state.roads.restore();
        state.buildings.restore();
        let maps::Map {
            mut land, place, ..
        } = maps::make(state.map);
        if !land.restore(&shaped) {
            return None;
        }
        let zones = Zones(
            runs.iter()
                .flat_map(|&(n, z)| core::iter::repeat_n(z, n as usize))
                .collect(),
        );
        let mut city = Self {
            land,
            place,
            state,
            zones,
            strips: Vec::new(),
            versions: [1; CHUNKS * CHUNKS],
        };
        let all = v2(crate::PLAY, crate::PLAY);
        city.reroute(true);
        city.relay((all * -1.0, all));
        Some(city)
    }
    /// The same number for the same city.
    pub fn hash(&self) -> u32 {
        self.save().iter().fold(0x811c_9dc5, |h, &b| {
            (h ^ u32::from(b)).wrapping_mul(0x0100_0193)
        })
    }
}
