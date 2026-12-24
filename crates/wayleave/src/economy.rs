//! People, work, wishes and money, for the city as a whole. All of it is counted from the buildings once a day.
use crate::buildings::{ALL_SERVICES, Building, Buildings, ROADS, RUIN, SERVICES, Service, thing};
use crate::fields::Fields;
use crate::lots::Zone;
use crate::maths::smooth;
use crate::needs::{REASONS, Reason};
use crate::policies::{Policies, Policy};
use crate::roads::{KINDS, Roads};
use crate::services::Services;
use serde::{Deserialize, Serialize};

pub const BUDGETS: usize = SERVICES + 1;
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Loan {
    pub left: f32,
    /// Coins a month, interest included.
    pub rate: f32,
    /// Interest a month, as a share of what is left.
    pub interest: f32,
}
/// Size, months, interest a year.
pub const LOANS: [(f32, f32, f32); 3] = [
    (20_000.0, 60.0, 0.05),
    (60_000.0, 90.0, 0.06),
    (180_000.0, 120.0, 0.075),
];
/// At the same time.
pub const MOST_LOANS: usize = 6;
impl Loan {
    pub fn new(size: f32, months: f32, year: f32) -> Self {
        let interest = year / 12.0;
        let mut grown = 1.0;
        for _ in 0..months as u32 {
            grown *= 1.0 + interest;
        }
        Self {
            left: size,
            rate: size * interest * grown / (grown - 1.0),
            interest,
        }
    }
}
/// Where last month's coins came from and went, for the page: add at the end.
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct Books {
    /// Taxes of houses, flats, shops, offices, industry; trade; visitors; policies that earn.
    pub income: [f32; 8],
    /// Services, roads, loans, policies, the town hall's own.
    pub expenses: [f32; BUDGETS + 3],
}
/// One month of the past: money, income, expenses, people, jobs, happiness, idle, air, crime, worth of the land, schooled, power
/// needed, power made, share that is clean.
pub const PAST: usize = 14;
const MONTHS: usize = 480;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Economy {
    pub money: f32,
    /// Of last month.
    pub income: f32,
    pub expenses: f32,
    pub people: u32,
    pub jobs: u32,
    /// By `Zone`, -1..1: whether more of it is wanted.
    pub wish: [f32; 6],
    /// Whether people want to come, room or not: the wish for homes without what stands empty.
    pub pull: f32,
    /// How many of those who would come find the way: what they talk of elsewhere spreads slowly. 0..1.
    pub known: f32,
    /// Newcomers since the last count.
    pub today: u32,
    /// The three largest parts of each wish: `Reason`, share.
    pub why: [[(u8, f32); 3]; 6],
    /// Percent by `Zone`.
    pub tax: [f32; 6],
    /// Shares of the usual, 0.5 to 1.5: by `Service`, then the roads.
    pub budget: [f32; BUDGETS],
    pub loans: Vec<Loan>,
    pub books: Books,
    pub past: Vec<[f32; PAST]>,

    /// Averages over all people, 0..100: mood, clean air, share of the grown who went to high school, to university.
    pub happy: f32,
    pub air: f32,
    pub schooled: f32,
    pub learned: f32,
    pub crime: f32,
    pub value: f32,
    /// Share of those who could work and don't, 0..1.
    pub idle: f32,
    /// People at home without power, water, heat.
    pub dark: u32,
    pub dry: u32,
    pub cold: u32,
    /// Percent of the power that comes from wind and sun.
    pub clean: f32,
    /// Minutes on the way to work.
    pub commute: f32,
    pub ages: [u32; 4],
    /// Those who can work, and jobs: with no, high school, university.
    pub hands: [u32; 3],
    pub asked: [u32; 3],
    /// Share of the jobs of each kind that are filled.
    pub fill: [f32; 3],
    /// Shops for people, people for shops, ways for goods: 1 is enough.
    pub shopping: f32,
    pub customers: f32,
    pub trade: f32,
    /// Room in homes that stand.
    pub room: u32,
    /// Who came and went this month, and why they went.
    pub came: u32,
    pub born: u32,
    pub died: u32,
    pub left: Vec<u32>,
    /// Months in a row without money, and months that the ministry still runs the books.
    pub red: u8,
    pub ministry: u8,
}
impl Default for Economy {
    fn default() -> Self {
        Self {
            money: 60_000.0,
            income: 0.0,
            expenses: 0.0,
            people: 0,
            jobs: 0,
            wish: [0.0, 1.0, 0.0, 0.2, 0.0, 0.6],
            pull: 1.0,
            known: 0.5,
            today: 0,
            why: [[(0, 0.0); 3]; 6],
            tax: [0.0, 9.0, 9.0, 9.0, 9.0, 9.0],
            budget: [1.0; BUDGETS],
            loans: Vec::new(),
            books: Books::default(),
            past: Vec::new(),
            happy: 50.0,
            air: 100.0,
            schooled: 30.0,
            learned: 3.0,
            crime: 0.0,
            value: 50.0,
            idle: 0.0,
            dark: 0,
            dry: 0,
            cold: 0,
            clean: 0.0,
            commute: 0.0,
            ages: [0; 4],
            hands: [0; 3],
            asked: [0; 3],
            fill: [1.0; 3],
            shopping: 1.0,
            customers: 1.0,
            trade: 1.0,
            room: 0,
            came: 0,
            born: 0,
            died: 0,
            left: vec![0; REASONS],
            red: 0,
            ministry: 0,
        }
    }
}

/// Jobs beyond the map that people drive to.
const OUTSIDE: f32 = 130.0;
/// Shares of the jobs that need nothing, high school, university.
pub fn mix(zone: Zone, level: u8) -> [f32; 3] {
    let l = f32::from(level.clamp(1, 5)) - 1.0;
    let (high, learned) = match zone {
        Zone::Shops => (0.15 + 0.05 * l, 0.0),
        Zone::Offices => (0.45, 0.10 + 0.08 * l),
        Zone::Industry => (0.08 + 0.12 * l, 0.03 * l),
        // Schools, hospitals, stations.
        _ => (0.35, 0.15),
    };
    [1.0 - high - learned, high, learned]
}
/// Coins a month for each point of tax, by zone and level.
fn pays(b: &Building) -> f32 {
    let l = f32::from(b.level) - 1.0;
    let people = f32::from(b.people);
    let work = f32::from(b.workers);
    match b.zone() {
        Zone::Houses => people * (0.165 + 0.022 * l),
        Zone::Flats => people * (0.145 + 0.02 * l),
        Zone::Shops => work * (0.23 + 0.025 * l),
        Zone::Offices => work * (0.24 + 0.035 * l),
        Zone::Industry => work * (0.21 + 0.035 * l),
        Zone::None => 0.0,
    }
}
/// Goods that can leave the city in a month, in workers who make them.
fn ways_out(buildings: &Buildings) -> f32 {
    let all = buildings.each().filter(|(_, b)| b.works());
    2500.0
        + all
            .map(|(_, b)| match b.item.wrapping_sub(1) {
                thing::RAILWAY => 6000.0,
                thing::HARBOUR => 9000.0,
                _ => 0.0,
            })
            .sum::<f32>()
}

impl Economy {
    /// Once a day. `call`: factor on newcomers.
    pub fn day(
        &mut self,
        buildings: &Buildings,
        services: &Services,
        fields: &Fields,
        policies: &Policies,
        call: f32,
    ) {
        let (mut shops, mut industry, mut offices) = (0.0, 0.0, 0.0);
        let mut mood = [0.0_f32; 5];
        let (mut high, mut learned, mut minutes) = (0, 0, 0.0);
        (
            self.people,
            self.jobs,
            self.room,
            self.dark,
            self.dry,
            self.cold,
        ) = (0, 0, 0, 0, 0, 0);
        self.ages = [0; 4];
        let mut asked = [0.0_f32; 3];
        for (_, b) in buildings.each() {
            if b.built < 1.0 || b.fire == RUIN {
                continue;
            }
            self.people += u32::from(b.people);
            self.jobs += u32::from(b.jobs);
            self.room += u32::from(b.room());
            let jobs = f32::from(b.jobs);
            mix(b.zone(), b.level)
                .iter()
                .zip(&mut asked)
                .for_each(|(m, a)| *a += m * jobs);
            match b.zone() {
                Zone::Shops => shops += jobs,
                Zone::Offices => offices += jobs,
                Zone::Industry => industry += f32::from(b.workers),
                _ => {}
            }
            if b.people == 0 {
                continue;
            }
            b.folk
                .ages
                .iter()
                .zip(&mut self.ages)
                .for_each(|(a, all)| *all += u32::from(*a));
            high += u32::from(b.folk.high);
            learned += u32::from(b.folk.learned);
            let lacks = |s| {
                if services.at(s, b.road) < 0.5 {
                    u32::from(b.people)
                } else {
                    0
                }
            };
            self.dark += lacks(Service::Power);
            self.dry += lacks(Service::Water);
            self.cold += lacks(Service::Heat);
            let people = f32::from(b.people);
            mood[0] += people * f32::from(b.mood);
            mood[1] += people * fields.smoke.get(b.at);
            mood[2] += people * fields.crime.get(b.at);
            mood[3] += people * fields.value.get(b.at);
            minutes += people
                * f32::from(
                    services
                        .minutes
                        .get(b.road as usize)
                        .copied()
                        .unwrap_or(0)
                        .min(90),
                );
        }
        let people = self.people as f32;
        let each = people.max(1.0);
        if self.people > 0 {
            self.happy = mood[0] / each;
        }
        self.air = 100.0 - mood[1] / each / 2.55;
        self.crime = mood[2] / each / 2.55;
        self.value = mood[3] / each / 2.55;
        self.commute = minutes / each;
        let grown = (self.people - self.ages[0]).max(1) as f32;
        self.schooled = 100.0 * high as f32 / grown;
        self.learned = 100.0 * learned as f32 / grown;
        self.clean = 100.0 * services.clean;

        // Work: whoever learned more also does what needs less, not the other way round.
        let able = (self.ages[1] + self.ages[2]) as f32 * 0.79;
        let share = |n: u32| able * n as f32 / grown;
        let have = [
            share((grown as u32).saturating_sub(high)),
            share(high - learned),
            share(learned),
        ];
        self.hands = have.map(|v| v as u32);
        self.asked = asked.map(|v| v as u32);
        let mut spare = 0.0;
        let mut busy = 0.0;
        for k in (0..3).rev() {
            let there = have[k] + spare;
            let taken = there.min(asked[k]);
            self.fill[k] = if asked[k] > 0.5 {
                taken / asked[k]
            } else {
                1.0
            };
            spare = there - taken;
            busy += taken;
        }
        // Some work outside, over the highway: a first village lives by it.
        busy += spare.min(OUTSIDE + 0.03 * able);
        self.idle = if able > 0.0 { 1.0 - busy / able } else { 0.0 };

        self.shopping = shops / (people * 0.13).max(1.0);
        self.customers = (people * 0.15 + 0.12 * offices + 12.0) / shops.max(1.0);
        let made = industry * 1.0;
        let out = ways_out(buildings);
        self.trade = ((out + shops * 0.6) / made.max(1.0)).min(1.2);

        // Wishes: sums of reasons, like moods.
        let open = asked
            .iter()
            .zip(&self.fill)
            .map(|(a, f)| a * (1.0 - f))
            .sum::<f32>()
            / (able + 60.0);
        let empty = (self.room as f32 - people).max(0.0) / (self.room as f32 + 60.0);
        let settlers = 0.55 * (1.0 - smooth(100.0, 2500.0, people)) + 0.22;
        let mood = (self.happy - 50.0) / 34.0;
        let dense = smooth(1200.0, 12_000.0, people);
        let homes = [
            (Reason::Settlers, settlers),
            (Reason::Jobs, (open * 1.8).min(0.9)),
            (Reason::Empty, -2.6 * (empty - 0.05).max(0.0)),
            (Reason::Work, -4.5 * (self.idle - 0.08).max(0.0)),
            (Reason::Mood, mood.clamp(-1.0, 0.45)),
        ];
        // A place is found by so many a month: many at first, then the more the larger and the happier it is.
        let fresh = 34.0 + 80.0 * (1.0 - smooth(300.0, 2000.0, people));
        // Word of high taxes travels, too.
        let taxed = 1.0 + (9.0 - 0.5 * (self.tax[1] + self.tax[2])) * 0.12;
        let month = (fresh + 0.0005 * people)
            * (0.35 + 1.3 * smooth(30.0, 80.0, self.happy))
            * taxed.clamp(0.15, 1.6)
            * call;
        let more = month / 30.0 / (self.today as f32).max(0.3);
        self.known = (self.known * more.clamp(0.75, 1.33)).clamp(1e-5, 1.0);
        self.today = 0;
        self.pull = homes
            .iter()
            .filter(|h| h.0 != Reason::Empty)
            .map(|h| h.1)
            .sum::<f32>()
            .clamp(-1.0, 1.0);
        let (tax, idle) = (self.tax, self.idle);
        let taxes = |z: Zone| (Reason::Tax, (9.0 - tax[z as usize]) * 0.045);
        let hire = |least: f32| (Reason::Hands, (idle - least) * 5.0);
        let more = |zone: Zone, own: f32| {
            [
                homes[0],
                homes[1],
                homes[2],
                homes[3],
                homes[4],
                (Reason::Place, own),
                taxes(zone),
            ]
        };
        self.set(Zone::Houses, &more(Zone::Houses, -0.12 * dense));
        self.set(Zone::Flats, &more(Zone::Flats, 0.4 * dense - 0.3));
        self.set(
            Zone::Shops,
            &[
                (
                    Reason::Customers,
                    (1.6 * (self.customers - 1.0)).clamp(-1.0, 0.9),
                ),
                hire(0.01),
                taxes(Zone::Shops),
            ],
        );
        let heads = (have[1] + have[2]) / (asked[1] + asked[2] + 20.0) - 1.0;
        self.set(
            Zone::Offices,
            &[
                (Reason::Heads, (heads * 0.6).clamp(-0.6, 0.6)),
                hire(0.05),
                (
                    Reason::Customers,
                    0.45 * smooth(700.0, 9000.0, people) - 0.3,
                ),
                (
                    Reason::Policies,
                    if policies.has(Policy::TechPark) {
                        0.15
                    } else {
                        0.0
                    },
                ),
                taxes(Zone::Offices),
            ],
        );
        self.set(
            Zone::Industry,
            &[
                (
                    Reason::Settlers,
                    0.45 * (1.0 - smooth(200.0, 5000.0, people)) + 0.12,
                ),
                hire(0.04),
                (Reason::Trade, (self.trade - 1.05).min(0.0) * 2.5),
                taxes(Zone::Industry),
            ],
        );
    }
    fn set(&mut self, zone: Zone, parts: &[(Reason, f32)]) {
        let z = zone as usize;
        self.wish[z] = parts.iter().map(|p| p.1).sum::<f32>().clamp(-1.0, 1.0);
        let mut best = [(0, 0.0_f32); 3];
        for &(reason, v) in parts.iter().filter(|p| p.1.abs() > 0.02) {
            if let Some(k) = best.iter().position(|b| v.abs() > b.1.abs()) {
                best[k..].rotate_right(1);
                best[k] = (reason as u8, v);
            }
        }
        self.why[z] = best;
    }

    /// What a month brings and costs as things stand: also for the sliders of the page, before one lets go.
    pub fn count(&self, buildings: &Buildings, roads: &Roads, policies: &Policies) -> Books {
        let mut books = Books::default();
        let small = policies.factor(Policy::SmallTrade, 0.6);
        // Whoever is unhappy with the town hall pays late, or not at all. A village still knows everybody.
        let honest = 1.0
            - 0.45
                * (1.0 - smooth(35.0, 65.0, self.happy))
                * smooth(800.0, 2500.0, self.people as f32);
        let (mut goods, mut art) = (0.0, 0.0);
        for (_, b) in buildings.each().filter(|(_, b)| b.fire != RUIN) {
            match b.thing() {
                None => {
                    let z = b.zone as usize;
                    let less = if b.zone() == Zone::Shops { small } else { 1.0 };
                    let sold = if b.zone() == Zone::Industry {
                        self.trade.min(1.0)
                    } else {
                        1.0
                    };
                    books.income[z.max(1) - 1] += pays(b) * self.tax[z] * less * sold * honest;
                    goods += if b.zone() == Zone::Industry {
                        f32::from(b.workers)
                    } else {
                        0.0
                    };
                }
                Some(item) => {
                    // What serves nobody, a harbour or weather station, is paid with the roads.
                    let k = item.service.map_or(ROADS, |s| s as usize);
                    books.expenses[k] += item.upkeep * self.budget[k];
                    if item.service == Some(Service::Culture) || b.item - 1 == 27 {
                        art += item.lift;
                    }
                }
            }
        }
        books.income[5] =
            0.12 * goods * self.trade.min(1.0) * smooth(0.0, 1.0, (self.trade - 0.2) * 2.0);
        books.income[6] = art
            * 9.0
            * (1.0 + 0.6 * f32::from(u8::from(policies.has(Policy::VisitorsTax))))
            * smooth(35.0, 65.0, self.happy);
        books.expenses[ROADS] += self.budget[ROADS]
            * roads
                .each()
                .map(|(_, s)| KINDS[s.kind as usize].upkeep * s.length / 1000.0)
                .sum::<f32>();
        books.expenses[BUDGETS] = self
            .loans
            .iter()
            .map(|l| l.rate.min(l.left * (1.0 + l.interest)))
            .sum();
        let cost = policies.cost(self.people);
        books.expenses[BUDGETS + 1] = cost.max(0.0);
        books.income[7] = (-cost).max(0.0);
        // The larger the city, the more desks for each of its people.
        let people = self.people as f32;
        books.expenses[BUDGETS + 2] = people
            * (0.15 * smooth(200.0, 1500.0, people) + 0.6 * smooth(2000.0, 70_000.0, people));
        books
    }

    pub fn month(
        &mut self,
        buildings: &Buildings,
        roads: &Roads,
        policies: &Policies,
        services: &Services,
    ) {
        self.books = self.count(buildings, roads, policies);
        self.income = self.books.income.iter().sum();
        self.expenses = self.books.expenses.iter().sum();
        self.money += self.income - self.expenses;
        for l in &mut self.loans {
            l.left = l.left * (1.0 + l.interest) - l.rate;
        }
        self.loans.retain(|l| l.left > 1.0);
        if self.past.len() == MONTHS {
            self.past.remove(0);
        }
        let power = services.sums[ALL_SERVICES[0] as usize];
        self.past.push([
            self.money,
            self.income,
            self.expenses,
            self.people as f32,
            self.jobs as f32,
            self.happy,
            100.0 * self.idle,
            self.air,
            self.crime,
            self.value,
            self.schooled,
            power.need,
            power.made,
            self.clean,
        ]);
        (self.came, self.born, self.died) = (0, 0, 0);
        self.left.fill(0);
        self.red = if self.money < 0.0 { self.red + 1 } else { 0 };
        self.ministry = self.ministry.saturating_sub(1);
    }
    /// After half a year without money the ministry pays, lends, and looks over the mayor's shoulder for two years.
    pub fn rescue(&mut self) -> bool {
        if self.red < 6 {
            return false;
        }
        let size = 15_000.0 - self.money;
        self.loans.push(Loan::new(size, 120.0, 0.04));
        self.money += size;
        (self.red, self.ministry) = (0, 24);
        true
    }
}
