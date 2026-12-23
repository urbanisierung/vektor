//! What happened between two states, for sound and particles. They may be a few ticks apart.

use crate::{Mode, Phase, Tag, movement::Move, rules::NOBODY};
use netplay::{Cue, Cues, MAX_SEATS, TICK_HZ, Who, glam::Vec3};

/// ABI (`CueKind`)
pub mod cue {
    pub const JUMP: u32 = 0;
    pub const LAND: u32 = 1;
    pub const WALL_RUN: u32 = 2;
    pub const KICK: u32 = 3;
    pub const SLIDE: u32 = 4;
    pub const MANTLE: u32 = 5;
    pub const LUNGE: u32 = 6;
    pub const TAG: u32 = 7;
    pub const CAUGHT: u32 = 8;
    pub const COUNTDOWN: u32 = 9;
}

/// Further than anyone gets between two states (m).
const TELEPORT: f32 = 3.0;
/// Upwards (m/s): more than a lunge or the end of a ramp give.
const JUMPED: f32 = 4.0;
/// Falls slower than this (m/s) land silently.
const SOFT: f32 = 2.0;

pub(crate) fn cues(old: &Tag, new: &Tag, who: Who, out: &mut Cues) {
    // The runners were put on their spawns.
    let reset = new.phase == Phase::Countdown && old.phase != Phase::Countdown;
    for seat in (0..MAX_SEATS).filter(|s| !reset && who.seat(*s)) {
        runner(old, new, seat, out);
    }
    if who.world() {
        world(old, new, out);
    }
}

fn runner(old: &Tag, new: &Tag, seat: usize, out: &mut Cues) {
    let (a, b) = (&old.runners[seat], &new.runners[seat]);
    if !a.active || !b.active || a.pos.distance(b.pos) > TELEPORT {
        return;
    }
    let mut push = |kind, dir, strength| {
        out.push(Cue {
            kind,
            seat: seat as u32,
            pos: b.pos,
            dir,
            strength,
        });
    };
    let turned = |state| b.state == state && a.state != state;
    if b.state == Move::Air && !b.kicked && b.vel.y > JUMPED && b.vel.y > a.vel.y + 2.0 {
        push(cue::JUMP, b.vel, 0.0);
    }
    let fell = matches!(a.state, Move::Air | Move::WallLeft | Move::WallRight);
    if fell && matches!(b.state, Move::Ground | Move::Slide) && -a.vel.y > SOFT {
        push(cue::LAND, b.vel, -a.vel.y);
    }
    if b.state.on_wall() && a.state != b.state {
        // To the right of the way it runs.
        let right = Vec3::new(b.vel.x, 0.0, b.vel.z)
            .cross(Vec3::Y)
            .normalize_or_zero();
        let left = b.state == Move::WallLeft;
        push(cue::WALL_RUN, if left { right } else { -right }, 0.0);
    }
    if b.kicked && !a.kicked {
        let off = b.vel - a.vel;
        push(
            cue::KICK,
            Vec3::new(off.x, 0.0, off.z).normalize_or_zero(),
            0.0,
        );
    }
    if turned(Move::Slide) {
        push(cue::SLIDE, b.vel, 0.0);
    }
    if turned(Move::Mantle) {
        push(cue::MANTLE, b.vel, 0.0);
    }
    if b.lunge > a.lunge {
        push(cue::LUNGE, b.vel, 0.0);
    }
}

fn world(old: &Tag, new: &Tag, out: &mut Cues) {
    if old.phase == Phase::Playing && old.round == new.round {
        let joined = new.hunters & !old.hunters & old.taken();
        // In the lava nobody stops hunting but by leaving, and then another takes over.
        let burnt = new.mode == Mode::Lava && old.hunters & !new.hunters == 0;
        for seat in (0..MAX_SEATS).filter(|s| joined & (1 << s) != 0) {
            let by = new.tagged_by[seat];
            if by == NOBODY && !burnt {
                continue;
            }
            let r = &new.runners[seat];
            out.push(Cue {
                kind: if by == NOBODY { cue::CAUGHT } else { cue::TAG },
                seat: seat as u32,
                pos: r.pos,
                dir: r.vel,
                strength: if by == NOBODY { 0.0 } else { f32::from(by) },
            });
        }
    }
    let second = |t: &Tag| t.ticks_left.div_ceil(TICK_HZ);
    let count = match (old.phase, new.phase) {
        (was, Phase::Countdown) if was != Phase::Countdown || second(old) != second(new) => {
            Some(second(new))
        }
        (Phase::Countdown, Phase::Playing) => Some(0),
        _ => None,
    };
    if let Some(left) = count {
        out.push(Cue {
            kind: cue::COUNTDOWN,
            seat: u32::from(NOBODY),
            strength: left as f32,
            ..Cue::default()
        });
    }
}

#[cfg(test)]
#[path = "cues_tests.rs"]
mod tests;
