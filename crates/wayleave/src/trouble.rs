//! What goes wrong: fires that spread, storms that cut lines, heat waves, floods. It costs money and nerves; nobody is hurt on screen.
use crate::buildings::{Buildings, RUIN, Service};
use crate::fields::{SIDE, SIZE, cell};
use crate::land::Land;
use crate::lots::Zone;
use crate::maths::{Rng, V2, v2};
use crate::news::{Code, News};
use crate::policies::{Policies, Policy};
use crate::roads::Roads;
use crate::services::Services;
use crate::{MONTH, PLAY};
use serde::{Deserialize, Serialize};

/// Lines that a storm has torn down.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Cut {
    pub at: V2,
    pub radius: f32,
    /// The day on which they hang again.
    pub until: u32,
}
#[derive(Clone, Default, Serialize, Deserialize)]
pub struct Trouble {
    /// The player wants none. The scenario's own still comes.
    pub off: bool,
    pub cuts: Vec<Cut>,
    pub hot_until: u32,
    /// Free play's own flood: metres, and its last day.
    pub level: f32,
    pub flood_until: u32,
    /// Level and version of the land that `wet` belongs to.
    known: (f32, u32),
    /// Squares of `fields` under water, a bit each; empty: none.
    wet: Vec<u32>,
}
/// All that a day of trouble looks at and changes.
pub struct Town<'a> {
    pub buildings: &'a mut Buildings,
    pub services: &'a Services,
    pub policies: &'a Policies,
    pub roads: &'a Roads,
    pub land: &'a Land,
    pub news: &'a mut News,
    pub rng: &'a mut Rng,
    pub money: &'a mut f32,
    pub tick: u32,
    pub people: u32,
    /// Free play: storms, heat and floods come by themselves.
    pub free: bool,
    /// Metres the scenario lets the water rise.
    pub water: f32,
    pub warned: bool,
}
#[derive(Default)]
pub struct Outcome {
    /// Buildings that look different.
    pub changed: Vec<V2>,
    /// Ruins that are cleared away now.
    pub gone: Vec<u32>,
}

impl Trouble {
    pub fn wet(&self, p: V2) -> bool {
        !self.wet.is_empty() && {
            let i = cell(p);
            self.wet[i / 32] >> (i % 32) & 1 == 1
        }
    }
    pub fn day(&mut self, t: Town) -> Outcome {
        let today = t.tick / crate::DAY;
        let mut out = Outcome::default();
        self.fires(
            &t.services.reach[Service::Fire as usize],
            t.policies,
            t.buildings,
            t.news,
            t.rng,
            t.tick,
            &mut out,
        );
        self.cuts.retain(|c| c.until > today);
        if self.level > 0.0 && today >= self.flood_until {
            self.level = 0.0;
        }
        let month = t.tick / MONTH % 12;
        if t.free && !self.off && t.people > 600 {
            if t.rng.below(500) == 0 {
                let id = t.rng.below(t.roads.segments.len().max(1));
                if let Some(Some(s)) = t.roads.segments.get(id) {
                    let (radius, days) = if t.warned { (160.0, 2) } else { (320.0, 4) };
                    self.cuts.push(Cut {
                        at: s.curve[1],
                        radius,
                        until: today + days,
                    });
                    t.news
                        .say(Code::Storm, t.tick, Some(s.curve[1]), days as f32, 0);
                }
            }
            if (5..8).contains(&month) && self.hot_until < today && t.rng.below(150) == 0 {
                self.hot_until = today + 18;
                t.news.say(Code::Heat, t.tick, None, 18.0, 0);
            }
            if month == 2 && self.level == 0.0 && t.rng.below(120) == 0 {
                self.level = 0.8 + 1.2 * t.rng.share();
                self.flood_until = today + 9;
            }
        }
        self.flood(
            self.level.max(t.water),
            t.land,
            t.buildings,
            t.news,
            t.tick,
            t.money,
        );
        out
    }

    #[allow(clippy::too_many_arguments)]
    fn fires(
        &self,
        reach: &[u8],
        policies: &Policies,
        buildings: &mut Buildings,
        news: &mut News,
        rng: &mut Rng,
        tick: u32,
        out: &mut Outcome,
    ) {
        let help = |road: u32| f32::from(reach.get(road as usize).copied().unwrap_or(0)) / 255.0;
        let mut spreads = Vec::new();
        for (id, slot) in buildings.list.iter_mut().enumerate() {
            let Some(b) = slot.as_mut().filter(|b| b.fire > 0) else {
                continue;
            };
            if b.fire == RUIN {
                if rng.below(45) == 0 {
                    out.gone.push(id as u32);
                }
                continue;
            }
            b.fire += 1;
            if rng.share() < 0.12 + 0.75 * help(b.road) || b.item > 0 && b.fire > 7 {
                b.fire = 0;
                out.changed.push(b.at);
                news.say(Code::FireOut, tick, Some(b.at), 1.0, 0);
            } else if b.fire > 5 && b.item == 0 {
                b.fire = RUIN;
                news.say(Code::Burnt, tick, Some(b.at), f32::from(b.people), 0);
                (b.people, b.workers, b.folk) = (0, 0, crate::buildings::Folk::default());
                out.changed.push(b.at);
            } else if b.fire > 2 {
                spreads.push((b.at, b.bounds(), 0.10 * (1.25 - help(b.road))));
            }
        }
        for (at, (low, high), chance) in spreads {
            let near: Vec<u32> = buildings.near(low, high).map(|(id, _)| id).collect();
            for id in near {
                let b = buildings.list[id as usize].as_mut().unwrap();
                let close = (b.at - at).length() < (high - low).length() * 0.5 + 10.0;
                if close && b.fire == 0 && b.built >= 1.0 && rng.share() < chance {
                    b.fire = 1;
                    out.changed.push(b.at);
                }
            }
        }
        // One place a day may be careless: the more buildings, the likelier.
        let all = buildings.list.len();
        if self.off || all == 0 {
            return;
        }
        let id = rng.below(all);
        let risk = rng.share();
        let Some(b) = buildings.list[id].as_mut().filter(|b| b.works()) else {
            return;
        };
        let kind = if b.zone() == Zone::Industry { 3.0 } else { 1.0 };
        let alarms = policies.factor(Policy::SmokeAlarms, 0.5);
        if all > 60 && risk < all.min(20_000) as f32 * 4e-6 * kind * alarms * (1.4 - help(b.road)) {
            b.fire = 1;
            out.changed.push(b.at);
            news.say(Code::Fire, tick, Some(b.at), 1.0, u32::from(b.zone));
        }
    }

    fn flood(
        &mut self,
        level: f32,
        land: &Land,
        buildings: &Buildings,
        news: &mut News,
        tick: u32,
        money: &mut f32,
    ) {
        if level <= 0.0 {
            if !self.wet.is_empty() {
                self.wet = Vec::new();
                self.known = (0.0, 0);
                news.say(Code::FloodOver, tick, None, 0.0, 0);
            }
            return;
        }
        if self.known == (level, land.version) {
            return;
        }
        let new = self.wet.is_empty();
        self.known = (level, land.version);
        let flood = land.flood(level);
        self.wet = vec![0; SIDE * SIDE / 32];
        for i in 0..SIDE * SIDE {
            let at = |k: usize| (k as f32 + 0.5) * SIZE - PLAY;
            if flood.depth(land, v2(at(i % SIDE), at(i / SIDE))) > 0.1 {
                self.wet[i / 32] |= 1 << (i % 32);
            }
        }
        if new {
            let mut hit = 0;
            let mut place = None;
            for (_, b) in buildings.each().filter(|(_, b)| self.wet(b.at)) {
                hit += 1;
                place = place.or(Some(b.at));
                *money -= 40.0 * f32::from(b.wide);
            }
            if hit > 0 {
                news.say(Code::Flood, tick, place, hit as f32, 0);
            }
        }
    }
}
