//! What the page sees. packages/football-wasm/src/index.ts has the same offsets: change both, raise ABI. Its test compares them.

use crate::body::Stance;
use crate::team::Setup;
use crate::{PEOPLE, PLAYERS, World, count};
use netplay::solid::Solid;
use netplay::{DT, Host, Input, View};

/// Offsets into the floats. What they mean stands in index.ts.
pub mod at {
    pub const POS: usize = 0;
    pub const VEL: usize = 3;
    pub const ROT: usize = 6;
    pub const SPIN: usize = 10;
    pub const CLOCK: usize = 13;
    pub const SPOT: usize = 14;
    pub const POWER: usize = 17;
    pub const AIM: usize = 20;
    pub const CURL: usize = 26;
    pub const PLAYERS: usize = 32;
}
/// Offsets into one player's floats.
pub mod body {
    pub const POS: usize = 0;
    pub const VEL: usize = 3;
    pub const PUSH: usize = 6;
    pub const YAW: usize = 9;
    pub const SINCE: usize = 10;
    pub const MEET_IN: usize = 11;
    pub const MEET_AT: usize = 12;
    pub const BREATH: usize = 15;
    pub const STRIDE: usize = 16;
    pub const LEFT: usize = 17;
    pub const RIGHT: usize = 19;
    pub const SWING: usize = 21;
}
pub const PLAYER_FLOATS: usize = 24;
/// Offsets into the words.
pub mod word {
    pub const PHASE: usize = 0;
    pub const SINCE: usize = 1;
    pub const SCORE: usize = 2;
    pub const HALF: usize = 4;
    pub const TAKING: usize = 5;
    pub const OWNER: usize = 6;
    pub const LAST: usize = 7;
    pub const SCORER: usize = 8;
    pub const LEADS: usize = 9;
    pub const ADDED: usize = 11;
    pub const KICKS: usize = 12;
    pub const WINNER: usize = 14;
    pub const WHY: usize = 15;
    pub const COUNTS: usize = 16;
    pub const CHARGE: usize = 40;
    pub const TARGET: usize = 42;
    pub const GRASS: usize = 44;
    pub const PLAYERS: usize = 48;
}
/// Offsets into one player's words.
pub mod about {
    pub const ACT: usize = 0;
    pub const VARIANT: usize = 1;
    pub const PART: usize = 2;
    pub const SHIRT: usize = 3;
    pub const FLAGS: usize = 4;
}
pub const PLAYER_WORDS: usize = 6;
/// Bits of `about::FLAGS`.
pub mod flag {
    pub const GONE: u32 = 1;
    pub const BOOKED: u32 = 2;
    pub const SPRINTS: u32 = 4;
    pub const LEAVES: u32 = 8;
    pub const KEEPER: u32 = 16;
    pub const LEFT_DOWN: u32 = 32;
    pub const RIGHT_DOWN: u32 = 64;
    pub const JOCKEYS: u32 = 128;
    pub const SHIELDS: u32 = 256;
}
/// Nobody.
pub const NONE: u32 = 255;

impl Host for World {
    const ABI: u32 = 603;
    const FLOATS: usize = at::PLAYERS + PEOPLE * PLAYER_FLOATS;
    const WORDS: usize = word::PLAYERS + PEOPLE * PLAYER_WORDS;

    fn solids(_: &Setup) -> &[Solid] {
        &[]
    }

    fn draw(view: &View<'_, Self>, _: &Setup, _: Input, floats: &mut [f32], words: &mut [u32]) {
        let (a, b, alpha) = view.of(0);
        let mut put =
            |at: usize, values: &[f32]| floats[at..at + values.len()].copy_from_slice(values);
        // Put somewhere else: cut.
        let blend = |p: netplay::glam::Vec3, q: netplay::glam::Vec3| {
            if (p - q).length_squared() > 4.0 {
                q
            } else {
                p.lerp(q, alpha)
            }
        };
        put(at::POS, &blend(a.ball.pos, b.ball.pos).to_array());
        put(at::VEL, &b.ball.vel.to_array());
        put(
            at::ROT,
            &a.ball.rot.slerp(b.ball.rot, alpha.min(1.0)).to_array(),
        );
        put(at::SPIN, &b.ball.spin.to_array());
        // The clock on the display runs 45 minutes a half, 15 in extra time, however long it lasts; further in added time.
        let share = b.clock as f32 / b.half_ticks as f32;
        let (from, long) = match b.half {
            half @ 0..=1 => (f32::from(half) * 2700.0, 2700.0),
            half => (5400.0 + f32::from(half - 2) * 900.0, 900.0),
        };
        put(at::CLOCK, &[from + share * long]);
        put(at::SPOT, &b.spot.to_array());
        for (i, pad) in b.pads.iter().enumerate() {
            put(at::POWER + i, &[pad.power()]);
            put(at::AIM + i * 3, &pad.aim.to_array());
            put(at::CURL + i, &[pad.curl]);
        }
        let both = a.players.iter().chain(&a.officials);
        let both = both.zip(b.players.iter().chain(&b.officials));
        for (i, (p, q)) in both.enumerate() {
            let slot = at::PLAYERS + i * PLAYER_FLOATS;
            put(slot + body::POS, &blend(p.pos, q.pos).to_array());
            put(slot + body::VEL, &p.vel.lerp(q.vel, alpha).to_array());
            put(slot + body::PUSH, &q.push.to_array());
            let since = (f32::from(q.since) - 1.0 + alpha).max(0.0) * DT;
            let to_meet = if q.meet.part == crate::body::Part::None {
                99.0
            } else {
                f32::from(q.meet.tick) * DT - since
            };
            let yaw = p.yaw + crate::maths::wrap(q.yaw - p.yaw) * alpha;
            put(slot + body::YAW, &[yaw, since, to_meet]);
            put(slot + body::MEET_AT, &q.meet.at.to_array());
            let turn = q.stride - p.stride;
            let turn = if turn < 0.0 { turn + 1.0 } else { turn };
            let stride = p.stride + turn * alpha;
            let stride = if stride >= 1.0 { stride - 1.0 } else { stride };
            put(slot + body::BREATH, &[q.breath, stride]);
            let [l, r] = q.feet;
            put(
                slot + body::LEFT,
                &[l.x, l.z, r.x, r.z, q.swing[0], q.swing[1]],
            );
            let slot = word::PLAYERS + i * PLAYER_WORDS;
            words[slot + about::ACT] = q.act as u32;
            words[slot + about::VARIANT] = u32::from(q.variant);
            words[slot + about::PART] = q.meet.part as u32;
            words[slot + about::SHIRT] = u32::from(q.shirt);
            words[slot + about::FLAGS] = [
                (q.gone, flag::GONE),
                (q.booked > 0, flag::BOOKED),
                (q.sprints, flag::SPRINTS),
                (q.leaves, flag::LEAVES),
                (i < PLAYERS && b.keeper(i / 11) == i, flag::KEEPER),
                (q.down[0], flag::LEFT_DOWN),
                (q.down[1], flag::RIGHT_DOWN),
                (q.stance == Stance::Jockey, flag::JOCKEYS),
                (q.stance == Stance::Shield, flag::SHIELDS),
            ]
            .iter()
            .filter(|(on, _)| *on)
            .fold(0, |all, (_, bit)| all | bit);
        }
        words[word::PHASE] = b.phase as u32;
        words[word::SINCE] = u32::from(b.since);
        words[word::SCORE] = u32::from(b.score[0]);
        words[word::SCORE + 1] = u32::from(b.score[1]);
        words[word::HALF] = u32::from(b.half);
        words[word::TAKING] = u32::from(b.taking);
        words[word::OWNER] = b.owner.map_or(NONE, u32::from);
        words[word::LAST] = u32::from(b.last);
        words[word::SCORER] = u32::from(b.scorer);
        words[word::ADDED] = u32::from(b.referee.added);
        words[word::WINNER] = b.winner().map_or(NONE, |t| t as u32);
        words[word::WHY] = b.referee.why as u32;
        for i in 0..2 {
            let (taken, scored) = (b.referee.kicks[i], b.referee.scored[i]);
            words[word::KICKS + i] = u32::from(taken) | u32::from(scored) << 8;
        }
        words[word::GRASS] = b.grass as u32;
        for (i, pad) in b.pads.iter().enumerate() {
            words[word::LEADS + i] = if pad.on { u32::from(pad.leads) } else { NONE };
            words[word::CHARGE + i] = u32::from(pad.charge);
            words[word::TARGET + i] = u32::from(pad.target);
            for (k, n) in b.counts[i].iter().enumerate() {
                words[word::COUNTS + i * count::ALL + k] = u32::from(*n);
            }
        }
    }
}
