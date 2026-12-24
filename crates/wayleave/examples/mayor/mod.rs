//! Mayors who play by commands, for tests and examples. They see what a player sees and pay what a player pays.
use wayleave::lots::Zone;
use wayleave::maths::{Rng, V2, v2};
use wayleave::scenario::{self, Rule};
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
            Skill::Clever => 6,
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
                self.answer();
                self.work();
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
                "day {:4}  event {:2}  {:6} people {:6} jobs {:8.0} coins",
                said.day, said.event, e.people, e.jobs, e.money
            );
        }
        self.told = story.said.len();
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
            "{:?}: ended {} on day {}, {} people, {} jobs, {:.0} coins, {:.0} in, {:.0} out; {}",
            self.skill,
            story.ended,
            self.day(),
            e.people,
            e.jobs,
            e.money,
            e.income,
            e.expenses,
            goals.join("; ")
        )
    }

    /// The clever one takes what the scenario means well with, the careless one what is free.
    fn answer(&mut self) {
        let story = &self.city.state.story;
        let Some((question, _)) = scenario::question(story) else {
            return;
        };
        let best = match (story.number, question) {
            (2, 0) | (6, 2) | (9, 1) | (10, 2) => 0,
            (3, 1) | (5, 0) | (6, 1) | (8, 2) => 1,
            (4, 0) => 1,
            (10, _) => 2,
            _ => 0,
        };
        let money = self.city.state.economy.money;
        let last = story.scenario().questions[question as usize].answers.len() as u8 - 1;
        let price = scenario::price(story, question, best).unwrap_or(0.0);
        let choice = if self.skill >= Skill::Average && (price == 0.0 || price < 0.8 * money) {
            best
        } else {
            last
        };
        self.act(&Command::Answer {
            question,
            answer: choice,
        });
    }

    pub fn work(&mut self) {
        self.tax();
        let e = &self.city.state.economy;
        let (money, wish, surplus) = (e.money, e.wish, e.income - e.expenses);
        // A village has to grow before it can save.
        let reserve = match self.skill {
            Skill::Clever => (1000.0 + e.people as f32).min(6000.0),
            Skill::Average => 3000.0,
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
            if wish > 0.15 && self.free(zone) < spare || rich {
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
            let to = b + way * 100.0;
            let crowded = roads.near(to - v2(8.0, 8.0), to + v2(8.0, 8.0)).count() > 0;
            let kind = u8::from(s.kind > 0 && way.dot(ahead) > 0.9 && self.skill > Skill::Careless);
            let command = Command::Road {
                kind,
                curve: [b, b.lerp(to, 0.5), to],
            };
            if !crowded && self.act(&command) {
                return Some(b.lerp(to, 0.5));
            }
        }
        None
    }
    /// The thing of the catalogue that is missed most, if there is money for it.
    fn serve(&mut self, money: f32) {
        use wayleave::buildings::{ALL_SERVICES, NETWORKS, Service};
        let s = &self.city.state;
        let people = s.economy.people;
        let lead = match self.skill {
            Skill::Clever => 1.25,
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
            if have >= 1.0 || expected < 0.35 || careless {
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
        for _ in 0..3 {
            if let Some(at) = self.street(Zone::None)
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
