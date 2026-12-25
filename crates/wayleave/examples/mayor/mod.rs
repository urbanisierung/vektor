//! Mayors who play by commands, for tests and examples. They see what a player sees and pay what a player pays.
use wayleave::buildings::{CATALOG, Service};
use wayleave::command::How;
use wayleave::lots::Zone;
use wayleave::maths::{Rng, V2, v2};
use wayleave::scenario::{self, Rule};
use wayleave::scenarios::build;
use wayleave::scenarios::parts::thing;
use wayleave::{City, Command, DAY};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Skill {
    /// Does nothing at all.
    Idle,
    /// Builds what is asked for loudest, looks at nothing else.
    Careless,
    /// Keeps up with the needs, late.
    Average,
    /// Sees things coming.
    Clever,
}
pub struct Mayor {
    pub city: City,
    pub skill: Skill,
    pub talk: bool,
    /// Percent, whatever happens.
    pub fixed: Option<f32>,
    rng: Rng,
    told: usize,
    /// What the scenario asks for and is done, a bit each.
    done: u32,
    /// Where the dike runs: no street may cut it.
    dike: Vec<V2>,
}

impl Mayor {
    pub fn new(number: u8, skill: Skill) -> Self {
        let mut city = City::begin(number, 1);
        city.state.speed = 1;
        Self {
            city,
            skill,
            talk: false,
            fixed: None,
            rng: Rng::new(7),
            told: 0,
            done: 0,
            dike: Vec::new(),
        }
    }
    /// Free play on a map, with money that counts.
    #[allow(dead_code)]
    pub fn found(map: u32, skill: Skill) -> Self {
        let mut mayor = Self::new(1, skill);
        mayor.city = City::begin(0, map);
        mayor
    }
    /// Days between two looks at the city.
    pub fn every(&self) -> u32 {
        match self.skill {
            Skill::Idle | Skill::Careless => 20,
            Skill::Average => 12,
            Skill::Clever => 8,
        }
    }
    pub fn day(&self) -> u32 {
        self.city.state.story.day(self.city.state.tick)
    }
    fn act(&mut self, command: &Command) -> bool {
        self.city.act(command).is_ok()
    }
    /// To the end of the scenario; returns how it ended, as in `Story::ended`.
    pub fn play(&mut self) -> u8 {
        let days = self.city.state.story.scenario().days;
        while self.city.state.story.ended == 0 && self.day() <= days {
            for _ in 0..self.every() * DAY {
                self.city.step();
            }
            self.tell();
            if self.skill > Skill::Idle {
                let waits = self.answer();
                // Who saves for something large builds nothing else meanwhile.
                if !waits && (self.skill < Skill::Average || !self.theme()) {
                    self.work();
                }
            }
        }
        self.tell();
        self.city.state.story.ended
    }
    fn tell(&mut self) {
        let story = &self.city.state.story;
        if !self.talk {
            return;
        }
        let e = &self.city.state.economy;
        for said in &story.said[self.told.min(story.said.len())..] {
            println!(
                "day {:4}  event {:2}  {:6} people {:6} jobs {:8.0} coins, {} dark {} wet, power {:.0} of {:.0}, air {:.0}, idle {:.0}, surplus {:.0}, schooled {:.1}",
                said.day,
                said.event,
                e.people,
                e.jobs,
                e.money,
                e.dark,
                scenario::Measure::Wet.of(&self.city),
                self.city.state.services.sums[0].made,
                self.city.state.services.sums[0].need,
                e.air,
                100.0 * e.idle,
                e.income - e.expenses,
                e.schooled
            );
        }
        self.told = story.said.len();
    }
    /// What people think, on average, and what stands there.
    #[allow(dead_code)]
    pub fn moods(&self) -> String {
        let (mut sums, mut people) = (std::collections::BTreeMap::<u8, f32>::new(), 0.0);
        let view = self.city.view();
        for (_, b) in self.city.state.buildings.each() {
            people += f32::from(b.people);
            let mind = wayleave::needs::mind(&view, b);
            for (reason, v) in &mind.list[..mind.count] {
                *sums.entry(*reason as u8).or_default() += v * f32::from(b.people);
            }
        }
        let things = CATALOG
            .iter()
            .enumerate()
            .map(|(i, c)| (self.count(i as u8), c.name));
        let things: Vec<_> = things.filter(|t| t.0 > 0).collect();
        let roads = self.city.state.roads.each().map(|r| r.1);
        for s in roads.filter(|s| !s.ground()) {
            println!("bridge, {:.0} % full: {:?}", 100.0 * s.load, s.curve);
        }
        let sums: Vec<_> = sums
            .into_iter()
            .map(|(r, v)| format!("{r}: {:.1}", v / people))
            .collect();
        format!("{things:?}\n{}", sums.join(", "))
    }
    pub fn report(&self) -> String {
        let story = &self.city.state.story;
        let goals = story.scenario().goals.iter().zip(&story.goals);
        let goals: Vec<String> = goals
            .map(|(g, s)| {
                format!(
                    "{:?} {:.0} {:?} -> {}",
                    g.measure,
                    g.measure.of(&self.city),
                    g.want,
                    s.medal
                )
            })
            .collect();
        let e = &self.city.state.economy;
        format!(
            "{:?}: ended {} on day {}, {} people, {} jobs, {:.0} coins, {:.0} in, {:.0} out, happy {:.0}, idle {:.0}, air {:.0}, commute {:.0}, clean {:.0}, schooled {:.0}; {}",
            self.skill,
            story.ended,
            self.day(),
            e.people,
            e.jobs,
            e.money,
            e.income,
            e.expenses,
            e.happy,
            100.0 * e.idle,
            e.air,
            e.commute,
            e.clean,
            e.schooled,
            goals.join("; ")
        )
    }

    /// The clever one takes what the scenario means well with, the careless one what is free. True: saves for the answer.
    fn answer(&mut self) -> bool {
        let story = &self.city.state.story;
        let Some((question, _)) = scenario::question(story) else {
            return false;
        };
        let best = match (story.number, question) {
            (2, 0) | (6, 2) | (9, 1) | (10, 2) => 0,
            (3, 1) | (5, 0) | (6, 1) | (8, 2) => 1,
            (4, 0) => 1,
            (7, 0) if self.skill < Skill::Clever => 1,
            (10, _) => 2,
            _ => 0,
        };
        let money = self.city.state.economy.money;
        let last = story.scenario().questions[question as usize].answers.len() as u8 - 1;
        let price = scenario::price(story, question, best).unwrap_or(0.0);
        let left = story.scenario().questions[question as usize].days
            - (self.day() - story.asked[0].1)
                .min(story.scenario().questions[question as usize].days);
        if self.skill >= Skill::Average && price > 0.8 * money && left > 2 * self.every() {
            return true;
        }
        let choice = if self.skill >= Skill::Average && (price == 0.0 || price < 0.8 * money) {
            best
        } else {
            last
        };
        self.act(&Command::Answer {
            question,
            answer: choice,
        });
        false
    }

    fn once(&mut self, bit: u32) -> bool {
        let new = self.done >> bit & 1 == 0;
        self.done |= 1 << bit;
        new
    }
    fn count(&self, item: u8) -> usize {
        let all = self.city.state.buildings.each();
        all.filter(|(_, b)| b.item == item + 1).count()
    }
    /// Until there are so many of a thing, one at a time: true while money is missing.
    fn save(&mut self, item: u8, many: usize) -> bool {
        if self.count(item) >= many {
            return false;
        }
        let short = self.city.state.economy.money < CATALOG[item as usize].cost + 1500.0;
        !short && {
            self.put(item);
            false
        } || short
    }
    /// A road by the way of least trouble, joined to the streets at both ends.
    fn join(&mut self, kind: u8, from: V2, to: V2) {
        // It begins at a corner that is there.
        let roads = self.city.state.roads.each().map(|r| r.1);
        let corners = roads
            .filter(|s| s.connected && s.ground())
            .flat_map(|s| [s.curve[0], s.curve[2]]);
        let from = corners
            .min_by(|a, b| (*a - from).length().total_cmp(&(*b - from).length()))
            .unwrap_or(from);
        let way = build::path(&self.city, from, to);
        let mut here = from;
        let mut at = 0;
        while at + 1 < way.len() {
            let next = (at + 1..way.len().min(at + 12)).rev().find(|&n| {
                let curve = [here, here.lerp(way[n], 0.5), way[n]];
                self.act(&Command::Road { kind, curve })
            });
            if let Some(next) = next {
                at = next;
                here = way[next];
                continue;
            }
            // Houses are in the way: to the nearest corner that is ahead, and the streets there do the rest.
            let far = v2(200.0, 200.0);
            let roads = &self.city.state.roads;
            let mut ends: Vec<V2> = roads
                .near(here - far, here + far)
                .filter(|(_, s)| s.connected)
                .flat_map(|(_, s)| [s.curve[0], s.curve[2]])
                .filter(|p| (*p - here).length() > 20.0 && (*p - here).dot(to - here) > 0.0)
                .collect();
            ends.sort_by(|a, b| (*a - here).length().total_cmp(&(*b - here).length()));
            for end in ends {
                let curve = [here, here.lerp(end, 0.5), end];
                if self.act(&Command::Road { kind, curve }) {
                    break;
                }
            }
            return;
        }
    }
    /// What this scenario is about: the clever one at once, the average one when it hurts. True: nothing else for now.
    fn theme(&mut self) -> bool {
        let clever = self.skill == Skill::Clever;
        let day = self.day();
        let people = self.city.state.economy.people as f32;
        let money = self.city.state.economy.money;
        let number = self.city.state.story.number;
        match number {
            1 => {
                clever && people > 200.0 && self.save(thing::SMALL_PARK, 2)
                    || people > 350.0 && self.save(thing::PRIMARY, 1)
                    || people > if clever { 700.0 } else { 1000.0 } && self.save(thing::LANDFILL, 1)
            }
            2 if day > if clever { 20 } else { 300 } && money > 60_000.0 => {
                if self.once(0) {
                    self.join(1, v2(-150.0, -100.0), v2(500.0, -90.0));
                }
                if clever && day > 200 && self.once(1) {
                    self.join(1, v2(-50.0, -270.0), v2(590.0, -270.0));
                }
                false
            }
            3 => {
                if clever && day > 60 && self.once(0) {
                    self.act(&Command::Policy {
                        number: 9,
                        on: true,
                    });
                }
                clever && day > 60 && self.save(thing::HIGH_SCHOOL, 2)
            }
            4 if day > if clever { 30 } else { 1100 } && money > 15_000.0 => {
                if self.once(0) {
                    self.dike();
                }
                false
            }
            5 => {
                // What the wind gives on a usual day is about two thirds of what the plate says.
                let (from, share, cells) = if clever {
                    (120, 1.75, 2)
                } else {
                    (240, 1.35, 2)
                };
                let need = self.city.state.services.sums[Service::Power as usize].need;
                let wind = 0.65 * CATALOG[thing::TURBINE as usize].gives;
                let sun =
                    0.5 * CATALOG[thing::SOLAR as usize].gives * self.count(thing::SOLAR) as f32;
                day > from
                    && (self.save(thing::BATTERY, cells / 2)
                        || clever && self.save(thing::SOLAR, 1)
                        || self.save(thing::TURBINE, ((need * share - sun) / wind) as usize)
                        || self.save(thing::BATTERY, cells))
            }
            6 => day > if clever { 300 } else { 850 } && self.save(thing::STADIUM, 1),
            7 if clever && self.city.state.story.answers[0] == 0 && day < 250 => true,
            7 if day > if clever { 40 } else { 800 } => {
                self.act(&Command::Policy {
                    number: 1,
                    on: true,
                });
                if clever {
                    self.act(&Command::Policy {
                        number: 4,
                        on: true,
                    });
                }
                false
            }
            // Agnes counts what is in the shoebox: it takes 14,000 to talk about a loan.
            8 => {
                day > if clever { 200 } else { 800 }
                    && self.city.state.story.tally[0] < 6.0
                    && money < 14_500.0
            }
            9 => {
                if clever && self.once(0) {
                    self.act(&Command::Policy {
                        number: 5,
                        on: true,
                    });
                }
                let share = if clever { 2.2 } else { 1.0 };
                let one = CATALOG[thing::HEATING as usize].gives;
                self.save(thing::HEATING, (people * 1.1 * share / one).ceil() as usize)
            }
            10 if people > 2500.0 => {
                self.save(thing::TOWN_HALL, 1)
                    || people > if clever { 5000.0 } else { 15_000.0 } && self.save(thing::COURT, 1)
            }
            _ => false,
        }
    }
    /// Earth around Lower Town, from the high ground in the west to the hill.
    fn dike(&mut self) {
        let line = [
            (-900.0, -640.0),
            (-960.0, -520.0),
            (-960.0, -420.0),
            (-900.0, -290.0),
            (-840.0, -180.0),
            (-790.0, -95.0),
            (-645.0, 5.0),
            (-560.0, 105.0),
            (-485.0, 205.0),
            (-420.0, 275.0),
            (-300.0, 290.0),
            (-50.0, 270.0),
            (80.0, 150.0),
            (120.0, -50.0),
            (60.0, -250.0),
            (20.0, -400.0),
            (40.0, -520.0),
        ]
        .map(|(x, z)| v2(x, z));
        let mut stroke = Vec::new();
        for w in line.windows(2) {
            let steps = ((w[1] - w[0]).length() / 12.0) as u32;
            stroke.extend((0..steps).map(|i| w[0].lerp(w[1], i as f32 / steps as f32)));
        }
        self.dike = stroke.clone();
        let built = self.act(&Command::Shape {
            how: How::Level,
            radius: 8.0,
            metres: 0.0,
            stroke,
        });
        if self.talk {
            println!("day {}: dike {built}", self.day());
        }
    }
    /// Whether to build homes and works there at all.
    fn dry(&self, at: V2) -> bool {
        let least = match self.skill {
            Skill::Clever => 3.4,
            Skill::Average if self.done == 0 => 3.0,
            Skill::Average => 2.6,
            _ => return true,
        };
        if self.dike.iter().any(|p| (*p - at).length() < 80.0) {
            return false;
        }
        self.city.state.story.number != 4 || self.city.land.height(at.x, at.z) > least
    }

    pub fn work(&mut self) {
        self.tax();
        let e = &self.city.state.economy;
        let (money, wish, surplus) = (e.money, e.wish, e.income - e.expenses);
        // A village has to grow before it can save.
        let reserve = match self.skill {
            Skill::Clever if e.people < 1500 => 1000.0 + e.people as f32,
            Skill::Clever => (500.0 + 0.4 * e.people as f32).min(3000.0),
            Skill::Average => (1000.0 + e.people as f32).min(3000.0),
            _ => 0.0,
        };
        self.serve(money - reserve);
        if money < reserve + 2000.0
            || self.skill > Skill::Careless && surplus < -400.0 && money < 25_000.0
        {
            return;
        }
        let zones = [
            Zone::Houses,
            Zone::Flats,
            Zone::Shops,
            Zone::Offices,
            Zone::Industry,
        ];
        let mut order = zones.map(|z| (wish[z as usize], z));
        order.sort_by(|a, b| b.0.total_cmp(&a.0));
        for (wish, zone) in order.into_iter().take(2) {
            let spare = 40 + self.city.state.economy.people as usize / 100;
            // Corners where nothing fits count as free, too: whoever has the money goes on.
            let rich = wish > 0.45 && money > reserve + 4000.0;
            let free = self.free(zone);
            // Who thinks does not pay for streets that stay empty for months.
            let rich = rich && (self.skill < Skill::Average || free < 3 * spare);
            if wish > 0.15 && free < spare || rich {
                for _ in 0..3 {
                    if let Some(at) = self.street(zone) {
                        self.act(&Command::Zone {
                            zone,
                            radius: 62.0,
                            places: vec![at],
                        });
                    }
                }
            }
        }
    }
    /// Raises taxes when money runs out, and lowers them when there is plenty.
    fn tax(&mut self) {
        let e = &self.city.state.economy;
        if self.skill < Skill::Average && self.fixed.is_none()
            || self
                .city
                .state
                .story
                .has(&Command::Tax {
                    zone: Zone::Flats,
                    percent: 9.0,
                })
                .is_err()
        {
            return;
        }
        let surplus = e.income - e.expenses;
        let percent = if let Some(fixed) = self.fixed {
            fixed
        } else if surplus < 0.0 && e.people > 300 {
            11.0
        } else if surplus > 0.35 * e.income && e.money > 60_000.0 {
            8.0
        } else if self.skill == Skill::Clever && surplus > 0.2 * e.income && e.money > 15_000.0 {
            // Low taxes bring people, and people bring taxes.
            7.0
        } else {
            9.0
        };
        if e.tax[1] != percent {
            for zone in 1..6 {
                self.act(&Command::Tax {
                    zone: Zone::from(zone),
                    percent,
                });
            }
        }
    }
    /// Plots of a zone that nobody has built on.
    fn free(&self, zone: Zone) -> usize {
        let plots = self.city.strips.iter().flat_map(|s| &s.plots);
        plots
            .filter(|p| p.fit && !p.taken && self.city.zones.get(p.at) == zone)
            .count()
    }
    /// A new street that goes on from an old one, or turns off it. Its middle.
    fn street(&mut self, zone: Zone) -> Option<V2> {
        self.long_street(zone, 100.0)
    }
    fn long_street(&mut self, zone: Zone, long: f32) -> Option<V2> {
        for _tries in 0..60 {
            let roads = &self.city.state.roads;
            let id = self.rng.below(roads.segments.len());
            let Some(Some(s)) = roads.segments.get(id) else {
                continue;
            };
            if !s.connected || s.length < 40.0 && s.kind < 2 {
                continue;
            }
            let (a, b) = (s.curve[0], s.curve[2]);
            let ahead = (b - a).unit();
            // Works stay apart from homes, for whoever thinks of it.
            if self.skill > Skill::Careless && _tries < 40 {
                let far = V2 { x: 160.0, z: 160.0 };
                let other = |b: &wayleave::buildings::Building| match zone {
                    Zone::Industry => b.homes > 0,
                    Zone::Houses | Zone::Flats => b.zone() == Zone::Industry,
                    _ => false,
                };
                if self
                    .city
                    .state
                    .buildings
                    .near(b - far, b + far)
                    .any(|(_, b)| other(b))
                {
                    continue;
                }
            }
            let way = [ahead, ahead.right(), ahead.right() * -1.0][self.rng.below(3)];
            let to = b + way * long;
            let crowded = roads.near(to - v2(8.0, 8.0), to + v2(8.0, 8.0)).count() > 0;
            let kind = u8::from(s.kind > 0 && way.dot(ahead) > 0.9 && self.skill > Skill::Careless);
            let command = Command::Road {
                kind,
                curve: [b, b.lerp(to, 0.5), to],
            };
            if !crowded && self.dry(to) && self.act(&command) {
                return Some(b.lerp(to, 0.5));
            }
        }
        None
    }
    /// The thing of the catalogue that is missed most, if there is money for it.
    fn serve(&mut self, money: f32) {
        use wayleave::buildings::{ALL_SERVICES, NETWORKS};
        let s = &self.city.state;
        let people = s.economy.people;
        let lead = match self.skill {
            Skill::Clever => 1.1,
            Skill::Average => 1.05,
            _ => 0.75,
        };
        let day = self.city.today();
        let mut worst: Option<(f32, u8)> = None;
        for service in ALL_SERVICES {
            let k = service as usize;
            let sum = s.services.sums[k];
            let expected = wayleave::services::expected(service, people);
            let (small, large, from) = match service {
                Service::Power => (0, 4, 2500),
                Service::Water => (1, 8, 2500),
                Service::Sewage => (9, 9, 0),
                Service::Waste => (11, 10, 3000),
                Service::Heat if day.snow > 0.0 => (37, 37, 0),
                Service::Fire => (15, 16, 9000),
                Service::Police => (17, 18, 9000),
                Service::Health => (13, 14, 12_000),
                Service::School => (3, 3, 0),
                Service::High => (19, 19, 0),
                Service::University => (20, 20, 0),
                Service::Leisure => (2, 24, 2500),
                Service::Culture => (21, 30, 9000),
                _ => continue,
            };
            // The first hundred need lamps and taps, too.
            let need = if service == Service::Power || service == Service::Water {
                (sum.need + 40.0) * lead
            } else {
                sum.need * lead
            };
            let have = if k < NETWORKS {
                sum.made / need.max(1.0)
            } else {
                sum.got / (0.8 * need).max(1.0)
            };
            let careless =
                self.skill < Skill::Average && k >= NETWORKS && k != Service::School as usize;
            // Enough of them stand there, if not where everybody would like one.
            let plenty = k >= NETWORKS && sum.made > 2.0 * need;
            if have >= 1.0 || plenty || expected < 0.35 || careless {
                continue;
            }
            let lack = (1.0 - have) * expected * if k < 2 { 5.0 } else { 1.0 };
            let item = if people >= from { large } else { small };
            let cost = wayleave::buildings::CATALOG[item as usize].cost;
            let item = if cost > money && k < 2 { small } else { item };
            if worst.is_none_or(|w| lack > w.0) {
                worst = Some((lack, item));
            }
        }
        if let Some((_, item)) = worst {
            let what = &wayleave::buildings::CATALOG[item as usize];
            let e = &s.economy;
            let bears =
                e.income - e.expenses > what.upkeep || item < 2 || money > 40.0 * what.upkeep;
            if what.cost <= money && bears {
                self.put(item);
            }
        }
    }
    pub fn put(&mut self, item: u8) -> bool {
        for _ in 0..80 {
            let roads = &self.city.state.roads;
            let id = self.rng.below(roads.segments.len());
            let Some(Some(s)) = roads.segments.get(id) else {
                continue;
            };
            let at = s.curve[1] + (s.curve[2] - s.curve[0]).unit().right() * 24.0;
            if s.connected && self.act(&Command::Place { item, at }) {
                return true;
            }
        }
        // No room left in town: a street of its own.
        let long = (f32::from(CATALOG[item as usize].wide) * 8.0 + 50.0).max(100.0);
        for _ in 0..3 {
            if let Some(at) = self.long_street(Zone::None, long)
                && self.act(&Command::Place { item, at })
            {
                return true;
            }
        }
        false
    }
}
/// The rules that are not as usual, for whoever wonders.
#[allow(dead_code)]
pub fn odd(city: &City) -> Vec<(usize, f32)> {
    let _ = Rule::Taxes;
    let plain = scenario::Story::new(0, 0).rules;
    let now = city.state.story.rules;
    (0..plain.len())
        .filter(|&i| now[i] != plain[i])
        .map(|i| (i, now[i]))
        .collect()
}
