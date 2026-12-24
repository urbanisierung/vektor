//! What lies over the land, in squares of 16 m: smoke, noise, crime, the worth of the land. Each follows from what stands there,
//! spreads by an exponential blur along both axes, and moves towards its new value from day to day. Values are 0 to 255.
use crate::PLAY;
use crate::buildings::Buildings;
use crate::land::{Land, area};
use crate::lots::Zone;
use crate::maths::{V2, sqrt, v2};
use crate::policies::{Policies, Policy};
use crate::roads::{self, KINDS, Roads};
use serde::{Deserialize, Serialize};

pub const SIDE: usize = 256;
pub const SIZE: f32 = 16.0;
const CELLS: usize = SIDE * SIDE;

/// The square at a place, inside the part that can be built on.
pub fn cell(p: V2) -> usize {
    let at = |v: f32| (((v + PLAY) / SIZE).max(0.0) as usize).min(SIDE - 1);
    at(p.z) * SIDE + at(p.x)
}
/// In steps of 1/16.
#[derive(Clone, Serialize, Deserialize)]
#[serde(into = "Vec<u8>", try_from = "Vec<u8>")]
pub struct Field(pub Vec<u16>);
const STEPS: f32 = 16.0;
/// Saved as what changes from square to square: one byte, mostly, and two for a run of squares that are alike.
impl From<Field> for Vec<u8> {
    fn from(field: Field) -> Self {
        let mut out = Self::new();
        let mut last = 0;
        let mut i = 0;
        while i < field.0.len() {
            let alike = field.0[i..]
                .iter()
                .take(255)
                .take_while(|v| **v == last)
                .count();
            if alike > 0 {
                out.extend([0, alike as u8]);
                i += alike;
                continue;
            }
            let now = field.0[i];
            match i32::from(now) - i32::from(last) {
                d @ -63..=63 => out.push((d + 128) as u8),
                _ => out.extend([1, now as u8, (now >> 8) as u8]),
            }
            last = now;
            i += 1;
        }
        out
    }
}
impl TryFrom<Vec<u8>> for Field {
    type Error = &'static str;
    fn try_from(bytes: Vec<u8>) -> Result<Self, Self::Error> {
        const WRONG: &str = "no field";
        let mut out = Vec::with_capacity(CELLS);
        let mut last = 0_u16;
        let mut bytes = bytes.into_iter();
        while let Some(b) = bytes.next() {
            let mut next = || bytes.next().ok_or(WRONG);
            match b {
                0 => {
                    let n = usize::from(next()?);
                    out.resize(out.len() + n, last);
                    continue;
                }
                1 => last = u16::from_le_bytes([next()?, next()?]),
                d => last = last.wrapping_add_signed(i16::from(d) - 128),
            }
            out.push(last);
        }
        if out.len() == CELLS {
            Ok(Self(out))
        } else {
            Err(WRONG)
        }
    }
}
impl Default for Field {
    fn default() -> Self {
        Self(vec![0; CELLS])
    }
}
impl Field {
    pub fn get(&self, p: V2) -> f32 {
        f32::from(self.0[cell(p)]) / STEPS
    }
    /// Goes a part of the way to what it should be.
    fn ease(&mut self, to: &[f32], part: f32) {
        for (v, to) in self.0.iter_mut().zip(to) {
            let now = f32::from(*v);
            let goal = to.clamp(0.0, 255.9) * STEPS;
            let step = (goal - now) * part;
            // The last bit of the way at once, or it would never arrive.
            let next = if step.abs() < 1.0 { goal } else { now + step };
            *v = next as i32 as u16;
        }
    }
}

#[derive(Default, Serialize, Deserialize)]
pub struct Fields {
    pub smoke: Field,
    pub noise: Field,
    pub crime: Field,
    pub value: Field,
    #[serde(skip)]
    scene: Scene,
    #[serde(skip)]
    work: [Vec<f32>; 2],
    /// All of the way at once: for towns that are there from the start.
    #[serde(skip)]
    pub rush: bool,
}

/// Blurs along both axes. `x`, `z`: how much goes on to the next square, each forwards and backwards. The sum stays.
fn blur(v: &mut [f32], x: [f32; 2], z: [f32; 2]) {
    let gain = |[a, b]: [f32; 2]| (1.0 - a) * (1.0 - b);
    let k = gain(x) * gain(z);
    // Adding forwards, then backwards over that, is the product of both: an exponential to each side.
    // Each square waits for the one before, so eight rows go side by side.
    const ROWS: usize = 8;
    for rows in v.as_chunks_mut::<{ SIDE * ROWS }>().0 {
        let mut so_far = [0.0; ROWS];
        for i in 0..SIDE {
            for (r, s) in so_far.iter_mut().enumerate() {
                *s = rows[r * SIDE + i] + x[0] * *s;
                rows[r * SIDE + i] = *s;
            }
        }
        so_far = [0.0; ROWS];
        for i in (0..SIDE).rev() {
            for (r, s) in so_far.iter_mut().enumerate() {
                *s = rows[r * SIDE + i] + x[1] * *s;
                rows[r * SIDE + i] = *s;
            }
        }
    }
    for j in 1..SIDE {
        let (before, now) = v.split_at_mut(j * SIDE);
        let above = &before[(j - 1) * SIDE..];
        now[..SIDE]
            .iter_mut()
            .zip(above)
            .for_each(|(v, a)| *v += z[0] * a);
    }
    for j in (0..SIDE - 1).rev() {
        let (now, after) = v.split_at_mut((j + 1) * SIDE);
        let row = &mut now[j * SIDE..];
        row.iter_mut()
            .zip(&after[..SIDE])
            .for_each(|(v, b)| *v += z[1] * b);
    }
    v.iter_mut().for_each(|v| *v *= k);
}
/// From 0 to 255: much more of a bad thing is not much worse.
fn bend(v: &mut [f32], k: f32) {
    v.iter_mut()
        .for_each(|v| *v = 255.0 * (1.0 - 60.0 / (60.0 + *v * k)));
}
fn clean(v: &mut Vec<f32>) {
    v.clear();
    v.resize(CELLS, 0.0);
}
/// Something along the middle of every road, `of` for each 16 m.
fn along(roads: &Roads, v: &mut [f32], of: impl Fn(&roads::Segment) -> f32) {
    for (_, s) in roads.each() {
        let amount = of(s) * s.length / SIZE / 24.0;
        for p in &roads::line(&s.curve)[1..] {
            v[cell(*p)] += amount;
        }
    }
}
/// Smoke of a grown building, a month's worth of workers or stoves.
fn smoke(zone: Zone, level: u8, people: u16, workers: u16, winter: f32) -> f32 {
    match zone {
        // The better the works, the less leaves the chimney.
        Zone::Industry => f32::from(workers) * (1.15 - 0.2 * f32::from(level)),
        Zone::Houses | Zone::Flats => f32::from(people) * 0.06 * winter,
        _ => 0.0,
    }
}
pub struct Air {
    /// Where the wind blows to, and how hard: metres a second.
    pub wind: V2,
    /// Factor on all smoke.
    pub smoke: f32,
    /// 0..1.
    pub winter: f32,
}

impl Fields {
    pub fn air(&mut self, b: &Buildings, roads: &Roads, policies: &Policies, air: &Air) {
        let work = &mut self.work[0];
        clean(work);
        let filters = policies.factor(Policy::SmokeFilters, 0.45);
        for (_, b) in b.each().filter(|(_, b)| b.built >= 1.0) {
            let own = match b.thing() {
                Some(item) => {
                    item.smoke
                        * if item.jobs > 0 {
                            0.4 + 0.6 * f32::from(b.workers) / f32::from(b.jobs.max(1))
                        } else {
                            1.0
                        }
                }
                None => {
                    smoke(b.zone(), b.level, b.people, b.workers, air.winter)
                        * if b.zone() == Zone::Industry {
                            filters
                        } else {
                            1.0
                        }
                }
            };
            work[cell(b.at)] += own
                + if b.fire > 0 && b.fire < crate::buildings::RUIN {
                    150.0
                } else {
                    0.0
                };
        }
        let cars = policies.factor(Policy::CarFreeCentre, 0.8);
        along(roads, work, |s| {
            3.0 * cars * s.load.min(1.5) * KINDS[s.kind as usize].capacity / 9000.0
        });
        // With the wind it goes far, against it hardly at all. Still air keeps it where it is made.
        let way = |v: f32| {
            let far = |v: f32| (0.80 + 0.03 * v).clamp(0.55, 0.955);
            [far(v), far(-v)]
        };
        blur(work, way(air.wind.x), way(air.wind.z));
        let hard = sqrt(air.wind.dot(air.wind));
        let trees =
            policies.factor(Policy::TreeRows, 0.88) * policies.factor(Policy::GreenRoofs, 0.93);
        let k = 34.0 * air.smoke * trees * (1.5 - 0.1 * hard).clamp(0.6, 1.5);
        bend(work, k);
        self.smoke.ease(work, if self.rush { 1.0 } else { 0.12 });
    }

    pub fn noise(&mut self, b: &Buildings, roads: &Roads, policies: &Policies) {
        let work = &mut self.work[0];
        clean(work);
        for (_, b) in b.each().filter(|(_, b)| b.built >= 1.0) {
            work[cell(b.at)] += match (b.thing(), b.zone()) {
                (Some(item), _) => item.din,
                (None, Zone::Industry) => 0.9 * f32::from(b.workers),
                (None, Zone::Shops) => 0.35 * f32::from(b.workers),
                _ => 0.0,
            };
        }
        let lorries = policies.factor(Policy::LorryBan, 0.75);
        along(roads, work, |s| {
            let kind = &KINDS[s.kind as usize];
            lorries
                * (0.8
                    + kind.speed / 9.0 * 6.0 * s.load.min(1.2) * kind.capacity / 9000.0
                    + if kind.frontage { 0.0 } else { 12.0 })
        });
        blur(work, [0.62; 2], [0.62; 2]);
        let k = 7.0 * policies.factor(Policy::QuietNights, 0.75);
        bend(work, k);
        self.noise.ease(work, 0.5);
    }

    /// `idle`: share of those without work. `police`: by road, 0 to 255.
    pub fn crime(&mut self, b: &Buildings, police: &[u8], idle: f32, policies: &Policies) {
        let work = &mut self.work[0];
        clean(work);
        for (_, b) in b.each().filter(|(_, b)| b.built >= 1.0) {
            let watch = f32::from(police.get(b.road as usize).copied().unwrap_or(0)) / 255.0;
            let poor = 1.3 - 0.2 * f32::from(b.level);
            let tempts = f32::from(b.people) * 0.05 * (0.5 + 6.0 * idle)
                + if b.zone() == Zone::Shops {
                    0.1 * f32::from(b.workers)
                } else {
                    0.0
                };
            let ruin = if b.fire == crate::buildings::RUIN || b.homes > 0 && b.people == 0 {
                1.5
            } else {
                0.0
            };
            work[cell(b.at)] += (tempts * poor + ruin) * (1.0 - 0.85 * watch);
        }
        blur(work, [0.75; 2], [0.75; 2]);
        let k = 22.0 * policies.factor(Policy::StreetWatch, 0.75);
        bend(work, k);
        self.crime.ease(work, if self.rush { 1.0 } else { 0.1 });
    }

    pub fn value(&mut self, b: &Buildings, land: &Land, policies: &Policies) {
        self.look(land);
        let [heart, lift] = &mut self.work;
        clean(heart);
        clean(lift);
        for (_, b) in b.each().filter(|(_, b)| b.built >= 1.0) {
            let at = cell(b.at);
            match (b.thing(), b.zone()) {
                (Some(item), _) => lift[at] += item.lift,
                (None, Zone::Shops) => heart[at] += f32::from(b.workers),
                (None, Zone::Offices) => heart[at] += 0.5 * f32::from(b.workers),
                (None, Zone::Industry) => lift[at] -= 0.12 * f32::from(b.workers),
                (None, _) => {
                    heart[at] += 0.05 * f32::from(b.people);
                    lift[at] += 0.6 * (f32::from(b.level) - 1.5);
                }
            }
            if b.fire > 0 {
                lift[at] -= 12.0;
            }
        }
        // A centre is felt half a kilometre away, a park around the corner.
        blur(heart, [0.93; 2], [0.93; 2]);
        blur(lift, [0.78; 2], [0.78; 2]);
        let more = if policies.has(Policy::TreeRows) {
            6.0
        } else {
            0.0
        };
        let bad = self.smoke.0.iter().zip(&self.noise.0).zip(&self.crime.0);
        for (((worth, heart), scene), ((smoke, noise), crime)) in
            lift.iter_mut().zip(heart).zip(&self.scene.worth).zip(bad)
        {
            let centre = 120.0 * (1.0 - 1.0 / (1.0 + *heart * 2.2));
            let near = (*worth * 26.0).clamp(-60.0, 65.0);
            let bad =
                0.32 * f32::from(*smoke) + 0.22 * f32::from(*noise) + 0.25 * f32::from(*crime);
            *worth = 42.0 + more + *scene + centre + near - bad / STEPS;
        }
        self.value.ease(lift, if self.rush { 1.0 } else { 0.08 });
    }

    /// Water nearby and a view over the land, 0 to 50. Only what has changed is looked at again.
    pub fn look(&mut self, land: &Land) {
        let old = &mut self.scene;
        if old.version == land.version && !old.worth.is_empty() {
            return;
        }
        let fresh = old.worth.is_empty();
        if fresh {
            old.raw = core::array::from_fn(|_| vec![0.0; CELLS]);
            old.around = old.raw.clone();
            // Nothing lies beyond the rim: without this, all of it would be a hill.
            old.share = vec![1.0; CELLS];
            blur(&mut old.share, WIDE, WIDE);
        }
        let part = if fresh {
            Some((v2(-PLAY, -PLAY), v2(PLAY, PLAY)))
        } else {
            land.since(old.version)
        };
        old.version = land.version;
        let mut news = [fresh; 3];
        if let Some((low, high)) = part {
            let far = v2(SIZE, SIZE);
            let (one, two) = (cell(low - far), cell(high + far));
            for j in one / SIDE..=two / SIDE {
                for i in one % SIDE..=two % SIDE {
                    let at = |k: usize| (k as f32 + 0.5) * SIZE - PLAY;
                    let p = v2(at(i), at(j));
                    let now = [
                        f32::from(land.wet(p.x, p.z)),
                        f32::from(land.cover_at(p.x, p.z) == area::WOOD),
                        land.height(p.x, p.z),
                    ];
                    for k in 0..3 {
                        let was = &mut old.raw[k][j * SIDE + i];
                        news[k] |= *was != now[k];
                        *was = now[k];
                    }
                }
            }
        }
        for (k, wide) in [NEAR, NEAR, WIDE]
            .into_iter()
            .enumerate()
            .filter(|(k, _)| news[*k])
        {
            old.around[k].copy_from_slice(&old.raw[k]);
            blur(&mut old.around[k], wide, wide);
        }
        if news == [false; 3] {
            return;
        }
        let [water, wood, height] = &old.around;
        let scene = (0..CELLS).map(|i| {
            let view = ((old.raw[2][i] - height[i] / old.share[i]) * 1.6).clamp(-4.0, 22.0);
            (water[i] * 2.4).min(1.0) * 26.0 + wood[i].min(0.6) * 14.0 + view
        });
        old.worth = scene.collect();
    }
}
const NEAR: [f32; 2] = [0.8; 2];
const WIDE: [f32; 2] = [0.9; 2];

/// What the land is worth by itself, and what that is made of: water, wood, height, and the same smoothed. Follows from the land.
#[derive(Default)]
struct Scene {
    version: u32,
    raw: [Vec<f32>; 3],
    around: [Vec<f32>; 3],
    share: Vec<f32>,
    worth: Vec<f32>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_field_comes_back_from_its_bytes() {
        let mut field = Field::default();
        for (i, v) in field.0.iter_mut().enumerate().skip(700) {
            *v = (i / 3 % 900) as u16 * u16::from(i % 5000 > 900);
        }
        let bytes = Vec::<u8>::from(field.clone());
        assert!(bytes.len() < CELLS, "{}", bytes.len());
        assert_eq!(Field::try_from(bytes).unwrap().0, field.0);
        assert!(Field::try_from(vec![0]).is_err());
    }

    #[test]
    fn a_blur_keeps_the_sum_and_leans_with_the_wind() {
        let mut v = vec![0.0; CELLS];
        let middle = 128 * SIDE + 128;
        v[middle] = 100.0;
        blur(&mut v, [0.9, 0.6], [0.7, 0.7]);
        let sum: f32 = v.iter().sum();
        assert!((sum - 100.0).abs() < 0.1, "{sum}");
        assert!(v[middle + 5] > 3.0 * v[middle - 5]);
        assert!((v[middle + 5 * SIDE] - v[middle - 5 * SIDE]).abs() < 1e-3);
    }
}
