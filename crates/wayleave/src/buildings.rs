//! Everything that stands: what grew in the zones, and what the player placed.
use crate::index::Index;
use crate::lots::{PLOT, Zone};
use crate::maths::{V2, v2};
use serde::{Deserialize, Serialize};

/// What a city needs beside homes and work. The numbers are those of budgets, tables and data; `ROADS` follows them among budgets.
#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Service {
    /// The first five run along the roads: whoever is farthest from the source goes without first.
    Power = 0,
    Water = 1,
    Sewage = 2,
    Waste = 3,
    Heat = 4,
    /// These have a reach over roads, and places.
    Fire = 5,
    Police = 6,
    Health = 7,
    School = 8,
    High = 9,
    University = 10,
    Leisure = 11,
    Culture = 12,
    /// `transit.rs` fills it.
    Transit = 13,
}
pub const SERVICES: usize = 14;
pub const NETWORKS: usize = 5;
pub const ROADS: usize = SERVICES;
pub const ALL_SERVICES: [Service; SERVICES] = [
    Service::Power,
    Service::Water,
    Service::Sewage,
    Service::Waste,
    Service::Heat,
    Service::Fire,
    Service::Police,
    Service::Health,
    Service::School,
    Service::High,
    Service::University,
    Service::Leisure,
    Service::Culture,
    Service::Transit,
];

/// A thing that the player places. `CATALOG`'s order is the number in commands and files: add at the end.
pub struct Item {
    pub name: &'static str,
    /// Plots along the road and away from it.
    pub wide: u8,
    pub deep: u8,
    pub cost: f32,
    /// A month.
    pub upkeep: f32,
    pub jobs: u16,
    pub service: Option<Service>,
    /// People (pupils, for schools) it is enough for.
    pub gives: f32,
    /// Metres along streets; faster roads carry it farther. 0: as far as the roads go.
    pub reach: f32,
    pub smoke: f32,
    pub din: f32,
    /// What it does to the worth of the land around, points of 255.
    pub lift: f32,
}
const fn item(name: &'static str, wide: u8, deep: u8, cost: f32, upkeep: f32, jobs: u16) -> Item {
    Item {
        name,
        wide,
        deep,
        cost,
        upkeep,
        jobs,
        service: None,
        gives: 0.0,
        reach: 0.0,
        smoke: 0.0,
        din: 0.0,
        lift: 0.0,
    }
}
impl Item {
    const fn serves(mut self, service: Service, gives: f32, reach: f32) -> Self {
        self.service = Some(service);
        self.gives = gives;
        self.reach = reach;
        self
    }
    const fn near(mut self, smoke: f32, din: f32, lift: f32) -> Self {
        self.smoke = smoke;
        self.din = din;
        self.lift = lift;
        self
    }
}
/// Places in `CATALOG` that rules ask for by name.
pub mod thing {
    pub const TURBINE: u8 = 0;
    pub const SOLAR: u8 = 6;
    pub const BATTERY: u8 = 7;
    pub const RAILWAY: u8 = 35;
    pub const HARBOUR: u8 = 36;
    pub const WEATHER: u8 = 38;
}
/// Name, plots wide and deep, cost, upkeep a month, jobs; what it serves, for how many, how far; smoke, noise, worth.
#[rustfmt::skip]
pub const CATALOG: [Item; 40] = [
    item("wind-turbine", 2, 2, 4_000.0, 60.0, 1).serves(Service::Power, 900.0, 0.0).near(0.0, 60.0, -4.0),
    item("water-tower", 2, 2, 3_000.0, 40.0, 1).serves(Service::Water, 1_500.0, 0.0),
    item("small-park", 4, 3, 1_200.0, 25.0, 0).serves(Service::Leisure, 600.0, 500.0).near(0.0, 0.0, 10.0),
    item("primary-school", 6, 5, 9_000.0, 420.0, 22).serves(Service::School, 300.0, 1_400.0).near(0.0, 15.0, 5.0),
    item("gas-plant", 8, 5, 42_000.0, 1_900.0, 40).serves(Service::Power, 18_000.0, 0.0).near(90.0, 90.0, -18.0),
    item("coal-plant", 10, 5, 34_000.0, 1_500.0, 90).serves(Service::Power, 22_000.0, 0.0).near(420.0, 140.0, -30.0),
    item("solar-field", 8, 5, 26_000.0, 260.0, 4).serves(Service::Power, 5_000.0, 0.0),
    item("battery-hall", 5, 4, 30_000.0, 320.0, 6).serves(Service::Power, 0.0, 0.0),
    item("pump-station", 3, 3, 5_000.0, 90.0, 3).serves(Service::Water, 6_000.0, 0.0),
    item("sewage-works", 8, 5, 18_000.0, 520.0, 16).serves(Service::Sewage, 16_000.0, 0.0).near(30.0, 20.0, -22.0),
    item("recycling-yard", 6, 5, 14_000.0, 460.0, 28).serves(Service::Waste, 6_000.0, 0.0).near(0.0, 70.0, -10.0),
    item("landfill", 10, 5, 7_000.0, 240.0, 12).serves(Service::Waste, 9_000.0, 0.0).near(60.0, 40.0, -34.0),
    item("incinerator", 7, 5, 38_000.0, 1_300.0, 32).serves(Service::Waste, 20_000.0, 0.0).near(160.0, 50.0, -20.0),
    item("clinic", 4, 4, 9_000.0, 480.0, 24).serves(Service::Health, 2_500.0, 1_600.0).near(0.0, 0.0, 3.0),
    item("hospital", 9, 5, 62_000.0, 3_400.0, 260).serves(Service::Health, 22_000.0, 4_000.0).near(0.0, 40.0, 8.0),
    item("fire-house", 4, 4, 7_500.0, 380.0, 16).serves(Service::Fire, 6_000.0, 1_500.0).near(0.0, 25.0, 0.0),
    item("fire-station", 7, 5, 24_000.0, 1_200.0, 60).serves(Service::Fire, 26_000.0, 2_800.0).near(0.0, 40.0, 0.0),
    item("police-post", 3, 3, 6_000.0, 320.0, 12).serves(Service::Police, 5_000.0, 1_400.0).near(0.0, 10.0, 0.0),
    item("police-station", 6, 5, 22_000.0, 1_150.0, 70).serves(Service::Police, 24_000.0, 2_800.0).near(0.0, 25.0, 0.0),
    item("high-school", 8, 5, 26_000.0, 1_250.0, 70).serves(Service::High, 900.0, 2_600.0).near(0.0, 15.0, 6.0),
    item("university", 12, 5, 88_000.0, 4_200.0, 380).serves(Service::University, 5_000.0, 7_000.0).near(0.0, 0.0, 18.0),
    item("library", 5, 4, 14_000.0, 420.0, 14).serves(Service::Culture, 6_000.0, 1_800.0).near(0.0, 0.0, 8.0),
    item("playground", 3, 3, 900.0, 20.0, 0).serves(Service::Leisure, 300.0, 350.0).near(0.0, 8.0, 5.0),
    item("square", 5, 5, 4_800.0, 60.0, 0).serves(Service::Leisure, 1_000.0, 650.0).near(0.0, 0.0, 14.0),
    item("big-park", 10, 5, 6_500.0, 130.0, 3).serves(Service::Leisure, 2_600.0, 1_000.0).near(0.0, 0.0, 26.0),
    item("sports-ground", 9, 5, 8_200.0, 210.0, 5).serves(Service::Leisure, 2_200.0, 1_400.0).near(0.0, 35.0, 8.0),
    item("pool", 6, 5, 15_000.0, 520.0, 14).serves(Service::Leisure, 3_200.0, 1_900.0).near(0.0, 0.0, 9.0),
    item("stadium", 14, 5, 120_000.0, 3_600.0, 110).serves(Service::Leisure, 30_000.0, 6_000.0).near(0.0, 150.0, 12.0),
    item("town-hall", 6, 5, 36_000.0, 900.0, 120).serves(Service::Culture, 4_000.0, 3_000.0).near(0.0, 0.0, 24.0),
    item("court", 6, 5, 30_000.0, 850.0, 80).serves(Service::Police, 14_000.0, 5_000.0).near(0.0, 0.0, 12.0),
    item("museum", 7, 5, 40_000.0, 980.0, 46).serves(Service::Culture, 14_000.0, 4_500.0).near(0.0, 0.0, 24.0),
    item("theatre", 6, 5, 34_000.0, 880.0, 60).serves(Service::Culture, 10_000.0, 3_500.0).near(0.0, 0.0, 20.0),
    item("market-hall", 6, 4, 17_000.0, 260.0, 70).serves(Service::Leisure, 2_600.0, 1_300.0).near(0.0, 25.0, 14.0),
    item("bus-depot", 6, 5, 16_000.0, 620.0, 48).serves(Service::Transit, 0.0, 0.0).near(0.0, 60.0, -6.0),
    item("tram-depot", 7, 5, 28_000.0, 940.0, 56).serves(Service::Transit, 0.0, 0.0).near(0.0, 70.0, -6.0),
    item("railway-station", 12, 5, 95_000.0, 2_600.0, 130).serves(Service::Transit, 0.0, 0.0).near(0.0, 110.0, 14.0),
    item("harbour", 12, 5, 110_000.0, 2_900.0, 210).near(40.0, 110.0, -8.0),
    item("heating-plant", 6, 5, 24_000.0, 880.0, 22).serves(Service::Heat, 10_000.0, 0.0).near(70.0, 40.0, -12.0),
    item("weather-station", 3, 3, 3_500.0, 70.0, 2),
    item("observatory", 6, 5, 27_000.0, 420.0, 18).serves(Service::Culture, 5_000.0, 6_000.0).near(0.0, 0.0, 12.0),
];

/// Who lives in a building.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Folk {
    /// Children, young (18 to 29), grown (30 to 64), old.
    pub ages: [u16; 4],
    /// Of those from 18 on: who has finished high school, and who a university too.
    pub high: u16,
    pub learned: u16,
}
/// Shares of the ages among people who arrive.
pub const ARRIVE: [f32; 4] = [0.24, 0.26, 0.42, 0.08];
impl Folk {
    pub fn count(&self) -> u16 {
        self.ages.iter().sum()
    }
    pub fn grown(&self) -> u16 {
        self.ages[1] + self.ages[2] + self.ages[3]
    }
    /// `n` people of the usual mix, for towns that are there from the start.
    pub fn usual(n: u16, level: u8) -> Self {
        let part = |share: f32| (f32::from(n) * share) as u16;
        let ages = [part(0.23), part(0.19), 0, part(0.14)];
        let ages = [ages[0], ages[1], n - ages[0] - ages[1] - ages[3], ages[3]];
        let mut folk = Self {
            ages,
            high: 0,
            learned: 0,
        };
        let grown = f32::from(folk.grown());
        folk.high = (grown * (0.3 + 0.08 * f32::from(level))) as u16;
        folk.learned = (grown * 0.03 * f32::from(level)) as u16;
        folk
    }
    /// One of an age goes away, for good or to be older.
    pub fn less(&mut self, age: usize) {
        let grown = self.grown();
        self.ages[age] -= 1;
        if age > 0 {
            // Schooling is spread evenly among the grown.
            self.high =
                (u32::from(self.high) * u32::from(grown - 1)).div_ceil(u32::from(grown)) as u16;
            self.learned =
                (u32::from(self.learned) * u32::from(grown - 1)).div_ceil(u32::from(grown)) as u16;
        }
        self.high = self.high.min(self.grown());
        self.learned = self.learned.min(self.high);
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Building {
    pub at: V2,
    pub y: f32,
    /// Away from its road.
    pub back: V2,
    /// Plots.
    pub wide: u8,
    pub deep: u8,
    /// 0 grew in a zone, else 1 + place in `CATALOG`.
    pub item: u8,
    pub zone: u8,
    /// 1 to 5: how good a place it is.
    pub level: u8,
    pub floors: u8,
    pub seed: u16,
    pub road: u32,
    /// 0..1 while it is built.
    pub built: f32,
    pub homes: u16,
    pub people: u16,
    pub jobs: u16,
    pub workers: u16,
    pub folk: Folk,
    /// 0..100, the sum of `needs::mind`.
    pub mood: u8,
    /// Days that it burns, 0 not at all; `RUIN` when it has burnt down.
    pub fire: u8,
}
pub const RUIN: u8 = 255;
impl Building {
    pub fn thing(&self) -> Option<&'static Item> {
        CATALOG.get((self.item as usize).wrapping_sub(1))
    }
    /// People it has room for.
    pub fn room(&self) -> u16 {
        self.homes * 3
    }
    /// It stands, and nothing keeps it from its work.
    pub fn works(&self) -> bool {
        self.built >= 1.0 && self.fire == 0
    }
    pub fn zone(&self) -> Zone {
        Zone::from(self.zone)
    }
    pub fn covers(&self, p: V2, margin: f32) -> bool {
        let d = p - self.at;
        let (a, b) = (d.dot(self.back.right()), d.dot(self.back));
        a.abs() < f32::from(self.wide) * PLOT / 2.0 + margin
            && b.abs() < f32::from(self.deep) * PLOT / 2.0 + margin
    }
    pub fn bounds(&self) -> (V2, V2) {
        let r = PLOT * 0.71 * f32::from(self.wide.max(self.deep));
        (self.at - v2(r, r), self.at + v2(r, r))
    }
}

#[derive(Default, Serialize, Deserialize)]
pub struct Buildings {
    pub list: Vec<Option<Building>>,
    #[serde(skip)]
    pub index: Index,
}
impl Buildings {
    pub fn restore(&mut self) {
        self.index = Index::default();
        for (id, b) in self.list.iter().enumerate() {
            if let Some(b) = b {
                let (low, high) = b.bounds();
                self.index.add(id as u32, low, high);
            }
        }
    }
    pub fn each(&self) -> impl Iterator<Item = (u32, &Building)> {
        self.list
            .iter()
            .enumerate()
            .filter_map(|(i, b)| b.as_ref().map(|b| (i as u32, b)))
    }
    pub fn near(&self, low: V2, high: V2) -> impl Iterator<Item = (u32, &Building)> {
        let found = self.index.near(low, high).into_iter();
        found.filter_map(|id| self.list[id as usize].as_ref().map(|b| (id, b)))
    }
    pub fn at(&self, p: V2) -> Option<u32> {
        self.near(p, p)
            .find(|(_, b)| b.covers(p, 0.0))
            .map(|(id, _)| id)
    }
    pub fn add(&mut self, b: Building) -> u32 {
        let (low, high) = b.bounds();
        let free = self
            .list
            .iter()
            .position(Option::is_none)
            .unwrap_or(self.list.len());
        if free == self.list.len() {
            self.list.push(Some(b))
        } else {
            self.list[free] = Some(b)
        }
        self.index.add(free as u32, low, high);
        free as u32
    }
    /// Into this place of the list if it is free, else anywhere.
    pub fn put(&mut self, id: u32, b: Building) -> u32 {
        let at = id as usize;
        if self.list.get(at).is_some_and(Option::is_some) {
            return self.add(b);
        }
        if self.list.len() <= at {
            self.list.resize(at + 1, None);
        }
        let (low, high) = b.bounds();
        self.list[at] = Some(b);
        self.index.add(id, low, high);
        id
    }
    pub fn remove(&mut self, id: u32) -> Option<Building> {
        let gone = self.list.get_mut(id as usize)?.take()?;
        let (low, high) = gone.bounds();
        self.index.remove(id, low, high);
        Some(gone)
    }
}
