//! The city as a whole: takes commands, and lets time pass.
use crate::buildings::{
    ALL_SERVICES, Building, Buildings, CATALOG, Folk, NETWORKS, Service, thing,
};
use crate::command::{Command, Fault, How};
use crate::economy::{BUDGETS, Economy, LOANS, Loan, MOST_LOANS};
use crate::fields::{Air, Fields};
use crate::growth;
use crate::land::{Change, Land};
use crate::lots::{self, DEEP, PLOT, Strip, Zone, Zones};
use crate::maps;
use crate::maths::{Rng, V2, v2};
use crate::needs::{self, View};
use crate::news::{Code, News};
use crate::policies::{self, Policies};
use crate::roads::{self, KINDS, PAVEMENT, Plan, Roads};
use crate::scenario::{self, Rule, Story};
use crate::scenarios::SCENARIOS;
use crate::services::{Day, Services};
use crate::traffic::Traffic;
use crate::transit::{Laid, Transit};
use crate::trouble::{Town, Trouble};
use crate::{CHUNKS, DAY, MONTH, PLAY, chunk_of};
use serde::{Deserialize, Serialize};

/// Steps of the sim for one of the page, by speed.
const PACE: [u32; 4] = [0, 1, 3, 8];
const SAVE: u32 = 5;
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
    pub services: Services,
    pub fields: Fields,
    pub policies: Policies,
    pub trouble: Trouble,
    pub news: News,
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
    Budget(u8, f32),
    Policy(u8, bool),
    /// A new one, or the coins to pay back one: its place in the list.
    Borrow(Loan),
    Repay(usize, f32),
    Trouble(bool),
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
            Self::Repay(_, left) => *left,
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
                services: Services::default(),
                fields: Fields::default(),
                policies: Policies::default(),
                trouble: Trouble::default(),
                news: News::default(),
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
                let plots: Vec<V2> = self
                    .strips
                    .iter()
                    .flat_map(|s| &s.plots)
                    .filter(|p| p.fit && self.zones.get(p.at) != *zone)
                    .filter(|p| places.iter().any(|c| (*c - p.at).length() <= *radius))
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
            Command::Budget { of, percent } => {
                if *of as usize >= BUDGETS {
                    return Err(Fault::Unknown);
                }
                Deed::Budget(*of, percent / 100.0)
            }
            Command::Policy { number, on } => {
                if *number as usize >= policies::COUNT {
                    return Err(Fault::Unknown);
                }
                Deed::Policy(*number, *on)
            }
            Command::Loan { size } => {
                let &(coins, months, year) = LOANS.get(*size as usize).ok_or(Fault::Unknown)?;
                if economy.loans.len() >= MOST_LOANS || economy.ministry > 0 {
                    return Err(Fault::Credit);
                }
                Deed::Borrow(Loan::new(coins, months, year))
            }
            Command::Repay { loan } => {
                let of = economy.loans.get(*loan as usize).ok_or(Fault::Nothing)?;
                Deed::Repay(*loan as usize, of.left)
            }
            Command::Trouble(on) => Deed::Trouble(*on),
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
            folk: Folk::default(),
            mood: 55,
            fire: 0,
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
            Deed::Budget(of, share) => self.state.economy.budget[of as usize] = share,
            Deed::Policy(number, on) => self.state.policies.set(number, on),
            Deed::Borrow(loan) => {
                self.state.economy.money += loan.left;
                self.state.economy.loans.push(loan);
            }
            Deed::Repay(loan, _) => {
                self.state.economy.loans.remove(loan);
            }
            Deed::Trouble(on) => self.state.trouble.off = !on,
        }
        // While the game pauses, too, one sees where power and water go.
        if self.state.speed == 0 && self.state.services.version != self.state.roads.version {
            self.wire();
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
        if number > 0 {
            city.furnish();
        }
        city.settle();
        city
    }
    /// What a deed costs here and now.
    pub fn price(&self, deed: &Deed) -> f32 {
        let story = &self.state.story;
        match deed {
            Deed::Answer(_, cost) => *cost,
            Deed::Repay(_, left) => *left,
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
            self.unwired(&gone);
        }
    }
    /// Power and water are worked out anew at once when a station comes or goes.
    fn unwired(&mut self, b: &Building) {
        let service = b.thing().and_then(|i| i.service);
        if service.is_some_and(|s| (s as usize) < NETWORKS) {
            self.state.services.version = u32::MAX;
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
        if b.people > 0 && b.folk.count() == 0 {
            b.folk = Folk::usual(b.people, b.level);
        }
        if b.built >= 1.0 {
            self.unwired(&b);
        }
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
        self.state.tick += 1;
        let tick = self.state.tick;
        if self.state.services.version != self.state.roads.version {
            self.wire();
        }
        self.work(tick % DAY);
        if tick.is_multiple_of(MONTH) {
            self.month();
            scenario::month(self);
        }
        if tick.is_multiple_of(DAY) {
            self.tally();
            scenario::day(self);
        }
        self.visit(tick);
        self.sprout();
        let State {
            roads,
            buildings,
            traffic,
            transit,
            ..
        } = &mut self.state;
        traffic.step(roads, buildings, transit);
    }

    /// What this day is like.
    pub fn today(&self) -> Day {
        let s = &self.state;
        let number = s.tick / DAY;
        Day {
            number,
            year: (number % 360) as f32 / 360.0,
            snow: s.story.rule(Rule::Snow),
            power: s.story.rule(Rule::Power),
            wind: s.story.rule(Rule::Wind),
            heat: s.story.rule(Rule::Heat),
            hot: s.trouble.hot_until > number,
        }
    }
    pub fn view(&self) -> View<'_> {
        let s = &self.state;
        View {
            economy: &s.economy,
            services: &s.services,
            fields: &s.fields,
            policies: &s.policies,
            trouble: &s.trouble,
            snow: s.story.rule(Rule::Snow),
        }
    }
    /// Work over the whole city: one part of it in each tick of a day.
    fn work(&mut self, part: u32) {
        match part {
            1..=13 => self.count(ALL_SERVICES[part as usize - 1], true),
            14 => {
                let State {
                    roads,
                    transit,
                    services,
                    economy,
                    ..
                } = &mut self.state;
                services.stops(roads, transit, economy.people as f32);
            }
            16 => self
                .state
                .services
                .ways(&self.state.roads, &self.state.traffic),
            20 | 25 | 30 | 35 => self.field((part - 20) / 5),
            40 => self.trouble(),
            45 => {
                let State {
                    tick,
                    buildings,
                    economy,
                    services,
                    fields,
                    news,
                    ..
                } = &mut self.state;
                news.day(*tick, buildings, economy, services, fields);
            }
            _ => {}
        }
    }
    fn count(&mut self, service: Service, whole: bool) {
        let day = self.today();
        let lamps = service == Service::Power;
        let before = if lamps {
            self.state.services.reach[0].clone()
        } else {
            Vec::new()
        };
        let State {
            roads,
            buildings,
            services,
            policies,
            economy,
            trouble,
            ..
        } = &mut self.state;
        services.count(
            service,
            buildings,
            roads,
            policies,
            &economy.budget,
            &day,
            whole,
        );
        if !lamps {
            return;
        }
        for cut in &trouble.cuts {
            let far = v2(cut.radius, cut.radius);
            for (id, _) in roads.near(cut.at - far, cut.at + far) {
                services.reach[0][id as usize] = 0;
            }
        }
        // Windows go dark, or light again.
        let now = &services.reach[0];
        let lit = |all: &[u8], road: u32| all.get(road as usize).is_some_and(|&v| v > 127);
        if before != *now {
            for (_, b) in buildings.each() {
                if lit(&before, b.road) != lit(now, b.road) {
                    self.versions[chunk_of(b.at.x, b.at.z)] += 1;
                }
            }
        }
    }
    /// What runs along the roads, after they or a station changed.
    fn wire(&mut self) {
        self.state.services.version = self.state.roads.version;
        for service in ALL_SERVICES.into_iter().take(NETWORKS) {
            self.count(service, false);
        }
    }
    fn field(&mut self, which: u32) {
        let day = self.today();
        let State {
            roads,
            buildings,
            services,
            policies,
            economy,
            fields,
            story,
            ..
        } = &mut self.state;
        match which {
            0 => {
                let heat = services.sums[Service::Heat as usize];
                let warm = heat.got / heat.need.max(1.0);
                let air = Air {
                    wind: self.place.wind * (story.rule(Rule::Wind) * (0.6 + 0.6 * day.blows())),
                    smoke: story.rule(Rule::Smoke),
                    winter: day.winter() * (1.0 - 0.8 * warm),
                };
                fields.air(buildings, roads, policies, &air);
            }
            1 => fields.noise(buildings, roads, policies),
            2 => {
                let police = &services.reach[Service::Police as usize];
                fields.crime(buildings, police, economy.idle, policies);
            }
            _ => fields.value(buildings, &self.land, policies),
        }
    }
    fn trouble(&mut self) {
        let water = self.state.story.rule(Rule::Water);
        let State {
            tick,
            rng,
            roads,
            buildings,
            economy,
            story,
            services,
            policies,
            trouble,
            news,
            ..
        } = &mut self.state;
        let warned = buildings
            .each()
            .any(|(_, b)| b.item == thing::WEATHER + 1 && b.works());
        let out = trouble.day(Town {
            buildings,
            services,
            policies,
            roads,
            land: &self.land,
            news,
            rng,
            money: &mut economy.money,
            tick: *tick,
            people: economy.people,
            free: story.number == 0,
            water,
            warned,
        });
        out.changed.into_iter().for_each(|p| self.touch(p));
        out.gone.into_iter().for_each(|id| self.clear(id));
    }
    /// Counts everybody.
    pub fn tally(&mut self) {
        let State {
            buildings,
            economy,
            services,
            fields,
            policies,
            story,
            ..
        } = &mut self.state;
        // Where a scenario calls for settlers they come in crowds.
        let call = 1.0
            + 6.0
                * story
                    .rule(Rule::Houses)
                    .max(story.rule(Rule::Flats))
                    .clamp(0.0, 1.0);
        economy.day(buildings, services, fields, policies, call);
    }
    fn month(&mut self) {
        let State {
            tick,
            roads,
            buildings,
            economy,
            transit,
            services,
            policies,
            news,
            ..
        } = &mut self.state;
        news.month(*tick, economy);
        let loans = economy.loans.len();
        economy.month(buildings, roads, policies, services);
        if economy.loans.len() < loans {
            news.say(Code::LoanPaid, *tick, None, 0.0, 0);
        }
        let [fares, upkeep] = transit.month();
        economy.income += fares;
        economy.expenses += upkeep;
        economy.money += fares - upkeep;
        if economy.rescue() {
            let debt = economy.loans.last().map_or(0.0, |l| l.left);
            news.say(Code::Ministry, *tick, None, debt, 0);
        }
    }
    /// A twentieth of all buildings each step: they rise, fill and empty.
    fn visit(&mut self, tick: u32) {
        const SLICE: usize = 20;
        let snow = self.state.story.rule(Rule::Snow);
        let State {
            rng,
            roads,
            buildings,
            economy,
            services,
            fields,
            policies,
            trouble,
            ..
        } = &mut self.state;
        let (mut came, mut born, mut died) = (0, 0, 0);
        let count = buildings.list.len();
        for id in (tick as usize % SLICE..count).step_by(SLICE) {
            let Some(b) = &mut buildings.list[id] else {
                continue;
            };
            if b.built < 1.0 {
                b.built = (b.built + 0.02).min(1.0);
                if b.built >= 1.0 {
                    self.versions[chunk_of(b.at.x, b.at.z)] += 1;
                    let runs = b.thing().and_then(|i| i.service);
                    if runs.is_some_and(|s| (s as usize) < NETWORKS) {
                        services.version = u32::MAX;
                    }
                }
                continue;
            }
            if b.fire > 0 {
                continue;
            }
            let view = View {
                economy: &*economy,
                services: &*services,
                fields: &*fields,
                policies: &*policies,
                trouble: &*trouble,
                snow,
            };
            let seen = growth::visit(b, &view, roads, rng);
            came += u32::from(seen.came);
            born += u32::from(seen.born);
            died += u32::from(seen.died);
            economy.left[seen.why as usize] += u32::from(seen.left);
            self.versions[chunk_of(b.at.x, b.at.z)] += u32::from(seen.looks);
        }
        economy.came += came;
        economy.today += came;
        economy.born += born;
        economy.died += died;
    }
    /// Every tick one road is looked at, and a house may begin there.
    fn sprout(&mut self) {
        let State {
            rng,
            roads,
            economy,
            services,
            ..
        } = &mut self.state;
        let id = rng.below(roads.segments.len().max(1));
        let Some(Some(s)) = roads.segments.get(id) else {
            return;
        };
        // Where lamps and taps stay dry nobody builds, but for the very first.
        let served = services
            .at(Service::Power, id as u32)
            .min(services.at(Service::Water, id as u32));
        if !s.connected || served < 0.5 && economy.people > 150 {
            return;
        }
        if let Some(b) =
            growth::sprout(id as u32, &self.strips[id], &self.zones, &economy.wish, rng)
        {
            self.raise(b);
        }
    }

    /// Gives a town that is there from the start what it cannot live without and its scenario has not placed.
    fn furnish(&mut self) {
        self.tally();
        let people = self.state.economy.people;
        if people == 0 {
            return;
        }
        let money = core::mem::replace(&mut self.state.economy.money, f32::MAX);
        let locks = core::mem::take(&mut self.state.story.locks);
        let purse = core::mem::take(&mut self.state.story.rules[Rule::Purse as usize]);
        let snow = self.state.story.rule(Rule::Snow) > 0.0;
        // Service, thing.
        for (service, item) in [
            (Service::Power, 4),
            (Service::Water, 8),
            (Service::Heat, 37),
            (Service::Sewage, 9),
            (Service::Waste, 11),
            (Service::School, 3),
            (Service::Fire, 15),
            (Service::Health, 13),
            (Service::Leisure, 24),
        ] {
            let heat = service == Service::Heat;
            if heat && !snow || crate::services::expected(service, people) < 0.5 {
                continue;
            }
            let mut tries = 0;
            while tries < 400 {
                self.count(service, false);
                let sum = self.state.services.sums[service as usize];
                let enough = if (service as usize) < NETWORKS {
                    1.15
                } else {
                    0.8
                };
                if sum.made >= enough * sum.need {
                    break;
                }
                while tries < 400 {
                    tries += 1;
                    let id = self.state.rng.below(self.state.roads.segments.len());
                    let Some(Some(s)) = self.state.roads.segments.get(id) else {
                        continue;
                    };
                    let side = if tries % 2 == 0 { 24.0 } else { -24.0 };
                    let at = s.curve[1] + (s.curve[2] - s.curve[0]).unit().right() * side;
                    // Where nothing is free, a few houses have never been built.
                    if tries > 200 {
                        let far = v2(45.0, 45.0);
                        let hit: Vec<u32> = self
                            .state
                            .buildings
                            .near(at - far, at + far)
                            .filter(|(_, b)| b.item == 0 && b.covers(at, 34.0))
                            .map(|(id, _)| id)
                            .collect();
                        hit.into_iter().for_each(|id| self.clear(id));
                    }
                    if self.act(&Command::Place { item, at }).is_ok() {
                        break;
                    }
                }
                self.finish();
            }
        }
        self.state.economy.money = money;
        self.state.story.locks = locks;
        self.state.story.rules[Rule::Purse as usize] = purse;
    }
    fn finish(&mut self) {
        let all = self.state.buildings.list.iter_mut().flatten();
        all.for_each(|b| b.built = 1.0);
    }
    /// Lets a town that is there from the start come to rest: smoke lies where it lies, everybody has a mood.
    pub fn settle(&mut self) {
        self.state.fields.look(&self.land);
        if self.state.buildings.each().next().is_none() {
            return;
        }
        self.wire();
        self.state.fields.rush = true;
        for _ in 0..3 {
            for part in 6..17 {
                self.work(part);
            }
            (0..4).for_each(|k| self.field(k));
            self.tally();
            let view = View {
                economy: &self.state.economy,
                services: &self.state.services,
                fields: &self.state.fields,
                policies: &self.state.policies,
                trouble: &self.state.trouble,
                snow: self.state.story.rule(Rule::Snow),
            };
            for b in self.state.buildings.list.iter_mut().flatten() {
                b.mood = needs::mind(&view, b).mood() as u8;
                let filled: f32 = crate::economy::mix(b.zone(), b.level)
                    .iter()
                    .zip(&self.state.economy.fill)
                    .map(|(m, f)| m * f)
                    .sum();
                b.workers = (f32::from(b.jobs) * filled.min(1.0)) as u16;
            }
            self.tally();
        }
        self.state.fields.rush = false;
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
        city.state.fields.look(&city.land);
        Some(city)
    }
    /// The same number for the same city.
    pub fn hash(&self) -> u32 {
        self.save().iter().fold(0x811c_9dc5, |h, &b| {
            (h ^ u32::from(b)).wrapping_mul(0x0100_0193)
        })
    }
}
