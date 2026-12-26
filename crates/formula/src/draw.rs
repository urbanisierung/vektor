//! What the page sees. packages/formula-wasm/src/index.ts has the same offsets: change both, raise ABI.

use crate::{CARS, FORMULA, World, track::Track};
use netplay::solid::Solid;
use netplay::{DT, Host, Input, View};

/// Floats of one car.
pub const CAR: usize = 34;
/// Offsets within them. What they mean stands in index.ts.
pub mod at {
    pub const POS: usize = 0;
    pub const ROT: usize = 3;
    pub const VEL: usize = 7;
    pub const STEER: usize = 10;
    pub const RPM: usize = 11;
    pub const WINGS: usize = 12;
    pub const STORE: usize = 13;
    pub const FLOW: usize = 14;
    pub const PRESS: usize = 15;
    pub const SPIN: usize = 19;
    pub const SLIP: usize = 23;
    pub const DRAFT: usize = 27;
    pub const S: usize = 28;
    pub const D: usize = 29;
    pub const WEAR: usize = 30;
    pub const AERO: usize = 31;
    pub const SPEED: usize = 32;
    pub const FINISH: usize = 33;
}
/// Offsets from `CARS * CAR` on, of the player.
pub mod own {
    pub const TIME: usize = 0;
    pub const LAP: usize = 1;
    pub const LAST: usize = 2;
    pub const BEST: usize = 3;
    pub const SECTORS: usize = 4;
    pub const BEST_SECTORS: usize = 7;
    pub const AHEAD: usize = 10;
    pub const BEHIND: usize = 11;
    pub const STEER: usize = 12;
    pub const THROTTLE: usize = 13;
    pub const BRAKE: usize = 14;
    pub const WET: usize = 15;
    pub const COUNT: usize = 16;
}
pub mod word {
    pub const TICK: usize = 0;
    pub const PHASE: usize = 1;
    pub const SINCE: usize = 2;
    pub const LIGHTS: usize = 3;
    pub const LAPS: usize = 4;
    pub const COUNT: usize = 5;
    pub const OWN: usize = 6;
    pub const FLAGS: usize = 7;
    /// Cars by place, then per car its place, lap, gear and surfaces.
    pub const ORDER: usize = 8;
    pub const CARS: usize = 28;
}

/// Seconds between two cars, by the speed of the one behind.
fn gap(track: &Track, ahead: &crate::Racer, behind: &crate::Racer) -> f32 {
    let road = &track.road;
    let far = ahead.progress.distance(road, 0.0) - behind.progress.distance(road, 0.0);
    far / behind.car.speed().max(15.0)
}

impl Host for World {
    const ABI: u32 = 801;
    const FLOATS: usize = CARS * CAR + own::COUNT;
    const WORDS: usize = word::CARS + CARS;

    /// The road is not made of boxes: see the exports of crates/formula-wasm.
    fn solids(_: &Vec<Track>) -> &[Solid] {
        &[]
    }

    fn draw(
        view: &View<'_, Self>,
        tracks: &Vec<Track>,
        _: Input,
        floats: &mut [f32],
        words: &mut [u32],
    ) {
        let (old, new, t) = view.of(0);
        for i in 0..usize::from(new.count) {
            let (a, b) = (&old.racers[i].car, &new.racers[i].car);
            let r = &new.racers[i];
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
            o[at::WINGS] = mix(a.wings, b.wings);
            o[at::STORE] = b.store / FORMULA.store;
            o[at::FLOW] = b.flow / FORMULA.push;
            for w in 0..4 {
                o[at::PRESS + w] = mix(a.wheels[w].press, b.wheels[w].press);
                o[at::SPIN + w] = mix(a.wheels[w].spin, b.wheels[w].spin);
                o[at::SLIP + w] = b.wheels[w].slip;
            }
            o[at::DRAFT] = b.draft;
            o[at::S] = b.s;
            o[at::D] = mix(a.d, b.d);
            o[at::WEAR] = r.wear;
            o[at::AERO] = b.aero;
            o[at::SPEED] = mix(a.speed(), b.speed());
            o[at::FINISH] = r.clock.finish;
            let surfaces = b.wheels.iter().rev().fold(0, |all, w| {
                all << 4 | w.surface as u32 | u32::from(w.grounded) << 3
            });
            words[word::CARS + i] = u32::from(r.place)
                | (r.progress.lap.clamp(0, 127) as u32) << 5
                | ((b.gear + 1) as u32) << 12
                | surfaces << 16;
        }
        let track = &tracks[usize::from(new.track)];
        let me = &new.racers[usize::from(new.own)];
        let o = &mut floats[CARS * CAR..];
        let running = u8::from(new.phase != crate::Phase::Lights);
        o[own::TIME] = (new.time - (1.0 - t) * DT * f32::from(running)).max(0.0);
        o[own::LAP] = me.clock.lap;
        o[own::LAST] = me.clock.last;
        o[own::BEST] = me.clock.best;
        o[own::SECTORS..own::SECTORS + 3].copy_from_slice(&me.clock.sectors);
        o[own::BEST_SECTORS..own::BEST_SECTORS + 3].copy_from_slice(&me.clock.best_sectors);
        let place = usize::from(me.place);
        let at_place = |p: usize| &new.racers[usize::from(new.order[p])];
        o[own::AHEAD] = if place > 0 {
            gap(track, at_place(place - 1), me)
        } else {
            0.0
        };
        o[own::BEHIND] = if place + 1 < usize::from(new.count) {
            gap(track, me, at_place(place + 1))
        } else {
            0.0
        };
        o[own::STEER] = new.hands.steer;
        o[own::THROTTLE] = new.hands.throttle;
        o[own::BRAKE] = new.hands.brake;
        o[own::WET] = new.wet;

        words[word::TICK] = new.tick;
        words[word::PHASE] = new.phase as u32;
        words[word::SINCE] = new.since;
        words[word::LIGHTS] = new.lights();
        words[word::LAPS] = u32::from(new.laps);
        words[word::COUNT] = u32::from(new.count);
        words[word::OWN] = u32::from(new.own);
        words[word::FLAGS] = u32::from(me.wide)
            | u32::from(me.clock.cut) << 1
            | u32::from(me.progress.wrong > 60) << 2
            | u32::from(new.autopilot) << 3
            | u32::from(me.done) << 4;
        for (w, i) in words[word::ORDER..word::CARS].iter_mut().zip(new.order) {
            *w = u32::from(i);
        }
    }
}
