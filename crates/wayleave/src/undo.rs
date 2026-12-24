//! Taking back: the last deeds, each with what was there before it. Part of the save.
use crate::buildings::Building;
use crate::land::Way;
use crate::roads::Before;
use crate::{City, MONTH};
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;

/// How many deeds are kept.
pub const KEPT: usize = 30;

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct Deed {
    pub tick: u32,
    pub cost: f32,
    pub roads: Before,
    /// Buildings that went, with their numbers.
    pub gone: Vec<(u32, Building)>,
    /// Buildings that came.
    pub new: Vec<u32>,
    /// Zones: place in the raster, what it was.
    pub zones: Vec<(u32, u8)>,
    pub land: Way,
}
impl Deed {
    fn nothing(&self) -> bool {
        self.roads == Before::default()
            && self.gone.is_empty()
            && self.new.is_empty()
            && self.zones.is_empty()
            && self.land.is_empty()
    }
}
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct Undo(VecDeque<Deed>);
impl Undo {
    pub fn push(&mut self, deed: Deed) {
        if deed.nothing() {
            return;
        }
        if self.0.len() == KEPT {
            self.0.pop_front();
        }
        self.0.push_back(deed);
    }
    /// The deed that would be taken back now.
    pub fn last(&self, tick: u32) -> Option<&Deed> {
        self.0.back().filter(|d| tick - d.tick < MONTH)
    }
    pub fn forget(&mut self) {
        self.0.clear();
    }
    /// Those that are too old take no room.
    pub fn sweep(&mut self, tick: u32) {
        self.0.retain(|d| tick - d.tick < MONTH);
    }
    pub fn sound(&self) -> bool {
        self.0.iter().all(|d| d.land.sound())
    }
    pub fn len(&self) -> usize {
        self.0.len()
    }
    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }
}

/// Takes the last deed back. Its price is paid back by whoever calls.
pub(crate) fn undo(city: &mut City) {
    let Some(deed) = city.state.undo.0.pop_back() else {
        return;
    };
    for id in deed.new.iter().rev() {
        city.clear(*id);
    }
    let mut boxes = Vec::new();
    if !deed.land.is_empty() {
        boxes.push(city.land.go_back(&deed.land));
    }
    boxes.extend(city.state.roads.restore_before(deed.roads));
    for (cell, zone) in deed.zones {
        let p = city.zones.put(cell, zone);
        city.touch(p);
    }
    // First the plots, then who stands on them.
    for changed in boxes {
        city.relay(changed);
    }
    for (id, b) in deed.gone {
        // Somebody may have built there meanwhile.
        let (low, high) = b.bounds();
        let taken = city
            .state
            .buildings
            .near(low, high)
            .any(|(_, o)| o.covers(b.at, -1.0) || b.covers(o.at, -1.0));
        if !taken {
            city.put_back(id, b);
        }
    }
}
