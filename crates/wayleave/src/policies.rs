//! What the council may decide. Each has a price, a gain and somebody who hates it.
use crate::lots::Zone;
use serde::{Deserialize, Serialize};

/// The order is the number in commands and files: add at the end.
#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Policy {
    FreeBuses = 0,
    SmokeFilters = 1,
    SortedWaste = 2,
    QuietNights = 3,
    TreeRows = 4,
    ThickWalls = 5,
    SmallTrade = 6,
    TechPark = 7,
    SchoolMeals = 8,
    EveningClasses = 9,
    SmokeAlarms = 10,
    StreetWatch = 11,
    CarFreeCentre = 12,
    LorryBan = 13,
    WaterMeters = 14,
    StreetParties = 15,
    VisitorsTax = 16,
    GreenRoofs = 17,
    FreeMuseums = 18,
    TallHouses = 19,
}
pub const COUNT: usize = 20;
pub struct Rules {
    pub name: &'static str,
    /// Coins a month for each person in the city; below 0 it earns.
    pub cost: f32,
    /// Points of mood in houses, flats, shops, offices, industry.
    pub moods: [f32; 5],
}
const fn rules(name: &'static str, cost: f32, moods: [f32; 5]) -> Rules {
    Rules { name, cost, moods }
}
pub const POLICIES: [Rules; COUNT] = [
    rules("free-buses", 0.30, [0.0, 3.0, 1.0, 1.0, 0.0]),
    rules("smoke-filters", 0.04, [0.0, 0.0, 0.0, 0.0, -9.0]),
    rules("sorted-waste", 0.05, [-2.0, -2.0, -1.0, 0.0, 0.0]),
    rules("quiet-nights", 0.03, [1.0, 0.0, -6.0, 0.0, -2.0]),
    rules("tree-rows", 0.12, [2.0, 2.0, 1.0, 1.0, 0.0]),
    rules("thick-walls", 0.18, [1.0, 1.0, 0.0, -2.0, 0.0]),
    rules("small-trade", 0.05, [0.0, 0.0, 9.0, 0.0, -2.0]),
    rules("tech-park", 0.16, [0.0, 0.0, 0.0, 9.0, -4.0]),
    rules("school-meals", 0.16, [3.0, 3.0, 0.0, 0.0, 0.0]),
    rules("evening-classes", 0.14, [0.0, 1.0, -2.0, 2.0, 0.0]),
    rules("smoke-alarms", 0.05, [-1.0, -1.0, 0.0, 0.0, 0.0]),
    rules("street-watch", 0.04, [1.0, -3.0, 0.0, 0.0, 0.0]),
    rules("car-free-centre", 0.06, [-2.0, 3.0, -4.0, 0.0, 0.0]),
    rules("lorry-ban", 0.02, [3.0, 3.0, -2.0, 0.0, -8.0]),
    rules("water-meters", -0.05, [-3.0, -3.0, 0.0, -1.0, -3.0]),
    rules("street-parties", 0.14, [-2.0, 4.0, 3.0, 0.0, 0.0]),
    rules("visitors-tax", 0.0, [0.0, 0.0, -5.0, -1.0, 0.0]),
    rules("green-roofs", 0.10, [0.0, 2.0, 0.0, -3.0, -3.0]),
    rules("free-museums", 0.10, [2.0, 2.0, 0.0, 0.0, 0.0]),
    rules("tall-houses", 0.0, [-7.0, 1.0, 2.0, 5.0, 0.0]),
];

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct Policies(pub u32);
impl Policies {
    pub fn has(&self, policy: Policy) -> bool {
        self.0 >> policy as u32 & 1 == 1
    }
    /// `yes` where it is in force, else 1.
    pub fn factor(&self, policy: Policy, yes: f32) -> f32 {
        if self.has(policy) { yes } else { 1.0 }
    }
    pub fn set(&mut self, number: u8, on: bool) {
        self.0 = self.0 & !(1 << number) | u32::from(on) << number;
    }
    fn active(&self) -> impl Iterator<Item = &'static Rules> {
        let on = self.0;
        (0..COUNT)
            .filter(move |i| on >> i & 1 == 1)
            .map(|i| &POLICIES[i])
    }
    pub fn mood(&self, zone: Zone) -> f32 {
        match zone {
            Zone::None => 0.0,
            z => self.active().map(|p| p.moods[z as usize - 1]).sum(),
        }
    }
    /// Coins a month.
    pub fn cost(&self, people: u32) -> f32 {
        self.active().map(|p| p.cost).sum::<f32>() * people as f32
    }
}
