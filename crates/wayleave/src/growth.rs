//! What the zones become: every few steps one plot is looked at, and a house may begin there.
use crate::buildings::{ARRIVE, Building, Folk, Service};
use crate::economy::mix;
use crate::lots::{DEEP, PLOT, Strip, Zone, Zones};
use crate::maths::{Rng, smooth, v2};
use crate::needs::{View, asks, mind, think};
use crate::policies::Policy;
use crate::roads::Roads;

/// The largest lot from `place` on that is free and of one zone: plots wide and deep.
fn lot(
    strip: &Strip,
    zones: &Zones,
    side: usize,
    place: usize,
    most: (usize, usize),
) -> Option<(Zone, usize, usize)> {
    let first = strip.get(side, place, 0);
    let zone = zones.get(first.at);
    let free = |place: usize, row: usize| {
        let p = strip.get(side, place, row);
        p.fit && !p.taken && zones.get(p.at) == zone
    };
    if zone == Zone::None || !free(place, 0) {
        return None;
    }
    let deep = (0..most.1.min(DEEP))
        .take_while(|&row| free(place, row))
        .count();
    let straight = |k: usize| strip.get(side, k, 0).back.dot(first.back) > 0.985;
    let wide = (place..strip.places.min(place + most.0))
        .take_while(|&k| straight(k) && (0..deep).all(|row| free(k, row)))
        .count();
    Some((zone, wide, deep))
}

/// A house for a free lot at a random place of this road, or none.
pub fn sprout(
    road: u32,
    strip: &Strip,
    zones: &Zones,
    wish: &[f32; 6],
    rng: &mut Rng,
) -> Option<Building> {
    if strip.places == 0 {
        return None;
    }
    let (side, place) = (rng.below(2), rng.below(strip.places));
    let zone = zones.get(strip.get(side, place, 0).at);
    let (narrow, broad, least) = match zone {
        Zone::None => return None,
        Zone::Houses => (2, 3, 2),
        Zone::Flats => (2, 5, 3),
        Zone::Shops => (1, 4, 2),
        Zone::Offices => (3, 5, 3),
        Zone::Industry => (3, 7, 3),
    };
    let want = narrow + rng.below(broad - narrow + 1);
    let (zone, wide, deep) = lot(strip, zones, side, place, (want, 5))?;
    if wide < narrow || deep < least || rng.share() > wish[zone as usize] {
        return None;
    }
    let deep = if zone == Zone::Houses {
        deep.min(4)
    } else {
        deep
    };
    let (one, two) = (
        strip.get(side, place, 0),
        strip.get(side, place + wide - 1, 0),
    );
    let back = (one.back + two.back).unit();
    let front = one.at.lerp(two.at, 0.5) - back * (PLOT / 2.0);
    let mut b = Building {
        at: front + back * (deep as f32 * PLOT / 2.0),
        y: 0.0,
        back: v2(back.x, back.z),
        wide: wide as u8,
        deep: deep as u8,
        item: 0,
        zone: zone as u8,
        level: 1,
        floors: 1,
        seed: rng.draw() as u16,
        road,
        built: 0.0,
        homes: 0,
        people: 0,
        jobs: 0,
        workers: 0,
        folk: Folk::default(),
        mood: 55,
        fire: 0,
    };
    size(&mut b, 0.0);
    Some(b)
}

/// Floors, homes and jobs of a building for its level. `dense`: 0 at the edge of a town, 1 in its middle on a large road.
pub fn size(b: &mut Building, dense: f32) {
    let l = f32::from(b.level) - 1.0;
    // Neighbours differ, and each keeps its nature when it grows.
    let own = f32::from(b.seed % 101) / 100.0;
    let floors = match b.zone() {
        Zone::Houses => 1.0 + own.max(l / 4.0) * 1.4 + 0.5 * dense,
        Zone::Flats => 4.0 + 1.6 * own + 0.7 * l + dense * l * (2.4 + 1.6 * own),
        Zone::Shops => 1.6 + own + 0.4 * l + dense * l * 0.9,
        Zone::Offices => 3.0 + 2.0 * own + 1.2 * l + dense * l * (4.5 + 4.0 * own),
        _ => 1.0 + own,
    };
    b.floors = floors.min(60.0) as u8;
    let (wide, deep) = (f32::from(b.wide), f32::from(b.deep));
    let area = wide * deep * PLOT * PLOT * 0.4 * f32::from(b.floors);
    let (homes, jobs) = match b.zone() {
        Zone::Houses => (1.0 + (wide / 3.0).floor(), 0.0),
        Zone::Flats => (area / 90.0, 0.0),
        Zone::Shops => (area / 300.0, area / 70.0),
        Zone::Offices => (0.0, area / 28.0),
        _ => (0.0, area / (80.0 - 8.0 * l)),
    };
    (b.homes, b.jobs) = (homes as u16, jobs as u16);
}
/// How close to the middle of things a place is, 0..1: by what the land is worth and by its road.
pub fn dense(view: &View, roads: &Roads, b: &Building) -> f32 {
    let avenue = roads
        .segments
        .get(b.road as usize)
        .and_then(Option::as_ref)
        .is_some_and(|s| s.kind == 1);
    let more = if view.policies.has(Policy::TallHouses) {
        0.2
    } else {
        0.0
    };
    (smooth(70.0, 190.0, view.fields.value.get(b.at)) * if avenue { 1.0 } else { 0.7 } + more)
        .min(1.0)
}

/// How often a year comes round for a building that is looked at three times a day.
const YEARLY: f32 = 1.0 / 1080.0;
/// What a visit changed, for the city.
#[derive(Default)]
pub struct Visit {
    pub came: u16,
    pub born: u16,
    pub died: u16,
    pub left: u16,
    pub why: u8,
    /// It looks different now.
    pub looks: bool,
}

/// A building looks at its place: people come, grow older, learn and go; it rises a level or falls.
pub fn visit(b: &mut Building, view: &View, roads: &Roads, rng: &mut Rng) -> Visit {
    let mut out = Visit::default();
    let mind = mind(view, b);
    let mood = mind.mood();
    // Nobody packs because of one dark evening.
    b.mood = (i16::from(b.mood) + (mood as i16 - i16::from(b.mood)).clamp(-2, 2)) as u8;
    let mood = f32::from(b.mood);
    let was_empty = b.people == 0;
    let firm = mood;
    if b.homes > 0 {
        let above = (b.zone() == Zone::Shops).then(|| think(view, b, Zone::Flats));
        let mood = above.map_or(mood, |m| m.mood());
        let mind = above.unwrap_or(mind);
        let at = |s: Service| view.services.at(s, b.road);
        let mut some =
            |n: u16, rate: f32| ((f32::from(n) * rate * YEARLY + rng.share()) as u16).min(n);
        let [children, young, grown, old] = b.folk.ages;
        let good = at(Service::Health);
        let died = some(old, 0.075 - 0.02 * good);
        let aged = some(grown, 1.0 / 35.0);
        let settled = some(young, 1.0 / 12.0);
        let big = some(children, 1.0 / 18.0);
        let born = some(young, 0.075) + some(grown, 0.012);
        let evening = if view.policies.has(Policy::EveningClasses) {
            2.0
        } else {
            1.0
        };
        let plain = (young + grown).saturating_sub(b.folk.high);
        let passed = some(plain, 0.11 * evening * at(Service::High))
            + some(
                big,
                at(Service::School) * (0.2 + 0.7 * at(Service::High)) / YEARLY,
            );
        let studied = some(
            b.folk.high.min(young + grown) - b.folk.learned.min(young + grown),
            0.09 * at(Service::University),
        );
        for _ in 0..died {
            b.folk.less(3);
        }
        b.folk.ages[2] -= aged;
        b.folk.ages[3] += aged;
        b.folk.ages[1] -= settled;
        b.folk.ages[2] += settled;
        b.folk.ages[0] -= big;
        b.folk.ages[1] += big;
        let born = if b.people < b.room() { born } else { 0 };
        b.folk.ages[0] += born;
        b.folk.high = (b.folk.high + passed).min(b.folk.grown());
        b.folk.learned = (b.folk.learned + studied).min(b.folk.high);
        (out.died, out.born) = (died, born);

        let wish = view.economy.pull;
        let room = b.room().saturating_sub(b.folk.count());
        if room > 0
            && mood > 36.0
            && wish > 0.0
            && rng.share() < view.economy.known * (0.25 + wish) * (mood - 28.0) / 60.0
        {
            let n = (1 + rng.below(3 + b.homes as usize / 12) as u16).min(room);
            let level = f32::from(b.level);
            for _ in 0..n {
                let mut left = rng.share();
                let age = ARRIVE
                    .iter()
                    .position(|share| {
                        left -= share;
                        left < 0.0
                    })
                    .unwrap_or(2);
                b.folk.ages[age] += 1;
                if age > 0 && rng.share() < 0.26 + 0.09 * level {
                    b.folk.high += 1;
                    b.folk.learned += u16::from(rng.share() < 0.05 + 0.06 * level);
                }
            }
            out.came = n;
        } else if mood < 33.0 && b.folk.count() > 0 && rng.share() < (36.0 - mood) / 60.0 {
            let n = (1 + rng.below(2 + b.homes as usize / 12) as u16).min(b.folk.count());
            for _ in 0..n {
                let mut k = rng.below(b.folk.count() as usize) as u16;
                let age = b
                    .folk
                    .ages
                    .iter()
                    .position(|&a| {
                        if k < a {
                            true
                        } else {
                            k -= a;
                            false
                        }
                    })
                    .unwrap_or(2);
                b.folk.less(age);
            }
            (out.left, out.why) = (n, mind.worst() as u8);
        }
        b.people = b.folk.count();
    }
    if b.jobs > 0 {
        let share = if b.item == 0 && firm < 25.0 {
            firm / 25.0
        } else {
            1.0
        };
        let fill: f32 = mix(b.zone(), b.level)
            .iter()
            .zip(&view.economy.fill)
            .map(|(m, f)| m * f)
            .sum();
        b.workers = (f32::from(b.jobs) * fill.min(1.0) * share + rng.share()) as u16;
        b.workers = b.workers.min(b.jobs);
    }
    out.looks = was_empty != (b.people == 0) && b.homes > 0;
    if b.item > 0 {
        return out;
    }
    // Up when the place earns it, down when it has not for long.
    let e = view.economy;
    let value = view.fields.value.get(b.at);
    let better = asks(b.zone(), b.level);
    let now = asks(b.zone(), b.level.saturating_sub(1));
    let full = b.homes == 0 || b.people * 10 >= b.room() * 7;
    let zone = b.zone as usize;
    let mood = firm;
    let up = b.level < 5
        && full
        && mood >= better.0
        && value >= better.1
        && e.schooled >= better.2
        && e.wish[zone] > -0.15;
    let down =
        b.level > 1 && (mood < now.0 - 18.0 || value < now.1 - 22.0 || e.schooled < now.2 - 10.0);
    if up && rng.share() < 0.02 || down && rng.share() < 0.004 {
        b.level = if up { b.level + 1 } else { b.level - 1 };
        let dense = dense(view, roads, b);
        size(b, dense);
        if up {
            b.built = 0.35;
        }
        out.looks = true;
    }
    out
}
