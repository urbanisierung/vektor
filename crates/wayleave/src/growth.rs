//! What the zones become: every few steps one plot is looked at, and a house may begin there.
use crate::buildings::Building;
use crate::lots::{DEEP, PLOT, Strip, Zone, Zones};
use crate::maths::{Rng, v2};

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
    let floors = match zone {
        Zone::Houses => 1 + rng.below(2),
        Zone::Flats => 4 + rng.below(4),
        Zone::Shops => 2 + rng.below(3),
        Zone::Offices => 5 + rng.below(9),
        _ => 1 + rng.below(2),
    } as u8;
    let area = (wide * deep) as f32 * PLOT * PLOT * 0.4 * f32::from(floors);
    let (homes, jobs) = match zone {
        Zone::Houses => (1.0 + (wide / 3) as f32, 0.0),
        Zone::Flats => (area / 90.0, 0.0),
        Zone::Shops => (area / 300.0, area / 70.0),
        Zone::Offices => (0.0, area / 28.0),
        _ => (0.0, area / 80.0),
    };
    Some(Building {
        at: front + back * (deep as f32 * PLOT / 2.0),
        y: 0.0,
        back: v2(back.x, back.z),
        wide: wide as u8,
        deep: deep as u8,
        item: 0,
        zone: zone as u8,
        level: 1,
        floors,
        seed: rng.draw() as u16,
        road,
        built: 0.0,
        homes: homes as u16,
        people: 0,
        jobs: jobs as u16,
        workers: 0,
    })
}
