//! What is worth telling: numbers and places only. The page has the sentences.
use crate::buildings::{Buildings, SERVICES, Service};
use crate::economy::Economy;
use crate::fields::Fields;
use crate::lots::Zone;
use crate::maths::V2;
use crate::services::{Services, expected};
use crate::{DAY, MONTH};
use serde::{Deserialize, Serialize};

/// Numbers for the page: add at the end. In brackets what `n` and `about` are.
#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Code {
    /// Homes without it [people].
    Dark = 1,
    Dry = 2,
    Cold = 3,
    Sewage = 4,
    Waste = 5,
    /// [1; zone]
    Fire = 6,
    FireOut = 7,
    /// [people who lost their home]
    Burnt = 8,
    /// [people who live where it is worst]
    Crime = 9,
    Sick = 10,
    /// [pupils without a desk]
    SchoolFull = 11,
    HighFull = 12,
    /// [children without any school]
    NoSchool = 13,
    NoPark = 14,
    Smoke = 15,
    Noise = 16,
    /// [people]
    Milestone = 17,
    /// Last month [people; the most common `Reason`].
    Left = 18,
    Came = 19,
    /// [coins missing]
    Broke = 20,
    /// The ministry pays the debts [coins].
    Ministry = 21,
    /// [days]
    Storm = 22,
    Heat = 23,
    /// [buildings]
    Flood = 24,
    FloodOver = 25,
    /// [people without work]
    Idle = 26,
    /// Jobs that nobody takes [jobs; 0 plain, 1 high school, 2 university].
    Hands = 27,
    /// The first building of its level [level; zone].
    Level = 28,
    NeedHomes = 29,
    NeedShops = 30,
    NeedWork = 31,
    /// Goods that find no way out [percent].
    Trade = 32,
    LoanPaid = 33,
    Rich = 34,
    TaxHigh = 35,
    NoFire = 36,
}
const CODES: usize = 40;
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Item {
    pub code: u8,
    pub about: u8,
    pub tick: u32,
    pub at: Option<V2>,
    pub n: f32,
}
const KEPT: usize = 48;
#[derive(Clone, Serialize, Deserialize)]
pub struct News {
    pub items: Vec<Item>,
    /// How many there have ever been: the last in `items` has this number.
    pub count: u32,
    /// By code: the day it was last told, plus one.
    told: Vec<u32>,
    milestone: u32,
    /// By zone, the highest level seen.
    levels: [u8; 6],
}
impl Default for News {
    fn default() -> Self {
        Self {
            items: Vec::new(),
            count: 0,
            told: vec![0; CODES],
            milestone: 0,
            levels: [1; 6],
        }
    }
}
const STEPS: [u32; 13] = [
    10, 100, 500, 1000, 2500, 5000, 10_000, 20_000, 35_000, 60_000, 100_000, 150_000, 250_000,
];

impl News {
    pub fn say(&mut self, code: Code, tick: u32, at: Option<V2>, n: f32, about: u32) {
        if self.items.len() == KEPT {
            self.items.remove(0);
        }
        self.items.push(Item {
            code: code as u8,
            about: about as u8,
            tick,
            at,
            n,
        });
        self.count += 1;
        self.told[code as usize] = tick / DAY + 1;
    }
    /// The same thing not more often than every `days`.
    fn again(&mut self, code: Code, days: u32, tick: u32, at: Option<V2>, n: f32, about: u32) {
        let last = self.told[code as usize];
        if last == 0 || tick / DAY + 1 >= last + days {
            self.say(code, tick, at, n, about);
        }
    }

    pub fn day(
        &mut self,
        tick: u32,
        b: &Buildings,
        e: &Economy,
        services: &Services,
        fields: &Fields,
    ) {
        while STEPS
            .get(self.milestone as usize)
            .is_some_and(|&s| e.people >= s)
        {
            let n = STEPS[self.milestone as usize];
            self.milestone += 1;
            self.say(Code::Milestone, tick, None, n as f32, 0);
        }
        // Where each thing is worst, by people: one walk through the city.
        let mut lack = [(0_u32, 0.0_f32, None::<V2>); SERVICES];
        let (mut smoke, mut noise, mut crime) = ((0, 0.0, None), (0, 0.0, None), (0, 0.0, None));
        for (_, b) in b.each().filter(|(_, b)| b.built >= 1.0) {
            let z = b.zone as usize;
            if b.item == 0 && b.level > self.levels[z] {
                self.levels[z] = b.level;
                self.say(Code::Level, tick, Some(b.at), f32::from(b.level), z as u32);
            }
            if b.people == 0 {
                continue;
            }
            let people = f32::from(b.people);
            for (k, worst) in lack.iter_mut().enumerate() {
                let have = services.reach[k].get(b.road as usize).copied().unwrap_or(0);
                if have < 100 {
                    worst.0 += u32::from(b.people);
                    if people > worst.1 {
                        (worst.1, worst.2) = (people, Some(b.at));
                    }
                }
            }
            for (field, worst, limit) in [
                (&fields.smoke, &mut smoke, 110.0),
                (&fields.noise, &mut noise, 130.0),
                (&fields.crime, &mut crime, 100.0),
            ] {
                let v = field.get(b.at);
                if v > limit {
                    worst.0 += u32::from(b.people);
                    if v > worst.1 {
                        (worst.1, worst.2) = (v, Some(b.at));
                    }
                }
            }
        }
        let people = e.people;
        let some = |n: u32, share: f32| n as f32 > (people as f32 * share).max(12.0);
        for (service, code, share) in [
            (Service::Power, Code::Dark, 0.01),
            (Service::Water, Code::Dry, 0.01),
            (Service::Sewage, Code::Sewage, 0.15),
            (Service::Waste, Code::Waste, 0.15),
            (Service::Health, Code::Sick, 0.4),
            (Service::Leisure, Code::NoPark, 0.4),
            (Service::Fire, Code::NoFire, 0.4),
        ] {
            let (n, _, at) = lack[service as usize];
            if some(n, share) && expected(service, people) > 0.4 {
                self.again(
                    code,
                    if share < 0.1 { 12 } else { 90 },
                    tick,
                    at,
                    n as f32,
                    0,
                );
            }
        }
        if e.cold > 20 && services.sums[Service::Heat as usize].need > 1.0 {
            self.again(
                Code::Cold,
                12,
                tick,
                lack[Service::Heat as usize].2,
                e.cold as f32,
                0,
            );
        }
        for (code, (n, _, at)) in [
            (Code::Smoke, smoke),
            (Code::Noise, noise),
            (Code::Crime, crime),
        ] {
            if some(n, 0.08) {
                self.again(code, 80, tick, at, n as f32, 0);
            }
        }
        for (service, full) in [
            (Service::School, Code::SchoolFull),
            (Service::High, Code::HighFull),
        ] {
            let sum = services.sums[service as usize];
            let worst = services.posts[service as usize]
                .iter()
                .map(|p| (p.used - p.gives, p.building))
                .max_by(|a, b| a.0.total_cmp(&b.0));
            if let Some((over, id)) = worst.filter(|w| w.0 > 25.0) {
                let at = b
                    .list
                    .get(id as usize)
                    .and_then(|b| b.as_ref())
                    .map(|b| b.at);
                self.again(full, 60, tick, at, over, 0);
            } else if service == Service::School
                && expected(service, people) > 0.4
                && sum.got < 0.5 * sum.need
            {
                self.again(
                    Code::NoSchool,
                    60,
                    tick,
                    lack[service as usize].2,
                    sum.need - sum.got,
                    0,
                );
            }
        }
        let able: u32 = e.hands.iter().sum();
        if people > 200 && e.idle > 0.12 {
            self.again(Code::Idle, 60, tick, None, e.idle * able as f32, 0);
        }
        if let Some(k) = (0..3)
            .filter(|&k| e.asked[k] > 60)
            .min_by(|&a, &b| e.fill[a].total_cmp(&e.fill[b]))
            && e.fill[k] < 0.7
        {
            self.again(
                Code::Hands,
                60,
                tick,
                None,
                e.asked[k] as f32 * (1.0 - e.fill[k]),
                k as u32,
            );
        }
        if e.trade < 0.8 {
            self.again(Code::Trade, 90, tick, None, 100.0 * (1.0 - e.trade), 0);
        }
        if e.tax.iter().any(|&t| t > 14.0) && e.happy < 45.0 {
            self.again(
                Code::TaxHigh,
                120,
                tick,
                None,
                e.tax.iter().fold(0.0, |a, &b| a.max(b)),
                0,
            );
        }
    }

    /// On the last day of a month, before the economy begins to count anew.
    pub fn month(&mut self, tick: u32, e: &Economy) {
        let (why, left) = e
            .left
            .iter()
            .enumerate()
            .max_by_key(|l| (l.1, core::cmp::Reverse(l.0)))
            .map_or((0, 0), |(i, &n)| (i, n));
        let gone: u32 = e.left.iter().sum();
        if left > 0 && gone > e.people / 60 + 4 {
            self.again(Code::Left, 30, tick, None, gone as f32, why as u32);
        } else if e.came > 15 && e.came > e.people / 30 {
            self.again(Code::Came, 90, tick, None, e.came as f32, 0);
        }
        if e.money < 0.0 {
            self.again(Code::Broke, 30, tick, None, -e.money, 0);
        } else if e.money > 250_000.0 && e.money > 40.0 * e.expenses {
            self.again(Code::Rich, 720, tick, None, e.money, 0);
        }
        let most = (1..6)
            .max_by(|&a, &b| e.wish[a].total_cmp(&e.wish[b]))
            .unwrap_or(1);
        if e.wish[most] > 0.5 && tick > 2 * MONTH {
            let code = match Zone::from(most as u8) {
                Zone::Houses | Zone::Flats => Code::NeedHomes,
                Zone::Shops => Code::NeedShops,
                _ => Code::NeedWork,
            };
            self.again(code, 90, tick, None, e.wish[most], most as u32);
        }
    }
}
