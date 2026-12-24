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
            rng: Rng::new(7),
            told: 0,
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
            let every = match self.skill {
                Skill::Idle | Skill::Careless => 20,
                Skill::Average => 12,
                Skill::Clever => 6,
            };
            for _ in 0..every * DAY {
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

    fn work(&mut self) {
        let e = &self.city.state.economy;
        let (money, wish) = (e.money, e.wish);
        let reserve = match self.skill {
            Skill::Clever => 12_000.0,
            Skill::Average => 6000.0,
            _ => 0.0,
        };
        if money < reserve + 3000.0 {
            return;
        }
        self.serve();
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
            if wish > 0.15 && self.free(zone) < 60 {
                for _ in 0..3 {
                    if let Some(at) = self.street() {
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
    /// Plots of a zone that nobody has built on.
    fn free(&self, zone: Zone) -> usize {
        let plots = self.city.strips.iter().flat_map(|s| &s.plots);
        plots
            .filter(|p| p.fit && !p.taken && self.city.zones.get(p.at) == zone)
            .count()
    }
    /// A new street that goes on from an old one, or turns off it. Its middle.
    fn street(&mut self) -> Option<V2> {
        for _ in 0..60 {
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
            let way = [ahead, ahead.right(), ahead.right() * -1.0][self.rng.below(3)];
            let to = b + way * 100.0;
            let crowded = roads.near(to - v2(8.0, 8.0), to + v2(8.0, 8.0)).count() > 0;
            let command = Command::Road {
                kind: 0,
                curve: [b, b.lerp(to, 0.5), to],
            };
            if !crowded && self.act(&command) {
                return Some(b.lerp(to, 0.5));
            }
        }
        None
    }
    /// One thing of the catalogue that is due, by people.
    fn serve(&mut self) {
        let people = self.city.state.economy.people as f32;
        let lead = match self.skill {
            Skill::Clever => 1.2,
            Skill::Average => 0.9,
            _ => 0.4,
        };
        let have = |item: u8| {
            let all = self.city.state.buildings.each();
            all.filter(|(_, b)| b.item == item + 1).count() as f32
        };
        // Thing, people it is enough for.
        let due = [(0, 600.0), (1, 900.0), (2, 1500.0), (3, 2500.0)]
            .into_iter()
            .filter(|(item, enough)| have(*item) * enough < people * lead + 60.0)
            .map(|(item, _)| item)
            .next();
        if let Some(item) = due {
            self.put(item);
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
