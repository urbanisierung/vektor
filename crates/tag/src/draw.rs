//! What the browser gets. The offsets are mirrored in packages/tag-wasm/src/index.ts; raise `ABI` with every
//! change.

use crate::{
    Solids, Tag,
    movement::{GRACE_TICKS, LUNGE_COOLDOWN, Move},
};
use netplay::{Host, Input, MAX_SEATS, View, solid::Solid};

/// Per runner: active, feet xyz, yaw, pitch, velocity xyz, capsule height, lean (radians, positive
/// right), stride phase, `Move`, seconds in it, lunge ready 0..1, grace 0..1.
pub const RUNNER: usize = 16;

impl Host for Tag {
    const ABI: u32 = 1;
    const FLOATS: usize = MAX_SEATS * RUNNER;
    /// Phase, ticks left, mode, hunters, winners (bits), 3 spare, scores.
    const WORDS: usize = 8 + MAX_SEATS;

    fn solids(level: &Solids) -> &[Solid] {
        level.solids()
    }

    fn draw(view: &View<'_, Self>, _: &Solids, _: Input, floats: &mut [f32], words: &mut [u32]) {
        for (seat, out) in floats.as_chunks_mut::<RUNNER>().0.iter_mut().enumerate() {
            let (from, to, alpha) = view.of(seat);
            let (a, b) = (&from.runners[seat], &to.runners[seat]);
            out.fill(0.0);
            if !b.active {
                continue;
            }
            let mut pos = b.pos;
            if a.active && a.pos.distance(b.pos) < 3.0 {
                pos = a.pos.lerp(b.pos, alpha);
            }
            if seat == view.seat {
                pos += view.offset;
            }
            // The short way round.
            let turn = f32::from(b.yaw.wrapping_sub(a.yaw) as i16) * alpha;
            let yaw = Input {
                yaw: a.yaw,
                pitch: b.pitch,
                ..Input::default()
            };
            out[0] = 1.0;
            out[1..4].copy_from_slice(&pos.to_array());
            out[4] = yaw.yaw_f() + turn * (core::f32::consts::TAU / 65536.0);
            out[5] = yaw.pitch_f();
            out[6..9].copy_from_slice(&b.vel.to_array());
            out[9] = b.height();
            out[10] = match b.state {
                Move::WallLeft => 1.0,
                Move::WallRight => -1.0,
                _ => 0.0,
            } * 0.21;
            // It only grows; the short way from 1 to 0.
            let steps = f32::from(b.stride.wrapping_sub(a.stride)) * alpha.min(1.0);
            out[11] = (f32::from(a.stride) + steps) / 65536.0 % 1.0;
            out[12] = f32::from(b.state as u8);
            out[13] = f32::from(b.since) / 60.0;
            out[14] = 1.0 - f32::from(b.lunge) / f32::from(LUNGE_COOLDOWN);
            out[15] = f32::from(b.grace) / f32::from(GRACE_TICKS);
        }
        let game = view.newest();
        words[..5].copy_from_slice(&[
            game.phase as u32,
            game.ticks_left,
            game.mode as u32,
            game.hunters.into(),
            game.winners.into(),
        ]);
        for (out, score) in words[8..].iter_mut().zip(game.scores) {
            *out = score.into();
        }
    }
}
