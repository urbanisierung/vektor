//! Everything that stands: what grew in the zones, and what the player placed.
use crate::index::Index;
use crate::lots::{PLOT, Zone};
use crate::maths::{V2, v2};
use serde::{Deserialize, Serialize};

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
}
const fn item(name: &'static str, wide: u8, deep: u8, cost: f32, upkeep: f32, jobs: u16) -> Item {
    Item {
        name,
        wide,
        deep,
        cost,
        upkeep,
        jobs,
    }
}
/// Name, plots wide and deep, cost, upkeep a month, jobs.
pub const CATALOG: [Item; 40] = [
    item("wind-turbine", 2, 2, 4_000.0, 60.0, 1),
    item("water-tower", 2, 2, 3_000.0, 40.0, 1),
    item("small-park", 4, 3, 1_200.0, 25.0, 0),
    item("primary-school", 6, 5, 9_000.0, 420.0, 22),
    item("gas-plant", 8, 5, 42_000.0, 1_900.0, 40),
    item("coal-plant", 10, 5, 34_000.0, 1_500.0, 90),
    item("solar-field", 8, 5, 26_000.0, 260.0, 4),
    item("battery-hall", 5, 4, 30_000.0, 320.0, 6),
    item("pump-station", 3, 3, 5_000.0, 90.0, 3),
    item("sewage-works", 8, 5, 18_000.0, 520.0, 16),
    item("recycling-yard", 6, 5, 14_000.0, 460.0, 28),
    item("landfill", 10, 5, 7_000.0, 240.0, 12),
    item("incinerator", 7, 5, 38_000.0, 1_300.0, 32),
    item("clinic", 4, 4, 9_000.0, 480.0, 24),
    item("hospital", 9, 5, 62_000.0, 3_400.0, 260),
    item("fire-house", 4, 4, 7_500.0, 380.0, 16),
    item("fire-station", 7, 5, 24_000.0, 1_200.0, 60),
    item("police-post", 3, 3, 6_000.0, 320.0, 12),
    item("police-station", 6, 5, 22_000.0, 1_150.0, 70),
    item("high-school", 8, 5, 26_000.0, 1_250.0, 70),
    item("university", 12, 5, 88_000.0, 4_200.0, 380),
    item("library", 5, 4, 14_000.0, 420.0, 14),
    item("playground", 3, 3, 900.0, 20.0, 0),
    item("square", 5, 5, 4_800.0, 60.0, 0),
    item("big-park", 10, 5, 6_500.0, 130.0, 3),
    item("sports-ground", 9, 5, 8_200.0, 210.0, 5),
    item("pool", 6, 5, 15_000.0, 520.0, 14),
    item("stadium", 14, 5, 120_000.0, 3_600.0, 110),
    item("town-hall", 6, 5, 36_000.0, 900.0, 120),
    item("court", 6, 5, 30_000.0, 850.0, 80),
    item("museum", 7, 5, 40_000.0, 980.0, 46),
    item("theatre", 6, 5, 34_000.0, 880.0, 60),
    item("market-hall", 6, 4, 17_000.0, 260.0, 70),
    item("bus-depot", 6, 5, 16_000.0, 620.0, 48),
    item("tram-depot", 7, 5, 28_000.0, 940.0, 56),
    item("railway-station", 12, 5, 95_000.0, 2_600.0, 130),
    item("harbour", 12, 5, 110_000.0, 2_900.0, 210),
    item("heating-plant", 6, 5, 24_000.0, 880.0, 22),
    item("weather-station", 3, 3, 3_500.0, 70.0, 2),
    item("observatory", 6, 5, 27_000.0, 420.0, 18),
];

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
}
impl Building {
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
