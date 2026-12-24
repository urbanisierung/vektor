//! What the browser gets. The offsets are repeated in packages/longshadow-wasm/src/index.ts; raise `ABI` with every
//! change.

use crate::{
    Valley, World,
    flags::COUNT,
    foes::{MAX_BOLTS, MAX_FOES},
    held::MAX_HELD,
    runs::MAX,
};
use alloc::boxed::Box;
use netplay::{Host, Input, View, glam::Vec3, solid::Solid};

/// Feet xyz, yaw, velocity xyz, `Act`, seconds in it, breath 0..1, embers, lamp, normal xyz, bank, bits (see `bits`),
/// what `use` does and where xyz, the foe she is locked on to, charge, which blow of a row, foot of a lamp that is not on her belt
/// xyz, foot of the planted parasol xyz, 2 spare.
pub const HERO: usize = 32;
/// Towards the sun xyz, how far it has turned 0..1.
pub const LIGHT: usize = 4;
/// `Kind`, feet xyz, yaw, act, seconds in it, health 0..1, held, alarm 0..1, metres walked, `Foe::extra`, aim xyz, 1 spare.
pub const FOE: usize = 16;
/// Position xyz, 0 none, 1 in flight, 2 hanging in shade, 3 knocked back.
pub const BOLT: usize = 4;
/// Position xyz, progress 0..1, turn as a quaternion xyzw.
pub const THING: usize = 8;

fn turn(from: f32, to: f32, t: f32) -> f32 {
    use core::f32::consts::{PI, TAU};
    let mut d = to - from;
    if d > PI {
        d -= TAU;
    } else if d < -PI {
        d += TAU;
    }
    from + d * t
}

impl Host for World {
    const ABI: u32 = 307;
    const FLOATS: usize = HERO + LIGHT + MAX_FOES * FOE + MAX_BOLTS * BOLT + MAX_HELD * THING;
    /// Hour it leaves, hour it goes to, 6 spare, a bit per held thing that is awake, a bit per stretch of water that stands, the flags.
    const WORDS: usize = 8 + MAX_HELD / 32 + COUNT / 32 + MAX / 32;

    fn solids(level: &Box<Valley>) -> &[Solid] {
        level.field.shapes().solids
    }

    fn draw(
        view: &View<'_, Self>,
        valley: &Box<Valley>,
        _: Input,
        floats: &mut [f32],
        words: &mut [u32],
    ) {
        let (a, b, t) = view.of(0);
        let (hero, rest) = floats.split_at_mut(HERO);
        let near = a.hero.pos.distance(b.hero.pos) < 3.0;
        let pos = if near {
            a.hero.shown().lerp(b.hero.shown(), t)
        } else {
            b.hero.shown()
        };
        hero[..3].copy_from_slice(&pos.to_array());
        hero[3] = turn(a.hero.yaw, b.hero.yaw, t);
        hero[4..7].copy_from_slice(&b.hero.vel.to_array());
        hero[7] = f32::from(b.hero.act as u8);
        hero[8] = f32::from(b.hero.since) / 60.0;
        hero[9] = b.hero.breath_left();
        hero[10] = f32::from(b.hero.embers);
        hero[11] = f32::from(u8::from(b.hero.lamp_on));
        let leans = a.hero.leans.lerp(b.hero.leans, t).normalize_or(Vec3::Y);
        hero[12..15].copy_from_slice(&leans.to_array());
        hero[15] = a.hero.bank + (b.hero.bank - a.hero.bank) * t;
        hero[16] = f32::from(b.hero.bits());
        let tools = &b.hero.tools;
        let (offer, at) = tools
            .offer
            .map_or((0, Vec3::ZERO), |(o, at)| (o.number(), at));
        hero[17] = f32::from(offer);
        hero[18..21].copy_from_slice(&at.to_array());
        hero[21] = tools.lock.map_or(-1.0, f32::from);
        hero[22] = tools.charge();
        hero[23] = f32::from(tools.swing);
        hero[24..27].copy_from_slice(&tools.lamp_at.to_array());
        let parasol = tools.parasol.unwrap_or_default();
        hero[27..30].copy_from_slice(&parasol.to_array());

        let (light, rest) = rest.split_at_mut(LIGHT);
        let sun = a.light.sun().lerp(b.light.sun(), t).normalize();
        light[..3].copy_from_slice(&sun.to_array());
        light[3] = 1.0 - f32::from(b.light.left) / f32::from(crate::light::TURN);

        let (foes, rest) = rest.split_at_mut(MAX_FOES * FOE);
        let (bolts, things) = rest.split_at_mut(MAX_BOLTS * BOLT);
        for ((out, a), b) in foes
            .as_chunks_mut::<FOE>()
            .0
            .iter_mut()
            .zip(&a.foes.list)
            .zip(&b.foes.list)
        {
            let pos = if a.kind == b.kind {
                a.pos.lerp(b.pos, t)
            } else {
                b.pos
            };
            out[0] = f32::from(b.kind as u8);
            out[1..4].copy_from_slice(&pos.to_array());
            out[4] = turn(a.yaw, b.yaw, t);
            out[5] = f32::from(b.act);
            let since = f32::from(b.since);
            let goes_on = a.act == b.act && a.since < b.since;
            out[6] = if goes_on { since - 1.0 + t } else { since } / 60.0;
            out[7] = b.health;
            out[8] = f32::from(u8::from(b.held));
            out[9] = b.alarm;
            out[10] = a.walked + (b.walked - a.walked) * t;
            out[11] = b.extra;
            out[12..15].copy_from_slice(&a.aim.lerp(b.aim, t).to_array());
            out[15] = 0.0;
        }
        for ((out, a), b) in bolts
            .as_chunks_mut::<BOLT>()
            .0
            .iter_mut()
            .zip(&a.foes.bolts)
            .zip(&b.foes.bolts)
        {
            let pos = if a.left > 0 {
                a.pos.lerp(b.pos, t)
            } else {
                b.pos
            };
            out[..3].copy_from_slice(&pos.to_array());
            out[3] = match b {
                _ if b.left == 0 => 0.0,
                _ if b.held => 2.0,
                _ if b.ours => 3.0,
                _ => 1.0,
            };
        }
        words.fill(0);
        words[0] = a.light.from as u32;
        words[1] = b.light.to as u32;
        let (awake, rest) = words[8..].split_at_mut(MAX_HELD / 32);
        let (stands, flags) = rest.split_at_mut(MAX / 32);
        stands.copy_from_slice(&b.held.runs.stands);
        for (i, (out, thing)) in things
            .as_chunks_mut::<THING>()
            .0
            .iter_mut()
            .zip(&valley.held)
            .enumerate()
        {
            let ((from, turned), (to, turns)) = (a.held.pose(thing, i), b.held.pose(thing, i));
            out[..3].copy_from_slice(&from.lerp(to, t).to_array());
            out[4..].copy_from_slice(&turned.slerp(turns, t).to_array());
            out[3] = f32::from(b.held.progress[i]) / 65535.0;
            awake[i / 32] |= u32::from(b.held.awake[i]) << (i % 32);
        }
        flags.copy_from_slice(&b.flags.0);
    }
}
