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
pub const CATALOG: [Item; 4] = [
    Item {
        name: "wind-turbine",
        wide: 2,
        deep: 2,
        cost: 4000.0,
        upkeep: 60.0,
        jobs: 1,
    },
    Item {
        name: "water-tower",
        wide: 2,
        deep: 2,
        cost: 3000.0,
        upkeep: 40.0,
        jobs: 1,
    },
    Item {
        name: "small-park",
        wide: 4,
        deep: 3,
        cost: 1200.0,
        upkeep: 25.0,
        jobs: 0,
    },
    Item {
        name: "primary-school",
        wide: 6,
        deep: 5,
        cost: 9000.0,
        upkeep: 420.0,
        jobs: 22,
    },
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
