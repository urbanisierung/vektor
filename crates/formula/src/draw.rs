//! What the page sees. packages/formula-wasm/src/index.ts has the same offsets: change both, raise ABI.

use crate::{CARS, FORMULA, Racer, Session, World, track::Track, track::Tracks};
use netplay::solid::Solid;
use netplay::{DT, Host, Input, View};

/// Floats of one car.
pub const CAR: usize = 98;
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
    pub const THROTTLE: usize = 34;
    pub const BRAKE: usize = 35;
    pub const HEAT: usize = 36;
    pub const DISCS: usize = 40;
    pub const WATER: usize = 42;
    pub const GAP: usize = 43;
    pub const INTERVAL: usize = 44;
    pub const LAST: usize = 45;
    pub const BEST: usize = 46;
    pub const STOOD: usize = 47;
    pub const PENALTY: usize = 48;
    pub const BOOST: usize = 49;
    pub const POWER: usize = 50;
    pub const LOAD: usize = 51;
    pub const FLOOR: usize = 55;
    pub const ALIGN: usize = 56;
    pub const RIDE: usize = 57;
    pub const SKIN: usize = 59;
    pub const WORN: usize = 63;
    pub const FLAT: usize = 67;
    pub const AIR: usize = 71;
    pub const DIRT: usize = 75;
    pub const BUMP: usize = 79;
    pub const ALONG: usize = 83;
    pub const ACROSS: usize = 87;
    pub const TURBO: usize = 91;
    pub const CLUTCH: usize = 92;
    pub const FUEL: usize = 93;
    pub const BENT: usize = 94;
    pub const UNDER: usize = 95;
    pub const WAKE: usize = 96;
    pub const HEADWIND: usize = 97;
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
    pub const RAIN: usize = 16;
    pub const FORECAST: usize = 17;
    pub const ROAD_HEAT: usize = 23;
    pub const AIR_HEAT: usize = 24;
    pub const FASTEST: usize = 25;
    pub const FASTEST_SECTORS: usize = 26;
    pub const PIT_LOSS: usize = 29;
    pub const WING: usize = 30;
    pub const FRONT_BRAKES: usize = 31;
    pub const BRAKES_SET: usize = 32;
    pub const DIFF_ENTRY: usize = 33;
    pub const DIFF_EXIT: usize = 34;
    pub const REAR_WING: usize = 35;
    pub const HEIGHT: usize = 36;
    pub const SPRINGS: usize = 37;
    pub const FUEL_SET: usize = 38;
    pub const WIND: usize = 39;
    pub const FUEL_LAP: usize = 41;
    pub const COUNT: usize = 42;
}
/// Pieces of the lap for the water on it: beside the ideal line, then on it, after the player's floats.
pub const CELLS: usize = 64;
const WATER: usize = CARS * CAR + own::COUNT;
/// After the two lists of water: rubber on the line, crumbs beside it.
const LISTS: usize = 4;
/// Marshal posts: `Facts::posts` in track.rs.
pub const POSTS: usize = 16;
/// J that a car within a second may spend more on a lap.
pub const BOOST: f32 = 1.0e6;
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
    pub const STATUS: usize = 48;
    pub const SESSION: usize = 68;
    pub const YELLOW: usize = 69;
    pub const GREEN: usize = 70;
    pub const COURSE: usize = 71;
    pub const FASTEST: usize = 72;
    pub const NEXT: usize = 73;
}
const WORDS: usize = 74;
/// Bits of a car's `word::STATUS`: numbers of some bits from here on, then single ones.
pub mod status {
    pub const COMPOUND: u32 = 0;
    pub const AGE: u32 = 3;
    pub const PIT: u32 = 10;
    pub const STOPS: u32 = 13;
    pub const WARNINGS: u32 = 16;
    pub const OUT: u32 = 18;
    pub const GONE: u32 = 19;
    pub const BOOST: u32 = 20;
    pub const BLUE: u32 = 21;
    pub const BROKEN: u32 = 22;
    pub const DONE: u32 = 23;
    pub const LAMP: u32 = 24;
    pub const PUNCTURE: u32 = 25;
    pub const BENT: u32 = 26;
}
/// Bits of `word::COURSE`.
pub mod course {
    pub const CHEQUERED: u32 = 1;
    pub const LAST_LAP: u32 = 2;
    pub const WET: u32 = 4;
    pub const HOLD: u32 = 8;
}

impl World {
    /// Seconds that `behind` is after `ahead`: by their speed on the road, by the clock where that decides.
    pub(crate) fn behind(&self, track: &Track, ahead: &Racer, behind: &Racer) -> f32 {
        if self.session == Session::Qualify {
            return if behind.clock.best > 0.0 {
                behind.clock.best - ahead.clock.best
            } else {
                0.0
            };
        }
        if ahead.done && behind.done {
            return behind.clock.finish - ahead.clock.finish;
        }
        let place = |r: &Racer| r.progress.distance(&track.road, 0.0);
        (track.after(place(ahead)) - track.after(place(behind))).max(0.0)
    }
    /// Under a car.
    pub fn water(&self, track: &Track, car: &racing::Car) -> f32 {
        let cell = track.cell(car.s);
        let (seg, t) = track.road.seek(car.s);
        self.sky
            .under(cell, (car.d - track.line.at(seg, t).0).abs())
    }
}

impl Host for World {
    const ABI: u32 = 804;
    const FLOATS: usize = WATER + LISTS * CELLS;
    const WORDS: usize = WORDS;

    /// The road is not made of boxes: see the exports of crates/formula-wasm.
    fn solids(_: &Tracks) -> &[Solid] {
        &[]
    }

    fn draw(
        view: &View<'_, Self>,
        tracks: &Tracks,
        _: Input,
        floats: &mut [f32],
        words: &mut [u32],
    ) {
        let (old, new, t) = view.of(0);
        let track = &tracks[usize::from(new.track)];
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
            o[at::THROTTLE..at::BRAKE + 1].copy_from_slice(&r.pedals);
            o[at::HEAT..at::HEAT + 4].copy_from_slice(&r.heat);
            o[at::DISCS..at::DISCS + 2].copy_from_slice(&r.discs);
            o[at::WATER] = new.water(track, b);
            let place = usize::from(r.place);
            let first = &new.racers[usize::from(new.order[0])];
            let next = &new.racers[usize::from(new.order[place.saturating_sub(1)])];
            o[at::GAP] = new.behind(track, first, r);
            o[at::INTERVAL] = new.behind(track, next, r);
            o[at::LAST] = r.clock.last;
            o[at::BEST] = r.clock.best;
            o[at::STOOD] = r.stood;
            o[at::PENALTY] = r.penalty;
            o[at::BOOST] = r.boost / BOOST;
            o[at::POWER] = b.power;
            for w in 0..4 {
                o[at::LOAD + w] = b.wheels[w].load;
            }
            // The springs that far in: the floor is on the ground.
            let low = [0, 2].map(|w| 0.5 * (o[at::PRESS + w] + o[at::PRESS + w + 1]));
            o[at::FLOOR] = racing::maths::smooth(0.036, 0.056, low[0].max(low[1]));
            // Stand-ins where the car does not know it yet.
            let (left, right) = (b.wheels[0].across, b.wheels[1].across);
            let bend = 0.5 * (left + right);
            o[at::ALIGN] = -bend * (1.0 - bend.abs()).max(-0.1) * 4.0;
            o[at::RIDE] = 0.030 - low[0];
            o[at::RIDE + 1] = 0.050 - low[1];
            o[at::SKIN..at::SKIN + 4].copy_from_slice(&r.skin);
            o[at::WORN..at::WORN + 4].copy_from_slice(&r.worn);
            o[at::FLAT..at::FLAT + 4].copy_from_slice(&r.flat);
            o[at::AIR..at::AIR + 4].copy_from_slice(&r.air);
            o[at::DIRT..at::DIRT + 4].copy_from_slice(&r.dirt);
            for w in 0..4 {
                o[at::BUMP + w] = (b.wheels[w].press - a.wheels[w].press) / DT;
                o[at::ALONG + w] = b.wheels[w].along;
                o[at::ACROSS + w] = b.wheels[w].across;
            }
            o[at::TURBO] = r.pedals[0];
            o[at::CLUTCH] = 0.0;
            o[at::FUEL] = r.fuel;
            o[at::BENT] = r.bent;
            o[at::UNDER] = r.under;
            o[at::WAKE] = FORMULA.draft[1] * b.draft;
            o[at::HEADWIND] = 0.0;
            let bit = |on: bool, at: u32| u32::from(on) << at;
            words[word::STATUS + i] = (r.compound as u32) << status::COMPOUND
                | u32::from(r.age.min(127)) << status::AGE
                | (r.pit as u32) << status::PIT
                | u32::from(r.stops.min(7)) << status::STOPS
                | u32::from(r.warnings.min(3)) << status::WARNINGS
                | bit(r.out, status::OUT)
                | bit(r.gone, status::GONE)
                | bit(r.boost > 0.0, status::BOOST)
                | bit(r.blue, status::BLUE)
                | bit(b.aero < 0.86, status::BROKEN)
                | bit(r.done, status::DONE)
                | bit(new.sky.mean() > 0.12 || b.flow < -1e5, status::LAMP)
                | bit(r.air.iter().any(|a| *a < 0.3), status::PUNCTURE)
                | bit(r.bent != 0.0, status::BENT);
            let surfaces = b.wheels.iter().rev().fold(0, |all, w| {
                all << 4 | w.surface as u32 | u32::from(w.grounded) << 3
            });
            words[word::CARS + i] = u32::from(r.place)
                | (r.progress.lap.clamp(0, 127) as u32) << 5
                | ((b.gear + 1) as u32) << 12
                | surfaces << 16;
        }
        let me = &new.racers[usize::from(new.own)];
        let (cars, o) = floats.split_at_mut(CARS * CAR);
        let floats_of = |what: usize, car: usize| cars[car * CAR + what];
        let running = u8::from(new.phase != crate::Phase::Lights);
        o[own::TIME] = (new.time - (1.0 - t) * DT * f32::from(running)).max(0.0);
        o[own::LAP] = (me.clock.lap - (1.0 - t) * DT * f32::from(running)).max(0.0);
        o[own::LAST] = me.clock.last;
        o[own::BEST] = me.clock.best;
        o[own::SECTORS..own::SECTORS + 3].copy_from_slice(&me.clock.sectors);
        o[own::BEST_SECTORS..own::BEST_SECTORS + 3].copy_from_slice(&me.clock.best_sectors);
        o[own::AHEAD] = floats_of(at::INTERVAL, usize::from(new.own));
        let after = usize::from(me.place) + 1;
        o[own::BEHIND] = if after < usize::from(new.count) {
            floats_of(at::INTERVAL, usize::from(new.order[after]))
        } else {
            0.0
        };
        o[own::STEER] = new.hands.steer;
        o[own::THROTTLE] = new.hands.throttle;
        o[own::BRAKE] = new.hands.brake;
        o[own::WET] = new.sky.mean();
        o[own::RAIN] = new.sky.rain(new.time);
        for (k, rain) in o[own::FORECAST..own::ROAD_HEAT].iter_mut().enumerate() {
            *rain = new.sky.rain(new.time + 120.0 * (k + 1) as f32);
        }
        let cool = new.sky.mean();
        o[own::ROAD_HEAT] = 38.0 - 18.0 * cool;
        o[own::AIR_HEAT] = 24.0 - 7.0 * cool;
        o[own::FASTEST] = new.fastest;
        o[own::FASTEST_SECTORS..own::PIT_LOSS].copy_from_slice(&new.fastest_sectors);
        o[own::PIT_LOSS] = track.pit_loss();
        o[own::WING] = new.wing;
        o[own::FRONT_BRAKES] = crate::garage::front_brakes(new.garage.brakes);
        o[own::BRAKES_SET] = new.garage.brakes;
        o[own::DIFF_ENTRY] = new.garage.entry;
        o[own::DIFF_EXIT] = new.garage.exit;
        o[own::REAR_WING] = new.garage.rear;
        o[own::HEIGHT] = new.garage.height;
        o[own::SPRINGS] = new.garage.springs;
        o[own::FUEL_SET] = new.garage.fuel;
        o[own::WIND..own::FUEL_LAP].copy_from_slice(&[0.0; 2]);
        o[own::FUEL_LAP] = 1.6;
        let lists = [
            &new.sky.water,
            &new.sky.line,
            &new.ground.rubber,
            &new.ground.crumbs,
        ];
        for (out, list) in o[own::COUNT..]
            .as_chunks_mut::<CELLS>()
            .0
            .iter_mut()
            .zip(lists)
        {
            out.copy_from_slice(list);
        }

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
        words[word::SESSION] = new.session as u32;
        words[word::YELLOW] = u32::from(new.yellow) | u32::from(new.double) << 16;
        words[word::GREEN] = u32::from(new.green);
        let first = &new.racers[usize::from(new.order[0])];
        let racing = new.session == crate::Session::Race;
        let on = |on: bool, bit: u32| if on { bit } else { 0 };
        words[word::COURSE] = on(first.done, course::CHEQUERED)
            | on(
                racing && first.progress.lap >= i16::from(new.laps),
                course::LAST_LAP,
            )
            | on(new.sky.mean() > 0.12, course::WET)
            | on(new.hold_on, course::HOLD);
        words[word::FASTEST] = u32::from(new.fastest_car);
        words[word::NEXT] = me.next as u32;
    }
}
