//! People, jobs, wishes and money. A first simple version: the shape of the contract, not the depth of the game.
use crate::buildings::Buildings;
use crate::lots::Zone;
use crate::roads::{KINDS, Roads};
use serde::{Deserialize, Serialize};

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
    /// Percent by `Zone`.
    pub tax: [f32; 6],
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
            tax: [0.0, 9.0, 9.0, 9.0, 9.0, 9.0],
        }
    }
}
impl Economy {
    /// Once a day.
    pub fn day(&mut self, buildings: &Buildings) {
        (self.people, self.jobs) = (0, 0);
        let mut shops = 0;
        for (_, b) in buildings.each() {
            self.people += u32::from(b.people);
            self.jobs += u32::from(b.jobs);
            shops += if b.zone() == Zone::Shops {
                u32::from(b.jobs)
            } else {
                0
            };
        }
        let (people, jobs) = (self.people as f32, self.jobs as f32);
        let working = people * 0.5;
        let homes = ((jobs + 40.0 - working) / (working + 40.0)).clamp(-1.0, 1.0);
        let work = ((working + 10.0 - jobs) / (jobs + 40.0)).clamp(-1.0, 1.0);
        let buying = ((people * 0.12 - shops as f32) / (shops as f32 + 10.0)).clamp(-1.0, 1.0);
        self.wish = [0.0, homes, homes - 0.3, buying, work - 0.4, work];
    }
    pub fn month(&mut self, buildings: &Buildings, roads: &Roads) {
        self.income = buildings
            .each()
            .map(|(_, b)| {
                let worth = f32::from(b.people) * 1.1 + f32::from(b.workers) * 1.6;
                worth * self.tax[b.zone as usize] / 9.0
            })
            .sum();
        let upkeep = |b: &crate::buildings::Building| match b.item {
            0 => 0.0,
            n => crate::buildings::CATALOG[n as usize - 1].upkeep,
        };
        self.expenses = roads
            .each()
            .map(|(_, s)| KINDS[s.kind as usize].upkeep * s.length / 1000.0)
            .chain(buildings.each().map(|(_, b)| upkeep(b)))
            .sum();
        self.money += self.income - self.expenses;
    }
}
