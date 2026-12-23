//! Sounds and particles, found by comparing two states.

use crate::{
    HACKED, Heist, NODES, Phase, Role, SEATS, TICK_HZ, cue,
    level::{self, HATCH},
    weapon::aim,
};
use netplay::{Cue, Cues, Who, glam::Vec3};

const NOBODY: u32 = 255;
/// `World::terminals` per ping: a second.
const PING: u8 = (TICK_HZ / 2) as u8;
/// Thrust alone never changes the speed this much between two snapshots.
const BUMP: f32 = 2.0;

pub fn find(old: &Heist, new: &Heist, who: Who, out: &mut Cues) {
    let mut push = |kind, seat, pos, dir, strength| {
        out.push(Cue {
            kind,
            seat,
            pos,
            dir,
            strength,
        });
    };
    let restarted = new.phase == Phase::Countdown && old.phase != Phase::Countdown;
    if who.world() {
        let left = |g: &Heist| g.ticks_left.div_ceil(TICK_HZ);
        if new.phase == Phase::Countdown && (restarted || left(new) != left(old)) {
            push(
                cue::COUNTDOWN,
                NOBODY,
                Vec3::ZERO,
                Vec3::ZERO,
                left(new) as f32,
            );
        }
        if new.phase == Phase::Playing && old.phase == Phase::Countdown {
            push(cue::COUNTDOWN, NOBODY, Vec3::ZERO, Vec3::ZERO, 0.0);
        }
        if new.phase == Phase::Results && old.phase == Phase::Playing {
            push(cue::ROUND_OVER, NOBODY, Vec3::ZERO, Vec3::ZERO, 0.0);
        }
    }
    if restarted {
        return;
    }
    // What the server decides (hits, stuns, escapes) comes with the world, for the own seat too: it is
    // never part of the own prediction.
    for seat in 0..SEATS {
        let (told, own) = (who.world(), who.seat(seat));
        let (a, b) = (&old.drones[seat], &new.drones[seat]);
        let same = old.roles[seat] == Role::Drone && new.roles[seat] == Role::Drone;
        if !same || !a.alive || a.pos.distance(b.pos) > 3.0 {
            continue;
        }
        let id = seat as u32;
        if told && new.escaped >> seat & 1 > old.escaped >> seat & 1 {
            push(cue::ESCAPE, id, b.pos, Vec3::Y, 0.0);
            continue;
        }
        if told && b.health < a.health {
            let lost = f32::from(a.health - b.health) / 100.0;
            push(cue::HIT, id, b.pos, Vec3::ZERO, lost);
        }
        if !b.alive {
            if told {
                push(cue::CRASH, id, b.pos, b.vel, 1.0);
            }
            continue;
        }
        if told && b.stunned > a.stunned {
            push(cue::STUN, id, b.pos, Vec3::ZERO, 1.0);
        }
        if own && b.cloak > a.cloak {
            push(cue::CLOAK, id, b.pos, Vec3::ZERO, 1.0);
        }
        let jolt = b.vel - a.vel;
        if own && jolt.length() > BUMP {
            push(cue::BUMP, id, b.pos, jolt.normalize(), jolt.length());
        }
    }
    for node in 0..NODES {
        // a guard hears their own shot at once, everybody else's when it comes on screen
        let guard = new.guard_at(node).or_else(|| old.guard_at(node));
        let mine = guard.map_or(who.world(), |s| who.seat(s));
        let gun = &new.guns[node];
        if mine && gun.shots != old.guns[node].shots {
            let from = new.muzzle(node);
            let len = from.distance(gun.end());
            push(cue::SHOT, node as u32, from, aim(gun.yaw, gun.pitch), len);
        }
    }
    let mut broken = new.world.panes & !old.world.panes;
    while broken != 0 {
        let pane = broken.trailing_zeros() as usize;
        broken &= broken - 1;
        let pos = level::pane(pane).center();
        let (by, dir) = breaker(new, old, pos);
        if by.map_or(who.world(), |s| who.seat(s)) {
            push(cue::GLASS, pane as u32, pos, dir, 1.0);
        }
    }
    if !who.world() {
        return;
    }
    for (a, b) in old.bolts.iter().zip(&new.bolts) {
        let node = |raw: u8| u32::from(raw) - 1;
        if a.from == 0 && b.from != 0 {
            push(cue::EMP, node(b.from), b.pos, aim(b.yaw, b.pitch), 1.0);
        }
        if a.burst == 0 && b.burst != 0 {
            push(
                cue::EMP_BURST,
                node(b.from),
                b.pos,
                aim(b.yaw, b.pitch),
                1.0,
            );
        }
    }
    for (i, at) in level::TERMINALS.iter().enumerate() {
        let (a, b) = (old.world.terminals[i], new.world.terminals[i]);
        let kind = match (a, b) {
            _ if a == b => continue,
            (_, HACKED) => cue::HACKED,
            (0, _) => cue::HACK_START,
            _ if a / PING != b / PING => cue::PING,
            _ => continue,
        };
        let done = f32::from(b) / f32::from(HACKED);
        push(kind, i as u32, *at, Vec3::ZERO, done);
    }
    for (i, leaf) in level::DOORS.iter().enumerate() {
        let state = new.world.door(i);
        if state != old.world.door(i) {
            let kind = if i == HATCH { cue::HATCH } else { cue::DOOR };
            push(kind, i as u32, leaf.center(), Vec3::ZERO, state as f32);
        }
    }
    if new.world.alert != old.world.alert {
        let kind = if new.world.alert {
            cue::ALARM
        } else {
            cue::ALARM_OVER
        };
        push(kind, NOBODY, Vec3::ZERO, Vec3::ZERO, 1.0);
    }
}

/// Who broke the glass at `pos` and where it flies: with the shot that ended there, else with the
/// drone or rover that is there.
fn breaker(new: &Heist, old: &Heist, pos: Vec3) -> (Option<usize>, Vec3) {
    for node in 0..NODES {
        let gun = &new.guns[node];
        if gun.shots != old.guns[node].shots && gun.end().distance(pos) < 2.0 {
            return (new.guard_at(node), aim(gun.yaw, gun.pitch));
        }
    }
    let there = |s: &usize| {
        new.flies(*s) && new.drones[*s].pos.distance(pos) < 1.6 && new.drones[*s].vel.length() > 3.0
    };
    if let Some(s) = (0..SEATS).find(there) {
        return (Some(s), new.drones[s].vel.normalize_or_zero());
    }
    let near = new.rovers.iter().position(|r| r.pos.distance(pos) < 2.0);
    near.map_or((None, Vec3::ZERO), |i| {
        (
            new.guard_at(crate::TURRETS + i),
            new.rovers[i].vel.normalize_or_zero(),
        )
    })
}
