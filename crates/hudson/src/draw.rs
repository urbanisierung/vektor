//! What the page sees. packages/hudson-wasm/src/index.ts has the same offsets: change both, raise ABI. Its test compares them.

use crate::maths::sqrt;
use crate::{TRAFFIC, World, city::City, traffic, wasp};
use netplay::solid::Solid;
use netplay::{DT, Host, Input, View};

/// Offsets into the floats. What they mean stands in index.ts.
pub mod at {
    pub const POS: usize = 0;
    pub const ROT: usize = 3;
    pub const VEL: usize = 7;
    pub const SPIN: usize = 10;
    pub const AIRSPEED: usize = 13;
    pub const ATTACK: usize = 14;
    pub const SLIP: usize = 15;
    pub const PITCH: usize = 16;
    pub const BANK: usize = 17;
    pub const HEADING: usize = 18;
    pub const HEIGHT: usize = 19;
    pub const POWER: usize = 20;
    pub const FLAPS: usize = 21;
    pub const STICK: usize = 22;
    pub const TURNS: usize = 25;
    pub const TAIL_TURNS: usize = 26;
    pub const COLLECTIVE: usize = 27;
    pub const CLIMB: usize = 28;
    pub const TURN_RATE: usize = 29;
    pub const BALL: usize = 30;
    pub const LOAD: usize = 31;
    pub const INDICATED: usize = 32;
    pub const OIL_TEMPERATURE: usize = 33;
    pub const OIL_PRESSURE: usize = 34;
    pub const FUEL: usize = 35;
    pub const STALL: usize = 36;
    pub const SHAKE: usize = 37;
    pub const WIND: usize = 38;
    pub const WASH: usize = 41;
    pub const DISC: usize = 42;
    pub const AHEAD: usize = 44;
    pub const STEER: usize = 45;
    pub const LEGS: usize = 46;
    pub const FLOATS: usize = 58;
    pub const TARGET: usize = 64;
    pub const NEXT: usize = 70;
    pub const TASK_TIME: usize = 73;
    pub const TASK_DISTANCE: usize = 74;
    pub const TASK_HOLD: usize = 75;
    pub const MARKS: usize = 76;
    pub const TRAFFIC: usize = 80;
}
/// Offsets into the words.
pub mod word {
    pub const ENDED: usize = 0;
    pub const SINCE: usize = 1;
    pub const START: usize = 2;
    pub const TICK: usize = 3;
    pub const AIRCRAFT: usize = 4;
    pub const FLAGS: usize = 5;
    pub const SURFACE: usize = 6;
    pub const TASK: usize = 7;
    pub const TASK_STATE: usize = 8;
    pub const STEP: usize = 9;
    pub const MEDAL: usize = 10;
    pub const TRAFFIC_COUNT: usize = 11;
    pub const TRAFFIC: usize = 16;
}
/// Bits of `word::FLAGS`.
pub mod flag {
    pub const REAL: u32 = 1;
    pub const TOUCHES: u32 = 2;
    pub const FLOATS: u32 = 4;
    pub const STALLED: u32 = 8;
    pub const AUTOPILOT: u32 = 16;
    pub const EASING: u32 = 32;
    pub const BRAKES: u32 = 64;
    pub const ROOF: u32 = 128;
    pub const ENGINE: u32 = 256;
    pub const RUNS: u32 = 512;
}
/// Floats of one leg, one float, one of the others in the air.
pub const LEG: usize = 3;
pub const FLOAT: usize = 3;
pub const OTHER: usize = 8;

pub const FLOATS: usize = at::TRAFFIC + TRAFFIC * OTHER;
pub const WORDS: usize = word::TRAFFIC + TRAFFIC;

impl Host for World {
    const ABI: u32 = 503;
    const FLOATS: usize = FLOATS;
    const WORDS: usize = WORDS;

    fn solids(_: &City) -> &[Solid] {
        &[]
    }

    fn draw(view: &View<'_, Self>, city: &City, _: Input, floats: &mut [f32], words: &mut [u32]) {
        let (a, b, alpha) = view.of(0);
        // Put back somewhere else: cut.
        let a = if a.ended != b.ended || a.places != b.places {
            b
        } else {
            a
        };
        let (p, q) = (&a.plane, &b.plane);
        let mut put =
            |at: usize, values: &[f32]| floats[at..at + values.len()].copy_from_slice(values);
        let pos = p.pos.lerp(q.pos, alpha);
        let vel = p.vel.lerp(q.vel, alpha);
        put(at::POS, &pos.to_array());
        put(at::ROT, &p.rot.slerp(q.rot, alpha.min(1.0)).to_array());
        put(at::VEL, &vel.to_array());
        put(at::SPIN, &p.spin.lerp(q.spin, alpha).to_array());
        let (speed, attack, slip) = q.air();
        let (pitch, bank, heading) = q.attitude();
        put(
            at::AIRSPEED,
            &[
                speed,
                attack,
                slip,
                pitch,
                bank,
                heading,
                pos.y - city.ground(pos.x, pos.z),
            ],
        );
        let stick = b.stick;
        put(
            at::POWER,
            &[q.power, q.flaps, stick.roll, stick.pitch, stick.rudder],
        );
        let wasp = b.aircraft == crate::WASP;
        let feel = &q.feel;
        let turns = if wasp {
            wasp::TURNS.map(|t| t * b.spun)
        } else {
            [
                b.spun * (11.7 + 26.6 * sqrt(q.power.max(0.0))) + 0.106 * speed,
                0.0,
            ]
        };
        put(at::TURNS, &[turns[0], turns[1], q.collective, vel.y]);
        put(
            at::TURN_RATE,
            &[
                -(q.rot * q.spin).y,
                (-feel.seat[0] * 5.0).clamp(-1.0, 1.0),
                feel.seat[1],
                speed * sqrt(q.density() / 1.225),
                // The oil warms with the work it does.
                72.0 + 22.0 * q.power.clamp(0.0, 1.0),
                (0.05 * turns[0].min(45.0) + 2.0 * b.spun).min(4.4),
                // Full tanks last four hours.
                (1.0 - b.tick as f32 / 864_000.0).max(0.1),
                feel.stall,
                feel.shake,
            ],
        );
        put(at::WIND, &q.wind.to_array());
        put(at::WASH, &[feel.wash * b.spun]);
        put(at::DISC, &q.disc);
        put(at::AHEAD, &[b.ahead.seconds, stick.rudder * 0.4]);
        for (i, leg) in feel.legs.iter().enumerate() {
            put(at::LEGS + i * LEG, &[leg.pressed, leg.load, leg.turns]);
        }
        for (i, hull) in feel.hulls.iter().enumerate() {
            put(
                at::FLOATS + i * FLOAT,
                &[hull.depth, hull.planing, hull.spray],
            );
        }
        put(at::MARKS, &b.landing.marks);
        put(at::TARGET + 4, &[-1.0]);
        let run = &b.run;
        if let (Some(step), Some(next)) = (run.target(), run.next()) {
            put(at::TARGET, &step.at.to_array());
            let heading = if step.heading < 0.0 {
                -1.0
            } else {
                step.heading.to_radians()
            };
            put(
                at::TARGET + 3,
                &[step.radius, heading, f32::from(step.what as u8)],
            );
            put(at::NEXT, &next.at.to_array());
            let away = (step.at - pos).with_y(0.0).length();
            put(at::TASK_TIME, &[run.time, away, run.share()]);
        }

        // The others, between two ticks.
        let seconds = (a.tick as f32 + alpha * b.tick.wrapping_sub(a.tick) as f32) * DT;
        let mut count = 0;
        for index in 0..traffic::COUNT {
            let Some(other) = traffic::at(index, seconds, &b.others) else {
                continue;
            };
            let slot = at::TRAFFIC + count * OTHER;
            put(slot, &other.pos.to_array());
            put(slot + 3, &other.rot.to_array());
            put(slot + 7, &[other.turns]);
            // Which one it is stays with it when others come and go.
            words[word::TRAFFIC + count] = u32::from(other.kind) | (index as u32) << 8;
            count += 1;
        }

        words[word::ENDED] = u32::from(b.ended);
        words[word::SINCE] = b.since;
        words[word::START] = b.start;
        words[word::TICK] = b.tick;
        words[word::AIRCRAFT] = u32::from(b.aircraft);
        words[word::FLAGS] = [
            (b.real, flag::REAL),
            (feel.carried, flag::TOUCHES),
            (feel.on_water, flag::FLOATS),
            (feel.stall >= 1.0, flag::STALLED),
            (b.ahead.easing, flag::EASING),
            (b.autopilot, flag::AUTOPILOT),
            (stick.brakes, flag::BRAKES),
            (feel.on_roof, flag::ROOF),
            (b.engine, flag::ENGINE),
            (b.engine && b.spun > crate::RUNS, flag::RUNS),
        ]
        .into_iter()
        .filter(|(on, _)| *on)
        .fold(0, |all, (_, bit)| all | bit);
        words[word::SURFACE] = u32::from(city.cover_at(pos.x, pos.z));
        words[word::TASK] = run.task().map_or(0, |_| 1 + u32::from(run.index));
        words[word::TASK_STATE] = run.state as u32;
        words[word::STEP] = u32::from(run.step);
        words[word::MEDAL] = u32::from(run.medal);
        words[word::TRAFFIC_COUNT] = count as u32;
    }
}
