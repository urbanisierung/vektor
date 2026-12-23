//! What the browser gets. The offsets are mirrored in packages/heist-wasm/src/index.ts; raise `ABI` with
//! every change.

use crate::{
    BOLTS, HACKED, Heist, NODES, ROVERS, SEATS, Solids, TERMINALS, TURRETS, drone::SEEN, weapon,
};
use netplay::{Host, Input, View, glam::Vec3, solid::Solid};

/// Per seat: `Role`, alive, position xyz, rotation xyzw, velocity xyz, yaw, pitch, health 0..1,
/// cloaked, cloak ready 0..1, stunned, node an operator controls, seen by a guard 0..1.
pub const SEAT: usize = 20;
/// Per node, turrets first: position of the muzzle xyz, yaw, pitch, laser ready 0..1, shot counter,
/// end of the last shot xyz, 1 + the operator's seat, charge 0..1, EMP ready 0..1, 3 spare.
pub const GUN: usize = 16;
/// Per rover: position xyz, rotation xyzw, velocity xyz, suspension lengths FL FR RL RR, 2 spare.
pub const ROVER: usize = 16;
/// Per EMP on its way: 1 + the node it came from or 0 for none, position xyz, direction xyz, spare.
pub const BOLT: usize = 8;
const GUNS_AT: usize = SEATS * SEAT;
const ROVERS_AT: usize = GUNS_AT + NODES * GUN;
const BOLTS_AT: usize = ROVERS_AT + ROVERS * ROVER;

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
    const ABI: u32 = 2;
    /// Seats, guns, rovers, EMPs.
    const FLOATS: usize = BOLTS_AT + BOLTS * BOLT;
    /// Phase, ticks left, alert, escaped, doors, lasers, panes low, panes high, terminals in
    /// percent, winner (`Role`), ticks until the alarm is over, ticks until the doors unlock, drones
    /// that must escape, 3 spare.
    const WORDS: usize = 20;

    fn solids(level: &Solids) -> &[Solid] {
        level.solids()
    }

    fn draw(view: &View<'_, Self>, _: &Solids, _: Input, floats: &mut [f32], words: &mut [u32]) {
        let (seats, rest) = floats.split_at_mut(GUNS_AT);
        let (guns, rest) = rest.split_at_mut(NODES * GUN);
        let (rovers, bolts) = rest.split_at_mut(ROVERS * ROVER);
        for (seat, out) in seats.as_chunks_mut::<SEAT>().0.iter_mut().enumerate() {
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
            out[16] = 1.0 - f32::from(b.recharge) / f32::from(crate::drone::RECHARGE);
            out[17] = f32::from(u8::from(b.stunned > 0));
            out[18] = f32::from(to.operators[seat].node);
            out[19] = f32::from(b.seen) / f32::from(SEEN);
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
        for (i, out) in guns.as_chunks_mut::<GUN>().0.iter_mut().enumerate() {
            let who = operator(i);
            let (from, to, alpha) = who.map_or(view.world(), |seat| view.of(seat));
            let (a, b) = (&from.guns[i], &to.guns[i]);
            out.fill(0.0);
            let mut muzzle = blend(from.muzzle(i), to.muzzle(i), alpha);
            if i >= TURRETS && who == Some(view.seat) {
                muzzle += view.offset;
            }
            out[..3].copy_from_slice(&muzzle.to_array());
            out[3] = yaw(a.yaw, b.yaw, alpha);
            out[4] = pitch(b.pitch);
            out[5] = 1.0 - f32::from(b.cooldown) / f32::from(weapon::COOLDOWN);
            // the server decides about shots, so they come from its last word
            let shot = &view.newest().guns[i];
            out[6] = shot.shots.into();
            out[7..10].copy_from_slice(&shot.end().to_array());
            out[10] = who.map_or(0.0, |seat| seat as f32 + 1.0);
            out[11] = f32::from(b.charge) / f32::from(weapon::CHARGE);
            // A guard has one charge for all their nodes.
            let emp = who.map_or(b.emp, |seat| to.operators[seat].emp);
            out[12] = 1.0 - f32::from(emp) / f32::from(weapon::EMP_COOLDOWN);
        }
        for (i, out) in rovers.as_chunks_mut::<ROVER>().0.iter_mut().enumerate() {
            let who = operator(TURRETS + i);
            let (from, to, alpha) = who.map_or(view.world(), |seat| view.of(seat));
            let (a, b) = (&from.rovers[i], &to.rovers[i]);
            out.fill(0.0);
            let mut pos = blend(a.pos, b.pos, alpha);
            if who == Some(view.seat) {
                pos += view.offset;
            }
            out[..3].copy_from_slice(&pos.to_array());
            out[3..7].copy_from_slice(&a.rot.slerp(b.rot, alpha.min(1.0)).to_array());
            out[7..10].copy_from_slice(&b.vel.to_array());
            for (out, wheel) in out[10..14].iter_mut().zip(b.wheels) {
                *out = f32::from(wheel) / 500.0;
            }
        }
        let (from, to, alpha) = view.world();
        for (i, out) in bolts.as_chunks_mut::<BOLT>().0.iter_mut().enumerate() {
            let (a, b) = (&from.bolts[i], &to.bolts[i]);
            out.fill(0.0);
            if b.from == 0 || b.burst > 0 {
                continue;
            }
            out[0] = b.from.into();
            let pos = if a.from == b.from {
                blend(a.pos, b.pos, alpha)
            } else {
                b.pos
            };
            out[1..4].copy_from_slice(&pos.to_array());
            out[4..7].copy_from_slice(&weapon::aim(b.yaw, b.pitch).to_array());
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
        for (out, done) in words[8..].iter_mut().zip(world.terminals) {
            *out = u32::from(done) * 100 / u32::from(HACKED);
        }
        words[8 + TERMINALS..][..4].copy_from_slice(&[
            game.winner as u32,
            game.alarm.into(),
            game.lock.into(),
            game.needed.into(),
        ]);
    }
}
