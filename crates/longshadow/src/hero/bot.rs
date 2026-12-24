//! A plain player for tests: goes straight for a place and climbs, swims and glides over what is in the way.

use super::{Act, Hero, facing};
use crate::{Valley, World, button, map};
use core::f32::consts::TAU;
use netplay::{Input, glam::Vec3};

/// One tick towards x, z.
pub fn head_for(hero: &Hero, valley: &Valley, x: f32, z: f32, tick: u32) -> Input {
    let way = Vec3::new(x - hero.pos.x, 0.0, z - hero.pos.z);
    let mut yaw = facing(way);
    let mut input = Input {
        y: 127,
        ..Input::default()
    };
    let over = hero.pos.y - valley.land.height(hero.pos.x, hero.pos.z);
    let mut press = |button, when: bool| {
        if when {
            input.buttons |= button;
        }
    };
    match hero.act {
        Act::Ground => {
            // Every ten seconds a little to one side, to get away from a dead end.
            let round = tick / 600;
            if tick % 600 < 100 && hero.vel.length() < 1.5 {
                yaw += if round.is_multiple_of(2) { 1.1 } else { -1.1 };
            }
            // Out of breath before a wall: rest first.
            let ahead = hero.pos + way.normalize_or_zero() * 1.5;
            let steep = valley.land.normal(ahead.x, ahead.z).y < 0.75;
            // And before a swim.
            let shore = hero.pos + way.normalize_or_zero() * 12.0;
            let wet = valley.land.water(shore.x, shore.z).is_some();
            if hero.breath < super::BREATH - 0.5 && (steep || wet || hero.spent) {
                input.y = 0;
            }
            press(button::SPRINT, hero.breath > 5.0);
            press(button::JUMP, tick.is_multiple_of(90));
        }
        Act::Air => press(
            button::PARASOL,
            over > 5.0 && hero.vel.y < -3.0 && tick.is_multiple_of(2),
        ),
        // Down in time, so that it does not come to a lake out of breath.
        Act::Glide => press(button::PARASOL, hero.breath < 2.5 && over < 5.0),
        Act::Climb if hero.rests && hero.breath < 9.0 => input.y = 0,
        _ => {}
    }
    input.yaw = (yaw / TAU * 65536.0) as i32 as u16;
    input
}

/// Round the valley from place to place, for as long as somebody watches.
pub fn wander(world: &World, valley: &Valley) -> Input {
    let hero = &world.hero;
    // The next place is the one after the nearest.
    let near = |p: &map::Place| {
        let (x, z) = (p.x - hero.pos.x, p.z - hero.pos.z);
        x * x + z * z
    };
    let nearest = (0..map::PLACES.len())
        .min_by(|a, b| near(&map::PLACES[*a]).total_cmp(&near(&map::PLACES[*b])))
        .unwrap_or(0);
    let to = map::PLACES[(nearest + 1) % map::PLACES.len()];
    let mut input = head_for(hero, valley, to.x, to.z, u32::from(hero.since));
    if hero.since % 200 == 199 {
        input.buttons |= button::LAMP;
    }
    input
}
