//! What the browser gets. The offsets are mirrored in packages/heist-wasm/src/index.ts; raise `ABI` with
//! every change.

use crate::{Heist, ROVERS, SEATS, Solids, TERMINALS, TURRETS, level};
use netplay::{Host, Input, View, glam::Vec3, solid::Solid};

/// Per seat: `Role`, alive, position xyz, rotation xyzw, velocity xyz, yaw, pitch, health 0..1,
/// cloaked, cloak ready 0..1, stunned, node an operator controls, spare.
pub const SEAT: usize = 20;
/// Per turret: position xyz, yaw, pitch, ready 0..1, shot counter, end of the last shot xyz,
/// 1 + the operator's seat, spare.
pub const TURRET: usize = 12;
/// Per rover: position xyz, rotation xyzw, velocity xyz, suspension lengths FL FR RL RR, ready,
/// 1 + the operator's seat.
pub const ROVER: usize = 16;
const TURRETS_AT: usize = SEATS * SEAT;
const ROVERS_AT: usize = TURRETS_AT + TURRETS * TURRET;
const TERMINALS_AT: usize = ROVERS_AT + ROVERS * ROVER;

/// Radians between two raw angles, the short way round.
fn yaw(from: u16, to: u16, alpha: f32) -> f32 {
    let turn = f32::from(to.wrapping_sub(from) as i16) * alpha;
    (f32::from(from) + turn) * (core::f32::consts::TAU / 65536.0)
}

fn pitch(raw: i16) -> f32 {
    Input {
        pitch: raw,
        ..Input::default()
    }
    .pitch_f()
}

/// Cuts instead of blending when something was moved somewhere else.
fn blend(a: Vec3, b: Vec3, alpha: f32) -> Vec3 {
    if a.distance(b) < 3.0 {
        a.lerp(b, alpha)
    } else {
        b
    }
}

impl Host for Heist {
    const ABI: u32 = 1;
    /// Seats, turrets, rovers, then the terminals' positions.
    const FLOATS: usize = TERMINALS_AT + TERMINALS * 3;
    /// Phase, ticks left, alert, escaped, doors, lasers, panes low, panes high, terminals in
    /// percent, winner (`Role`), 2 spare.
    const WORDS: usize = 16;

    fn solids(level: &Solids) -> &[Solid] {
        level.solids()
    }

    fn draw(view: &View<'_, Self>, _: &Solids, _: Input, floats: &mut [f32], words: &mut [u32]) {
        let (seats, rest) = floats.split_at_mut(TURRETS_AT);
        let (turrets, rest) = rest.split_at_mut(TURRETS * TURRET);
        let (rovers, terminals) = rest.split_at_mut(ROVERS * ROVER);
        for (seat, out) in seats.chunks_exact_mut(SEAT).enumerate() {
            let (from, to, alpha) = view.of(seat);
            let (a, b) = (&from.drones[seat], &to.drones[seat]);
            out.fill(0.0);
            let mut pos = blend(a.pos, b.pos, alpha);
            if seat == view.seat {
                pos += view.offset;
            }
            out[0] = f32::from(to.roles[seat] as u8);
            out[1] = f32::from(u8::from(b.alive));
            out[2..5].copy_from_slice(&pos.to_array());
            out[5..9].copy_from_slice(&a.rot.slerp(b.rot, alpha.min(1.0)).to_array());
            out[9..12].copy_from_slice(&b.vel.to_array());
            out[12] = yaw(a.yaw, b.yaw, alpha);
            out[13] = pitch(b.pitch);
            out[14] = f32::from(b.health) / 100.0;
            out[15] = f32::from(u8::from(b.cloak > 0));
            out[16] = f32::from(u8::from(b.recharge == 0));
            out[17] = f32::from(u8::from(b.stunned > 0));
            out[18] = f32::from(to.operators[seat].node);
        }
        // An operator sees their own node move at once, everybody else's as it was.
        let operator = |node: usize| {
            let world = view.world().1;
            (0..SEATS).find(|s| {
                let (_, game, _) = if *s == view.seat {
                    view.of(*s)
                } else {
                    (world, world, 1.0)
                };
                game.roles[*s] == crate::Role::Security
                    && usize::from(game.operators[*s].node) == node
            })
        };
        for (i, out) in turrets.chunks_exact_mut(TURRET).enumerate() {
            let who = operator(i);
            let (from, to, alpha) = who.map_or(view.world(), |seat| view.of(seat));
            let (a, b) = (&from.turrets[i], &to.turrets[i]);
            out[..3].copy_from_slice(&level::TURRETS[i].to_array());
            out[3] = yaw(a.yaw, b.yaw, alpha);
            out[4] = pitch(b.pitch);
            out[5] = f32::from(u8::from(b.cooldown == 0));
            out[6] = b.shots.into();
            out[7..10].copy_from_slice(&b.end.to_array());
            out[10] = who.map_or(0.0, |seat| seat as f32 + 1.0);
        }
        for (i, out) in rovers.chunks_exact_mut(ROVER).enumerate() {
            let who = operator(TURRETS + i);
            let (from, to, alpha) = who.map_or(view.world(), |seat| view.of(seat));
            let (a, b) = (&from.rovers[i], &to.rovers[i]);
            out[..3].copy_from_slice(&blend(a.pos, b.pos, alpha).to_array());
            out[3..7].copy_from_slice(&a.rot.slerp(b.rot, alpha.min(1.0)).to_array());
            out[7..10].copy_from_slice(&b.vel.to_array());
            out[10..14].copy_from_slice(&b.wheels);
            out[14] = f32::from(u8::from(b.cooldown == 0));
            out[15] = who.map_or(0.0, |seat| seat as f32 + 1.0);
        }
        for (out, at) in terminals.chunks_exact_mut(3).zip(level::TERMINALS) {
            out.copy_from_slice(&at.to_array());
        }
        let (game, world) = (view.newest(), &view.newest().world);
        words.fill(0);
        words[..8].copy_from_slice(&[
            game.phase as u32,
            game.ticks_left,
            world.alert.into(),
            game.escaped.into(),
            world.doors,
            world.lasers.into(),
            world.panes as u32,
            (world.panes >> 32) as u32,
        ]);
        for (out, percent) in words[8..].iter_mut().zip(world.terminals) {
            *out = percent.into();
        }
    }
}
