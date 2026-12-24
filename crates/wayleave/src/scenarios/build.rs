//! Tools to put a town there before the player comes. They grow it by the rules of the game, only faster and for nothing.
use crate::lots::Zone;
use crate::maths::{V2, v2};
use crate::{City, Command, economy, growth};

pub fn road(city: &mut City, kind: u8, a: V2, b: V2) {
    bend(city, kind, a, a.lerp(b, 0.5), b);
}
pub fn bend(city: &mut City, kind: u8, a: V2, middle: V2, b: V2) {
    act(
        city,
        &Command::Road {
            kind,
            curve: [a, middle, b],
        },
    );
}
pub fn zone(city: &mut City, zone: Zone, at: V2, radius: f32) {
    act(
        city,
        &Command::Zone {
            zone,
            radius,
            places: vec![at],
        },
    );
}
pub fn place(city: &mut City, item: u8, at: V2) {
    act(city, &Command::Place { item, at });
}
fn act(city: &mut City, command: &Command) {
    // A town that cannot be built is a fault of the scenario: the tests must hear of it.
    if let Err(fault) = city.act(command) {
        city.state.story.tally[7] += 1.0;
        if cfg!(debug_assertions) || std::env::var_os("SCENARIO").is_some() {
            eprintln!("setup: {command:?}: {fault:?}");
        }
    }
}
/// Builds on the zoned plots until `share` of the tries of a full town are spent, all houses finished and `full` of 1 lived in.
pub fn grow(city: &mut City, people: u32, full: f32) {
    let all = [1.0; 6];
    let mut have = 0;
    let mut idle = 0;
    while have < people && idle < 40_000 {
        idle += 1;
        let id = city.state.rng.below(city.state.roads.segments.len().max(1));
        let Some(Some(s)) = city.state.roads.segments.get(id) else {
            continue;
        };
        if !s.connected {
            continue;
        }
        let rng = &mut city.state.rng;
        let Some(mut b) = growth::sprout(id as u32, &city.strips[id], &city.zones, &all, rng)
        else {
            continue;
        };
        idle = 0;
        b.built = 1.0;
        b.people = (f32::from(b.homes * 3) * full) as u16;
        have += u32::from(b.people);
        city.raise(b);
    }
    city.state
        .buildings
        .list
        .iter_mut()
        .flatten()
        .for_each(|b| b.built = 1.0);
    economy::Economy::day(&mut city.state.economy, &city.state.buildings);
}

/// Streets across a main street from the end of the highway, all zones, people in them.
pub fn town(city: &mut City, people: u32) {
    let start = v2(-1500.0, -200.0);
    road(city, 1, start, start + v2(900.0, 0.0));
    for i in 0..9 {
        let x = 60.0 + 100.0 * i as f32;
        road(city, 0, start + v2(x, -260.0), start + v2(x, 260.0));
    }
    for z in [-260.0, 260.0] {
        road(city, 0, start + v2(60.0, z), start + v2(860.0, z));
    }
    zone(city, Zone::Flats, start + v2(450.0, 0.0), 700.0);
    zone(city, Zone::Shops, start + v2(450.0, 0.0), 130.0);
    zone(city, Zone::Industry, start + v2(850.0, 0.0), 160.0);
    grow(city, people, 0.9);
}
