//! Scenarios: a scenario is data (`scenarios/`), and this runs it. What has happened so far is a `Story`, saved with the city.
//! It never looks at the screen and holds no texts: the page has them by number in `apps/wayleave/src/story`.
use crate::command::{Command, Fault};
use crate::lots::Zone;
use crate::maths::{V2, v2};
use crate::scenarios::SCENARIOS;
use crate::{City, DAY, MONTH};
use serde::{Deserialize, Serialize};

/// A number of the city that goals and events look at. `words` gives its number and what it is about; the page has a name for each.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Measure {
    /// Since the scenario began.
    Days,
    People,
    Jobs,
    Money,
    /// Last month's income less its expenses.
    Surplus,
    /// Percent of those who could work that have none.
    Idle,
    /// People who live within a place.
    PeopleIn(u8),
    /// Buildings within a place, grown or placed.
    StandIn(u8),
    /// How many of a thing in the catalogue.
    Things(u8),
    /// Grown buildings of a zone.
    Grown(Zone),
    /// Plots painted with a zone, built on or not.
    Zoned(Zone),
    /// Metres of road, all kinds but the highway.
    Road,
    /// A counter of the scenario.
    Tally(u8),
    /// The average tax.
    Tax,
    /// Percent.
    Happy,
    /// Percent: 100 is as clean as over the sea.
    Air,
    /// Minutes to work, on average.
    Commute,
    /// Percent of the power that comes from wind and sun.
    Clean,
    /// People at home without power, without heat.
    Dark,
    Cold,
    /// Percent of the grown-ups who went to a high school.
    Schooled,
    /// People whose homes stand in water.
    Wet,
    /// Percent of all ways made by bus, tram and train.
    Riders,
    /// Percent of what it can carry, of the fullest road within a place.
    Load(u8),
}
impl Measure {
    pub fn words(self) -> (u8, u8) {
        match self {
            Self::Days => (0, 0),
            Self::People => (1, 0),
            Self::Jobs => (2, 0),
            Self::Money => (3, 0),
            Self::Surplus => (4, 0),
            Self::Idle => (5, 0),
            Self::PeopleIn(p) => (6, p),
            Self::StandIn(p) => (7, p),
            Self::Things(i) => (8, i),
            Self::Grown(z) => (9, z as u8),
            Self::Zoned(z) => (10, z as u8),
            Self::Road => (11, 0),
            Self::Tally(i) => (12, i),
            Self::Tax => (13, 0),
            Self::Happy => (14, 0),
            Self::Air => (15, 0),
            Self::Commute => (16, 0),
            Self::Clean => (17, 0),
            Self::Dark => (18, 0),
            Self::Cold => (19, 0),
            Self::Schooled => (20, 0),
            Self::Wet => (21, 0),
            Self::Riders => (22, 0),
            Self::Load(p) => (23, p),
        }
    }
    pub fn of(self, city: &City) -> f32 {
        let s = &city.state;
        let e = &s.economy;
        let inside = |p: u8| {
            let place = s.story.scenario().places[p as usize];
            let all = s.buildings.each();
            all.filter(move |(_, b)| (b.at - place.at).length() <= place.radius)
        };
        match self {
            Self::Days => s.story.day(s.tick) as f32,
            Self::People => e.people as f32,
            Self::Jobs => e.jobs as f32,
            Self::Money => e.money,
            Self::Surplus => e.income - e.expenses,
            Self::Idle => 100.0 * e.idle,
            Self::PeopleIn(p) => inside(p).map(|(_, b)| f32::from(b.people)).sum(),
            Self::StandIn(p) => inside(p).count() as f32,
            Self::Things(i) => {
                let is = |b: &&crate::buildings::Building| b.item == i + 1 && b.built >= 1.0;
                s.buildings.each().map(|b| b.1).filter(is).count() as f32
            }
            Self::Grown(z) => {
                let of = |b: &crate::buildings::Building| b.item == 0 && b.zone() == z;
                s.buildings.each().filter(|(_, b)| of(b)).count() as f32
            }
            Self::Zoned(z) => {
                let plots = city.strips.iter().flat_map(|s| &s.plots);
                plots.filter(|p| p.fit && city.zones.get(p.at) == z).count() as f32
            }
            Self::Road => s
                .roads
                .each()
                .filter(|(_, s)| crate::roads::KINDS[s.kind as usize].frontage)
                .map(|(_, s)| s.length)
                .sum(),
            Self::Tally(i) => s.story.tally[i as usize],
            Self::Tax => e.tax[1..].iter().sum::<f32>() / 5.0,
            Self::Wet => {
                let level = s.story.rule(Rule::Water);
                if level <= 0.0 {
                    return 0.0;
                }
                let flood = city.land.flood(level);
                let wet = |b: &crate::buildings::Building| flood.depth(&city.land, b.at) > 0.0;
                let all = s.buildings.each().filter(|(_, b)| wet(b));
                all.map(|(_, b)| f32::from(b.people)).sum()
            }
            Self::Commute => s.traffic.habits()[0],
            Self::Riders => s.traffic.habits()[1],
            Self::Load(p) => {
                let place = s.story.scenario().places[p as usize];
                let far = v2(place.radius, place.radius);
                let near = s.roads.near(place.at - far, place.at + far);
                let near = near
                    .filter(|(_, s)| crate::roads::nearest(&s.curve, place.at).1 <= place.radius);
                near.map(|(_, s)| 100.0 * s.load).fold(0.0, f32::max)
            }
            Self::Happy => e.happy,
            Self::Air => e.air,
            Self::Clean => e.clean,
            Self::Dark => e.dark as f32,
            Self::Cold => e.cold as f32,
            Self::Schooled => e.schooled,
        }
    }
}

/// When something happens. `Least` and `Most` include the number itself.
pub enum When {
    /// From this day of the scenario on.
    From(u32),
    Least(Measure, f32),
    Most(Measure, f32),
    /// So many days after an event.
    After(u8, u32),
    /// The question was answered, with this answer.
    Chose(u8, u8),
    /// The goal stands at this medal or better.
    Medal(u8, u8),
    /// All steps of the lesson are done.
    Taught,
    /// The month of the year, 0 to 11.
    Month(u32),
    All(&'static [When]),
    Any(&'static [When]),
    Not(&'static When),
}
impl When {
    pub fn holds(&self, city: &City) -> bool {
        let story = &city.state.story;
        let today = story.day(city.state.tick);
        match self {
            Self::From(day) => today >= *day,
            Self::Least(m, v) => m.of(city) >= *v,
            Self::Most(m, v) => m.of(city) <= *v,
            Self::After(event, days) => {
                let then = story.fired[*event as usize];
                then > 0 && today + 1 >= then + days
            }
            Self::Chose(question, answer) => story.answers[*question as usize] == answer + 1,
            Self::Medal(goal, medal) => story.goals[*goal as usize].medal >= *medal,
            Self::Taught => story.step as usize >= story.scenario().steps.len(),
            Self::Month(m) => city.state.tick / MONTH % 12 == *m,
            Self::All(all) => all.iter().all(|w| w.holds(city)),
            Self::Any(any) => any.iter().any(|w| w.holds(city)),
            Self::Not(w) => !w.holds(city),
        }
    }
    /// What a step still waits for: measure, now, wanted.
    fn progress(&self, city: &City) -> Option<(Measure, f32, f32)> {
        match self {
            Self::Least(m, v) | Self::Most(m, v) => Some((*m, m.of(city), *v)),
            Self::All(all) => {
                let open = all.iter().find(|w| !w.holds(city));
                open.or(all.last()).and_then(|w| w.progress(city))
            }
            _ => None,
        }
    }
}

/// Where this city differs from others. Each is a factor of 1, or an addition of 0.
#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Rule {
    /// Factors.
    Taxes = 0,
    Upkeep = 1,
    Prices = 2,
    /// Additions to the wish for a zone, -1..1.
    Houses = 3,
    Flats = 4,
    Shops = 5,
    Offices = 6,
    Industry = 7,
    /// Coins each month from outside, or to it.
    Monthly = 8,
    /// The most that one command may cost without the council; 0 no limit.
    Purse = 9,
    /// Metres that rivers and sea stand above their level.
    Water = 10,
    /// 0..1: how much snow lies on the roads.
    Snow = 11,
    /// Factor on what power stations give.
    Power = 12,
    /// Percent of all ways that go over from cars to buses, trams and trains, on top.
    Transit = 13,
    /// Factors: on the wind, on smoke, on what heating plants give.
    Wind = 14,
    Smoke = 15,
    Heat = 16,
}
pub const RULES: usize = 17;
const PLAIN: [f32; RULES] = [
    1.0, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 1.0, 1.0, 1.0,
];

/// What the player may not use (yet).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Lock {
    Road(u8),
    Zone(Zone),
    Item(u8),
    Taxes,
    Loans,
    Policies,
}
impl Lock {
    /// Its bit in `Story::locks`: 0 to 7 roads, 8 to 15 zones, 16 to 18 the rest, from 64 the catalogue.
    pub fn bit(self) -> u32 {
        match self {
            Self::Road(kind) => u32::from(kind.min(7)),
            Self::Zone(zone) => 8 + zone as u32,
            Self::Taxes => 16,
            Self::Loans => 17,
            Self::Policies => 18,
            Self::Item(item) => 64 + u32::from(item.min(63)),
        }
    }
}

pub enum Effect {
    Pay(f32),
    /// Sets a rule.
    Set(Rule, f32),
    /// Adds to a rule.
    Shift(Rule, f32),
    Count(u8, f32),
    Forbid(&'static [Lock]),
    Allow(&'static [Lock]),
    Ask(u8),
    /// A share of the buildings of a zone (`None`: of everything) within a place is gone.
    Clear(u8, Zone, f32),
    /// Anything else. Only from the city itself: no clock, no other chance than `state.rng`.
    Do(fn(&mut City)),
}

#[derive(Clone, Copy)]
pub struct Place {
    pub at: V2,
    pub radius: f32,
}
/// No place, no text.
pub const NONE: u8 = 255;

/// Reached when the measure is at least (with `most`: at most) `want[medal - 1]` for `hold` days on end, by the day `by[medal - 1]`, 0
/// for any. What is reached stays reached, unless it is `lasting`: then only the last day counts.
pub struct Goal {
    pub measure: Measure,
    pub most: bool,
    /// Bronze, silver, gold.
    pub want: [f32; 3],
    pub hold: u32,
    pub by: [u32; 3],
    pub lasting: bool,
    /// In `places`, to be shown on the map.
    pub place: u8,
}
pub const GOAL: Goal = Goal {
    measure: Measure::People,
    most: false,
    want: [0.0; 3],
    hold: 0,
    by: [0; 3],
    lasting: false,
    place: NONE,
};
/// One wish of the lesson; those that are fulfilled already are passed over.
pub struct Step {
    pub done: When,
    pub place: u8,
    pub does: &'static [Effect],
}
/// Happens once, or `again` after so many days while its condition holds. The page tells it unless `quiet`.
pub struct Event {
    pub when: When,
    pub again: u32,
    pub quiet: bool,
    pub place: u8,
    pub does: &'static [Effect],
}
pub const EVENT: Event = Event {
    when: When::From(0),
    again: 0,
    quiet: false,
    place: NONE,
    does: &[],
};
pub struct Answer {
    pub cost: f32,
    pub does: &'static [Effect],
}
/// Not answered in time, the last answer is taken.
pub struct Question {
    pub days: u32,
    pub answers: &'static [Answer],
}
pub struct Scenario {
    pub name: &'static str,
    pub map: u32,
    /// Month of the year it begins in, 0 to 11.
    pub month: u32,
    pub money: f32,
    /// How long it goes on; 0 without end. All goals at gold end it at once.
    pub days: u32,
    /// Builds what stands there before the player comes. Costs nothing.
    pub setup: fn(&mut City),
    pub locked: &'static [Lock],
    pub rules: &'static [(Rule, f32)],
    pub places: &'static [Place],
    pub steps: &'static [Step],
    pub goals: &'static [Goal],
    pub events: &'static [Event],
    pub questions: &'static [Question],
    /// Ends it at once, without a medal. The number is that of the ending: 4 and up.
    pub lost: &'static [(When, u8)],
}
pub const FREE: Scenario = Scenario {
    name: "free",
    map: 1,
    month: 3,
    money: 60_000.0,
    days: 0,
    setup: |_| {},
    locked: &[],
    rules: &[],
    places: &[],
    steps: &[],
    goals: &[],
    events: &[],
    questions: &[],
    lost: &[],
};

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Reached {
    pub medal: u8,
    /// Days on end that each medal's number has held.
    pub held: [u32; 3],
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Said {
    pub event: u8,
    pub day: u32,
}
/// How far it has come.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Story {
    /// 0 free play, else its number in `SCENARIOS`.
    pub number: u8,
    pub begun: u32,
    pub step: u8,
    pub goals: Vec<Reached>,
    /// By event: 0 not yet, else 1 + the day it last happened.
    pub fired: Vec<u32>,
    /// By question: 0 not yet, else 1 + the answer.
    pub answers: Vec<u8>,
    /// Questions waiting, the first is asked, with the day each came.
    pub asked: Vec<(u8, u32)>,
    pub said: Vec<Said>,
    pub rules: [f32; RULES],
    pub locks: u128,
    pub tally: [f32; 8],
    /// 0 it goes on; 1 without a medal, 2 to 4 with bronze to gold; 5 and up the endings of `lost`, less one.
    pub ended: u8,
    /// The city goes on without what it costs.
    pub rich: bool,
}
impl Default for Story {
    fn default() -> Self {
        Self::new(0, 0)
    }
}
impl Story {
    pub fn new(number: u8, begun: u32) -> Self {
        let what = &SCENARIOS[number as usize];
        let mut rules = PLAIN;
        what.rules
            .iter()
            .for_each(|(rule, v)| rules[*rule as usize] = *v);
        Self {
            number,
            begun,
            step: 0,
            goals: vec![Reached::default(); what.goals.len()],
            fired: vec![0; what.events.len()],
            answers: vec![0; what.questions.len()],
            asked: Vec::new(),
            said: Vec::new(),
            rules,
            locks: what.locked.iter().fold(0, |all, l| all | 1 << l.bit()),
            tally: [0.0; 8],
            ended: 0,
            rich: false,
        }
    }
    pub fn scenario(&self) -> &'static Scenario {
        &SCENARIOS[self.number as usize]
    }
    /// Fits its scenario: a saved one may come from an older game.
    pub fn sound(&self) -> bool {
        SCENARIOS.get(self.number as usize).is_some_and(|s| {
            s.goals.len() == self.goals.len()
                && s.events.len() == self.fired.len()
                && s.questions.len() == self.answers.len()
                && self
                    .asked
                    .iter()
                    .all(|a| (a.0 as usize) < s.questions.len())
        })
    }
    /// Days since it began.
    pub fn day(&self, tick: u32) -> u32 {
        tick.saturating_sub(self.begun) / DAY
    }
    pub fn rule(&self, rule: Rule) -> f32 {
        self.rules[rule as usize]
    }
    /// The medal as it stands: the worst of all goals.
    pub fn medal(&self) -> u8 {
        self.goals.iter().map(|g| g.medal).min().unwrap_or(0)
    }
    /// Whether the player has this at all.
    pub fn has(&self, command: &Command) -> Result<(), Fault> {
        let lock = match command {
            Command::Road { kind, .. }
            | Command::Path { kind, .. }
            | Command::Grid { kind, .. }
            | Command::Upgrade { kind, .. } => Lock::Road(
                crate::roads::KINDS
                    .get(*kind as usize)
                    .map_or(0, |k| k.lock),
            ),
            Command::Zone { zone, .. } if *zone != Zone::None => Lock::Zone(*zone),
            Command::Place { item, .. } => Lock::Item(*item),
            Command::Tax { .. } => Lock::Taxes,
            Command::Loan { .. } => Lock::Loans,
            Command::Policy { .. } => Lock::Policies,
            _ => return Ok(()),
        };
        if self.locks >> lock.bit() & 1 == 1 {
            Err(Fault::Locked)
        } else {
            Ok(())
        }
    }
    /// Whether the council lets it pass at this price. Answers are its own.
    pub fn passes(&self, command: &Command, cost: f32) -> Result<(), Fault> {
        let purse = self.rule(Rule::Purse);
        if purse > 0.0 && cost > purse && !matches!(command, Command::Answer { .. }) {
            Err(Fault::Council)
        } else {
            Ok(())
        }
    }
}

fn run(city: &mut City, effects: &'static [Effect]) {
    for effect in effects {
        let story = &mut city.state.story;
        match effect {
            Effect::Pay(v) => city.state.economy.money += v,
            Effect::Set(rule, v) => story.rules[*rule as usize] = *v,
            Effect::Shift(rule, v) => story.rules[*rule as usize] += v,
            Effect::Count(i, v) => story.tally[*i as usize] += v,
            Effect::Forbid(all) => all.iter().for_each(|l| story.locks |= 1 << l.bit()),
            Effect::Allow(all) => all.iter().for_each(|l| story.locks &= !(1 << l.bit())),
            Effect::Ask(question) => {
                let today = story.day(city.state.tick);
                story.asked.push((*question, today));
            }
            Effect::Clear(place, zone, share) => {
                let place = story.scenario().places[*place as usize];
                let hit: Vec<u32> = city
                    .state
                    .buildings
                    .each()
                    .filter(|(_, b)| (b.at - place.at).length() <= place.radius)
                    .filter(|(_, b)| *zone == Zone::None || b.item == 0 && b.zone() == *zone)
                    .map(|(id, _)| id)
                    .collect();
                for id in hit {
                    if city.state.rng.share() < *share {
                        city.clear(id);
                    }
                }
            }
            Effect::Do(what) => what(city),
        }
    }
}

/// Which question waits for an answer, and until which day.
pub fn question(story: &Story) -> Option<(u8, u32)> {
    let (q, day) = *story.asked.first()?;
    Some((q, day + story.scenario().questions[q as usize].days))
}
/// What an answer costs, if the question is open and has it.
pub fn price(story: &Story, question: u8, answer: u8) -> Option<f32> {
    let (open, _) = *story.asked.first()?;
    let of = &story.scenario().questions[open as usize];
    (open == question).then_some(of.answers.get(answer as usize)?.cost)
}
pub fn answer(city: &mut City, answer: u8) {
    let story = &mut city.state.story;
    if story.asked.is_empty() {
        return;
    }
    let (question, _) = story.asked.remove(0);
    story.answers[question as usize] = answer + 1;
    // The next one has waited; its time begins now.
    let today = story.day(city.state.tick);
    if let Some(next) = story.asked.first_mut() {
        next.1 = today;
    }
    run(city, story_answers(city, question)[answer as usize].does);
}
fn story_answers(city: &City, question: u8) -> &'static [Answer] {
    city.state.story.scenario().questions[question as usize].answers
}

/// Passes over the steps that are done. After every command and every day, so that it goes on while the game pauses.
pub fn teach(city: &mut City) {
    let steps = city.state.story.scenario().steps;
    while let Some(step) = steps.get(city.state.story.step as usize) {
        if !step.done.holds(city) {
            return;
        }
        city.state.story.step += 1;
        run(city, step.does);
    }
}

/// Once a day.
pub fn day(city: &mut City) {
    let what = city.state.story.scenario();
    // The economy has just set the wishes.
    for zone in 1..6 {
        let more = city.state.story.rules[Rule::Houses as usize + zone - 1];
        let wish = &mut city.state.economy.wish[zone];
        *wish = (*wish + more).clamp(-1.0, 1.0);
    }
    if city.state.story.number == 0 {
        return;
    }
    teach(city);
    let today = city.state.story.day(city.state.tick);
    if let Some((q, until)) = question(&city.state.story)
        && today >= until
    {
        let last = story_answers(city, q).len() - 1;
        // Not choosing has its price, too.
        city.state.economy.money -= story_answers(city, q)[last].cost;
        answer(city, last as u8);
    }
    for (i, event) in what.events.iter().enumerate() {
        let then = city.state.story.fired[i];
        let due = then == 0 || event.again > 0 && today + 1 >= then + event.again;
        if !due || !event.when.holds(city) {
            continue;
        }
        let story = &mut city.state.story;
        story.fired[i] = today + 1;
        if !event.quiet {
            if story.said.len() == 64 {
                story.said.remove(0);
            }
            story.said.push(Said {
                event: i as u8,
                day: today,
            });
        }
        run(city, event.does);
    }
    if city.state.story.ended > 0 {
        return;
    }
    for (i, goal) in what.goals.iter().enumerate() {
        let now = goal.measure.of(city);
        let state = &mut city.state.story.goals[i];
        let mut medal = 0;
        for m in 0..3 {
            let good = if goal.most {
                now <= goal.want[m]
            } else {
                now >= goal.want[m]
            };
            state.held[m] = if good { state.held[m] + 1 } else { 0 };
            if good && state.held[m] > goal.hold && (goal.by[m] == 0 || today <= goal.by[m]) {
                medal = m as u8 + 1;
            }
        }
        state.medal = if goal.lasting {
            medal
        } else {
            medal.max(state.medal)
        };
    }
    let medal = city.state.story.medal();
    let lost = what.lost.iter().find(|(when, _)| when.holds(city));
    let lasting = what.goals.iter().any(|g| g.lasting);
    let story = &mut city.state.story;
    if let Some((_, ending)) = lost {
        story.ended = ending + 1;
    } else if today >= what.days && what.days > 0 || medal == 3 && !lasting {
        story.ended = medal + 1;
    }
    if story.ended > 0 {
        // The city can be played on, with everything there is.
        story.locks = 0;
        story.asked.clear();
        story.rules[Rule::Purse as usize] = 0.0;
    }
}
/// Once a month, after the economy's books.
pub fn month(city: &mut City) {
    let story = &city.state.story;
    let e = &mut city.state.economy;
    let more = e.income * (story.rule(Rule::Taxes) - 1.0) + story.rule(Rule::Monthly).max(0.0);
    let less = e.expenses * (story.rule(Rule::Upkeep) - 1.0) - story.rule(Rule::Monthly).min(0.0);
    e.income += more;
    e.expenses += less;
    e.money += more - less;
}

/// Words before the goals, of a goal, and of a line of news.
pub const HEAD: usize = 24;
pub const GOAL_WORDS: usize = 12;
pub const SAID_WORDS: usize = 4;

/// Query 10: how the scenario stands.
/// Head: 0 number, 1 ended (see `Story`), 2 medal as it stands, 3 day, 4 days it has, 5 step, 6 steps, 7 and 8 the step's place, 9 its radius
/// (0 none), 10 its measure | about << 8, 11 now, 12 wanted, 13 question + 1, 14 its last day, 15 its answers, 16 to 18 their prices,
/// 19 locks of roads, zones and the rest, 20 and 21 of the catalogue, 22 goals, 23 lines of news. Then `RULES` rules, the goals, the news.
/// Goal: measure | about << 8 | most << 16 | lasting << 17, now, wanted for bronze, silver, gold, medal, days held for the next medal,
/// days to hold, last day for the next medal (0 any), place, radius.
/// News, oldest first: event, day, place.
pub fn words(city: &City, out: &mut Vec<u32>) {
    let story = &city.state.story;
    let what = story.scenario();
    let place = |i: u8| {
        let p = what.places.get(i as usize);
        p.map_or([0; 3], |p| {
            [p.at.x.to_bits(), p.at.z.to_bits(), p.radius.to_bits()]
        })
    };
    let pack = |m: Measure| {
        let (kind, about) = m.words();
        u32::from(kind) | u32::from(about) << 8
    };
    out.extend([
        u32::from(story.number),
        u32::from(story.ended),
        u32::from(story.medal()),
        story.day(city.state.tick),
        what.days,
        u32::from(story.step),
        what.steps.len() as u32,
    ]);
    let step = what.steps.get(story.step as usize);
    out.extend(place(step.map_or(NONE, |s| s.place)));
    let (measure, now, want) =
        step.and_then(|s| s.done.progress(city))
            .unwrap_or((Measure::Days, 0.0, 0.0));
    out.extend([pack(measure), now.to_bits(), want.to_bits()]);
    match question(story) {
        Some((q, until)) => {
            let answers = what.questions[q as usize].answers;
            out.extend([u32::from(q) + 1, until, answers.len() as u32]);
            out.extend((0..3).map(|i| answers.get(i).map_or(0, |a| a.cost.to_bits())));
        }
        None => out.extend([0; 6]),
    }
    out.extend([
        story.locks as u32,
        (story.locks >> 64) as u32,
        (story.locks >> 96) as u32,
        what.goals.len() as u32,
        story.said.len() as u32,
    ]);
    out.extend(story.rules.map(f32::to_bits));
    for (goal, state) in what.goals.iter().zip(&story.goals) {
        let next = (state.medal as usize).min(2);
        out.push(pack(goal.measure) | u32::from(goal.most) << 16 | u32::from(goal.lasting) << 17);
        out.push(goal.measure.of(city).to_bits());
        out.extend(goal.want.map(f32::to_bits));
        out.extend([
            u32::from(state.medal),
            state.held[next],
            goal.hold,
            goal.by[next],
        ]);
        out.extend(place(goal.place));
    }
    for said in &story.said {
        let [x, z, _] = place(what.events[said.event as usize].place);
        out.extend([u32::from(said.event), said.day, x, z]);
    }
}

/// Query 10 with `a` = 1 + a number: what that scenario has, for menus: map, month, money, days, steps, goals, places, endings of `lost`,
/// events, questions; then the answers of each question, and for each event 1 when it is quiet.
pub fn kit(number: u32, out: &mut Vec<u32>) {
    let Some(s) = SCENARIOS.get(number as usize) else {
        return;
    };
    out.extend([s.map, s.month, s.money.to_bits(), s.days]);
    let counts = [
        s.steps.len(),
        s.goals.len(),
        s.places.len(),
        s.lost.len(),
        s.events.len(),
        s.questions.len(),
    ];
    out.extend(counts.map(|n| n as u32));
    out.extend(s.questions.iter().map(|q| q.answers.len() as u32));
    out.extend(s.events.iter().map(|e| u32::from(e.quiet)));
}

/// Checks that numbers in the data point at something. For the tests.
pub fn flaws(s: &Scenario) -> Vec<String> {
    let mut out = Vec::new();
    let mut place = |what: &str, i: usize, p: u8| {
        if p != NONE && p as usize >= s.places.len() {
            out.push(format!("{} {i}: no place {p}", what));
        }
    };
    s.steps
        .iter()
        .enumerate()
        .for_each(|(i, x)| place("step", i, x.place));
    s.goals
        .iter()
        .enumerate()
        .for_each(|(i, x)| place("goal", i, x.place));
    s.events
        .iter()
        .enumerate()
        .for_each(|(i, x)| place("event", i, x.place));
    fn effects(s: &Scenario) -> impl Iterator<Item = &Effect> {
        let answers = s.questions.iter().flat_map(|q| q.answers);
        let steps = s.steps.iter().map(|x| x.does);
        steps
            .chain(s.events.iter().map(|x| x.does))
            .chain(answers.map(|x| x.does))
            .flatten()
    }
    for effect in effects(s) {
        match effect {
            Effect::Ask(q) if *q as usize >= s.questions.len() => {
                out.push(format!("no question {q}"));
            }
            Effect::Clear(p, ..) if *p as usize >= s.places.len() => {
                out.push(format!("clears no place {p}"));
            }
            Effect::Forbid(all) | Effect::Allow(all) => {
                for lock in *all {
                    if matches!(lock, Lock::Item(i) if *i >= 40) {
                        out.push(format!("no thing {lock:?}"));
                    }
                }
            }
            _ => {}
        }
    }
    for (i, q) in s.questions.iter().enumerate() {
        let asked = effects(s).any(|e| matches!(e, Effect::Ask(n) if *n as usize == i));
        if !asked || !(2..=3).contains(&q.answers.len()) {
            out.push(format!(
                "question {i} is never asked, or has not two or three answers"
            ));
        }
    }
    for (i, g) in s.goals.iter().enumerate() {
        let rises = g
            .want
            .windows(2)
            .all(|w| (w[1] >= w[0]) != g.most || w[0] == w[1]);
        if !rises {
            out.push(format!("goal {i}: gold is easier than bronze"));
        }
    }
    out
}
