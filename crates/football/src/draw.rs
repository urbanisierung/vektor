//! What the page sees. packages/football-wasm/src/index.ts has the same offsets: change both, raise ABI. Its test compares them.

use crate::body::{Act, Stance};
use crate::team::Setup;
use crate::{PLAYERS, World};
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
    pub const CHARGE: usize = 11;
    pub const TARGET: usize = 13;
    pub const GRASS: usize = 15;
    pub const COUNTS: usize = 16;
    pub const PLAYERS: usize = 32;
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
    pub const LEFT_DOWN: u32 = 8;
    pub const RIGHT_DOWN: u32 = 16;
    pub const JOCKEYS: u32 = 32;
    pub const SHIELDS: u32 = 64;
}
/// Nobody.
pub const NONE: u32 = 255;

impl Host for World {
    const ABI: u32 = 602;
    const FLOATS: usize = at::PLAYERS + PLAYERS * PLAYER_FLOATS;
    const WORDS: usize = word::PLAYERS + PLAYERS * PLAYER_WORDS;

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
        // The clock on the display runs 45 minutes a half, however long it lasts.
        let share = b.clock as f32 / b.half_ticks as f32;
        put(at::CLOCK, &[(share + f32::from(b.half)) * 2700.0]);
        put(at::SPOT, &b.spot.to_array());
        for (i, pad) in b.pads.iter().enumerate() {
            put(at::POWER + i, &[pad.power()]);
            put(at::AIM + i * 3, &pad.aim.to_array());
            put(at::CURL + i, &[pad.curl]);
        }
        for (i, (p, q)) in a.players.iter().zip(&b.players).enumerate() {
            let slot = at::PLAYERS + i * PLAYER_FLOATS;
            put(slot + body::POS, &blend(p.pos, q.pos).to_array());
            put(slot + body::VEL, &p.vel.lerp(q.vel, alpha).to_array());
            put(slot + body::PUSH, &q.push.to_array());
            let since = (f32::from(q.since) - 1.0 + alpha).max(0.0) * DT;
            let to_meet = if q.act == Act::Move {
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
        words[word::GRASS] = b.grass as u32;
        for (i, pad) in b.pads.iter().enumerate() {
            words[word::LEADS + i] = if pad.on { u32::from(pad.leads) } else { NONE };
            words[word::CHARGE + i] = u32::from(pad.charge);
            words[word::TARGET + i] = u32::from(pad.target);
            for (k, n) in b.counts[i].iter().enumerate() {
                words[word::COUNTS + i * 8 + k] = u32::from(*n);
            }
        }
    }
}
