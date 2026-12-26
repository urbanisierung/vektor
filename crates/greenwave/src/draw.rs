//! What the page sees. packages/greenwave-wasm/src/index.ts has the same offsets: change both, raise ABI.

use crate::course::Course;
use crate::{CARS, STREET, World, wave};
use netplay::solid::Solid;
use netplay::{Host, Input, View};

/// Floats of one car.
pub const CAR: usize = 28;
/// Offsets within them. What they mean stands in index.ts.
pub mod at {
    pub const POS: usize = 0;
    pub const ROT: usize = 3;
    pub const VEL: usize = 7;
    pub const STEER: usize = 10;
    pub const RPM: usize = 11;
    pub const STORE: usize = 12;
    pub const FLOW: usize = 13;
    pub const PRESS: usize = 14;
    pub const SPIN: usize = 18;
    pub const SLIP: usize = 22;
    pub const S: usize = 26;
    pub const D: usize = 27;
}
/// Junctions around the player whose lights and traffic are told: the first is the last one passed.
pub const NEAR: usize = 8;
/// Floats of a vehicle: place, level direction (x, z), kind + 1 or 0 for none.
pub const VEHICLE: usize = 6;
pub mod own {
    use super::{CAR, CARS, NEAR, VEHICLE};
    pub const VEHICLES: usize = CARS * CAR;
    pub const TIME: usize = VEHICLES + NEAR * crate::wave::LANES * VEHICLE;
    pub const DRAFT: usize = TIME + 1;
    /// Of each car in turn, s; 0 while under way.
    pub const FINISH: usize = DRAFT + 1;
    pub const COUNT: usize = FINISH + CARS;
}
pub mod word {
    use super::{CARS, NEAR};
    pub const PHASE: usize = 0;
    pub const SINCE: usize = 1;
    pub const RACE: usize = 2;
    pub const COUNT: usize = 3;
    /// Bit 0: the wrong way, 1: over the line, 2: the computer drives.
    pub const FLAGS: usize = 4;
    pub const CHAIN: usize = 5;
    pub const GREENS: usize = 6;
    /// Index of the first of `NEAR` junctions, and the player's next one.
    pub const FIRST: usize = 7;
    pub const NEXT: usize = 8;
    /// `Light` of each.
    pub const LIGHTS: usize = 9;
    /// Per car: place, gear + 1 from bit 4 on, wheels on the ground from bit 8 on.
    pub const CARS_AT: usize = LIGHTS + NEAR;
    pub const ALL: usize = CARS_AT + CARS;
}

impl Host for World {
    const ABI: u32 = 901;
    const FLOATS: usize = own::COUNT;
    const WORDS: usize = word::ALL;

    fn solids(_: &Course) -> &[Solid] {
        &[]
    }

    fn draw(
        view: &View<'_, Self>,
        course: &Course,
        _: Input,
        floats: &mut [f32],
        words: &mut [u32],
    ) {
        let (old, new, t) = view.of(0);
        for i in 0..usize::from(new.count) {
            let (a, b) = (&old.racers[i].car, &new.racers[i].car);
            // Put somewhere else: no way between the two.
            let t = if a.pos.distance_squared(b.pos) > 25.0 {
                1.0
            } else {
                t
            };
            let mix = |a: f32, b: f32| a + (b - a) * t;
            let o = &mut floats[i * CAR..][..CAR];
            o[at::POS..at::POS + 3].copy_from_slice(&a.pos.lerp(b.pos, t).to_array());
            let near = if a.rot.dot(b.rot) < 0.0 {
                -a.rot
            } else {
                a.rot
            };
            let rot = (near * (1.0 - t) + b.rot * t).normalize();
            o[at::ROT..at::ROT + 4].copy_from_slice(&rot.to_array());
            o[at::VEL..at::VEL + 3].copy_from_slice(&a.vel.lerp(b.vel, t).to_array());
            o[at::STEER] = mix(a.steer, b.steer);
            o[at::RPM] = mix(a.rpm, b.rpm);
            o[at::STORE] = b.store / STREET.store;
            o[at::FLOW] = b.flow / STREET.push;
            for w in 0..4 {
                o[at::PRESS + w] = mix(a.wheels[w].press, b.wheels[w].press);
                o[at::SPIN + w] = mix(a.wheels[w].spin, b.wheels[w].spin);
                o[at::SLIP + w] = b.wheels[w].slip;
            }
            o[at::S] = mix(a.s, b.s);
            o[at::D] = mix(a.d, b.d);
            floats[own::FINISH + i] = new.racers[i].finish;
            let ground = b
                .wheels
                .iter()
                .rev()
                .fold(0, |all, w| all << 1 | u32::from(w.grounded));
            words[word::CARS_AT + i] =
                u32::from(new.racers[i].place) | ((b.gear + 1) as u32) << 4 | ground << 8;
        }
        let me = &new.racers[0];
        let first = usize::from(me.next).saturating_sub(1);
        for k in 0..NEAR {
            let Some(j) = course.junctions.get(first + k) else {
                words[word::LIGHTS + k] = 0;
                for lane in 0..wave::LANES {
                    floats[own::VEHICLES + (k * wave::LANES + lane) * VEHICLE + 5] = 0.0;
                }
                continue;
            };
            words[word::LIGHTS + k] = wave::light(j, new.race) as u32;
            for lane in 0..wave::LANES {
                let o =
                    &mut floats[own::VEHICLES + (k * wave::LANES + lane) * VEHICLE..][..VEHICLE];
                o[5] = 0.0;
                if let Some(v) = wave::traffic(course, first + k, lane, new.race) {
                    let back = if new.race == old.race {
                        0.0
                    } else {
                        (1.0 - t) * netplay::DT
                    };
                    let pos = v.block.pos - v.block.vel * back;
                    o[..3].copy_from_slice(&pos.to_array());
                    (o[3], o[4]) = (v.block.ahead.x, v.block.ahead.y);
                    o[5] = v.kind as f32 + 1.0;
                }
            }
        }
        let run = (old.race as f32 + (new.race - old.race.min(new.race)) as f32 * t) * netplay::DT;
        floats[own::TIME] = if me.done { me.finish } else { run };
        floats[own::DRAFT] = me.car.draft;
        words[word::PHASE] = new.phase as u32;
        words[word::SINCE] = new.since;
        words[word::RACE] = new.race;
        words[word::COUNT] = u32::from(new.count);
        words[word::FLAGS] = u32::from(me.progress.wrong > 60)
            | u32::from(me.done) << 1
            | u32::from(new.autopilot) << 2;
        words[word::CHAIN] = u32::from(me.chain);
        words[word::GREENS] = u32::from(me.greens);
        words[word::FIRST] = first as u32;
        words[word::NEXT] = u32::from(me.next);
    }
}
